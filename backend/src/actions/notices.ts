import type { DeliveryRow, NoticePreview, NoticeView, RecipientPreview, RecipientSpec } from '@shared/api-contract'
import { ASSIGNABLE_ROLES, NOTICE_TYPES, type NoticeType } from '@shared/domain'
import { composeNotice } from '../email'
import { badRequest, conflict, forbidden, notFound } from '../errors'
import { activeRolesOf, hasArea, makeAudit, type Actor, type HandlerContext } from '../context'
import type { Services } from '../services'
import { getSetting } from '../settings'
import type { Row, TableStore } from '../store'
import { asPayload, oneOf, str } from '../validate'
import { isoDateTime, maskEmail, mustGet, nameOf, newest, requireActor } from './common'
import { safeIds } from './admin-config'
import { findActiveSession } from './sessions'
import type { Handler } from './types'

export const MAX_RECIPIENTS = 150
const STAFF = { kind: 'roles', roles: ['secretariat', 'suak'] } as const

function sanitizeSpec(raw: unknown): RecipientSpec {
  const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
  const strs = (v: unknown, max = 100): string[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string').map((x) => x.trim()).filter(Boolean))].slice(0, max) : [])
  return {
    all: o.all === true,
    roles: strs(o.roles).filter((r): r is (typeof ASSIGNABLE_ROLES)[number] => (ASSIGNABLE_ROLES as readonly string[]).includes(r)),
    bureaus: strs(o.bureaus),
    groupIds: strs(o.groupIds),
    profileIds: strs(o.profileIds, 400),
  }
}

/** People who may receive mail: registered and not suspended/deactivated. */
export function resolveRecipients(store: TableStore, spec: RecipientSpec): Row[] {
  const session = findActiveSession(store)
  const candidates = store.all('profiles').filter((p) => (p.account_status === 'active' || p.account_status === 'invited') && p.email)
  const ids = new Set<string>()
  if (spec.all) candidates.forEach((p) => ids.add(p.id))
  if (spec.roles?.length) {
    for (const p of candidates) if (activeRolesOf(store, p.id).some((r) => spec.roles!.includes(r as never))) ids.add(p.id)
  }
  if (spec.bureaus?.length && session) {
    for (const m of store.all('jpp_members')) {
      if (m.session_id === session.id && m.membership_status !== 'inactive' && spec.bureaus.includes(m.bureau)) ids.add(m.profile_id)
    }
  }
  for (const gid of spec.groupIds ?? []) {
    const g = store.get('hebahan_kumpulan', gid)
    if (g && g.active !== 'false') safeIds(g.profile_ids_json).forEach((x) => ids.add(x))
  }
  for (const pid of spec.profileIds ?? []) ids.add(pid)
  const seen = new Set<string>()
  return candidates.filter((p) => {
    const key = p.email.toLowerCase()
    if (!ids.has(p.id) || seen.has(key)) return false
    seen.add(key)
    return true
  })
}

const previewOf = (rows: Row[]): RecipientPreview => ({
  count: rows.length,
  people: rows.slice(0, 200).map((p) => ({ profileId: p.id, name: p.full_name, emailMasked: maskEmail(p.email) })),
})

export function toNoticeView(store: TableStore, n: Row): NoticeView {
  let spec: RecipientSpec = {}
  try {
    spec = sanitizeSpec(JSON.parse(n.recipient_spec_json || '{}'))
  } catch {
    /* empty spec */
  }
  return {
    id: n.id,
    type: (NOTICE_TYPES as readonly string[]).includes(n.notice_type) ? (n.notice_type as NoticeType) : 'announcement',
    subject: n.subject,
    body: n.body,
    eventAt: n.event_at,
    location: n.location,
    link: n.link,
    meetingId: n.meeting_id,
    status: n.status as NoticeView['status'],
    scheduledAt: n.scheduled_at,
    sentAt: n.sent_at,
    recipientSpec: spec,
    recipientCount: Number(n.recipient_count) || 0,
    sentCount: Number(n.sent_count) || 0,
    failedCount: Number(n.failed_count) || 0,
    createdAt: n.created_at,
    createdBy: nameOf(store, n.created_by),
  }
}

const canPrepare = (a: Actor | null) => hasArea(a, 'hebahan.prepare')
const canSend = (a: Actor | null) => hasArea(a, 'hebahan.send')

function requirePrepare(ctx: HandlerContext): Actor {
  const a = requireActor(ctx)
  if (!canPrepare(a)) throw forbidden('Anda tidak diberi kuasa menyediakan Hebahan.')
  return a
}
function requireSend(ctx: HandlerContext): Actor {
  const a = requireActor(ctx)
  if (!canSend(a)) throw forbidden('Anda tidak diberi kuasa menghantar Hebahan.')
  return a
}

/** Everything the mailer needs, read once under the lock so sending needs no sheet access. */
export interface Mailer {
  noticeId: string
  type: NoticeType
  subject: string
  body: string
  eventAt: string
  location: string
  link: string
  org: string
  sender: string
  replyTo?: string
}
export interface MailJob {
  rowId: string
  email: string
  name: string
}
export interface MailResult {
  rowId: string
  ok: boolean
  error: string
}

/**
 * Phase 1 (hold the lock): create the missing recipient rows and mark the notice "sending".
 * Idempotent per recipient: a row already "sent" is never mailed again, so retries cannot duplicate (NME-07).
 */
export function prepareDelivery(store: TableStore, notice: Row, now: Date, uuid: () => string): { mailer: Mailer; jobs: MailJob[] } {
  const people = resolveRecipients(store, sanitizeSpec(JSON.parse(notice.recipient_spec_json || '{}')))
  for (const p of people) {
    const key = `${notice.id}:${p.email.toLowerCase()}`
    if (!store.find('hebahan_penerima', (r) => r.idempotency_key === key)) {
      store.insert('hebahan_penerima', { id: uuid(), notice_id: notice.id, email: p.email, recipient_name: p.full_name, delivery_status: 'pending', idempotency_key: key })
    }
  }
  store.update('hebahan_notis', notice.id, { status: 'sending', updated_at: now.toISOString() })
  return {
    mailer: {
      noticeId: notice.id,
      type: notice.notice_type as NoticeType,
      subject: notice.subject,
      body: notice.body,
      eventAt: notice.event_at,
      location: notice.location,
      link: notice.link,
      org: getSetting(store, 'org_name'),
      sender: getSetting(store, 'mail_sender_name'),
      replyTo: getSetting(store, 'mail_reply_to') || undefined,
    },
    jobs: store.all('hebahan_penerima').filter((r) => r.notice_id === notice.id && r.delivery_status !== 'sent').map((r) => ({ rowId: r.id, email: r.email, name: r.recipient_name })),
  }
}

/** Phase 2 (NO lock, NO sheet access): the slow part. */
export function sendMails(services: Services, m: Mailer, jobs: MailJob[]): MailResult[] {
  return jobs.map((j) => {
    const mail = composeNotice({ type: m.type, subject: m.subject, body: m.body, eventAt: m.eventAt, location: m.location, link: m.link, orgName: m.org, recipientName: j.name })
    try {
      const r = services.mail.send({ to: j.email, subject: mail.subject, html: mail.html, text: mail.text, replyTo: m.replyTo, senderName: m.sender })
      return r.ok ? { rowId: j.rowId, ok: true, error: '' } : { rowId: j.rowId, ok: false, error: r.error.slice(0, 300) }
    } catch (e) {
      return { rowId: j.rowId, ok: false, error: (e instanceof Error ? e.message : 'Ralat penghantaran').slice(0, 300) }
    }
  })
}

/** Phase 3 (hold the lock): write the outcome and the final status. */
export function recordDelivery(store: TableStore, noticeId: string, results: MailResult[], now: Date, uuid: () => string, auditActor: string): Row {
  const audit = makeAudit(store, now, uuid, () => auditActor)
  const at = now.toISOString()
  for (const r of results) {
    if (r.ok) {
      store.update('hebahan_penerima', r.rowId, { delivery_status: 'sent', sent_at: at, error: '' })
      store.insert('email_logs', { id: uuid(), notice_id: noticeId, recipient_id: r.rowId, event_type: 'sent', detail: '', occurred_at: at })
    } else {
      store.update('hebahan_penerima', r.rowId, { delivery_status: 'failed', error: r.error })
      store.insert('email_logs', { id: uuid(), notice_id: noticeId, recipient_id: r.rowId, event_type: 'failed', detail: r.error, occurred_at: at })
    }
  }
  const final = store.all('hebahan_penerima').filter((r) => r.notice_id === noticeId)
  const sent = final.filter((r) => r.delivery_status === 'sent').length
  const failed = final.length - sent
  const status = failed === 0 ? 'sent' : sent === 0 ? 'failed' : 'partial'
  const updated = store.update('hebahan_notis', noticeId, { status, sent_at: at, recipient_count: String(final.length), sent_count: String(sent), failed_count: String(failed), updated_at: at })
  audit('notice.deliver', 'notice', noticeId, null, { status, sent, failed })
  return updated
}

/** All three phases on one store (single-process callers and tests; the lock, if any, is the caller's). */
export function deliverNotice(store: TableStore, services: Services, notice: Row, now: Date, uuid: () => string, auditActor: string): Row {
  const { mailer, jobs } = prepareDelivery(store, notice, now, uuid)
  return recordDelivery(store, notice.id, sendMails(services, mailer, jobs), now, uuid, auditActor)
}

/** A notice stuck in "sending" (the script was cut off mid-way) may be retried after this long. */
const STALE_SENDING_MS = 15 * 60_000

/**
 * Sends every notice whose scheduled time has arrived (called by the time-driven trigger).
 * `locked` runs a function holding the script lock with fresh sheets; mail itself is sent outside it.
 * Without `locked` (tests) everything runs on `store` directly.
 */
export function processScheduledNotices(store: TableStore, services: Services, now: Date, uuid: () => string, locked: <T>(fn: (s: TableStore) => T) => T = (fn) => fn(store)): number {
  let n = 0
  for (const due of store.all('hebahan_notis').filter((x) => x.status === 'scheduled' && x.scheduled_at && Date.parse(x.scheduled_at) <= now.getTime())) {
    // One broken notice must never block the ones after it.
    try {
      const claim = locked((s) => {
        const notice = s.get('hebahan_notis', due.id)
        if (!notice || notice.status !== 'scheduled') return null
        const people = resolveRecipients(s, sanitizeSpec(JSON.parse(notice.recipient_spec_json || '{}')))
        // Not enough quota today: leave it scheduled; the next run (after the daily reset) retries.
        if (!people.length || services.mail.remainingQuota() < people.length) return null
        return prepareDelivery(s, notice, now, uuid)
      })
      if (!claim) continue
      const results = sendMails(services, claim.mailer, claim.jobs)
      locked((s) => recordDelivery(s, due.id, results, now, uuid, 'system:scheduler'))
      n++
    } catch (e) {
      console.error(`Scheduled notice ${due.id} skipped: ${e instanceof Error ? e.message : String(e)}`)
    }
  }
  return n
}

/**
 * Marks the notice "sending" now (inside the caller's lock) and mails everyone AFTER the lock is released,
 * then re-takes the lock briefly to record the outcome. The response is the final notice.
 */
function startDelivery(ctx: HandlerContext, noticeId: string, actorId: string, action: string, before: string): NoticeView {
  const notice = ctx.store.get('hebahan_notis', noticeId)!
  const { mailer, jobs } = prepareDelivery(ctx.store, notice, ctx.now, ctx.uuid)
  const placeholder = toNoticeView(ctx.store, ctx.store.get('hebahan_notis', noticeId)!)
  if (!ctx.defer) {
    const row = recordDelivery(ctx.store, noticeId, sendMails(ctx.services, mailer, jobs), ctx.now, ctx.uuid, actorId)
    ctx.audit(action, 'notice', noticeId, { status: before }, { status: row.status, sent: row.sent_count, failed: row.failed_count })
    return toNoticeView(ctx.store, row)
  }
  ctx.defer((h) => {
    const results = sendMails(ctx.services, mailer, jobs)
    return h.locked((c) => {
      const row = recordDelivery(c.store, noticeId, results, c.now, c.uuid, actorId)
      c.audit(action, 'notice', noticeId, { status: before }, { status: row.status, sent: row.sent_count, failed: row.failed_count })
      return toNoticeView(c.store, row)
    })
  })
  return placeholder
}

export const noticeHandlers: {
  'notice.list': Handler<'notice.list'>
  'notice.get': Handler<'notice.get'>
  'notice.save': Handler<'notice.save'>
  'notice.recipients': Handler<'notice.recipients'>
  'notice.preview': Handler<'notice.preview'>
  'notice.markReady': Handler<'notice.markReady'>
  'notice.send': Handler<'notice.send'>
  'notice.retry': Handler<'notice.retry'>
  'notice.cancel': Handler<'notice.cancel'>
  'notice.deliveries': Handler<'notice.deliveries'>
} = {
  'notice.list': {
    access: STAFF,
    write: false,
    run: (_p, ctx) => {
      const a = requireActor(ctx)
      if (!canPrepare(a) && !canSend(a)) throw forbidden()
      return newest(ctx.store.all('hebahan_notis')).map((n) => toNoticeView(ctx.store, n))
    },
  },

  'notice.get': {
    access: STAFF,
    write: false,
    run: (raw, ctx) => {
      const a = requireActor(ctx)
      if (!canPrepare(a) && !canSend(a)) throw forbidden()
      return toNoticeView(ctx.store, mustGet(ctx.store, 'hebahan_notis', str(asPayload(raw), 'id', { max: 64 }), 'Notis tidak ditemui.'))
    },
  },

  'notice.save': {
    access: STAFF,
    write: true,
    run: (raw, ctx) => {
      const actor = requirePrepare(ctx)
      const p = asPayload(raw)
      const session = findActiveSession(ctx.store)
      if (!session) throw badRequest('Tiada sesi JPP aktif.')
      const type = oneOf(p, 'type', NOTICE_TYPES, 'Jenis notis')
      const subject = str(p, 'subject', { max: 150, label: 'Subjek' })
      const body = typeof p.body === 'string' ? p.body.trim() : ''
      if (!body) throw badRequest('Kandungan diperlukan.')
      if (body.length > 5000) throw badRequest('Kandungan terlalu panjang (maksimum 5,000 aksara).')
      const eventAt = str(p, 'eventAt', { max: 40, required: false })
      if (eventAt) isoDateTime(eventAt, 'Tarikh dan masa')
      const location = str(p, 'location', { max: 150, required: false, label: 'Lokasi' })
      const link = str(p, 'link', { max: 300, required: false, label: 'Pautan' })
      if (link && !/^https:\/\/[^\s]+$/.test(link)) throw badRequest('Pautan mesti bermula dengan https://')
      const spec = sanitizeSpec(p.recipientSpec)
      const people = resolveRecipients(ctx.store, spec)
      if (people.length > MAX_RECIPIENTS) throw badRequest(`Terlalu ramai penerima (${people.length}). Maksimum ${MAX_RECIPIENTS} bagi setiap notis.`)
      const scheduledAt = str(p, 'scheduledAt', { max: 40, required: false })
      if (scheduledAt) {
        isoDateTime(scheduledAt, 'Masa penghantaran')
        if (Date.parse(scheduledAt) <= ctx.now.getTime()) throw badRequest('Masa penghantaran mesti pada masa hadapan.')
      }
      const meetingId = str(p, 'meetingId', { max: 64, required: false })
      const now = ctx.now.toISOString()
      const values = {
        notice_type: type,
        subject,
        body,
        event_at: eventAt,
        location,
        link,
        meeting_id: meetingId,
        recipient_spec_json: JSON.stringify(spec),
        recipient_count: String(people.length),
        scheduled_at: scheduledAt,
        status: 'draft',
        updated_at: now,
      }
      const id = typeof p.id === 'string' && p.id ? p.id : ''
      if (id) {
        const n = mustGet(ctx.store, 'hebahan_notis', id, 'Notis tidak ditemui.')
        if (n.status !== 'draft' && n.status !== 'ready') throw conflict('Notis yang telah dijadualkan atau dihantar tidak boleh disunting.')
        const row = ctx.store.update('hebahan_notis', id, values)
        ctx.audit('notice.update', 'notice', id, { status: n.status }, { subject })
        return toNoticeView(ctx.store, row)
      }
      const row = ctx.store.insert('hebahan_notis', { id: ctx.uuid(), session_id: session.id, created_at: now, created_by: actor.profile.id, ...values })
      ctx.audit('notice.create', 'notice', row.id, null, { subject, recipients: people.length })
      return toNoticeView(ctx.store, row)
    },
  },

  'notice.recipients': {
    access: STAFF,
    write: false,
    run: (raw, ctx) => {
      requirePrepare(ctx)
      return previewOf(resolveRecipients(ctx.store, sanitizeSpec(asPayload(raw).spec)))
    },
  },

  'notice.preview': {
    access: STAFF,
    write: false,
    run: (raw, ctx): NoticePreview => {
      const a = requireActor(ctx)
      if (!canPrepare(a) && !canSend(a)) throw forbidden()
      const n = mustGet(ctx.store, 'hebahan_notis', str(asPayload(raw), 'id', { max: 64 }), 'Notis tidak ditemui.')
      const people = resolveRecipients(ctx.store, sanitizeSpec(JSON.parse(n.recipient_spec_json || '{}')))
      const mail = composeNotice({ type: n.notice_type as NoticeType, subject: n.subject, body: n.body, eventAt: n.event_at, location: n.location, link: n.link, orgName: getSetting(ctx.store, 'org_name'), recipientName: people[0]?.full_name ?? '(Nama penerima)' })
      return { ...mail, recipients: previewOf(people), quotaRemaining: ctx.services.mail.remainingQuota() }
    },
  },

  'notice.markReady': {
    access: STAFF,
    write: true,
    run: (raw, ctx) => {
      requirePrepare(ctx)
      const n = mustGet(ctx.store, 'hebahan_notis', str(asPayload(raw), 'id', { max: 64 }), 'Notis tidak ditemui.')
      if (n.status !== 'draft') throw conflict('Hanya draf boleh ditandakan sedia untuk kelulusan.')
      if (!Number(n.recipient_count)) throw badRequest('Pilih sekurang-kurangnya seorang penerima.')
      const row = ctx.store.update('hebahan_notis', n.id, { status: 'ready', updated_at: ctx.now.toISOString() })
      ctx.audit('notice.ready', 'notice', n.id, { status: 'draft' }, { status: 'ready' })
      return toNoticeView(ctx.store, row)
    },
  },

  'notice.send': {
    access: STAFF,
    write: true,
    run: (raw, ctx) => {
      const actor = requireSend(ctx)
      const p = asPayload(raw)
      const n = mustGet(ctx.store, 'hebahan_notis', str(p, 'id', { max: 64 }), 'Notis tidak ditemui.')
      if (n.status !== 'draft' && n.status !== 'ready') throw conflict('Notis ini telah dihantar atau dijadualkan.')
      const people = resolveRecipients(ctx.store, sanitizeSpec(JSON.parse(n.recipient_spec_json || '{}')))
      if (!people.length) throw badRequest('Tiada penerima.')
      if (people.length > MAX_RECIPIENTS) throw badRequest(`Terlalu ramai penerima (maksimum ${MAX_RECIPIENTS}).`)
      // Explicit confirmation of the audience size guards against sending to the wrong group.
      if (Number(p.confirmCount) !== people.length) throw conflict(`Bilangan penerima telah berubah (kini ${people.length}). Semak semula sebelum menghantar.`)
      const now = ctx.now.toISOString()
      if (n.scheduled_at && Date.parse(n.scheduled_at) > ctx.now.getTime()) {
        const row = ctx.store.update('hebahan_notis', n.id, { status: 'scheduled', approved_by: actor.profile.id, approved_at: now, recipient_count: String(people.length), updated_at: now })
        ctx.audit('notice.schedule', 'notice', n.id, { status: n.status }, { status: 'scheduled', at: n.scheduled_at, recipients: people.length })
        return toNoticeView(ctx.store, row)
      }
      const quota = ctx.services.mail.remainingQuota()
      if (quota < people.length) throw conflict(`Kuota e-mel harian tidak mencukupi (baki ${quota}, diperlukan ${people.length}). Cuba esok atau kurangkan penerima.`)
      ctx.store.update('hebahan_notis', n.id, { approved_by: actor.profile.id, approved_at: now })
      return startDelivery(ctx, n.id, actor.profile.id, 'notice.send', n.status)
    },
  },

  'notice.retry': {
    access: STAFF,
    write: true,
    run: (raw, ctx) => {
      const actor = requireSend(ctx)
      const n = mustGet(ctx.store, 'hebahan_notis', str(asPayload(raw), 'id', { max: 64 }), 'Notis tidak ditemui.')
      const stale = n.status === 'sending' && ctx.now.getTime() - Date.parse(n.updated_at) > STALE_SENDING_MS
      if (n.status !== 'partial' && n.status !== 'failed' && !stale) throw conflict('Tiada penghantaran gagal untuk dicuba semula.')
      const failed = ctx.store.all('hebahan_penerima').filter((r) => r.notice_id === n.id && r.delivery_status !== 'sent').length
      const quota = ctx.services.mail.remainingQuota()
      if (quota < failed) throw conflict(`Kuota e-mel harian tidak mencukupi (baki ${quota}, diperlukan ${failed}).`)
      return startDelivery(ctx, n.id, actor.profile.id, 'notice.retry', n.status)
    },
  },

  'notice.cancel': {
    access: STAFF,
    write: true,
    run: (raw, ctx) => {
      const a = requireActor(ctx)
      if (!canPrepare(a) && !canSend(a)) throw forbidden()
      const n = mustGet(ctx.store, 'hebahan_notis', str(asPayload(raw), 'id', { max: 64 }), 'Notis tidak ditemui.')
      if (!['draft', 'ready', 'scheduled'].includes(n.status)) throw conflict('Notis yang telah dihantar tidak boleh dibatalkan.')
      const row = ctx.store.update('hebahan_notis', n.id, { status: 'cancelled', updated_at: ctx.now.toISOString() })
      ctx.audit('notice.cancel', 'notice', n.id, { status: n.status }, { status: 'cancelled' })
      return toNoticeView(ctx.store, row)
    },
  },

  'notice.deliveries': {
    access: STAFF,
    write: false,
    run: (raw, ctx): DeliveryRow[] => {
      const a = requireActor(ctx)
      if (!canPrepare(a) && !canSend(a)) throw forbidden()
      const id = str(asPayload(raw), 'id', { max: 64 })
      if (!ctx.store.get('hebahan_notis', id)) throw notFound('Notis tidak ditemui.')
      return ctx.store
        .all('hebahan_penerima')
        .filter((r) => r.notice_id === id)
        .map((r) => ({ id: r.id, name: r.recipient_name, emailMasked: maskEmail(r.email), status: r.delivery_status as DeliveryRow['status'], error: r.error, sentAt: r.sent_at }))
    },
  },
}

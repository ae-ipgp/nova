import type { InboxItem, AnonymiseResult, GalleryItemView, PublicGalleryItem, StatsResult } from '@shared/api-contract'
import { toCsv } from '@shared/csv'
import { badRequest, conflict, notFound } from '../errors'
import type { HandlerContext } from '../context'
import type { Row } from '../store'
import { asPayload, isoDate, oneOf, str } from '../validate'
import { areasOf, hasArea } from '../context'
import { mustGet, requireActor } from './common'
import { canApproveReferences } from './delegation'
import type { Handler } from './types'
import { readFile } from './uploads'

const STAFF = { kind: 'roles', roles: ['secretariat', 'suak'] } as const
const SUAK_ONLY = { kind: 'roles', roles: ['suak'] } as const
const PUBLIC = { kind: 'public' } as const
const MAX_GALLERY = 60
const MAX_GALLERY_IMAGE = 3 * 1024 * 1024

/** A YouTube link or bare id → the 11-character video id, or '' when it is neither. */
export function youtubeId(input: string): string {
  const s = input.trim()
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s
  const m = /^https:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})(?:[?&#/].*)?$/.exec(s)
  return m?.[1] ?? ''
}

const sorted = (rows: Row[]): Row[] => [...rows].sort((a, b) => Number(a.sort) - Number(b.sort) || a.created_at.localeCompare(b.created_at))

function adminView(r: Row): GalleryItemView {
  return { id: r.id, kind: r.kind === 'youtube' ? 'youtube' : 'photo', title: r.title, titleEn: r.title_en, url: r.url, fileName: r.file_name, status: r.status === 'archived' ? 'archived' : 'published', sort: Number(r.sort) || 0 }
}
const allAdmin = (ctx: HandlerContext): GalleryItemView[] => sorted(ctx.store.all('gallery_items')).map(adminView)

const pct = (n: number, d: number): number | null => (d > 0 ? Math.round((n / d) * 1000) / 10 : null)
const monthOf = (iso: string): string => iso.slice(0, 7)

export function computeStats(ctx: HandlerContext): StatsResult {
  const reqs = ctx.store.all('reference_requests').filter((r) => r.status !== 'draft')
  const byStatus: Record<string, number> = {}
  for (const r of reqs) byStatus[r.status] = (byStatus[r.status] ?? 0) + 1
  const decided = reqs.filter((r) => r.status === 'approved' || r.status === 'rejected')
  const approved = decided.filter((r) => r.status === 'approved').length
  const reviewed = decided.filter((r) => r.reviewed_at && r.created_at)
  const hours = reviewed.length ? reviewed.reduce((s, r) => s + Math.max(0, Date.parse(r.reviewed_at) - Date.parse(r.created_at)) / 3600_000, 0) / reviewed.length : null
  const months: string[] = []
  for (let i = 5; i >= 0; i--) {
    const d = new Date(Date.UTC(ctx.now.getUTCFullYear(), ctx.now.getUTCMonth() - i, 1))
    months.push(d.toISOString().slice(0, 7))
  }
  const byMonth = months.map((month) => ({ month, submitted: reqs.filter((r) => monthOf(r.created_at) === month).length, approved: reqs.filter((r) => r.status === 'approved' && monthOf(r.reviewed_at) === month).length }))
  const meetings = ctx.store.all('meetings')
  const records = ctx.store.all('attendance_records').filter((a) => a.status !== 'pending' && a.status !== 'exempted')
  const here = records.filter((a) => a.status === 'present' || a.status === 'late').length
  const rated = reqs.filter((r) => Number(r.feedback_rating) > 0)
  return {
    generatedAt: ctx.now.toISOString(),
    requests: { total: reqs.length, byStatus, approvalRate: pct(approved, decided.length), avgReviewHours: hours === null ? null : Math.round(hours * 10) / 10, byMonth },
    meetings: { total: meetings.length, upcoming: meetings.filter((m) => m.status === 'scheduled' && Date.parse(m.starts_at) > ctx.now.getTime()).length, completed: meetings.filter((m) => m.status === 'completed').length, avgAttendancePercent: pct(here, records.length) },
    announcements: { published: ctx.store.all('announcements').filter((a) => a.status === 'published').length },
    feedback: { count: rated.length, average: rated.length ? Math.round((rated.reduce((s, r) => s + Number(r.feedback_rating), 0) / rated.length) * 10) / 10 : null },
    members: ctx.store.all('jpp_members').filter((m) => m.membership_status !== 'inactive').length,
  }
}

export const extrasHandlers: {
  'gallery.list': Handler<'gallery.list'>
  'gallery.image': Handler<'gallery.image'>
  'gallery.admin': Handler<'gallery.admin'>
  'gallery.save': Handler<'gallery.save'>
  'gallery.move': Handler<'gallery.move'>
  'gallery.delete': Handler<'gallery.delete'>
  'admin.stats': Handler<'admin.stats'>
  'staff.inbox': Handler<'staff.inbox'>
  'admin.year.export': Handler<'admin.year.export'>
  'admin.anonymise': Handler<'admin.anonymise'>
} = {
  // ---- Gallery --------------------------------------------------------------------------------------------
  'gallery.list': {
    access: PUBLIC,
    write: false,
    run: (_p, ctx): PublicGalleryItem[] =>
      sorted(ctx.store.all('gallery_items').filter((g) => g.status !== 'archived')).map((g) => ({ id: g.id, kind: g.kind === 'youtube' ? 'youtube' : 'photo', title: g.title, titleEn: g.title_en, url: g.kind === 'youtube' ? g.url : '', fileName: g.file_name })),
  },
  'gallery.image': {
    access: PUBLIC,
    write: false,
    run: (raw, ctx) => {
      const g = ctx.store.get('gallery_items', str(asPayload(raw), 'id', { max: 64 }))
      if (!g || g.status === 'archived' || g.kind !== 'photo') throw notFound('Gambar tidak ditemui.')
      const f = g.file_id ? ctx.services.files.read(g.file_id) : null
      if (!f) throw notFound('Gambar tidak ditemui.')
      return { name: f.name, mimeType: f.mimeType, base64: f.base64 }
    },
  },
  'gallery.admin': { access: STAFF, write: false, run: (_p, ctx) => allAdmin(ctx) },
  'gallery.save': {
    access: STAFF,
    write: true,
    run: (raw, ctx) => {
      const actor = requireActor(ctx)
      const p = asPayload(raw)
      const kind = oneOf(p, 'kind', ['photo', 'youtube'] as const, 'Jenis')
      const title = str(p, 'title', { max: 120, label: 'Tajuk' })
      const titleEn = str(p, 'titleEn', { max: 120, required: false })
      const status = oneOf(p, 'status', ['published', 'archived'] as const, 'Status')
      const id = typeof p.id === 'string' && p.id ? p.id : ''
      const before = id ? mustGet(ctx.store, 'gallery_items', id, 'Item galeri tidak ditemui.') : null
      const now = ctx.now.toISOString()
      const values: Record<string, string> = { kind, title, title_en: titleEn, status, updated_at: now }
      if (kind === 'youtube') {
        const vid = youtubeId(str(p, 'video', { max: 200, label: 'Pautan YouTube' }))
        if (!vid) throw badRequest('Masukkan pautan YouTube yang sah.')
        values.url = vid
        // Switching a photo item to a video must not leave the old picture behind.
        if (before?.file_id) {
          ctx.services.files.trash(before.file_id)
          values.file_id = ''
          values.file_name = ''
        }
      } else {
        const file = readFile(p, 'file', { images: true, maxBytes: MAX_GALLERY_IMAGE })
        if (!file && !before?.file_id) throw badRequest('Tambah gambar untuk item galeri ini.')
        if (file) {
          if (before?.file_id) ctx.services.files.trash(before.file_id)
          values.file_id = ctx.services.files.save('awam', file.name, file.mimeType, file.base64)
          values.file_name = file.name
        }
        values.url = ''
      }
      if (before) ctx.store.update('gallery_items', id, values)
      else {
        const items = ctx.store.all('gallery_items')
        // Archived (deleted) items no longer count towards the limit.
        if (items.filter((g) => g.status !== 'archived').length >= MAX_GALLERY) throw conflict('Galeri penuh (maksimum 60 item). Padam item lama dahulu.')
        ctx.store.insert('gallery_items', { id: ctx.uuid(), created_at: now, created_by: actor.profile.id, file_id: '', file_name: '', sort: String(items.reduce((m, g) => Math.max(m, Number(g.sort) || 0), 0) + 1), ...values })
      }
      ctx.audit('gallery.save', 'gallery', id || 'new', null, { kind, title, status })
      return allAdmin(ctx)
    },
  },
  'gallery.move': {
    access: STAFF,
    write: true,
    run: (raw, ctx) => {
      const p = asPayload(raw)
      const id = str(p, 'id', { max: 64 })
      const dir = oneOf(p, 'direction', ['up', 'down'] as const, 'Arah')
      const list = sorted(ctx.store.all('gallery_items'))
      const i = list.findIndex((g) => g.id === id)
      if (i < 0) throw notFound('Item galeri tidak ditemui.')
      const j = dir === 'up' ? i - 1 : i + 1
      if (j >= 0 && j < list.length) {
        // Renumber the whole list so ties can never leave two items with the same place.
        const order = list.map((g) => g.id)
        ;[order[i], order[j]] = [order[j]!, order[i]!]
        order.forEach((gid, n) => ctx.store.update('gallery_items', gid, { sort: String(n + 1), updated_at: ctx.now.toISOString() }))
      }
      return allAdmin(ctx)
    },
  },
  'gallery.delete': {
    access: STAFF,
    write: true,
    run: (raw, ctx) => {
      const id = str(asPayload(raw), 'id', { max: 64 })
      const g = mustGet(ctx.store, 'gallery_items', id, 'Item galeri tidak ditemui.')
      if (g.file_id) ctx.services.files.trash(g.file_id)
      ctx.store.update('gallery_items', id, { status: 'archived', file_id: '', title: g.title, updated_at: ctx.now.toISOString() })
      ctx.audit('gallery.delete', 'gallery', id, { title: g.title }, null)
      return allAdmin(ctx)
    },
  },

  // ---- Staff inbox: everything waiting for a decision, in one queue, oldest first ----------------------------------
  // Each kind is shown only to people who may decide it: reference requests and minutes to SUAK, e-OPR to SUAK or the
  // opr.approve area, notices ready to send to SUAK or the hebahan.send area. Nobody but SUAK is shown their own submissions.
  'staff.inbox': {
    access: STAFF,
    write: false,
    run: (_p, ctx): InboxItem[] => {
      const actor = requireActor(ctx)
      const suak = actor.roles.includes('suak')
      const oprOk = suak || areasOf(ctx.store, actor.profile.id).includes('opr.approve')
      const late = (iso: string): boolean => Boolean(iso) && ctx.now.getTime() - Date.parse(iso) > 3 * 864e5
      const out: InboxItem[] = []
      if (canApproveReferences(ctx)) {
        for (const r of ctx.store.all('reference_requests').filter((x) => x.status === 'submitted' && (suak || x.applicant_id !== actor.profile.id))) out.push({ kind: 'request', id: r.id, title: r.subject, subtitle: r.recipient, at: r.created_at, href: '/workspace/e-surat', overdue: late(r.created_at) })
      }
      if (suak) {
        for (const m of ctx.store.all('meeting_minutes').filter((x) => x.approval_status === 'submitted')) {
          const mt = ctx.store.get('meetings', m.meeting_id)
          out.push({ kind: 'minutes', id: m.id, title: mt?.title ?? '', subtitle: mt?.meeting_type ?? '', at: m.updated_at || m.created_at, href: `/workspace/e-mesyuarat/${m.meeting_id}`, overdue: late(m.updated_at || m.created_at) })
        }
      }
      if (oprOk) for (const o of ctx.store.all('opr_reports').filter((x) => x.status === 'submitted' && (suak || x.created_by !== actor.profile.id))) out.push({ kind: 'opr', id: o.id, title: o.title, subtitle: o.program_date, at: o.submitted_at || o.updated_at, href: `/workspace/e-opr/${o.id}`, overdue: late(o.submitted_at || o.updated_at) })
      if (hasArea(actor, 'hebahan.send')) for (const n of ctx.store.all('hebahan_notis').filter((x) => x.status === 'ready')) out.push({ kind: 'notice', id: n.id, title: n.subject, subtitle: n.notice_type, at: n.updated_at, href: `/workspace/hebahan/${n.id}`, overdue: late(n.updated_at) })
      return out.sort((a, b) => a.at.localeCompare(b.at)).slice(0, 100)
    },
  },

  // ---- Statistics and the year-end package ----------------------------------------------------------------
  'admin.stats': { access: STAFF, write: false, run: (_p, ctx) => computeStats(ctx) },

  // Metadata only: no letter text, no recipients, no file bytes. Counts and dates per record, for the year's report.
  'admin.year.export': {
    access: STAFF,
    write: true,
    run: (raw, ctx) => {
      const p = asPayload(raw)
      const year = typeof p.year === 'number' ? Math.trunc(p.year) : 0
      if (year < 2000 || year > 2100) throw badRequest('Tahun tidak sah.')
      const inYear = (iso: string): boolean => iso.startsWith(String(year))
      const reqs = ctx.store.all('reference_requests').filter((r) => r.status !== 'draft' && inYear(r.created_at))
      const register = ctx.store.all('reference_register').filter((r) => inYear(r.issued_at))
      const meetings = ctx.store.all('meetings').filter((m) => inYear(m.starts_at))
      const ids = new Set(meetings.map((m) => m.id))
      const attendance = ctx.store.all('attendance_records').filter((a) => ids.has(a.meeting_id))
      const anns = ctx.store.all('announcements').filter((a) => inYear(a.publish_at || a.created_at))
      const stats = computeStats(ctx)
      const files = [
        { name: 'permohonan.csv', content: toCsv(['id', 'jenis', 'status', 'dihantar', 'diputuskan', 'penilaian'], reqs.map((r) => [r.id, r.letter_type, r.status, r.created_at, r.reviewed_at, r.feedback_rating])) },
        { name: 'daftar-nombor-rujukan.csv', content: toCsv(['nombor', 'dikeluarkan', 'dibatalkan'], register.map((r) => [r.reference_number, r.issued_at, r.voided_at])) },
        { name: 'mesyuarat.csv', content: toCsv(['id', 'jenis', 'tarikh', 'status', 'dijemput', 'hadir_atau_lewat'], meetings.map((m) => [m.id, m.meeting_type, m.starts_at, m.status, ctx.store.all('meeting_invitees').filter((i) => i.meeting_id === m.id).length, attendance.filter((a) => a.meeting_id === m.id && (a.status === 'present' || a.status === 'late')).length])) },
        { name: 'pengumuman.csv', content: toCsv(['id', 'kategori', 'diterbitkan', 'status'], anns.map((a) => [a.id, a.category, a.publish_at || a.created_at, a.status])) },
        { name: 'statistik.json', content: JSON.stringify(stats, null, 2) },
        { name: 'BACA-SAYA.txt', content: `NoVA — pakej akhir tahun ${year} / year-end package ${year}\n\nBM: Metadata sahaja. Tiada teks surat, penerima, nama atau fail disertakan.\nEN: Metadata only. No letter text, recipients, names or files are included.\n` },
      ]
      ctx.audit('year.export', 'system', String(year), null, { year, requests: reqs.length })
      return { name: `nova-akhir-tahun-${year}.zip`, mimeType: 'application/zip', base64: ctx.services.archive.zip(files) }
    },
  },

  // ---- Anonymising old records ----------------------------------------------------------------------------
  // SUAK only. Finished requests older than the cut-off lose their text, uploaded letter and applicant; the register of
  // issued numbers and the counts stay. `dryRun` only counts. The cut-off must be at least one year ago.
  'admin.anonymise': {
    access: SUAK_ONLY,
    write: true,
    run: (raw, ctx): AnonymiseResult => {
      requireActor(ctx)
      const p = asPayload(raw)
      const cutoff = isoDate(p, 'cutoff', 'Tarikh had')
      const dryRun = p.dryRun !== false
      const limit = new Date(ctx.now.getTime() - 365 * 864e5).toISOString().slice(0, 10)
      if (cutoff > limit) throw badRequest('Tarikh had mesti sekurang-kurangnya setahun yang lalu.')
      const old = (iso: string): boolean => Boolean(iso) && iso.slice(0, 10) < cutoff
      const reqs = ctx.store.all('reference_requests').filter((r) => ['approved', 'rejected', 'cancelled'].includes(r.status) && old(r.created_at) && r.applicant_id !== 'anonymised')
      const notices = ctx.store.all('hebahan_notis').filter((n) => n.status === 'sent' && old(n.sent_at))
      const noticeIds = new Set(notices.map((n) => n.id))
      const recipients = ctx.store.all('hebahan_penerima').filter((r) => noticeIds.has(r.notice_id) && (r.email || r.recipient_name))
      const meetingIds = new Set(ctx.store.all('meetings').filter((m) => old(m.starts_at)).map((m) => m.id))
      const reasons = ctx.store.all('attendance_records').filter((a) => meetingIds.has(a.meeting_id) && a.reason_private)
      const result: AnonymiseResult = { cutoff, dryRun, requests: reqs.length, files: reqs.filter((r) => r.attachment_file_id || r.pdf_file_id).length, recipients: recipients.length, reasons: reasons.length }
      if (dryRun) return result
      const now = ctx.now.toISOString()
      for (const r of reqs) {
        if (r.attachment_file_id) ctx.services.files.trash(r.attachment_file_id)
        if (r.pdf_file_id) ctx.services.files.trash(r.pdf_file_id)
        ctx.store.update('reference_requests', r.id, { subject: '[dianonimkan]', recipient: '', purpose: '', fields_json: '{}', attachment_file_id: '', attachment_name: '', pdf_file_id: '', review_note: '', feedback_note: '', applicant_id: 'anonymised', updated_at: now })
      }
      // The same text also lives in the correspondence log and the Arkib copy of the issued letter: remove it there too.
      const regIds = new Map(ctx.store.all('reference_register').map((g) => [g.request_id, g.id]))
      for (const r of reqs) {
        const regId = regIds.get(r.id)
        for (const c of regId ? ctx.store.all('correspondence').filter((x) => x.reference_id === regId) : []) {
          ctx.store.update('correspondence', c.id, { subject: '[dianonimkan]', sender: '', recipient: '', drive_file_id: '', file_name: '', mime_type: '', note: '', updated_at: now })
        }
        for (const d of ctx.store.all('arkib_dokumen').filter((x) => x.source_type === 'reference_request' && x.source_id === r.id)) {
          if (d.public_file_id) ctx.services.files.trash(d.public_file_id)
          ctx.store.update('arkib_dokumen', d.id, { title: '[dianonimkan]', description: '', drive_file_id: '', public_file_id: '', file_name: '', mime_type: '', visibility: 'private', status: 'archived', published_at: '', published_by: '', updated_at: now })
        }
      }
      for (const r of recipients) ctx.store.update('hebahan_penerima', r.id, { email: '', recipient_name: '' })
      for (const a of reasons) ctx.store.update('attendance_records', a.id, { reason_private: '', updated_at: now })
      ctx.audit('data.anonymise', 'system', cutoff, null, { ...result })
      return result
    },
  },
}

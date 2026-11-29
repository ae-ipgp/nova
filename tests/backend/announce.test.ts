import { describe, expect, it } from 'vitest'
import { dispatchAnnouncements } from '../../backend/src/announce'
import { TableStore } from '../../backend/src/store'
import { file, PDF_B64 } from './fakes'
import { Gateway, SUAK } from './harness'

const env = (gw: Gateway) => ({ store: new TableStore(gw.io), services: gw.services, now: gw.clock, uuid: gw.deps.uuid })
const TOKEN = (n: number) => `tok-${'x'.repeat(30)}-${n}`
const memo = () => file('memo.pdf', 'application/pdf', PDF_B64)
const ann = (over: Record<string, unknown> = {}) => ({ title: 'Memo JPP', body: 'Mesyuarat agung pada Jumaat.', category: 'Umum', visibility: 'internal', pinned: false, status: 'published', ...over })

function setup() {
  const gw = Gateway.withSuak()
  const ali = gw.member('ali', ['member'])
  const bob = gw.member('bob', ['member'])
  const sek = gw.member('sek', ['secretariat'])
  return { gw, ali, bob, sek }
}

describe('announcement attachments', () => {
  it('lets staff attach a memo and JPP download it; the Drive id never leaves the gateway', () => {
    const { gw, ali } = setup()
    const a = gw.ok('ann.save', ann({ file: memo() }), SUAK.id)
    expect(a.fileName).toBe('memo.pdf')
    expect(JSON.stringify(gw.ok('ann.list', { scope: 'board' }, ali))).not.toContain('file-')
    expect(gw.ok('ann.file', { id: a.id }, ali).base64).toBe(PDF_B64)
    expect(gw.errorCode('ann.file', { id: a.id })).toBe('UNAUTHENTICATED')
  })

  it('serves the file to the public only for live public announcements', () => {
    const { gw } = setup()
    const internal = gw.ok('ann.save', ann({ file: memo() }), SUAK.id)
    const pub = gw.ok('ann.save', ann({ visibility: 'public', file: memo() }), SUAK.id)
    const draft = gw.ok('ann.save', ann({ visibility: 'public', status: 'draft', file: memo() }), SUAK.id)
    expect(gw.ok('public.announcements', {}).find((x) => x.id === pub.id)?.fileName).toBe('memo.pdf')
    expect(gw.ok('public.announcements.file', { id: pub.id }).name).toBe('memo.pdf')
    expect(gw.errorCode('public.announcements.file', { id: internal.id })).toBe('NOT_FOUND')
    expect(gw.errorCode('public.announcements.file', { id: draft.id })).toBe('NOT_FOUND')
    expect(JSON.stringify(gw.ok('public.announcements', {}))).not.toContain('file_id')
  })

  it('replaces and removes the attachment, trashing the old file, and rejects disguised files', () => {
    const { gw } = setup()
    const a = gw.ok('ann.save', ann({ file: memo() }), SUAK.id)
    const first = gw.rows('announcements')[0]!.file_id
    gw.ok('ann.save', ann({ id: a.id, file: file('b.pdf', 'application/pdf', PDF_B64) }), SUAK.id)
    expect(gw.services.trashed.has(first)).toBe(true)
    expect(gw.ok('ann.save', ann({ id: a.id, removeFile: true }), SUAK.id).fileName).toBe('')
    expect(gw.errorCode('ann.save', ann({ file: file('x.pdf', 'application/pdf', btoa('not a pdf')) }), SUAK.id)).toBe('BAD_REQUEST')
  })
})

describe('automatic notification of every JPP member', () => {
  it('e-mails every active JPP member once, when the announcement goes live', () => {
    const { gw } = setup()
    gw.ok('ann.save', ann(), SUAK.id)
    expect(gw.services.dispatchRequested).toBe(1)
    expect(dispatchAnnouncements(env(gw))).toBe(4) // SUAK, ali, bob, sek
    const to = gw.services.system.map((m) => m.to).sort()
    expect(to).toEqual(['ali@moe-dl.edu.my', 'bob@moe-dl.edu.my', 'sek@moe-dl.edu.my', 'suak@moe-dl.edu.my'])
    expect(gw.services.system[0]!.subject).toBe('Pengumuman: Memo JPP')
    expect(dispatchAnnouncements(env(gw))).toBe(0) // never twice
  })

  it('does nothing for drafts, notify=false, system administrators or people who switched it off; waits for scheduled ones', () => {
    const { gw, ali } = setup()
    gw.member('sys', ['system_admin'])
    gw.ok('ann.save', ann({ status: 'draft' }), SUAK.id)
    gw.ok('ann.save', ann({ notify: false }), SUAK.id)
    expect(dispatchAnnouncements(env(gw))).toBe(0)
    gw.ok('me.prefs.set', { notifyOff: ['announcement'] }, ali)
    gw.ok('ann.save', ann({ title: 'Terjadual', publishAt: '2026-11-20T09:00:00+08:00' }), SUAK.id)
    expect(dispatchAnnouncements(env(gw))).toBe(0)
    gw.clock = new Date('2026-11-21T09:00:00.000Z')
    gw.services.system.length = 0
    expect(dispatchAnnouncements(env(gw))).toBe(3) // SUAK, bob, sek — not ali (opted out), not the system administrator
    expect(gw.services.system.map((m) => m.to)).not.toContain('ali@moe-dl.edu.my')
  })

  it('publishing a draft later notifies then', () => {
    const { gw } = setup()
    const d = gw.ok('ann.save', ann({ status: 'draft' }), SUAK.id)
    expect(gw.services.dispatchRequested).toBe(0)
    gw.ok('ann.save', ann({ id: d.id, status: 'published' }), SUAK.id)
    expect(gw.services.dispatchRequested).toBe(1)
    expect(dispatchAnnouncements(env(gw))).toBe(4)
  })
})

describe('device notifications', () => {
  it('registers devices per person, keeps at most ten, and unregisters', () => {
    const { gw, ali } = setup()
    expect(gw.ok('me.push.status', {}, ali)).toEqual({ configured: true, devices: 0 })
    for (let i = 0; i < 12; i++) gw.ok('me.push.register', { token: TOKEN(i), label: 'Telefon' }, ali)
    expect(gw.ok('me.push.status', {}, ali).devices).toBe(10)
    expect(gw.ok('me.push.unregister', { token: TOKEN(11) }, ali).devices).toBe(9)
    expect(gw.errorCode('me.push.register', { token: 'pendek' }, ali)).toBe('BAD_REQUEST')
    expect(gw.errorCode('me.push.status', {})).toBe('UNAUTHENTICATED')
  })

  it('pushes a new announcement to JPP devices and forgets tokens the push service rejects', () => {
    const { gw, ali, bob } = setup()
    gw.ok('me.push.register', { token: TOKEN(1) }, ali)
    gw.ok('me.push.register', { token: TOKEN(2) }, bob)
    gw.services.invalidTokens.add(TOKEN(2))
    gw.ok('ann.save', ann({ title: 'Kenyataan Media' }), SUAK.id)
    dispatchAnnouncements(env(gw))
    const p = gw.services.pushed[0]!
    expect(p.tokens.sort()).toEqual([TOKEN(1), TOKEN(2)])
    expect(p.message).toMatchObject({ title: 'Kenyataan Media', url: '/workspace/papan-notis' })
    expect(gw.ok('me.push.status', {}, bob).devices).toBe(0)
    expect(gw.ok('me.push.status', {}, ali).devices).toBe(1)
  })

  it('does not push to people who switched announcements off, nor when Firebase is not configured', () => {
    const { gw, ali } = setup()
    gw.ok('me.push.register', { token: TOKEN(1) }, ali)
    gw.ok('me.prefs.set', { notifyOff: ['announcement'] }, ali)
    gw.ok('ann.save', ann(), SUAK.id)
    dispatchAnnouncements(env(gw))
    expect(gw.services.pushed).toHaveLength(0)
    gw.ok('me.prefs.set', { notifyOff: [] }, ali)
    gw.services.pushConfigured = false
    gw.ok('ann.save', ann({ title: 'Lagi' }), SUAK.id)
    dispatchAnnouncements(env(gw))
    expect(gw.services.pushed).toHaveLength(0)
    expect(gw.ok('me.push.status', {}, ali).configured).toBe(false)
  })

  it('lets SUAK and the secretariat send a manual notification, and nobody else', () => {
    const { gw, ali, sek } = setup()
    gw.ok('me.push.register', { token: TOKEN(1) }, ali)
    expect(gw.errorCode('admin.push.send', { title: 'T', body: 'B' }, ali)).toBe('FORBIDDEN')
    expect(gw.ok('admin.push.send', { title: 'Mesyuarat esok', body: 'Jangan lupa hadir', url: '/pengumuman' }, sek)).toEqual({ recipients: 1, sent: 1 })
    expect(gw.errorCode('admin.push.send', { title: 'T', body: 'B', url: 'https://evil.example' }, sek)).toBe('BAD_REQUEST')
    expect(gw.errorCode('admin.push.send', { title: '', body: 'B' }, sek)).toBe('BAD_REQUEST')
    gw.services.pushConfigured = false
    expect(gw.errorCode('admin.push.send', { title: 'T', body: 'B' }, sek)).toBe('BAD_REQUEST')
    expect(gw.rows('audit_logs').some((a) => a.action === 'push.send')).toBe(true)
  })

  it('never exposes device tokens through any read', () => {
    const { gw, ali } = setup()
    gw.ok('me.push.register', { token: TOKEN(1) }, ali)
    expect(JSON.stringify([gw.ok('me.push.status', {}, ali), gw.ok('auth.me', {}, ali), gw.ok('site.config', {})])).not.toContain('tok-')
  })
})

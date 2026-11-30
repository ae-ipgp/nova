import { describe, expect, it } from 'vitest'
import { Gateway, SUAK } from './harness'

const ann = (over: Record<string, unknown> = {}) => ({ title: 'Memo JPP', body: 'Mesyuarat agung pada Jumaat.', category: 'Umum', visibility: 'internal', pinned: false, status: 'published', ...over })

describe('announcement read receipts', () => {
  it('counts each member once and shows SUAK who has and has not seen it', () => {
    const gw = Gateway.withSuak()
    const ali = gw.member('ali', ['member'])
    gw.member('bob', ['member'])
    const a = gw.ok('ann.save', ann(), SUAK.id)
    // members sign in once (activates the account), then open the memo
    gw.ok('auth.me', {}, ali)
    expect(gw.ok('ann.read', { id: a.id }, ali)).toEqual({ counted: true })
    expect(gw.ok('ann.read', { id: a.id }, ali)).toEqual({ counted: true })
    expect(gw.rows('announcement_reads')).toHaveLength(1)
    const r = gw.ok('ann.reads', { id: a.id }, SUAK.id)
    expect(r.count).toBe(1)
    expect(r.readers[0]!.name).toBe('Nama ali')
    expect(r.total).toBeGreaterThanOrEqual(2)
  })

  it('is hidden from ordinary members and ignores drafts', () => {
    const gw = Gateway.withSuak()
    const ali = gw.member('ali', ['member'])
    gw.ok('auth.me', {}, ali)
    const a = gw.ok('ann.save', ann(), SUAK.id)
    const draft = gw.ok('ann.save', ann({ status: 'draft' }), SUAK.id)
    expect(gw.errorCode('ann.reads', { id: a.id }, ali)).toBe('FORBIDDEN')
    expect(gw.ok('ann.read', { id: draft.id }, ali)).toEqual({ counted: false })
    expect(gw.errorCode('ann.read', { id: a.id })).toBe('UNAUTHENTICATED')
  })
})

describe('minutes verification (QR code)', () => {
  it('confirms approved minutes exist without revealing the title or content', () => {
    const gw = Gateway.withSuak()
    const m = gw.ok('mtg.save', { title: 'Mesyuarat rahsia', meetingType: 'Mesyuarat AMT', startsAt: '2026-12-10T02:00:00.000Z', endsAt: '2026-12-10T04:00:00.000Z', location: 'Bilik JPP' }, SUAK.id)
    const id = m.meeting.id
    expect(gw.ok('public.verify.minutes', { id })).toEqual({ found: false })
    gw.ok('mtg.minutes.save', { meetingId: id, content: 'Kandungan sulit', submit: true }, SUAK.id)
    expect(gw.ok('public.verify.minutes', { id })).toEqual({ found: false })
    gw.ok('mtg.minutes.approve', { meetingId: id }, SUAK.id)
    const r = gw.ok('public.verify.minutes', { id })
    expect(r).toMatchObject({ found: true, meetingType: 'Mesyuarat AMT', meetingDate: '2026-12-10' })
    expect(JSON.stringify(r)).not.toMatch(/rahsia|sulit/)
    expect(gw.ok('public.verify.minutes', { id: 'tidak-wujud' })).toEqual({ found: false })
  })
})

describe('session handover', () => {
  it('archives the old session, activates the new one and rolls series and members over in one step', () => {
    const gw = Gateway.withSuak()
    gw.ok('admin.series.save', { prefix: 'JPP', pattern: 'JPP/{YY}/{CAT}/{FILE} JLD. {VOL} ({SEQ})', year: 2026, nextSequence: 65, padding: 0, active: true, categoryCode: '100', categoryName: 'Am', fileNo: '2', volume: '4' }, SUAK.id)
    const ali = gw.member('ali', ['member'], { position: 'Bendahari', bureau: 'Sekretariat' })
    gw.ok('auth.me', {}, ali)
    const r = gw.ok('admin.sessions.handover', { name: 'Legasi Ke-73 · Sesi 2027/2028', startDate: '2027-03-01', endDate: '2028-02-28', members: 'people', rollSeries: true }, SUAK.id)
    expect(r.seriesRolled).toBe(1)
    expect(r.membersCarried).toBeGreaterThanOrEqual(1)
    const sessions = gw.rows('jpp_sessions')
    expect(sessions.filter((s) => s.status === 'active').map((s) => s.name)).toEqual(['Legasi Ke-73 · Sesi 2027/2028'])
    expect(sessions.filter((s) => s.status === 'archived')).toHaveLength(1)
    const next = gw.rows('reference_series').find((s) => s.year === '2027')!
    expect(next).toMatchObject({ next_sequence: '1', category_code: '100', file_no: '2', volume: '4', active: 'true' })
    // names only: positions are left blank for SUAK
    const carried = gw.rows('jpp_members').filter((m) => m.session_id === r.session.id)
    expect(carried.length).toBeGreaterThanOrEqual(1)
    expect(carried.every((m) => m.position === '')).toBe(true)
    // old numbers and the old session's series are untouched
    expect(gw.rows('reference_series').find((s) => s.year === '2026')).toMatchObject({ next_sequence: '65' })
    expect(gw.rows('audit_logs').some((a) => a.action === 'session.handover')).toBe(true)
  })

  it('is SUAK only and refuses a duplicate session name', () => {
    const gw = Gateway.withSuak()
    const ali = gw.member('ali', ['member'])
    gw.ok('auth.me', {}, ali)
    const body = { name: 'Sesi X', startDate: '2027-03-01', endDate: '2028-02-28', members: 'none', rollSeries: false }
    expect(gw.errorCode('admin.sessions.handover', body, ali)).toBe('FORBIDDEN')
    gw.ok('admin.sessions.handover', body, SUAK.id)
    expect(gw.errorCode('admin.sessions.handover', body, SUAK.id)).toBe('CONFLICT')
  })
})

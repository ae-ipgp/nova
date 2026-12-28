import { describe, expect, it } from 'vitest'
import { file, PNG_B64 } from './fakes'
import { Gateway, SUAK } from './harness'

const series = { prefix: 'JPP', pattern: 'JPP/{YY}/{CAT}/{FILE} JLD. {VOL} ({SEQ})', year: 2026, nextSequence: 65, padding: 0, active: true, categoryCode: '100', categoryName: 'Am', fileNo: '2', volume: '4' }
const pdf = file('s.pdf', 'application/pdf', btoa('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n'))
const req = (subject: string, submit: boolean) => ({ letterType: '100', subject, recipient: 'P', purpose: 'T', letterDate: '2026-11-16', letterFile: pdf, submit })

describe("an applicant's unsent draft stays theirs", () => {
  it('staff cannot list, open, download or search another person\'s draft, but see it once submitted', () => {
    const gw = Gateway.withSuak()
    gw.ok('admin.series.save', series, SUAK.id)
    const ali = gw.member('ali', ['member'])
    const sec = gw.member('sek', ['secretariat'])
    const draft = gw.ok('ref.request.save', req('Draf Rahsia Alpha', false), ali)
    expect(gw.ok('ref.request.list', { scope: 'all' }, sec)).toHaveLength(0)
    expect(gw.errorCode('ref.request.get', { id: draft.id }, sec)).toBe('NOT_FOUND')
    expect(gw.errorCode('ref.request.file', { id: draft.id }, sec)).toBe('NOT_FOUND')
    expect(gw.ok('search.global', { q: 'alpha' }, sec)).toEqual([])
    expect(gw.ok('search.global', { q: 'alpha' }, ali)).toHaveLength(1)
    expect(gw.ok('ref.request.list', { scope: 'all' }, SUAK.id)).toHaveLength(0)
    gw.ok('ref.request.save', { ...req('Draf Rahsia Alpha', true), id: draft.id }, ali)
    expect(gw.ok('ref.request.list', { scope: 'all' }, sec)).toHaveLength(1)
    expect(gw.ok('search.global', { q: 'alpha' }, sec)).toHaveLength(1)
  })
})

describe('search input', () => {
  it('needs at least two real characters, not just spaces', () => {
    const gw = Gateway.withSuak()
    expect(gw.errorCode('search.global', { q: 'a ' }, SUAK.id)).toBe('BAD_REQUEST')
    expect(gw.errorCode('public.search', { q: ' a' })).toBe('BAD_REQUEST')
    expect(gw.errorCode('public.search', { q: 'ab' })).toBeNull()
  })
})

describe('page content', () => {
  it('turning a photo spot into a text spot removes the old photo', () => {
    const gw = Gateway.withSuak()
    gw.ok('admin.content.set', { id: 'home.photo', kind: 'image', file: file('a.png', 'image/png', PNG_B64) }, SUAK.id)
    expect(gw.ok('public.content.file', { id: 'home.photo' })).not.toBeNull()
    gw.ok('admin.content.set', { id: 'home.photo', kind: 'text', ms: 'Teks' }, SUAK.id)
    expect(gw.ok('public.content.file', { id: 'home.photo' })).toBeNull()
  })
})

describe('settings validation', () => {
  it('app_url must be https and the Firebase config must be a JSON object', () => {
    const gw = Gateway.withSuak()
    expect(gw.errorCode('admin.settings.set', { values: { app_url: 'javascript:alert(1)' } }, SUAK.id)).toBe('BAD_REQUEST')
    expect(gw.errorCode('admin.settings.set', { values: { app_url: 'http://nova.example' } }, SUAK.id)).toBe('BAD_REQUEST')
    expect(gw.errorCode('admin.settings.set', { values: { app_url: 'https://nova.example' } }, SUAK.id)).toBeNull()
    expect(gw.errorCode('admin.settings.set', { values: { push_firebase_config: 'bukan json' } }, SUAK.id)).toBe('BAD_REQUEST')
    expect(gw.errorCode('admin.settings.set', { values: { push_firebase_config: '[1]' } }, SUAK.id)).toBe('BAD_REQUEST')
    expect(gw.errorCode('admin.settings.set', { values: { push_firebase_config: '{"apiKey":"x"}' } }, SUAK.id)).toBeNull()
  })
})

describe('people who lost access', () => {
  it('a deactivated member disappears from the public leaders list and from new meeting invitations', () => {
    const gw = Gateway.withSuak()
    const ali = gw.member('ali', ['member'], { position: 'Pengerusi Biro', bureau: 'Akademik' })
    gw.ok('auth.me', {}, ali)
    const pid = gw.rows('profiles').find((p) => p.email === 'ali@moe-dl.edu.my')!.id
    gw.ok('admin.users.setMembership', { profileId: pid, position: 'Pengerusi Biro', bureau: 'Akademik', publicListing: true }, SUAK.id)
    expect(gw.ok('public.leaders', {}).leaders.map((l) => l.name)).toContain('Nama ali')
    expect(gw.ok('mtg.members', {}, SUAK.id).map((m) => m.name)).toContain('Nama ali')
    gw.ok('admin.users.setStatus', { profileId: pid, status: 'deactivated' }, SUAK.id)
    expect(gw.ok('public.leaders', {}).leaders.map((l) => l.name)).not.toContain('Nama ali')
    expect(gw.ok('mtg.members', {}, SUAK.id).map((m) => m.name)).not.toContain('Nama ali')
  })
})

describe('season windows', () => {
  it('accepts real dates in order and refuses others', () => {
    const gw = Gateway.withSuak()
    expect(gw.errorCode('admin.settings.set', { values: { season_raya_start: '10/03/2027' } }, SUAK.id)).toBe('BAD_REQUEST')
    expect(gw.errorCode('admin.settings.set', { values: { season_raya_start: '2027-03-10', season_raya_end: '2027-03-01' } }, SUAK.id)).toBe('BAD_REQUEST')
    expect(gw.errorCode('admin.settings.set', { values: { season_raya_start: '2027-03-10', season_raya_end: '2027-03-12' } }, SUAK.id)).toBeNull()
  })
})

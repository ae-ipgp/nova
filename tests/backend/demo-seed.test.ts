import { describe, expect, it } from 'vitest'
import { seedLaunchDemo } from '../../backend/src/demo-seed'
import { TableStore } from '../../backend/src/store'
import { Gateway, SUAK } from './harness'

describe('launch demo content', () => {
  it('fills every page with labelled DEMO records, sends nothing and is safe to run twice', () => {
    const gw = Gateway.withSuak()
    const store = () => new TableStore(gw.io)
    const input = { now: gw.deps.now(), uuid: gw.deps.uuid }
    const r = seedLaunchDemo(store(), gw.services, input)
    expect(r).toMatchObject({ skipped: false, members: 8, announcements: 4, templates: 2, archive: 3, meetings: 2, notices: 2, opr: 1 })
    // nothing was e-mailed or pushed, and no reference number was issued
    expect(gw.services.sent).toHaveLength(0)
    expect(store().all('reference_register')).toHaveLength(0)
    expect(store().all('announcements').every((a) => a.notify === 'false' && a.notified_at)).toBe(true)
    // every demo account is suspended and every title is labelled
    expect(store().all('profiles').filter((p) => p.full_name.includes('(DEMO)')).every((p) => p.account_status === 'suspended')).toBe(true)
    expect(store().all('announcements').every((a) => a.title.includes('(DEMO)'))).toBe(true)
    // the second run does nothing
    expect(seedLaunchDemo(store(), gw.services, input).skipped).toBe(true)
    expect(store().all('announcements')).toHaveLength(4)
  })

  it('shows up on the public pages and in the workspace', () => {
    const gw = Gateway.withSuak()
    seedLaunchDemo(new TableStore(gw.io), gw.services, { now: gw.deps.now(), uuid: gw.deps.uuid })
    expect(gw.ok('public.announcements', {}).length).toBe(3)
    expect(gw.ok('public.templates', {}).length).toBe(2)
    expect(gw.ok('public.archive', {}).length).toBe(2)
    expect(gw.ok('public.leaders', {}).leaders.length).toBe(8)
  })

  it('every workspace module opens with content for SUAK', () => {
    const gw = Gateway.withSuak()
    seedLaunchDemo(new TableStore(gw.io), gw.services, { now: gw.deps.now(), uuid: gw.deps.uuid })
    const tok = 'u-suak'
    expect(gw.ok('mtg.list', {}, tok).length).toBe(2)
    expect(gw.ok('notice.list', {}, tok).length).toBe(2)
    expect(gw.ok('tpl.list', {}, tok).length).toBe(2)
    expect(gw.ok('opr.list', { scope: 'all' }, tok).length).toBe(1)
    expect(gw.ok('arc.list', {}, tok).length).toBe(3)
    expect(gw.ok('ann.list', { scope: 'manage' }, tok).length).toBe(4)
    expect(gw.ok('corr.list', {}, tok).length).toBe(2)
    expect(gw.ok('admin.series.list', {}, tok)[0]).toMatchObject({ categoryCode: '100', fileNo: '2', nextSequence: 65 })
    expect(gw.ok('mtg.summary', {}, tok).length).toBeGreaterThan(0)
    const dash = gw.ok('dashboard.summary', {}, tok)
    expect(dash.board.length).toBeGreaterThan(0)
    expect(dash.nextMeeting).toBeTruthy()
  })
})

describe('demo correspondence', () => {
  it('stores directions the app understands (in / out)', () => {
    const gw = Gateway.withSuak()
    seedLaunchDemo(new TableStore(gw.io), gw.services, { now: gw.deps.now(), uuid: gw.deps.uuid })
    expect(gw.ok('corr.list', { direction: 'in' }, SUAK.id).length).toBe(1)
  })
})

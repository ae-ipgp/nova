import { describe, expect, it } from 'vitest'
import { seedLaunchDemo } from '../../backend/src/demo-seed'
import { sendWeeklyDigest } from '../../backend/src/digest'
import { TableStore } from '../../backend/src/store'
import { Gateway, SUAK } from './harness'

const env = (gw: Gateway) => ({ store: new TableStore(gw.io), services: gw.services, now: gw.clock, uuid: gw.deps.uuid })

describe('weekly digest', () => {
  it('e-mails one summary to a member with open actions or coming meetings and skips everyone else', () => {
    const gw = Gateway.withSuak()
    const ali = gw.member('ali', ['member'])
    gw.member('bob', ['member'])
    gw.ok('auth.me', {}, ali)
    const aliProfile = gw.rows('profiles').find((p) => p.email === 'ali@moe-dl.edu.my')!
    const m = gw.ok('mtg.save', { title: 'Mesyuarat AMT', meetingType: 'Mesyuarat AMT', startsAt: '2026-11-20T02:00:00.000Z', endsAt: '2026-11-20T04:00:00.000Z', location: 'Bilik JPP' }, SUAK.id)
    gw.ok('mtg.action.save', { meetingId: m.meeting.id, description: 'Sediakan laporan', ownerId: aliProfile.id, dueDate: '2026-11-18', status: 'open' }, SUAK.id)
    const before = gw.services.system.length
    const n = sendWeeklyDigest(env(gw))
    expect(n).toBeGreaterThanOrEqual(1)
    const mails = gw.services.system.slice(before)
    const toAli = mails.filter((x) => x.to === 'ali@moe-dl.edu.my')
    expect(toAli).toHaveLength(1)
    expect(toAli[0]!.text).toContain('Sediakan laporan')
    expect(mails.some((x) => x.to === 'bob@moe-dl.edu.my')).toBe(false)
  })

  it('honours the personal opt-out and the demo accounts never get mail', () => {
    const gw = Gateway.withSuak()
    const ali = gw.member('ali', ['member'])
    gw.ok('auth.me', {}, ali)
    gw.ok('me.prefs.set', { notifyOff: ['weekly_digest'] }, ali)
    const aliProfile = gw.rows('profiles').find((p) => p.email === 'ali@moe-dl.edu.my')!
    const m = gw.ok('mtg.save', { title: 'Mesyuarat AMT', meetingType: 'Mesyuarat AMT', startsAt: '2026-11-20T02:00:00.000Z', endsAt: '2026-11-20T04:00:00.000Z', location: 'Bilik JPP' }, SUAK.id)
    gw.ok('mtg.action.save', { meetingId: m.meeting.id, description: 'Tugas', ownerId: aliProfile.id, dueDate: '2026-11-25', status: 'open' }, SUAK.id)
    seedLaunchDemo(new TableStore(gw.io), gw.services, { now: gw.clock, uuid: gw.deps.uuid })
    const before = gw.services.system.length
    sendWeeklyDigest(env(gw))
    const mails = gw.services.system.slice(before)
    expect(mails.some((x) => x.to === 'ali@moe-dl.edu.my')).toBe(false)
    expect(mails.some((x) => x.to.startsWith('contoh-demo'))).toBe(false)
  })
})

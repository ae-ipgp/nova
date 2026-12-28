import { beforeEach, describe, expect, it } from 'vitest'
import { markWeekly, progress, STREAK_BADGES, visitToday, WEEKLY_BONUS, WEEKLY_XP, weekKey, weeklyChallenges, bestStreak } from '@/lib/quests'

describe('Acara Mingguan', () => {
  beforeEach(() => localStorage.clear())

  it('computes ISO weeks, including the year boundary', () => {
    expect(weekKey(new Date('2026-12-28T00:00:00Z'))).toBe('2026-W53')
    expect(weekKey(new Date('2027-01-03T00:00:00Z'))).toBe('2026-W53')
    expect(weekKey(new Date('2027-01-04T00:00:00Z'))).toBe('2027-W01')
    expect(weekKey(new Date('2026-01-01T00:00:00Z'))).toBe('2026-W01')
  })

  it('picks three distinct challenges per week, the same every time', () => {
    for (let w = 1; w <= 53; w++) {
      const c = weeklyChallenges(`2026-W${String(w).padStart(2, '0')}`)
      expect(new Set(c).size).toBe(3)
      expect(weeklyChallenges(`2026-W${String(w).padStart(2, '0')}`)).toEqual(c)
    }
  })

  it('pays XP once per challenge and the bonus once when all three are done', () => {
    const now = new Date('2026-12-28T10:00:00Z')
    const c = weeklyChallenges(weekKey(now))
    markWeekly('not-a-quest', now)
    markWeekly(c[0]!, now)
    markWeekly(c[0]!, now)
    expect(JSON.parse(localStorage.getItem('nova.weekly')!).total).toBe(WEEKLY_XP)
    markWeekly(c[1]!, now)
    markWeekly(c[2]!, now)
    markWeekly(c[2]!, now)
    expect(JSON.parse(localStorage.getItem('nova.weekly')!).total).toBe(WEEKLY_XP * 3 + WEEKLY_BONUS)
  })

  it('starts fresh in a new week but keeps earned XP', () => {
    const w1 = new Date('2026-12-28T10:00:00Z')
    const w2 = new Date('2027-01-04T10:00:00Z')
    markWeekly(weeklyChallenges(weekKey(w1))[0]!, w1)
    markWeekly(weeklyChallenges(weekKey(w2))[0]!, w2)
    const s = JSON.parse(localStorage.getItem('nova.weekly')!)
    expect(s.week).toBe('2027-W01')
    expect(s.done).toHaveLength(1)
    expect(s.total).toBe(WEEKLY_XP * 2)
  })

  it('adds weekly XP to the level and records the best streak', () => {
    expect(progress([], 45).level).toBe(2)
    visitToday(new Date('2026-12-26T08:00:00Z'))
    visitToday(new Date('2026-12-27T08:00:00Z'))
    visitToday(new Date('2026-12-28T08:00:00Z'))
    expect(bestStreak()).toBeGreaterThanOrEqual(STREAK_BADGES[0])
  })
})

import { monthBadges, monthKey, monthlyDone, monthlyXp, MONTHLY_BONUS, MONTHLY_GOALS, MONTHLY_XP } from '@/lib/quests'
describe('Cabaran Bulanan', () => {
  beforeEach(() => localStorage.clear())
  it('keys by calendar month and pays goals and bonus from state only', () => {
    expect(monthKey(new Date('2026-12-28T00:00:00Z'))).toBe('2026-12')
    const days = Array.from({ length: MONTHLY_GOALS.days }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`)
    const m = { month: '2026-12', days, weekly: 0, paid: false }
    expect(monthlyDone(m)).toEqual({ days: true, weekly: false, all: false })
    expect(monthlyXp(m)).toBe(MONTHLY_XP)
    expect(monthlyXp({ ...m, weekly: MONTHLY_GOALS.weekly })).toBe(MONTHLY_XP * 2 + MONTHLY_BONUS)
  })
  it('counts distinct visit days and weekly challenges, and awards the badge once', () => {
    for (let d = 1; d <= MONTHLY_GOALS.days; d++) visitToday(new Date(`2026-12-${String(d).padStart(2, '0')}T08:00:00Z`))
    visitToday(new Date('2026-12-10T09:00:00Z'))
    expect(monthBadges()).toEqual([])
    const first = weeklyChallenges(weekKey(new Date('2026-12-10T00:00:00Z')))
    for (const c of first) markWeekly(c, new Date('2026-12-10T10:00:00Z'))
    for (const c of weeklyChallenges(weekKey(new Date('2026-12-17T00:00:00Z')))) markWeekly(c, new Date('2026-12-17T10:00:00Z'))
    expect(monthBadges()).toEqual(['2026-12'])
  })
})

import { useSyncExternalStore } from 'react'

/**
 * "Misi NoVA": a small game layer that teaches the app. Everything lives on this device (nothing is sent anywhere) and no
 * number is invented: XP only counts missions the person really did. Server-backed missions (a request sent, approved,
 * rated) are completed by the Misi page from the person's own request list.
 */
export interface Quest {
  id: string
  title: string
  text: string
  xp: number
  /** Done on this device by doing it (markQuest), or derived from the person's own requests on the Misi page. */
  source: 'device' | 'requests'
}

export const QUESTS: readonly Quest[] = [
  { id: 'tour', title: 'Ikut lawatan pengenalan', text: 'Habiskan lawatan 4 langkah.', xp: 10, source: 'device' },
  { id: 'theme', title: 'Pilih tema anda', text: 'Tukar tema melalui ikon palet.', xp: 10, source: 'device' },
  { id: 'search', title: 'Cari apa-apa', text: 'Buka carian dengan Ctrl+K atau /.', xp: 10, source: 'device' },
  { id: 'nuri', title: 'Sapa Nuri', text: 'Buka pembantu Nuri dan baca satu jawapan.', xp: 10, source: 'device' },
  { id: 'arrange', title: 'Susun ikon', text: 'Susun ikon Ruang Kerja ikut keutamaan anda.', xp: 15, source: 'device' },
  { id: 'news', title: 'Baca yang baharu', text: 'Buka "Apa yang baharu".', xp: 10, source: 'device' },
  { id: 'submit', title: 'Hantar permohonan', text: 'Hantar satu permohonan nombor rujukan.', xp: 30, source: 'requests' },
  { id: 'approved', title: 'Nombor diluluskan', text: 'Dapatkan satu nombor rujukan yang diluluskan.', xp: 30, source: 'requests' },
  { id: 'rate', title: 'Beri penilaian', text: 'Nilai satu perkhidmatan yang telah selesai.', xp: 20, source: 'requests' },
]

export const LEVELS = ['Pelajar Baru', 'Penjejak Surat', 'Pencop Mahir', 'Pengarah Urusan', 'Wira NoVA'] as const
export const XP_PER_LEVEL = 40

/** The game layer (Misi, XP, weekly/monthly challenges, badges) is a SUAK setting (`game_features`), off by default. Set from the site config. */
let gameEnabled = false
export const setGameEnabled = (on: boolean): void => {
  gameEnabled = on
}
export const isGameEnabled = (): boolean => gameEnabled

const KEY = 'nova.quests'
const STREAK = 'nova.streak'
const EVENT = 'nova:quest'
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
const subscribe = (l: () => void) => (listeners.add(l), () => listeners.delete(l))

function read(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}
let cache = read()
const snapshot = () => cache

/** Marks a mission done once; announces it so a toast can say so. Safe to call repeatedly. */
export function markQuest(id: string): void {
  if (!QUESTS.some((q) => q.id === id)) return
  markWeekly(id)
  if (cache.includes(id)) return
  cache = [...cache, id]
  try {
    localStorage.setItem(KEY, JSON.stringify(cache))
  } catch {
    /* progress lasts for this visit only */
  }
  emit()
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(EVENT, { detail: id }))
}

export const onQuestDone = (fn: (q: Quest) => void): (() => void) => {
  const h = (e: Event) => {
    const q = QUESTS.find((x) => x.id === (e as CustomEvent<string>).detail)
    if (q) fn(q)
  }
  window.addEventListener(EVENT, h)
  return () => window.removeEventListener(EVENT, h)
}

export const useDoneQuests = (): string[] => useSyncExternalStore(subscribe, snapshot, () => [])

/* ── Acara Mingguan: three repeat challenges per ISO week, chosen by the week number (no randomness, no server). ── */
export const WEEKLY_POOL = ['search', 'theme', 'nuri', 'news', 'arrange'] as const
export const WEEKLY_XP = 5
export const WEEKLY_BONUS = 10
const WEEKLY = 'nova.weekly'

/** ISO-8601 week key, e.g. 2026-W53. Pure. */
export function weekKey(d: Date): string {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
  const day = t.getUTCDay() || 7
  t.setUTCDate(t.getUTCDate() + 4 - day)
  const y = t.getUTCFullYear()
  const week = Math.ceil(((t.getTime() - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7)
  return `${y}-W${String(week).padStart(2, '0')}`
}

/** The three challenges of a week: a rotating window over the pool. Pure. */
export function weeklyChallenges(week: string): string[] {
  const n = Number(week.slice(-2)) || 0
  return [0, 1, 2].map((i) => WEEKLY_POOL[(n * 2 + i) % WEEKLY_POOL.length]!)
}

interface WeeklyState { week: string; done: string[]; paid: boolean; total: number }
function readWeekly(now = new Date()): WeeklyState {
  const week = weekKey(now)
  try {
    const v = JSON.parse(localStorage.getItem(WEEKLY) ?? 'null') as Partial<WeeklyState> | null
    const total = typeof v?.total === 'number' && v.total >= 0 ? v.total : 0
    if (v && v.week === week && Array.isArray(v.done)) return { week, done: v.done.filter((x): x is string => typeof x === 'string'), paid: v.paid === true, total }
    return { week, done: [], paid: false, total }
  } catch {
    return { week, done: [], paid: false, total: 0 }
  }
}
let weekly = readWeekly()
const weeklySnapshot = () => weekly

/** Counts a repeat action towards this week's challenges (only if it is one of them). Safe to call repeatedly. */
export function markWeekly(id: string, now = new Date()): void {
  weekly = readWeekly(now)
  if (!weeklyChallenges(weekly.week).includes(id) || weekly.done.includes(id)) return
  weekly = { ...weekly, done: [...weekly.done, id], total: weekly.total + WEEKLY_XP }
  addMonthlyWeekly(now)
  if (!weekly.paid && weeklyChallenges(weekly.week).every((c) => weekly.done.includes(c))) weekly = { ...weekly, paid: true, total: weekly.total + WEEKLY_BONUS }
  try {
    localStorage.setItem(WEEKLY, JSON.stringify(weekly))
  } catch {
    /* lasts for this visit only */
  }
  emit()
}
export const useWeekly = (): WeeklyState => useSyncExternalStore(subscribe, weeklySnapshot, () => ({ week: '', done: [], paid: false, total: 0 }))

/* ── Cabaran Bulanan: two goals per calendar month, counted on this device only. ── */
export const MONTHLY_GOALS = { days: 10, weekly: 6 } as const
export const MONTHLY_XP = 10
export const MONTHLY_BONUS = 20
const MONTHLY = 'nova.monthly'
const MONTH_BADGES = 'nova.monthBadges'
export const monthKey = (d: Date): string => d.toISOString().slice(0, 7)

export interface MonthlyState { month: string; days: string[]; weekly: number; paid: boolean }
const emptyMonth = (month: string): MonthlyState => ({ month, days: [], weekly: 0, paid: false })
function readMonthly(month: string): MonthlyState {
  try {
    const v = JSON.parse(localStorage.getItem(MONTHLY) ?? 'null') as Partial<MonthlyState> | null
    if (v && v.month === month && Array.isArray(v.days)) return { month, days: v.days.filter((x): x is string => typeof x === 'string' && x.startsWith(month)), weekly: typeof v.weekly === 'number' && v.weekly >= 0 ? v.weekly : 0, paid: v.paid === true }
  } catch {
    /* start fresh */
  }
  return emptyMonth(month)
}
export const monthlyDone = (m: MonthlyState): { days: boolean; weekly: boolean; all: boolean } => {
  const days = m.days.length >= MONTHLY_GOALS.days
  const weekly = m.weekly >= MONTHLY_GOALS.weekly
  return { days, weekly, all: days && weekly }
}
/** XP earned this month. Pure. */
export const monthlyXp = (m: MonthlyState): number => {
  const d = monthlyDone(m)
  return (d.days ? MONTHLY_XP : 0) + (d.weekly ? MONTHLY_XP : 0) + (d.all ? MONTHLY_BONUS : 0)
}
export const monthBadges = (): string[] => {
  try {
    return (JSON.parse(localStorage.getItem(MONTH_BADGES) ?? '[]') as unknown[]).filter((x): x is string => typeof x === 'string')
  } catch {
    return []
  }
}
let monthly = readMonthly(monthKey(new Date()))
const monthlySnapshot = () => monthly
function saveMonthly(next: MonthlyState): void {
  monthly = next
  try {
    localStorage.setItem(MONTHLY, JSON.stringify(next))
    if (monthlyDone(next).all && !next.paid) {
      monthly = { ...next, paid: true }
      localStorage.setItem(MONTHLY, JSON.stringify(monthly))
      localStorage.setItem(MONTH_BADGES, JSON.stringify([...new Set([...monthBadges(), next.month])]))
    }
  } catch {
    /* lasts for this visit only */
  }
  emit()
}
function addMonthlyDay(today: string): void {
  const m = readMonthly(today.slice(0, 7))
  if (!m.days.includes(today)) saveMonthly({ ...m, days: [...m.days, today] })
  else monthly = m
}
function addMonthlyWeekly(now: Date): void {
  const m = readMonthly(monthKey(now))
  saveMonthly({ ...m, weekly: m.weekly + 1 })
}
export const useMonthly = (): MonthlyState => useSyncExternalStore(subscribe, monthlySnapshot, () => emptyMonth(''))

/* ── Lencana: streak milestones. Earned only by really coming back on consecutive days. ── */
export const STREAK_BADGES = [3, 7, 14, 30] as const
const BEST = 'nova.bestStreak'
export const bestStreak = (): number => {
  try {
    return Number(localStorage.getItem(BEST)) || 0
  } catch {
    return 0
  }
}

export function progress(done: readonly string[], bonus = 0): { xp: number; level: number; title: string; into: number; next: number } {
  const xp = QUESTS.filter((q) => done.includes(q.id)).reduce((s, q) => s + q.xp, 0) + bonus
  const level = Math.min(LEVELS.length, Math.floor(xp / XP_PER_LEVEL) + 1)
  return { xp, level, title: LEVELS[level - 1]!, into: level >= LEVELS.length ? XP_PER_LEVEL : xp % XP_PER_LEVEL, next: XP_PER_LEVEL }
}

/** Consecutive days this device opened the workspace (today counts). Pure: pass the stored days and today. */
export function streakOf(days: readonly string[], today: string): number {
  const set = new Set(days)
  let n = 0
  for (let d = new Date(`${today}T00:00:00Z`); set.has(d.toISOString().slice(0, 10)); d = new Date(d.getTime() - 864e5)) n++
  return n
}

/** Records today's visit and returns the streak. */
export function visitToday(now = new Date()): number {
  const today = now.toISOString().slice(0, 10)
  let days: string[] = []
  try {
    days = (JSON.parse(localStorage.getItem(STREAK) ?? '[]') as string[]).filter((x) => typeof x === 'string').slice(-60)
    if (!days.includes(today)) {
      days.push(today)
      localStorage.setItem(STREAK, JSON.stringify(days))
    }
  } catch {
    days = [today]
  }
  addMonthlyDay(today)
  const n = streakOf(days, today)
  try {
    if (n > bestStreak()) localStorage.setItem(BEST, String(n))
  } catch {
    /* ignore */
  }
  return n
}

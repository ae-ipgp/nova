import { describe, expect, it } from 'vitest'
import { activeSeason, SEASON_LIME } from '@/lib/season'

describe('seasonal accent', () => {
  it('uses fixed windows for Merdeka and Hari Guru', () => {
    expect(activeSeason('2026-08-23', {})).toBeNull()
    expect(activeSeason('2026-08-24', {})).toBe('merdeka')
    expect(activeSeason('2026-09-16', {})).toBe('merdeka')
    expect(activeSeason('2026-09-17', {})).toBeNull()
    expect(activeSeason('2027-05-12', {})).toBe('guru')
  })
  it('uses SUAK-set windows for Hari Raya and the JPP occasion, and they win', () => {
    const s = { season_raya_start: '2027-03-10', season_raya_end: '2027-03-12', season_jpp_start: '2027-05-11', season_jpp_end: '2027-05-11' }
    expect(activeSeason('2027-03-11', s)).toBe('raya')
    expect(activeSeason('2027-03-13', s)).toBeNull()
    expect(activeSeason('2027-05-11', s)).toBe('jpp')
    expect(activeSeason('2027-05-11', { ...s, seasonal_themes: 'false' })).toBeNull()
    expect(activeSeason('2027-03-11', { season_raya_start: 'bad', season_raya_end: '2027-03-12' })).toBeNull()
  })
  it('keeps navy text readable on every seasonal highlight (WCAG AA)', () => {
    const lum = (hex: string) => {
      const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!
    }
    const navy = lum('#07101f')
    for (const [id, hex] of Object.entries(SEASON_LIME)) expect((lum(hex) + 0.05) / (navy + 0.05), id).toBeGreaterThanOrEqual(4.5)
  })
})

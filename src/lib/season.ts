import { useEffect } from 'react'
import { useSite } from '@/hooks/use-site'
import { useThemePref } from '@/lib/prefs'

/**
 * Seasonal accent. Only the lime highlight (tags, active nav, play buttons) changes; text on it stays navy-900 and
 * every colour here is pale enough for that. It applies only to people on "Automatik", so an explicit theme is never overridden.
 */
export type SeasonId = 'merdeka' | 'guru' | 'raya' | 'jpp'
export const SEASON_LABEL: Record<SeasonId, string> = { merdeka: 'Merdeka', guru: 'Hari Guru', raya: 'Hari Raya', jpp: 'Sambutan JPP' }
export const SEASON_LIME: Record<SeasonId, string> = { merdeka: '#ffc9c9', guru: '#ffe08a', raya: '#b8f0c8', jpp: '#c9dcff' }

/** Fixed yearly windows as MM-DD. Hari Raya and the JPP occasion move, so SUAK sets their dates in Tetapan. */
const FIXED: Partial<Record<SeasonId, [string, string]>> = { merdeka: ['08-24', '09-16'], guru: ['05-10', '05-16'] }
const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)

/** The season in force on `today` (YYYY-MM-DD), or null. Pure. Custom windows win over the fixed ones. */
export function activeSeason(today: string, settings: Record<string, string | undefined>): SeasonId | null {
  if (settings.seasonal_themes === 'false') return null
  for (const id of ['raya', 'jpp'] as const) {
    const s = settings[`season_${id}_start`]
    const e = settings[`season_${id}_end`]
    if (isDay(s) && isDay(e) && s <= today && today <= e) return id
  }
  const md = today.slice(5)
  for (const [id, [s, e]] of Object.entries(FIXED) as [SeasonId, [string, string]][]) if (s <= md && md <= e) return id
  return null
}

export function SeasonApplier() {
  const { site } = useSite()
  const pref = useThemePref()
  const season = pref === 'auto' ? activeSeason(new Date().toISOString().slice(0, 10), site.settings) : null
  useEffect(() => {
    const root = document.documentElement
    if (season) {
      root.dataset.season = season
      root.style.setProperty('--color-lime', SEASON_LIME[season])
    } else {
      delete root.dataset.season
      root.style.removeProperty('--color-lime')
    }
  }, [season])
  return null
}

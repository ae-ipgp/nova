/**
 * Reference-number formatting (Blueprint §08A). The pattern is SUAK's configuration
 * (reference_series sheet) and is never hard-coded.
 *
 * Tokens:  {PREFIX}  {YEAR}  {YY} (two-digit year)  {CAT} (category code)  {FILE} (file number)  {VOL} (volume)  {SEQ} (serial)
 * JPP's standard:  JPP/{YY}/{CAT}/{FILE} JLD. {VOL} ({SEQ})   →   JPP/24/100/2 JLD. 4 (65)
 */
export interface SeriesFormat {
  prefix: string
  pattern: string
  year: number
  sequence: number
  padding: number
  category?: string
  file?: string
  volume?: string
}

export const JPP_STANDARD_PATTERN = 'JPP/{YY}/{CAT}/{FILE} JLD. {VOL} ({SEQ})'
export const PATTERN_TOKENS = ['{PREFIX}', '{YEAR}', '{YY}', '{CAT}', '{FILE}', '{VOL}', '{SEQ}'] as const

/** A usable pattern must contain {SEQ} (otherwise numbers would collide) and only known tokens. */
export function validatePattern(pattern: string): string | null {
  if (!pattern.trim()) return 'Format nombor diperlukan.'
  if (pattern.length > 120) return 'Format terlalu panjang.'
  if (!pattern.includes('{SEQ}')) return 'Format mesti mengandungi {SEQ}.'
  const unknown = (pattern.match(/\{[^}]*\}/g) ?? []).filter((t) => !(PATTERN_TOKENS as readonly string[]).includes(t))
  if (unknown.length) return `Token tidak dikenali: ${unknown.join(', ')}.`
  return null
}

/** Which series fields a pattern needs filled in. */
export const patternNeeds = (pattern: string): { category: boolean; file: boolean; volume: boolean } => ({
  category: pattern.includes('{CAT}'),
  file: pattern.includes('{FILE}'),
  volume: pattern.includes('{VOL}'),
})

export function formatReference(f: SeriesFormat): string {
  const seq = String(f.sequence).padStart(Math.max(0, f.padding), '0')
  const tokens: Record<string, string> = {
    '{PREFIX}': f.prefix,
    '{YEAR}': String(f.year),
    '{YY}': String(f.year).slice(-2).padStart(2, '0'),
    '{CAT}': f.category ?? '',
    '{FILE}': f.file ?? '',
    '{VOL}': f.volume ?? '',
    '{SEQ}': seq,
  }
  return f.pattern.replace(/\{[A-Z]+\}/g, (m) => tokens[m] ?? m)
}

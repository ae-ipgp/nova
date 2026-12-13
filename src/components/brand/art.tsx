import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

/**
 * NoVA's own illustration set: original vector scenes drawn in theme colours only (they follow the theme and the dark mode).
 * Decorative: the text beside them carries the meaning, so they are hidden from assistive technology.
 */
export type ArtName = 'inbox' | 'letters' | 'meeting' | 'search' | 'celebrate' | 'calm' | 'welcome' | 'lock'

const B = 'var(--color-blue)'
const N = 'var(--color-navy)'
const L = 'var(--color-lime)'
const S = 'var(--color-soft)'
const P = 'var(--color-paper)'
const LN = 'var(--color-line)'

/** A soft blob behind every scene, plus two sparkles that twinkle (still under reduced motion). */
function Frame({ children }: { children: ReactNode }) {
  return (
    <>
      <path d="M38 92c-8-30 14-62 52-68s84 8 92 40-14 66-58 70-78-4-86-42z" fill={S} />
      <g className="art-spark" fill={L}>
        <path d="M168 30l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" />
        <circle cx="26" cy="46" r="4" />
      </g>
      {children}
    </>
  )
}

const SCENES: Record<ArtName, ReactNode> = {
  inbox: (
    <Frame>
      <path d="M52 78l22-30h52l22 30v38a8 8 0 0 1-8 8H60a8 8 0 0 1-8-8z" fill={P} stroke={N} strokeWidth="3" strokeLinejoin="round" />
      <path d="M52 78h38c0 10 6 16 16 16s16-6 16-16h38" fill="none" stroke={N} strokeWidth="3" strokeLinejoin="round" />
      <rect x="84" y="30" width="32" height="26" rx="5" fill={L} stroke={N} strokeWidth="3" transform="rotate(-8 100 43)" />
      <path d="M90 40h20M90 47h12" stroke={N} strokeWidth="3" strokeLinecap="round" transform="rotate(-8 100 43)" />
    </Frame>
  ),
  letters: (
    <Frame>
      <rect x="46" y="50" width="108" height="72" rx="10" fill={P} stroke={N} strokeWidth="3" />
      <path d="M48 56l52 38 52-38" fill="none" stroke={N} strokeWidth="3" strokeLinejoin="round" />
      <circle cx="140" cy="48" r="20" fill={L} stroke={N} strokeWidth="3" />
      <path d="M131 48l7 7 12-14" fill="none" stroke={N} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </Frame>
  ),
  meeting: (
    <Frame>
      <rect x="50" y="36" width="100" height="88" rx="12" fill={P} stroke={N} strokeWidth="3" />
      <path d="M50 62h100" stroke={N} strokeWidth="3" />
      <path d="M72 28v18M128 28v18" stroke={N} strokeWidth="5" strokeLinecap="round" />
      <g fill={B}><rect x="64" y="74" width="16" height="14" rx="4" /><rect x="92" y="74" width="16" height="14" rx="4" /><rect x="120" y="74" width="16" height="14" rx="4" /><rect x="64" y="98" width="16" height="14" rx="4" /></g>
      <rect x="92" y="98" width="16" height="14" rx="4" fill={L} stroke={N} strokeWidth="2.5" />
    </Frame>
  ),
  search: (
    <Frame>
      <rect x="44" y="40" width="86" height="82" rx="10" fill={P} stroke={N} strokeWidth="3" />
      <path d="M58 62h42M58 78h30M58 94h38" stroke={LN} strokeWidth="5" strokeLinecap="round" />
      <circle cx="132" cy="92" r="24" fill="none" stroke={N} strokeWidth="6" />
      <circle cx="132" cy="92" r="24" fill={L} opacity="0.35" />
      <path d="M150 110l22 22" stroke={N} strokeWidth="8" strokeLinecap="round" />
    </Frame>
  ),
  celebrate: (
    <Frame>
      <path d="M62 128l22-60 38 38z" fill={L} stroke={N} strokeWidth="3" strokeLinejoin="round" />
      <path d="M72 104l28 6M80 86l24 22" stroke={N} strokeWidth="3" strokeLinecap="round" />
      <g stroke={N} strokeWidth="3" strokeLinecap="round" fill="none"><path d="M112 62c10-12 4-24 14-32" stroke={B} /><path d="M126 84c14-4 22 4 34-4" stroke={B} /><path d="M104 46l4-10M140 58l12-4" /></g>
      <circle cx="148" cy="38" r="5" fill={B} /><circle cx="160" cy="98" r="5" fill={L} stroke={N} strokeWidth="2" /><circle cx="116" cy="28" r="4" fill={N} />
    </Frame>
  ),
  calm: (
    <Frame>
      <ellipse cx="100" cy="124" rx="52" ry="8" fill={LN} />
      <path d="M62 110c0-26 16-42 38-42s38 16 38 42z" fill={P} stroke={N} strokeWidth="3" />
      <path d="M86 92h6M108 92h6" stroke={N} strokeWidth="3.5" strokeLinecap="round" />
      <path d="M92 104c4 3 12 3 16 0" fill="none" stroke={N} strokeWidth="3" strokeLinecap="round" />
      <g fill={B} fontSize="16" fontWeight="800" fontFamily="var(--font-display)"><text x="136" y="64">z</text><text x="148" y="48" fontSize="12">z</text></g>
    </Frame>
  ),
  welcome: (
    <Frame>
      <rect x="48" y="44" width="104" height="76" rx="14" fill={P} stroke={N} strokeWidth="3" />
      <circle cx="100" cy="76" r="18" fill={L} stroke={N} strokeWidth="3" />
      <path d="M92 78l6 6 12-14" fill="none" stroke={N} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M72 106h56" stroke={LN} strokeWidth="6" strokeLinecap="round" />
      <path d="M100 44V30M84 40l-6-10M116 40l6-10" stroke={B} strokeWidth="4" strokeLinecap="round" />
    </Frame>
  ),
  lock: (
    <Frame>
      <rect x="64" y="70" width="72" height="54" rx="12" fill={P} stroke={N} strokeWidth="3" />
      <path d="M78 70V58a22 22 0 0 1 44 0v12" fill="none" stroke={N} strokeWidth="6" strokeLinecap="round" />
      <circle cx="100" cy="94" r="8" fill={L} stroke={N} strokeWidth="3" />
      <path d="M100 100v10" stroke={N} strokeWidth="4" strokeLinecap="round" />
    </Frame>
  ),
}

export function Art({ name, className, size = 160 }: { name: ArtName; className?: string; size?: number }) {
  return (
    <svg viewBox="0 0 200 160" width={size} height={(size * 160) / 200} aria-hidden="true" focusable="false" className={cn('art', className)}>
      {SCENES[name]}
    </svg>
  )
}

/** Which scene suits each mascot pose, so existing empty states pick up the new art without edits. */
export const ART_OF_POSE: Record<string, ArtName> = {
  thumbsup: 'celebrate', celebrate: 'celebrate', sleeping: 'calm', search: 'search', calendar: 'meeting', checklist: 'meeting',
  book: 'letters', stamp: 'letters', plane: 'letters', writing: 'letters', waiting: 'calm', construction: 'calm', shrug: 'search',
  shield: 'lock', wave: 'welcome', handover: 'welcome', sorry: 'calm', bow: 'welcome',
}

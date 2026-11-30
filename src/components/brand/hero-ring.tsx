import { CalendarCheck2, FileCheck2, Mail } from 'lucide-react'
import { HeroVisual } from '@/components/brand/hero-visual'
import { Mascot } from '@/components/brand/mascot'
import { MASCOT_NAME } from '@/config/mascot'
import { t } from '@/i18n'

/**
 * The landing page's one signature artwork: slowly turning rings around the mascot with three floating module chips.
 * Decorative (the words that matter are in the page text), so it is hidden from assistive technology except the mascot label.
 */
export function HeroRing() {
  return (
    <div className="ring-art animate-rise [animation-delay:160ms]">
      <svg viewBox="0 0 400 400" aria-hidden="true">
        <defs>
          <radialGradient id="ring-core" cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="var(--color-electric)" stopOpacity="0.28" />
            <stop offset="1" stopColor="var(--color-electric)" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="ring-arc" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--color-electric)" />
            <stop offset="1" stopColor="var(--color-blue)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <circle cx="200" cy="200" r="190" fill="url(#ring-core)" />
        <g className="r-spin">
          <circle cx="200" cy="200" r="176" fill="none" stroke="url(#ring-arc)" strokeWidth="2" strokeDasharray="220 880" strokeLinecap="round" />
          <circle cx="200" cy="24" r="5" fill="var(--color-electric)" />
        </g>
        <g className="r-spin2">
          <circle cx="200" cy="200" r="148" fill="none" stroke="var(--color-blue)" strokeOpacity="0.3" strokeWidth="1.2" strokeDasharray="3 9" />
          <circle cx="348" cy="200" r="4" fill="var(--color-champagne)" />
        </g>
        <circle cx="200" cy="200" r="118" fill="none" stroke="var(--color-line)" strokeWidth="1" />
      </svg>
      <div className="absolute inset-[17%] grid place-items-center">
        <Mascot pose="wave" size={300} label={t('{MASCOT_NAME}, maskot NoVA, melambai', { MASCOT_NAME })} className="animate-float h-full w-full drop-shadow-[0_24px_40px_rgb(11_33_64/0.22)]" fallback={<HeroVisual className="h-full w-full" />} />
      </div>
      <span className="chip left-[-2%] top-[18%]"><Mail aria-hidden />{t('Persuratan')}</span>
      <span className="chip right-[-2%] top-[46%]"><CalendarCheck2 aria-hidden />{t('Mesyuarat')}</span>
      <span className="chip bottom-[8%] left-[10%]"><FileCheck2 aria-hidden />{t('Arkib')}</span>
    </div>
  )
}

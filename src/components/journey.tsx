import { Stamp } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Art, type ArtName } from '@/components/brand/art'
import { t } from '@/i18n'
import { cn } from '@/lib/cn'
import { markQuest } from '@/lib/quests'
import { playSound } from '@/lib/sound'

const STATIONS: { art: ArtName; title: string; text: string }[] = [
  { art: 'letters', title: 'Tulis dan muat naik', text: 'Anda sediakan surat dan memuat naiknya di e-Surat. Tiada kertas, tiada beratur.' },
  { art: 'search', title: 'SUAK menyemak', text: 'SUAK membaca permohonan anda. Jika ditolak, sebabnya ditulis dengan jelas.' },
  { art: 'celebrate', title: 'Nombor dikeluarkan', text: 'Selepas diluluskan, nombor rujukan rasmi dikeluarkan dan dicatat selama-lamanya.' },
  { art: 'welcome', title: 'Sesiapa boleh menyemak', text: 'Sesiapa sahaja boleh menyemak sama ada nombor itu sah di halaman Semak Keaslian.' },
]

/** One smooth value 0..1 for how far the section has been scrolled through. */
function useScrollProgress(ref: React.RefObject<HTMLElement | null>): number {
  const [p, setP] = useState(0)
  useEffect(() => {
    let raf = 0
    const tick = () => {
      raf = 0
      const el = ref.current
      if (!el) return
      const r = el.getBoundingClientRect()
      const span = Math.max(1, r.height - window.innerHeight)
      setP(Math.min(1, Math.max(0, -r.top / span)))
    }
    const on = () => {
      if (!raf) raf = requestAnimationFrame(tick)
    }
    tick()
    window.addEventListener('scroll', on, { passive: true })
    window.addEventListener('resize', on)
    return () => {
      window.removeEventListener('scroll', on)
      window.removeEventListener('resize', on)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [ref])
  return p
}

/**
 * The scroll moment: as you scroll, a letter travels along a drawn route through four stations (upload, review, number issued, public check).
 * At the end the visitor stamps it "DILULUSKAN". Under reduced motion the section is a plain list and the stamp still works.
 */
export function Journey() {
  const ref = useRef<HTMLElement>(null)
  const pathRef = useRef<SVGPathElement>(null)
  const p = useScrollProgress(ref)
  const [pt, setPt] = useState({ x: 40, y: 40 })
  const [stamped, setStamped] = useState(false)
  const step = Math.min(STATIONS.length - 1, Math.floor(p * STATIONS.length))
  const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
  useEffect(() => {
    const path = pathRef.current
    if (!path || !path.getTotalLength) return
    const len = path.getTotalLength()
    const point = path.getPointAtLength(len * p)
    setPt({ x: point.x, y: point.y })
  }, [p])
  const stamp = () => {
    setStamped(true)
    markQuest('stamp')
    playSound('success')
  }
  return (
    <section ref={ref} aria-labelledby="journey-h" className={cn('relative', calm ? 'py-16' : 'h-[320vh]')}>
      <div className={cn('top-0 flex flex-col justify-center overflow-hidden', calm ? '' : 'sticky h-dvh')}>
        <div className="container-content grid items-center gap-8 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <p className="font-mono text-micro uppercase tracking-[0.14em] text-link">{t('Perjalanan sepucuk surat')}</p>
            <h2 id="journey-h" className="mt-2 text-h1 font-semibold">{t('Dari meja anda ke nombor rasmi')}</h2>
            <ol className="mt-6 space-y-3">
              {STATIONS.map((s, i) => (
                <li key={s.title} aria-current={i === step ? 'step' : undefined} className={cn('flex gap-4 rounded-[1.5rem] border p-4 transition-all duration-[var(--dur-hover)] ease-[var(--ease)]', i === step || calm ? 'border-blue bg-paper shadow-lift' : 'border-line bg-paper/50 opacity-60')}>
                  <span className={cn('grid size-9 shrink-0 place-items-center rounded-full font-display font-semibold tabular', i <= step ? 'bg-lime text-navy-900' : 'bg-soft text-slate')}>{i + 1}</span>
                  <span>
                    <span className="block font-display text-body-lg font-semibold text-heading">{t(s.title)}</span>
                    <span className={cn('text-caption text-slate', i !== step && !calm && 'hidden sm:block')}>{t(s.text)}</span>
                  </span>
                </li>
              ))}
            </ol>
            <button type="button" onClick={stamp} className={cn('btn-lift mt-6 inline-flex min-h-12 items-center gap-2 rounded-full border-2 px-6 font-display text-body-lg font-semibold', stamped ? 'border-green bg-green-100 text-green' : 'border-blue bg-paper text-link')} aria-pressed={stamped}>
              <Stamp className={cn('size-5', stamped && 'animate-pop')} aria-hidden />
              {stamped ? t('DILULUSKAN. Mantap!') : t('Cop "Diluluskan"')}
            </button>
          </div>
          <div className="relative mx-auto w-full max-w-md">
            <svg viewBox="0 0 400 520" className="w-full" aria-hidden="true">
              <path ref={pathRef} d="M50 40 C 330 70, 330 170, 120 200 S 60 330, 300 360 S 330 470, 200 490" fill="none" stroke="var(--color-line)" strokeWidth="10" strokeLinecap="round" strokeDasharray="2 18" />
              <path d="M50 40 C 330 70, 330 170, 120 200 S 60 330, 300 360 S 330 470, 200 490" fill="none" stroke="var(--color-blue)" strokeWidth="6" strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p} />
              {[[50, 40], [120, 200], [300, 360], [200, 490]].map(([x, y], i) => (
                <g key={i} transform={'translate(' + x + ' ' + y + ')'}>
                  <circle r="16" fill={i <= step ? 'var(--color-lime)' : 'var(--color-paper)'} stroke="var(--color-navy)" strokeWidth="3" />
                  <text textAnchor="middle" dy="5" fontSize="14" fontWeight="800" fill="var(--color-navy-900)">{i + 1}</text>
                </g>
              ))}
              <g transform={'translate(' + pt.x + ' ' + pt.y + ')'}>
                <g transform="rotate(-8) translate(-20 -26)">
                  <rect width="40" height="30" rx="5" fill="var(--color-paper)" stroke="var(--color-navy)" strokeWidth="3" />
                  <path d="M2 4l18 14L38 4" fill="none" stroke="var(--color-navy)" strokeWidth="3" strokeLinejoin="round" />
                  {stamped && <rect x="6" y="10" width="28" height="16" rx="3" fill="var(--color-lime)" stroke="var(--color-navy)" strokeWidth="2" />}
                </g>
              </g>
            </svg>
            <div className="pointer-events-none absolute -bottom-2 left-1/2 -translate-x-1/2"><Art name={STATIONS[step]!.art} size={140} /></div>
          </div>
        </div>
      </div>
    </section>
  )
}

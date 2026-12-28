import { HelpCircle, Mail, Phone, X } from 'lucide-react'
import { useCallback, useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Link } from 'react-router-dom'
import { Mascot } from '@/components/brand/mascot'
import { FAQ, type FaqItem } from '@/config/faq'
import { listText, useCmsList } from '@/lib/content'
import { useLangPref } from '@/lib/prefs'
import { MASCOT_NAME } from '@/config/mascot'
import { cn } from '@/lib/cn'
import { markQuest } from '@/lib/quests'
import { telHref } from '@/lib/phone'
import { t } from '@/i18n'

const KEY = 'nova.nuri'
const SIZE = 62
const MARGIN = 12

interface Spot {
  side: 'left' | 'right'
  top: number
}

function loadSpot(): Spot | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Spot | null
    return v && (v.side === 'left' || v.side === 'right') && Number.isFinite(v.top) ? v : null
  } catch {
    return null
  }
}
function saveSpot(s: Spot) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
  } catch {
    /* position is a nicety */
  }
}
const clampTop = (top: number) => Math.min(Math.max(top, 72), Math.max(72, window.innerHeight - SIZE - MARGIN))

/**
 * Nuri, the helper: prepared answers (no AI) with page links and contact buttons.
 * Drag it anywhere; it snaps to the nearest edge and remembers its place. It bobs, blinks, wiggles now and then
 * and fades when idle. Keyboard: Enter/Space opens it; Escape closes it. `raised` lifts it above the phone dock.
 */
export function HelpBubble({ contact, raised = false }: { contact?: { email?: string; phone?: string }; raised?: boolean }) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState<number | null>(null)
  const [spot, setSpot] = useState<Spot | null>(loadSpot)
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null)
  const [idle, setIdle] = useState(false)
  const [wiggle, setWiggle] = useState(false)
  const panel = useRef<HTMLDivElement>(null)
  const moved = useRef(false)
  const start = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null)
  const titleId = useId()
  // Staff can replace the questions in Panel Pentadbir → Soalan lazim; with none saved the built-in ones show.
  const custom = useCmsList('faq.items')
  const lang = useLangPref()
  const faq: readonly FaqItem[] = custom.length ? custom.map((it) => ({ q: listText(it, 'q', lang), a: listText(it, 'a', lang) })).filter((f) => f.q && f.a) : FAQ

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    document.addEventListener('keydown', onKey)
    panel.current?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      // Back to the bubble button, unless a link inside the panel already moved the user elsewhere.
      if (opener?.isConnected && (!document.activeElement || document.activeElement === document.body || panel.current?.contains(document.activeElement))) opener.focus()
    }
  }, [open])

  // Fade when idle; wiggle now and then to invite a tap.
  useEffect(() => {
    let timer = window.setTimeout(() => setIdle(true), 7000)
    const wake = () => {
      setIdle(false)
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setIdle(true), 7000)
    }
    const wig = window.setInterval(() => {
      setWiggle(true)
      window.setTimeout(() => setWiggle(false), 800)
    }, 28000)
    window.addEventListener('pointermove', wake, { passive: true })
    window.addEventListener('keydown', wake)
    return () => {
      window.clearTimeout(timer)
      window.clearInterval(wig)
      window.removeEventListener('pointermove', wake)
      window.removeEventListener('keydown', wake)
    }
  }, [])

  // Keep it on screen when the window changes size.
  useEffect(() => {
    const onResize = () => setSpot((s) => (s ? { ...s, top: clampTop(s.top) } : s))
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const onDown = useCallback((e: ReactPointerEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    start.current = { x: e.clientX, y: e.clientY, ox: r.left, oy: r.top }
    moved.current = false
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }, [])
  const onMove = useCallback((e: ReactPointerEvent<HTMLButtonElement>) => {
    const s = start.current
    if (!s) return
    const dx = e.clientX - s.x
    const dy = e.clientY - s.y
    if (!moved.current && Math.hypot(dx, dy) < 6) return
    moved.current = true
    setDrag({ x: s.ox + dx, y: s.oy + dy })
  }, [])
  const onUp = useCallback(() => {
    const s = start.current
    start.current = null
    if (!s || !moved.current) return
    setDrag((d) => {
      if (d) {
        const next: Spot = { side: d.x + SIZE / 2 < window.innerWidth / 2 ? 'left' : 'right', top: clampTop(d.y) }
        setSpot(next)
        saveSpot(next)
      }
      return null
    })
    // The click that follows a drag must not toggle the panel.
    window.setTimeout(() => {
      moved.current = false
    }, 0)
  }, [])

  const defaultTop = typeof window === 'undefined' ? 0 : window.innerHeight - SIZE - (raised && window.innerWidth < 1024 ? 96 : MARGIN)
  const side = spot?.side ?? 'right'
  const top = drag ? drag.y : (spot ? clampTop(spot.top) : defaultTop)
  const style = drag
    ? { left: drag.x, top: drag.y }
    : { [side]: MARGIN, top }
  const panelBelow = top < 340

  return (
    <div className="print:hidden">
      <div className="nuri" data-dragging={Boolean(drag)} data-idle={idle && !open && !drag} style={style}>
        {open && (
          <div
            ref={panel}
            role="dialog"
            aria-labelledby={titleId}
            tabIndex={-1}
            className={cn(
              'nuri-panel absolute flex max-h-[70dvh] w-[min(22rem,calc(100vw-2rem))] flex-col rounded-card border border-line bg-paper shadow-float focus:outline-none',
              side === 'right' ? 'right-0' : 'left-0',
              panelBelow ? 'top-[calc(100%+0.75rem)]' : 'bottom-[calc(100%+0.75rem)]',
            )}
          >
            <header className="flex items-center gap-3 border-b border-line px-4 py-3">
              <Mascot face="happy" size={36} fallback={<HelpCircle className="size-6 text-link" aria-hidden />} />
              <h2 id={titleId} className="flex-1 text-body font-bold">
                {t('Tanya')} {MASCOT_NAME}
              </h2>
              <button type="button" onClick={() => setOpen(false)} className="grid size-9 place-items-center rounded-input text-slate hover:bg-ice" aria-label={t('Tutup bantuan')}>
                <X className="size-4" />
              </button>
            </header>
            <p className="mx-4 mt-3 rounded-2xl rounded-bl-md bg-soft px-3 py-2 text-caption text-heading">{t('Hai! Saya {MASCOT_NAME}. Pilih soalan di bawah, atau hubungi kami.', { MASCOT_NAME })}</p>
            <ul className="overflow-y-auto p-2">
              {faq.map((f, i) => (
                <li key={f.q}>
                  <button
                    type="button"
                    aria-expanded={active === i}
                    onClick={() => (setActive(active === i ? null : i), markQuest('nuri'))}
                    className={cn('min-h-11 w-full rounded-input px-3 py-2.5 text-left text-caption font-semibold text-heading hover:bg-ice', active === i && 'bg-blue-100')}
                  >
                    {custom.length ? f.q : t(f.q)}
                  </button>
                  {active === i && (
                    <div className="px-3 pb-3 text-caption text-slate">
                      <p>{custom.length ? f.a : t(f.a)}</p>
                      {f.to && (
                        <Link to={f.to.href} onClick={() => setOpen(false)} className="mt-2 inline-block font-semibold text-link hover:underline">
                          {t(f.to.label)} →
                        </Link>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
            {(contact?.email || contact?.phone) && (
              <footer className="flex flex-wrap items-center gap-2 border-t border-line px-4 py-3 text-micro text-slate">
                <span className="mr-auto">{t('Perlu bantuan lanjut?')}</span>
                {contact.email && (
                  <a href={`mailto:${contact.email}`} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line px-3 font-semibold text-link hover:bg-soft">
                    <Mail className="size-3.5" aria-hidden />
                    {contact.email}
                  </a>
                )}
                {contact.phone && (
                  <a href={telHref(contact.phone)} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line px-3 font-semibold text-link hover:bg-soft">
                    <Phone className="size-3.5" aria-hidden />
                    {contact.phone}
                  </a>
                )}
              </footer>
            )}
          </div>
        )}
        <button
          type="button"
          onClick={() => {
            if (!moved.current) setOpen((v) => !v)
          }}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          aria-expanded={open}
          aria-label={open ? t('Tutup bantuan') : t('Buka bantuan: tanya {MASCOT_NAME}', { MASCOT_NAME: MASCOT_NAME })}
          data-wiggle={wiggle}
          title={t('Seret untuk mengalihkan')}
          className="nuri-btn"
        >
          <Mascot pose="avatar" size={46} fallback={<HelpCircle className="size-6 text-link" aria-hidden />} />
        </button>
      </div>
    </div>
  )
}

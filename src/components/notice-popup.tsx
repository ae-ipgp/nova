import { Bell, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/app/auth-context'
import { usePublic } from '@/hooks/use-public'
import { t } from '@/i18n'
import { isJpp } from '@/lib/access'
import { useLangPref } from '@/lib/prefs'

const KEY = 'nova.notice.seen'

function seen(): string | null {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

/**
 * A small card with a swinging bell for the newest public announcement. It appears once per announcement
 * (a few seconds after the page settles) and never covers content: the visitor can close it or open the announcement.
 */
export function NoticePopup() {
  const q = usePublic('public.announcements')
  const en = useLangPref() === 'en'
  const { roles } = useAuth()
  const [ready, setReady] = useState(false)
  const [closed, setClosed] = useState(false)
  useEffect(() => {
    const id = window.setTimeout(() => setReady(true), 3200)
    return () => window.clearTimeout(id)
  }, [])
  const newest = [...(q.data ?? [])].sort((a, b) => Number(b.pinned) - Number(a.pinned) || Date.parse(b.publishAt) - Date.parse(a.publishAt))[0]
  if (!ready || closed || !newest || seen() === newest.id) return null
  const dismiss = () => {
    try {
      localStorage.setItem(KEY, newest.id)
    } catch {
      /* shown again next visit: harmless */
    }
    setClosed(true)
  }
  const to = isJpp(roles) ? '/workspace/papan-notis' : '/pengumuman'
  return (
    <aside role="status" aria-label={t('Pengumuman terkini')} className="notice-pop fixed bottom-24 left-4 z-40 w-[min(22rem,calc(100vw-6.5rem))] rounded-card border border-line bg-paper/95 p-4 shadow-float backdrop-blur-md lg:bottom-6 lg:w-[22rem] print:hidden">
      <div className="flex gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-amber-100 text-amber">
          <Bell className="bell-swing size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-micro font-bold uppercase tracking-[0.12em] text-link">{newest.pinned ? t('Penting') : t('Terkini')}</p>
          <p className="mt-0.5 line-clamp-2 font-display text-body font-semibold text-heading">{en && newest.titleEn ? newest.titleEn : newest.title}</p>
          <Link to={to} onClick={dismiss} className="mt-2 inline-block text-caption font-semibold text-link hover:underline">
            {t('Baca pengumuman')} →
          </Link>
        </div>
        <button type="button" onClick={dismiss} aria-label={t('Tutup makluman')} className="grid size-8 shrink-0 place-items-center rounded-full text-slate hover:bg-soft">
          <X className="size-4" aria-hidden />
        </button>
      </div>
    </aside>
  )
}

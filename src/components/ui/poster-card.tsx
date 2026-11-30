import { Pin, Sparkles } from 'lucide-react'
import type { ReactNode } from 'react'
import { t } from '@/i18n'
import { cn } from '@/lib/cn'
import { formatDate } from '@/lib/format'

export interface PosterTags {
  pinned?: boolean
  /** Published within the last 7 days. */
  recent?: boolean
  /** Marked as a highlight (category "Sorotan"). */
  highlight?: boolean
}

export const isRecent = (iso: string, days = 7): boolean => {
  const at = Date.parse(iso)
  return Number.isFinite(at) && Date.now() - at < days * 864e5 && Date.now() >= at - 864e5
}

export function PosterTagRow({ tags }: { tags: PosterTags }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      {tags.pinned && <span className="tag tag-pin"><Pin className="size-3" aria-hidden />{t('Penting')}</span>}
      {tags.recent && <span className="tag tag-new">{t('Terkini')}</span>}
      {tags.highlight && <span className="tag tag-hot"><Sparkles className="size-3" aria-hidden />{t('Sorotan')}</span>}
    </span>
  )
}

/**
 * A 4:5 poster card: typeset artwork (or a photo) with a blurred footer. Pinned items span two columns on wide screens.
 * The whole card is one button that opens the detail.
 */
export function PosterCard({ title, category, date, tags, tone = 'a', image, large, onOpen, children }: { title: string; category: string; date: string; tags: PosterTags; tone?: 'a' | 'b' | 'c'; image?: string; large?: boolean; onOpen: () => void; children?: ReactNode }) {
  return (
    <button type="button" onClick={onOpen} className={cn('poster card-lift w-full text-left', large && 'md:col-span-2 md:aspect-[8/5]')} aria-label={title}>
      {image ? <img src={image} alt="" loading="lazy" /> : <span className="poster-art" data-tone={tone} aria-hidden>{title}</span>}
      <span className="absolute left-3 top-3 z-10"><PosterTagRow tags={tags} /></span>
      <span className="poster-foot flex flex-col gap-1">
        <span className="text-micro font-bold uppercase tracking-[0.12em] opacity-90">{category}</span>
        <span className="font-display text-body-lg font-semibold leading-snug">{title}</span>
        <span className="text-micro opacity-80">{formatDate(date)}</span>
        {children}
      </span>
    </button>
  )
}

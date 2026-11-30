import { Play } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import type { PublicGalleryItem } from '@shared/api-contract'
import { ImageViewer } from '@/components/ui/image-viewer'
import { SnapRow } from '@/components/ui/snap-row'
import { usePublic } from '@/hooks/use-public'
import { t } from '@/i18n'
import { callApi } from '@/lib/api'
import { isApiConfigured } from '@/lib/env'
import { dataUri } from '@/lib/files'
import { useLangPref } from '@/lib/prefs'

function Photo({ item, title, onOpen }: { item: PublicGalleryItem; title: string; onOpen: (src: string) => void }) {
  const q = useQuery({ queryKey: ['gateway', 'gallery.image', item.id], queryFn: ({ signal }) => callApi('gallery.image', { id: item.id }, { signal }), enabled: isApiConfigured, staleTime: Infinity })
  const src = q.data ? dataUri(q.data) : ''
  return (
    <button type="button" disabled={!src} onClick={() => src && onOpen(src)} aria-label={t('Buka gambar: {title}', { title })} className="poster poster-wide card-lift w-full cursor-zoom-in">
      {src ? <img src={src} alt="" loading="lazy" /> : <span className="media-shimmer absolute inset-0" aria-hidden />}
      <span className="poster-foot"><span className="font-display text-body font-semibold">{title}</span></span>
    </button>
  )
}

/** A video that downloads nothing from YouTube until it is played (privacy mode). */
function Video({ id, title }: { id: string; title: string }) {
  const [play, setPlay] = useState(false)
  return play ? (
    <iframe className="poster-wide w-full rounded-card border-0" src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0`} title={title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
  ) : (
    <button type="button" onClick={() => setPlay(true)} aria-label={t('Main video: {title}', { title })} className="poster poster-wide card-lift w-full">
      <span className="poster-art" data-tone="c" aria-hidden><span className="grid size-16 place-items-center rounded-full bg-lime text-navy-900"><Play className="size-7 fill-current" aria-hidden /></span></span>
      <span className="poster-foot"><span className="font-display text-body font-semibold">{title}</span></span>
    </button>
  )
}

/** Homepage gallery: photos open in the viewer, videos play on tap. Hidden until staff add the first item. */
export function GallerySection() {
  const q = usePublic('gallery.list')
  const en = useLangPref() === 'en'
  const [viewer, setViewer] = useState<{ src: string; title: string } | null>(null)
  const items = q.data ?? []
  if (items.length === 0) return null
  return (
    <section aria-labelledby="galeri" className="py-16 md:py-20">
      <div className="container-content">
        <p className="font-mono text-micro uppercase tracking-[0.14em] text-link">{t('Galeri')}</p>
        <h2 id="galeri" className="mt-2 mb-8 text-h1 font-semibold">{t('Detik bersama JPP')}</h2>
        <SnapRow label={t('Galeri')} count={items.length} gridClassName="md:grid-cols-2 lg:grid-cols-3">
          {items.map((g) => {
            const title = en && g.titleEn ? g.titleEn : g.title
            return <li key={g.id}>{g.kind === 'youtube' ? <Video id={g.url} title={title} /> : <Photo item={g} title={title} onOpen={(src) => setViewer({ src, title })} />}</li>
          })}
        </SnapRow>
      </div>
      {viewer && <ImageViewer src={viewer.src} title={viewer.title} onClose={() => setViewer(null)} />}
    </section>
  )
}

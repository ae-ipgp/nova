import { Download, Image as ImageIcon, Share2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { SITE } from '@/config/site'
import { t } from '@/i18n'
import { cn } from '@/lib/cn'
import { drawPoster, POSTER_STYLES, sharePoster, type PosterStyle } from '@/lib/poster'

/** Makes a 4:5 text poster of an announcement in three colour styles, to download or share (WhatsApp where the device allows). */
export function PosterMaker({ title, body, category, date }: { title: string; body: string; category: string; date: string }) {
  const [style, setStyle] = useState<PosterStyle>('biru')
  const [url, setUrl] = useState<string | null>(null)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [busy, setBusy] = useState(false)
  const [shown, setShown] = useState(false)

  useEffect(() => {
    if (!shown) return
    let live = true
    let made: string | null = null
    setBusy(true)
    drawPoster({ title, body, category, date, organisation: SITE.organisation, style })
      .then((b) => {
        if (!live) return
        made = URL.createObjectURL(b)
        setBlob(b)
        setUrl(made)
      })
      .catch(() => live && setUrl(null))
      .finally(() => live && setBusy(false))
    return () => {
      live = false
      if (made) URL.revokeObjectURL(made)
    }
  }, [shown, style, title, body, category, date])

  if (!shown) {
    return (
      <Button size="sm" variant="tertiary" onClick={() => setShown(true)}>
        <ImageIcon />
        {t('Jana poster')}
      </Button>
    )
  }
  const file = `poster-${title.slice(0, 24).replace(/[^\p{L}\p{N}]+/gu, '-')}`
  return (
    <div className="rounded-card border border-line bg-ice/60 p-4">
      <div role="radiogroup" aria-label={t('Gaya poster')} className="mb-3 flex gap-2">
        {POSTER_STYLES.map((s) => (
          <button key={s.value} type="button" role="radio" aria-checked={style === s.value} onClick={() => setStyle(s.value)} className={cn('min-h-9 rounded-full border px-4 text-caption font-semibold', style === s.value ? 'border-blue bg-blue text-white' : 'border-line bg-paper text-heading')}>
            {t(s.label)}
          </button>
        ))}
      </div>
      <div className="mx-auto aspect-[4/5] w-full max-w-60 overflow-hidden rounded-2xl border border-line bg-paper">
        {url ? <img src={url} alt={t('Pratonton poster')} className="size-full object-cover" /> : <div className={cn('size-full', busy && 'media-shimmer')} />}
      </div>
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        <Button size="sm" disabled={!blob} onClick={() => blob && void sharePoster(blob, file, `${title} — ${SITE.organisation}`)}>
          <Share2 />
          {t('Kongsi (WhatsApp)')}
        </Button>
        {url && (
          <a href={url} download={`${file}.png`} className="inline-flex h-8 items-center gap-2 rounded-input border border-line bg-paper px-3 text-caption font-semibold text-heading hover:border-blue">
            <Download className="size-4" aria-hidden />
            {t('Muat turun PNG')}
          </a>
        )}
      </div>
    </div>
  )
}

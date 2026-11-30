import { X } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { t } from '@/i18n'
import { cn } from '@/lib/cn'

/** Full-screen picture viewer: dimmed blurred backdrop, title and description, Escape or click to close. */
export function ImageViewer({ src, title, description, onClose }: { src: string; title?: string; description?: string; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [onClose])
  return createPortal(
    <div className="viewer" role="dialog" aria-modal="true" aria-label={title ?? t('Paparan gambar')} onClick={onClose}>
      <button type="button" onClick={onClose} aria-label={t('Tutup')} className="absolute top-4 right-4 grid size-11 place-items-center rounded-full bg-paper text-heading shadow-float">
        <X className="size-5" aria-hidden />
      </button>
      <figure className="flex max-w-full flex-col items-center gap-3" onClick={(e) => e.stopPropagation()}>
        <img src={src} alt={title ?? ''} />
        {(title || description) && (
          <figcaption className="max-w-xl text-center text-white">
            {title && <p className="font-display text-body-lg font-semibold">{title}</p>}
            {description && <p className="mt-1 text-caption text-sky">{description}</p>}
          </figcaption>
        )}
      </figure>
    </div>,
    document.body,
  )
}

/** Wraps a picture so a click opens it in the viewer. Pictures that are links or logos should not use this. */
export function Zoomable({ src, title, description, className, children }: { src: string; title?: string; description?: string; className?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={title ? t('Buka gambar: {title}', { title }) : t('Buka gambar')} className={cn('block cursor-zoom-in overflow-hidden', className)}>
        {children}
      </button>
      {open && <ImageViewer src={src} title={title} description={description} onClose={() => setOpen(false)} />}
    </>
  )
}

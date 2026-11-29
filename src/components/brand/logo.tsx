import { useBrand } from '@/lib/brand'
import { cn } from '@/lib/cn'

export const LOGO_MAIN = '/brand/logo-main.png'
export const LOGO_FULL = '/brand/logo-full.png'
const LOGO_ALT = 'NoVA — Notion of Virtual Assistance'

/**
 * NoVA mark. Shows the logo SUAK uploaded in Tetapan → Jenama, otherwise the official NoVA logo.
 * Logos are drawn exactly as supplied: a transparent logo stays transparent (no plate or background is added).
 * On the dark theme a soft light halo (CSS `.logo-art`) keeps dark artwork readable.
 */
export function Monogram({ className }: { className?: string; inverse?: boolean }) {
  const { logo } = useBrand()
  return <img src={logo ?? LOGO_MAIN} alt="" className={cn('logo-art size-11 shrink-0 object-contain', className)} draggable={false} />
}

/** Mark + wordmark. The descriptor is the official name and is not translated. */
export function Logo({ className, showDescriptor = true }: { className?: string; inverse?: boolean; showDescriptor?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <Monogram />
      <span className="flex flex-col leading-none">
        <span className="font-display text-[1.25rem] font-extrabold tracking-tight text-heading">{'NoVA'}</span>
        {showDescriptor && <span className="mt-1 hidden text-[0.5625rem] font-semibold uppercase tracking-[0.14em] text-slate min-[470px]:block sm:text-[0.625rem]">{'Notion of Virtual Assistance'}</span>}
      </span>
    </span>
  )
}

/** Expanded logo (mark + wordmark + name) for the footer, drawn as supplied (transparent stays transparent). */
export function FullLogo({ className }: { className?: string }) {
  const { logoFull } = useBrand()
  return <img src={logoFull ?? LOGO_FULL} alt={LOGO_ALT} className={cn('logo-art h-auto w-60 max-w-full', className)} draggable={false} />
}

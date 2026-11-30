import { useEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

/** On phones: a swipe carousel with dots. From the md breakpoint: an ordinary grid (set by `gridClassName`). */
export function SnapRow({ children, count, gridClassName, label }: { children: ReactNode; count: number; gridClassName: string; label: string }) {
  const ref = useRef<HTMLUListElement>(null)
  const [at, setAt] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const onScroll = () => setAt(Math.round(el.scrollLeft / Math.max(1, el.clientWidth * 0.78)))
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => el.removeEventListener('scroll', onScroll)
  }, [])
  return (
    <div>
      <ul ref={ref} aria-label={label} className={cn('-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-3 [&>li]:w-[78%] [&>li]:shrink-0 [&>li]:snap-center md:mx-0 md:grid md:overflow-visible md:px-0 md:pb-0 md:[&>li]:w-auto', gridClassName)}>
        {children}
      </ul>
      {count > 1 && (
        <div className="mt-1 flex justify-center gap-1.5 md:hidden" aria-hidden>
          {Array.from({ length: count }, (_, i) => (
            <span key={i} className={cn('h-1.5 rounded-full transition-all', i === Math.min(at, count - 1) ? 'w-5 bg-blue' : 'w-1.5 bg-line')} />
          ))}
        </div>
      )}
    </div>
  )
}

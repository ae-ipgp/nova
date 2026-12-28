import type { LucideIcon } from 'lucide-react'
import { Art, ART_OF_POSE } from '@/components/brand/art'
import type { MascotPose } from '@/config/mascot'
import { cn } from '@/lib/cn'

/** Explains why something is empty and what happens next (Blueprint §04). */
export function EmptyState({
  icon: Icon,
  pose,
  title,
  description,
  action,
  className,
  compact,
}: {
  icon?: LucideIcon
  /** Mascot pose; falls back to the icon until the image exists. */
  pose?: MascotPose
  title: string
  description?: React.ReactNode
  action?: React.ReactNode
  className?: string
  /** Short cards (dashboard): small picture, less padding. */
  compact?: boolean
}) {
  return (
    <div className={cn('flex flex-col items-center px-6 text-center', compact ? 'py-5' : 'py-10', className)}>
      {pose && ART_OF_POSE[pose] ? (
        <Art name={ART_OF_POSE[pose]!} className={compact ? 'mb-1 max-h-20 w-auto' : 'mb-2'} />
      ) : (
        Icon && (
          <div className="mb-4 grid size-11 place-items-center rounded-full bg-soft text-link">
            <Icon className="size-5" aria-hidden />
          </div>
        )
      )}
      <p className="font-display text-body-lg font-semibold text-heading">{title}</p>
      {description && <p className="mt-1 max-w-md text-caption text-slate">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

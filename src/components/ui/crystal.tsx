import type { ThemePref } from '@/lib/prefs'
import { cn } from '@/lib/cn'

/** A faceted gemstone for each theme: pearl (Mutiara), lapis (Lazuardi), emerald (Zamrud), and a split stone for Automatik. */
export function Crystal({ theme, className }: { theme: ThemePref; className?: string }) {
  return (
    <span className={cn('crystal', theme, className)} aria-hidden="true">
      <span className="crystal-gem">
        <svg viewBox="0 0 40 46">
          <polygon className="f1" points="20,1.5 35,13 31.5,33 20,44.5 8.5,33 5,13" />
          <polygon className="f2" points="20,1.5 35,13 20,22" />
          <polygon className="f3" points="5,13 20,1.5 20,22" />
          <polygon className="f4" points="20,22 35,13 31.5,33 20,44.5" />
          <polygon className="f5" points="20,22 5,13 8.5,33 20,44.5" opacity="0.35" />
          <polygon className="f5" points="20,1.5 27,6 20,12 13,6" />
          <polygon className="edge" points="20,1.5 35,13 31.5,33 20,44.5 8.5,33 5,13" />
          <polyline className="edge" points="5,13 20,22 35,13 M20,22 L20,44.5" />
        </svg>
      </span>
    </span>
  )
}

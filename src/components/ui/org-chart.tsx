import { t } from '@/i18n'
import { cn } from '@/lib/cn'

export interface ChartPerson {
  name: string
  position: string
  bureau: string
}

/** The order in which positions appear in the chart; anything not listed follows, grouped by bureau. */
const RANK = ['yang dipertua', 'timbalan yang dipertua', 'setiausaha agung', 'bendahari agung']
const rankOf = (p: ChartPerson): number => {
  const pos = p.position.toLowerCase()
  const i = RANK.findIndex((r) => pos.startsWith(r))
  return i === -1 ? RANK.length : i
}

function Initials({ name }: { name: string }) {
  const letters = name.replace(/\(.*?\)/g, '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('')
  return <span aria-hidden className="grid size-14 place-items-center rounded-full bg-soft font-display text-h3 font-semibold text-heading">{letters}</span>
}

const FRAME = ['border-champagne ring-champagne/40', 'border-slate ring-slate/30', 'border-amber ring-amber/30'] as const

/**
 * An organisation chart drawn from the leadership list: the first three ranks get gold, silver and bronze frames, the rest
 * follow grouped by bureau. Used when no chart picture has been uploaded, so the page is never empty.
 */
export function OrgChart({ people }: { people: ChartPerson[] }) {
  const sorted = [...people].sort((a, b) => rankOf(a) - rankOf(b) || a.bureau.localeCompare(b.bureau, 'ms') || a.name.localeCompare(b.name, 'ms'))
  const top = sorted.slice(0, 3)
  const rest = sorted.slice(3)
  const bureaus = [...new Set(rest.map((p) => p.bureau || ''))]
  return (
    <div className="space-y-8">
      <ol className="flex flex-wrap items-stretch justify-center gap-4" aria-label={t('Pimpinan tertinggi')}>
        {top.map((p, i) => (
          <li key={p.name} className={cn('card-lift flex w-full flex-col items-center gap-2 rounded-card border-2 bg-paper p-5 text-center shadow-soft ring-4 sm:w-64', FRAME[i], i === 0 && 'sm:order-2 sm:scale-105', i === 1 && 'sm:order-1', i === 2 && 'sm:order-3')}>
            <Initials name={p.name} />
            <p className="font-display font-semibold text-heading">{p.name}</p>
            <p className="text-caption text-slate">{p.position}</p>
          </li>
        ))}
      </ol>
      {rest.length > 0 && (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {bureaus.map((b) => (
            <section key={b || 'x'} className="rounded-card border border-line bg-paper/80 p-4">
              {b && <h3 className="mb-2 border-b border-line pb-2 text-micro font-semibold uppercase tracking-[0.14em] text-link">{b}</h3>}
              <ul className="space-y-2">
                {rest.filter((p) => (p.bureau || '') === b).map((p) => (
                  <li key={p.name} className="flex items-center gap-3">
                    <Initials name={p.name} />
                    <span><span className="block text-body font-semibold text-heading">{p.name}</span><span className="block text-caption text-slate">{p.position}</span></span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}

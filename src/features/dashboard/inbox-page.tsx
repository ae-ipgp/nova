import { CalendarCheck2, FileText, Inbox, Mail, Send } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { InboxItem } from '@shared/api-contract'
import { Card } from '@/components/ui/card'
import { QueryState } from '@/components/ui/query-state'
import { StatusBadge } from '@/components/ui/status-badge'
import { useGatewayQuery } from '@/hooks/use-gateway'
import { t } from '@/i18n'
import { cn } from '@/lib/cn'
import { formatDate } from '@/lib/format'

const KIND = {
  request: { icon: Mail, label: 'Nombor rujukan' },
  minutes: { icon: CalendarCheck2, label: 'Minit' },
  opr: { icon: FileText, label: 'e-OPR' },
  notice: { icon: Send, label: 'Hebahan' },
} as const

/** Staff Inbox: everything waiting for a decision, from every module, oldest first. j/k move, Enter opens. */
export function InboxPage() {
  const q = useGatewayQuery('staff.inbox', {})
  const nav = useNavigate()
  const [at, setAt] = useState(0)
  const [filter, setFilter] = useState<'all' | InboxItem['kind']>('all')
  const list = useRef<HTMLUListElement>(null)
  const rows = (q.data ?? []).filter((i) => filter === 'all' || i.kind === filter)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^(input|textarea|select)$/i.test((e.target as HTMLElement)?.tagName ?? '') || e.ctrlKey || e.metaKey) return
      if (e.key === 'j') setAt((n) => Math.min(rows.length - 1, n + 1))
      else if (e.key === 'k') setAt((n) => Math.max(0, n - 1))
      else if (e.key === 'Enter' && rows[at]) nav(rows[at]!.href)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [rows, at, nav])
  return (
    <section aria-labelledby="in-h" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="in-h" className="text-h3 font-semibold">{t('Peti masuk kerja')}</h2>
          <p className="text-caption text-slate">{t('Semua yang menunggu keputusan anda. Tekan j / k untuk bergerak dan Enter untuk membuka.')}</p>
        </div>
        <div role="group" aria-label={t('Jenis')} className="flex flex-wrap gap-2">
          {(['all', 'request', 'minutes', 'opr', 'notice'] as const).map((k) => (
            <button key={k} type="button" aria-pressed={filter === k} onClick={() => (setFilter(k), setAt(0))} className={cn('min-h-9 rounded-full border px-4 text-caption font-semibold', filter === k ? 'border-blue bg-blue text-white' : 'border-line bg-paper text-heading hover:border-blue')}>
              {k === 'all' ? t('Semua') : t(KIND[k].label)}
            </button>
          ))}
        </div>
      </div>
      <Card>
        <QueryState query={q} isEmpty={() => rows.length === 0} empty={{ icon: Inbox, pose: 'thumbsup', title: t('Peti masuk kosong'), description: t('Tiada apa-apa menunggu keputusan anda. Kerja yang bagus!') }}>
          {() => (
            <ul ref={list} className="divide-y divide-line">
              {rows.map((i, n) => {
                const Icon = KIND[i.kind].icon
                return (
                  <li key={i.kind + i.id}>
                    <button type="button" onClick={() => nav(i.href)} onMouseEnter={() => setAt(n)} aria-current={n === at} className={cn('flex w-full items-center gap-3 px-5 py-3 text-left', n === at ? 'bg-blue-100' : 'hover:bg-ice')}>
                      <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-soft text-link"><Icon className="size-5" aria-hidden /></span>
                      <span className="min-w-0 flex-1"><span className="block truncate font-semibold text-heading">{i.title}</span><span className="block truncate text-caption text-slate">{t(KIND[i.kind].label)}{i.subtitle ? ` · ${i.subtitle}` : ''} · {formatDate(i.at)}</span></span>
                      {i.overdue && <StatusBadge tone="rejected">{t('Lama menunggu')}</StatusBadge>}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </QueryState>
      </Card>
    </section>
  )
}

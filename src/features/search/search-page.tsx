import { Search as SearchIcon } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '@/app/auth-context'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { PageHeader } from '@/components/ui/page-header'
import { Skeleton } from '@/components/ui/skeleton'
import { useGatewayQuery } from '@/hooks/use-gateway'
import { usePublic } from '@/hooks/use-public'
import { t } from '@/i18n'
import { isJpp } from '@/lib/access'
import { cn } from '@/lib/cn'

const GROUP_LABEL: Record<string, string> = {
  'e-surat': 'e-Surat',
  'e-mesyuarat': 'e-Mesyuarat',
  hebahan: 'Hebahan',
  'hab-templat': 'Hab Templat',
  opr: 'e-OPR',
  'arkib-dalaman': 'Arkib',
  'papan-notis': 'Papan Notis',
  pengguna: 'Pengguna',
  pengumuman: 'Pengumuman',
  arkib: 'Arkib Awam',
}

/**
 * Full search page. One search box over everything the person may see: announcements (and the names of their
 * attachments), templates, archive, meetings, letters, e-OPR… The gateway filters by role, so a visitor only gets published items.
 */
export function SearchPage({ standalone = false }: { standalone?: boolean }) {
  const [params, setParams] = useSearchParams()
  const { roles } = useAuth()
  const member = isJpp(roles)
  const urlQ = params.get('q') ?? ''
  const [q, setQ] = useState(urlQ)
  const [kind, setKind] = useState('all')
  const [dq, setDq] = useState(urlQ.trim())
  useEffect(() => {
    const id = window.setTimeout(() => {
      setDq(q.trim())
      setParams(q.trim() ? { q: q.trim() } : {}, { replace: true })
    }, 300)
    return () => window.clearTimeout(id)
  }, [q, setParams])
  const ready = dq.length >= 2
  const ws = useGatewayQuery('search.global', { q: dq }, { enabled: member && ready })
  const pub = usePublic('public.search', { q: dq }, { enabled: !member && ready })
  const res = member ? ws : pub
  const groups = useMemo(() => res.data ?? [], [res.data])
  const shown = groups.filter((g) => kind === 'all' || g.kind === kind)
  return (
    <div className={cn('space-y-6', standalone && 'container-content py-12')}>
      <PageHeader eyebrow={t('Carian')} title={t('Cari dalam NoVA')} description={t('Pengumuman dan lampirannya, templat, dokumen dan rekod yang anda dibenarkan melihat.')} />
      <div className="relative max-w-2xl">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-slate" aria-hidden />
        <input
          type="search"
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label={t('Kata carian')}
          placeholder={t('Taip sekurang-kurangnya 2 aksara')}
          className="h-14 w-full rounded-full border border-line bg-paper pr-5 pl-12 text-body-lg text-ink shadow-soft focus:border-blue focus:outline-none"
        />
      </div>
      {groups.length > 1 && (
        <div role="group" aria-label={t('Jenis')} className="flex flex-wrap gap-2">
          {[{ kind: 'all', n: groups.reduce((s, g) => s + g.items.length, 0) }, ...groups.map((g) => ({ kind: g.kind, n: g.items.length }))].map((g) => (
            <button key={g.kind} type="button" aria-pressed={kind === g.kind} onClick={() => setKind(g.kind)} className={cn('min-h-9 rounded-full border px-4 text-caption font-semibold', kind === g.kind ? 'border-blue bg-blue text-white' : 'border-line bg-paper text-heading hover:border-blue')}>
              {g.kind === 'all' ? t('Semua') : t(GROUP_LABEL[g.kind] ?? g.kind)} · {g.n}
            </button>
          ))}
        </div>
      )}
      {!ready ? (
        <Card><EmptyState icon={SearchIcon} pose="search" title={t('Mulakan carian')} description={t('Cuba nama pengumuman, nama fail lampiran, tajuk templat atau nombor rujukan.')} /></Card>
      ) : res.isFetching && !res.data ? (
        <div className="space-y-3" aria-busy="true"><Skeleton className="h-16 w-full" /><Skeleton className="h-16 w-full" /></div>
      ) : res.isError ? (
        <p role="alert" className="rounded-input border border-red/30 bg-red-100 p-3 text-caption text-red">{t('Carian tidak dapat dibuat buat masa ini.')}</p>
      ) : shown.length === 0 ? (
        <Card><EmptyState icon={SearchIcon} pose="search" title={t('Tiada hasil')} description={t('Cuba kata kunci lain.')} /></Card>
      ) : (
        shown.map((g) => (
          <section key={g.kind} aria-label={t(GROUP_LABEL[g.kind] ?? g.kind)} className="space-y-2">
            <h2 className="text-micro font-semibold uppercase tracking-[0.14em] text-slate">{t(GROUP_LABEL[g.kind] ?? g.kind)}</h2>
            <Card>
              <ul className="divide-y divide-line">
                {g.items.map((i) => (
                  <li key={i.id}>
                    <Link to={i.href} className="block px-5 py-3 hover:bg-ice">
                      <span className="block font-semibold text-heading">{i.title}</span>
                      {i.subtitle && <span className="block text-caption text-slate">{i.subtitle}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          </section>
        ))
      )}
    </div>
  )
}

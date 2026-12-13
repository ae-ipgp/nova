import { Home } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { MODULES } from '@/config/modules'
import { PUBLIC_NAV } from '@/config/site'
import { t } from '@/i18n'

const EXTRA: Record<string, string> = {
  workspace: 'Ruang Kerja',
  panel: 'Panel Pentadbir',
  'tetapan-akses': 'Tetapan & Akses',
  'hab-templat': 'Hab Templat',
  hebahan: 'Hebahan',
  'papan-notis': 'Papan Notis',
  privasi: 'Dasar Privasi',
  'log-masuk': 'Log Masuk',
  baharu: 'Baharu',
  isi: 'Isi dalam talian',
}

/** Turns a path segment into a readable label: known names first, otherwise the slug with spaces. */
function labelOf(path: string, seg: string): string {
  const pub = PUBLIC_NAV.find((n) => n.to === path)
  if (pub) return pub.label
  const mod = MODULES.find((m) => m.slug === seg)
  if (mod) return mod.name
  if (EXTRA[seg]) return EXTRA[seg]
  return seg.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase())
}

/** Breadcrumb pills for the current route. `current` replaces the last label (the page's own title). */
export function Crumbs({ current }: { current?: string }) {
  const { pathname } = useLocation()
  const segs = pathname.split('/').filter(Boolean)
  if (segs.length === 0) return null
  const trail = segs.map((seg, i) => ({ to: `/${segs.slice(0, i + 1).join('/')}`, label: labelOf(`/${segs.slice(0, i + 1).join('/')}`, seg), seg }))
  // Ids and numbers in the middle of a path are not useful on their own.
  const items = trail.filter((x, i) => i === trail.length - 1 || !/^[0-9a-f-]{8,}$/i.test(x.seg))
  const last = items.length - 1
  return (
    <nav aria-label={t('Jejak halaman')} className="crumbs mb-3 print:hidden">
      <ol>
        <li>
          <Link to={segs[0] === 'workspace' ? '/workspace' : '/'}>
            <Home className="size-3.5" aria-hidden />
            <span className="sr-only">{t('Laman utama')}</span>
          </Link>
        </li>
        {items.map((x, i) =>
          i === last ? (
            <li key={x.to}><span aria-current="page">{current ?? t(x.label)}</span></li>
          ) : x.to === '/workspace' && items.length === 1 ? null : (
            <li key={x.to}><Link to={x.to}>{t(x.label)}</Link></li>
          ),
        )}
      </ol>
    </nav>
  )
}

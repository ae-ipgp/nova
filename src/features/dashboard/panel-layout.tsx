import { Outlet } from 'react-router-dom'
import { useAuth } from '@/app/auth-context'
import { Mascot } from '@/components/brand/mascot'
import { useDisplayName } from '@/components/shell/profile-menu'
import { SubNav } from '@/components/ui/sub-nav'
import { REGISTRY } from '@/config/content-registry'
import { t } from '@/i18n'
import { Cms } from '@/lib/content'
import { ROLE_LABELS } from '@/types/domain'

function greeting(): string {
  const h = new Date().getHours()
  return h < 12 ? t('Selamat pagi') : h < 15 ? t('Selamat tengah hari') : h < 19 ? t('Selamat petang') : t('Selamat malam')
}

/**
 * Panel Pentadbir (SUAK, the vice and the secretariat): the summary, plus one tab per public page so each page's
 * texts, buttons, links, photos, files and cards can be edited without leaving the panel.
 */
export function PanelLayout() {
  const { roles, state } = useAuth()
  const name = useDisplayName()
  const me = state.status === 'signed_in' ? state.me : null
  const eyebrow = [roles.map((r) => t(ROLE_LABELS[r])).join(' · '), me?.activeSession?.name ?? t('Tiada sesi aktif')].filter(Boolean).join(' · ')
  const items = [
    { to: '/workspace/panel', label: t('Ringkasan'), end: true },
    { to: '/workspace/panel/peti-masuk', label: t('Peti masuk') },
    { to: '/workspace/panel/statistik', label: t('Statistik') },
    { to: '/workspace/panel/galeri', label: t('Galeri') },
    ...(roles.includes('suak') ? [{ to: '/workspace/panel/data', label: t('Data') }] : []),
    ...REGISTRY.map((p) => ({ to: `/workspace/panel/${p.key}`, label: p.label })),
  ]
  return (
    <div className="space-y-6">
      <section aria-label={t('Sambutan')} className="relative overflow-hidden rounded-hero border border-line/70 bg-paper p-6 shadow-soft md:p-10">
        <div className="grid items-center gap-6 md:grid-cols-[1fr_auto]">
          <div>
            <p className="font-mono text-micro uppercase tracking-[0.14em] text-link">{eyebrow}</p>
            <h1 className="mt-2 max-w-2xl text-h1 font-semibold tracking-[-0.02em] text-heading">
              <Cms id="dashboard.hero.title" ms="Panel Pentadbir" />
            </h1>
            <p className="mt-3 max-w-xl text-body-lg text-slate">
              {name ? <strong className="font-semibold text-heading">{`${greeting()}, ${name}. `}</strong> : null}
              <Cms id="dashboard.hero.text" ms="Ringkasan operasi, tindakan tertunggak dan aktiviti terkini mengikut peranan anda." multiline />
            </p>
          </div>
          <Mascot pose="wave" size={170} className="hidden md:block" />
        </div>
      </section>
      <SubNav label={t('Bahagian panel')} items={items} />
      <Outlet />
    </div>
  )
}

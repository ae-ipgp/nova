import { Menu, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '@/app/auth-context'
import { Logo } from '@/components/brand/logo'
import { SearchTrigger } from '@/components/search-palette'
import { buttonVariants } from '@/components/ui/button-variants'
import { PUBLIC_NAV, SITE } from '@/config/site'
import { t } from '@/i18n'
import { isJpp } from '@/lib/access'
import { cn } from '@/lib/cn'
import { PUBLIC_PAGE_OF_PATH, useVisibility } from '@/lib/visibility'
import { ROLE_KEYS, ROLE_LABELS, type RoleKey } from '@/types/domain'
import { PrefsMenu } from './prefs-menu'
import { QuickTheme } from './quick-theme'
import { ScrollProgress } from './scroll-progress'
import { ProfileMenu } from './profile-menu'

/**
 * The one header used by the public site, the sign-in page and the workspace.
 * On the home page it starts transparent over the hero and turns solid when you scroll.
 */
export function SiteHeader({ variant = 'public' }: { variant?: 'public' | 'workspace' }) {
  const { isListed } = useVisibility()
  const { state, roles } = useAuth()
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  const jpp = isJpp(roles)
  // Kehadiran is shown to JPP only; everything else follows the visibility settings.
  const nav = PUBLIC_NAV.filter((n) => isListed('pub', PUBLIC_PAGE_OF_PATH[n.to] ?? '') && (n.to !== '/kehadiran' || jpp))
  const solid = true
  const signedIn = state.status === 'signed_in'
  const session = state.status === 'signed_in' ? state.me.activeSession : null

  const ink = solid ? '' : 'text-white hover:bg-white/10 hover:text-white'
  return (
    <header className="sticky top-0 z-40 px-2 pt-2 sm:px-4 sm:pt-3 print:hidden">
     <div className={cn('glass nova-bar relative mx-auto max-w-[var(--container-content)] rounded-[1.75rem] border shadow-float', scrolled ? 'is-compact border-line' : 'border-line')}>
      <div className="nova-bar-row flex h-header items-center justify-between gap-4 px-3 sm:px-5">
        <Link to={variant === 'workspace' ? '/workspace' : '/'} aria-label={`${SITE.name} — ${t('laman utama')}`} className="shrink-0">
          <Logo inverse={!solid} />
        </Link>

        <nav aria-label={t('Navigasi utama')} className={cn('items-center gap-1', variant === 'workspace' ? 'hidden 2xl:flex' : 'hidden lg:flex')}>
          {nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                cn('whitespace-nowrap rounded-full px-2.5 py-2 text-caption font-medium transition-colors', solid ? (isActive ? 'bg-lime text-navy-900' : 'text-ink hover:bg-soft hover:text-link') : isActive ? 'bg-white/10 text-white' : 'text-sky/80 hover:text-white')
              }
            >
              {t(item.label)}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-1 sm:gap-2">
          <SearchTrigger compact className={cn('2xl:hidden', ink)} />
          <SearchTrigger className={cn('hidden 2xl:inline-flex', ink)} />
          {variant === 'workspace' && session && (
            <span className="mr-1 hidden max-w-[16rem] items-center gap-2 truncate rounded-full border border-line bg-ice px-3 py-1 text-micro font-medium text-slate xl:inline-flex" title={t('Sesi JPP aktif')}>
              <span className="size-1.5 shrink-0 rounded-full bg-teal" aria-hidden />
              <span className="truncate">{session.name}</span>
            </span>
          )}
          {variant === 'workspace' && <RolePreviewSelect />}
          <QuickTheme />
          <PrefsMenu className={ink} />
          {signedIn ? (
            <>
              {variant === 'public' && roles.length > 0 && (
                <Link to="/workspace" className={cn(buttonVariants({ variant: solid ? 'primary' : 'inverse', size: 'sm' }), 'hidden 2xl:inline-flex')}>
                  {t('Ruang Kerja')}
                </Link>
              )}
              <ProfileMenu />
            </>
          ) : (
            <Link to="/log-masuk" className={cn(buttonVariants({ variant: solid ? 'primary' : 'inverse', size: 'sm' }), 'hidden sm:inline-flex')}>
              {t('Log Masuk')}
            </Link>
          )}
          {variant === 'public' && (
            <button
              type="button"
              className={cn('grid size-10 place-items-center rounded-full lg:hidden', solid ? 'text-heading' : 'text-white')}
              aria-expanded={open}
              aria-controls="public-mobile-nav"
              aria-label={open ? t('Tutup menu') : t('Buka menu')}
              onClick={() => setOpen((v) => !v)}
            >
              {open ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          )}
        </div>
      </div>

      <ScrollProgress />
     </div>
      {variant === 'public' && open && (
        <nav id="public-mobile-nav" aria-label={t('Navigasi mudah alih')} className="glass mt-2 rounded-[1.75rem] border border-line shadow-float lg:hidden">
          <ul className="container-content flex flex-col py-3">
            {nav.map((item) => (
              <li key={item.to}>
                <NavLink to={item.to} end={item.to === '/'} onClick={() => setOpen(false)} className={({ isActive }) => cn('block rounded-input px-3 py-3 text-body font-medium', isActive ? 'bg-soft text-link' : 'text-ink')}>
                  {t(item.label)}
                </NavLink>
              </li>
            ))}
            {!signedIn && (
              <li className="mt-2 border-t border-line pt-3">
                <Link to="/log-masuk" onClick={() => setOpen(false)} className={cn(buttonVariants({ size: 'md' }), 'w-full')}>
                  {t('Log Masuk')}
                </Link>
              </li>
            )}
          </ul>
        </nav>
      )}
    </header>
  )
}

/** Development preview only: shows the navigation as another role (not access control). */
function RolePreviewSelect() {
  const { mode, roles, setPreviewRole } = useAuth()
  if (mode !== 'preview') return null
  return (
    <div className="flex items-center gap-2 rounded-input border border-dashed border-amber/60 bg-amber-100/60 py-1 pr-1 pl-2.5">
      <span className="hidden text-micro font-semibold uppercase tracking-wide text-amber sm:inline" aria-hidden>
        {t('Pratonton')}
      </span>
      <select aria-label={t('Pratonton navigasi sebagai peranan')} value={roles[0]} onChange={(e) => setPreviewRole?.(e.target.value as RoleKey)} className="h-8 max-w-[8.5rem] rounded-[6px] border border-line bg-paper px-2 text-caption text-heading">
        {ROLE_KEYS.filter((r) => r !== 'public').map((r) => (
          <option key={r} value={r}>
            {t(ROLE_LABELS[r])}
          </option>
        ))}
      </select>
    </div>
  )
}

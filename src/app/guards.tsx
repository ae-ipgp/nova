import { ShieldAlert } from 'lucide-react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { Skeleton } from '@/components/ui/skeleton'
import { AccessState } from '@/features/auth/access-state'
import type { Area, RoleKey } from '@shared/domain'
import { useGameOn, useSite } from '@/hooks/use-site'
import { isJpp } from '@/lib/access'
import { hasAnyRole, useAuth } from './auth-context'
import { t } from '@/i18n'

/**
 * Gate for /workspace. UX only: the gateway independently refuses every
 * request from users who are not registered, active and authorised.
 */
export function RequireWorkspace() {
  const { mode, state, roles, refresh } = useAuth()
  const location = useLocation()

  if (mode === 'unconfigured') {
    return (
      <AccessState title={t('Ruang kerja belum tersedia')} showSignOut={false}>
        <p>{t('NoVA belum dikonfigurasi pada pelayan ini. Hubungi pentadbir sistem.')}</p>
      </AccessState>
    )
  }
  if (state.status === 'loading') return <WorkspaceLoading />
  if (state.status === 'signed_out') {
    return <Navigate to={`/log-masuk?next=${encodeURIComponent(location.pathname + location.search)}`} replace />
  }
  if (state.status === 'error') {
    return (
      <AccessState title={t('Tidak dapat membuka ruang kerja')} action={<Button onClick={() => void refresh()}>{t('Cuba lagi')}</Button>}>
        <p>{state.message}</p>
      </AccessState>
    )
  }

  const { me } = state
  if (me.status === 'unregistered') {
    return (
      <AccessState title={t('Akaun belum didaftarkan')}>
        <p>
          {t('Anda log masuk sebagai {email}, tetapi akaun ini belum didaftarkan dalam NoVA.', { email: me.email })}
        </p>
        <p>{t('Hubungi Sekretariat atau SUAK untuk mendaftarkan akaun DELIMa anda.')}</p>
      </AccessState>
    )
  }
  if (me.status === 'inactive') {
    return (
      <AccessState title={t('Akaun tidak aktif')}>
        <p>{t('Akses akaun {email} telah digantung atau dinyahaktifkan. Hubungi SUAK jika anda fikir ini satu kesilapan.', { email: me.email })}</p>
      </AccessState>
    )
  }
  if (!roles.length) {
    return (
      <AccessState title={t('Tiada peranan diberikan')}>
        <p>{t('Akaun anda aktif tetapi belum diberikan sebarang peranan. Hubungi SUAK.')}</p>
      </AccessState>
    )
  }
  return <Outlet />
}

/** In-layout gate for a module or page restricted to some roles. */
export function RequireRoles({ roles: allowed }: { roles: readonly RoleKey[] }) {
  const { roles } = useAuth()
  if (!hasAnyRole(roles, allowed)) return <Forbidden />
  return <Outlet />
}

/** A page for SUAK or anyone SUAK gave a delegated area ("Jika diberi"). UX only: the gateway checks the area too. */
export function RequireArea({ area, roles: allowed = ['suak'] }: { area: Area; roles?: readonly RoleKey[] }) {
  const { roles, state } = useAuth()
  const ok = hasAnyRole(roles, allowed) || (state.status === 'signed_in' && state.me.areas.includes(area))
  if (!ok) return <Forbidden />
  return <Outlet />
}

/** A public-site page that only JPP may open (e.g. Kehadiran): signed-out visitors are sent to sign in. */
export function RequireJpp() {
  const { state, roles } = useAuth()
  const location = useLocation()
  if (state.status === 'loading') return <div className="container-content py-16" aria-busy="true"><Skeleton className="h-10 w-64" /><Skeleton className="mt-6 h-40 w-full" /></div>
  if (state.status === 'signed_out') return <Navigate to={`/log-masuk?next=${encodeURIComponent(location.pathname)}`} replace />
  if (!isJpp(roles)) return <div className="container-content py-12"><Forbidden /></div>
  return <Outlet />
}

export function Forbidden() {
  return (
    <Card>
      <EmptyState
        icon={ShieldAlert}
        title={t('Akses tidak dibenarkan')}
        description={t('Peranan anda tidak membenarkan akses ke halaman ini. Hubungi SUAK jika anda memerlukan akses.')}
        className="py-16"
      />
    </Card>
  )
}

function WorkspaceLoading() {
  return (
    <div className="min-h-dvh bg-ice p-6" aria-busy="true" aria-label={t('Memuatkan ruang kerja')}>
      <Skeleton className="h-10 w-48" />
      <Skeleton className="mt-8 h-24 w-full" />
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
      </div>
    </div>
  )
}

/** The game pages exist only while SUAK has switched the game layer on. */
export function RequireGame() {
  const on = useGameOn()
  const { loaded } = useSite()
  if (!loaded) return null
  return on ? <Outlet /> : <Navigate to="/workspace" replace />
}

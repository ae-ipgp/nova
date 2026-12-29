import { useEffect, useState } from 'react'
import { useRouteError } from 'react-router-dom'
import { Mascot } from '@/components/brand/mascot'
import { buttonVariants } from '@/components/ui/button-variants'
import { t } from '@/i18n'
import { isStaleBuildError, reloadForNewBuild } from '@/lib/stale-build'

/** Shown when a screen cannot load. A stale build reloads itself once; anything else gets a calm page instead of a stack trace. */
export function RouteError() {
  const error = useRouteError()
  const stale = isStaleBuildError(error)
  const [reloading, setReloading] = useState(stale)
  useEffect(() => {
    if (stale) void reloadForNewBuild().then((did) => !did && setReloading(false))
  }, [stale])
  if (reloading) return <p role="status" className="grid min-h-dvh place-items-center text-slate">{t('Mengemas kini ke versi terkini…')}</p>
  return (
    <div className="container-content flex min-h-dvh flex-col items-start justify-center gap-6 py-16 md:flex-row md:items-center md:justify-between">
      <div>
        <p className="font-mono text-micro uppercase tracking-[0.14em] text-link">{t('Ada yang tidak kena')}</p>
        <h1 className="mt-3 text-h1 font-extrabold">{t('Halaman ini tidak dapat dimuatkan.')}</h1>
        <p className="mt-3 max-w-lg text-body-lg text-slate">{t('Sila muat semula halaman. Jika masih berlaku, semak sambungan internet anda atau cuba lagi sebentar nanti.')}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <button type="button" className={buttonVariants()} onClick={() => window.location.reload()}>{t('Muat semula')}</button>
          <a href="/" className={buttonVariants({ variant: 'secondary' })}>{t('Ke laman utama')}</a>
        </div>
      </div>
      <Mascot pose="shrug" size={240} />
    </div>
  )
}

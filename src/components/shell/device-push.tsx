import { BellRing, Smartphone } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useAuth } from '@/app/auth-context'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/form-field'
import { useToast } from '@/components/ui/toast'
import { useGatewayMutation, useGatewayQuery } from '@/hooks/use-gateway'
import { useSite } from '@/hooks/use-site'
import { t } from '@/i18n'
import { browserSupportsPush, deviceToken, disableDevicePush, enableDevicePush, parseFirebaseConfig, type PushState } from '@/lib/push'

/** "Notifikasi pada peranti ini": turns app-style notifications on or off for the device in your hand. */
export function DevicePushSection() {
  const { mode } = useAuth()
  const { site } = useSite()
  const toast = useToast()
  const config = parseFirebaseConfig(site.settings.push_firebase_config)
  const vapid = site.settings.push_vapid_key ?? ''
  const status = useGatewayQuery('me.push.status', {}, { enabled: mode === 'live' })
  const register = useGatewayMutation('me.push.register', ['me.push.status'])
  const unregister = useGatewayMutation('me.push.unregister', ['me.push.status'])
  const [supported, setSupported] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [here, setHere] = useState<boolean>(() => Boolean(deviceToken()))

  useEffect(() => {
    let live = true
    void browserSupportsPush().then((ok) => live && setSupported(ok))
    return () => {
      live = false
    }
  }, [])

  const denied = typeof Notification !== 'undefined' && Notification.permission === 'denied'
  const state: PushState = supported === false ? 'unsupported' : !config || !vapid || status.data?.configured === false ? 'unconfigured' : denied && !here ? 'denied' : here ? 'on' : 'off'

  const turnOn = async () => {
    if (!config) return
    setBusy(true)
    setError(null)
    try {
      const token = await enableDevicePush(config, vapid)
      await register.mutateAsync({ token, label: navigator.userAgent.slice(0, 80) })
      setHere(true)
      toast.success(t('Notifikasi dihidupkan pada peranti ini.'))
    } catch (e) {
      setError(e instanceof Error && e.message === 'denied' ? t('Kebenaran notifikasi ditolak. Benarkan dalam tetapan pelayar anda.') : t('Tidak dapat menghidupkan notifikasi pada peranti ini.'))
    } finally {
      setBusy(false)
    }
  }

  const turnOff = async () => {
    setBusy(true)
    const token = await disableDevicePush(config)
    try {
      if (token) await unregister.mutateAsync({ token }).catch(() => undefined)
    } finally {
      setHere(false)
      setBusy(false)
    }
  }

  return (
    <section aria-labelledby="dp-h" className="rounded-card border border-line bg-soft/40 p-4">
      <h3 id="dp-h" className="flex items-center gap-2 text-body font-bold">
        <BellRing className="size-4 text-link" aria-hidden />
        {t('Notifikasi pada peranti ini')}
      </h3>
      <p className="mt-1 text-caption text-slate">{t('Terima pengumuman, memo dan kenyataan media JPP seperti notifikasi aplikasi, walaupun NoVA tidak dibuka.')}</p>
      {state === 'unsupported' && (
        <p className="mt-2 flex items-start gap-2 text-caption text-slate">
          <Smartphone className="mt-0.5 size-4 shrink-0" aria-hidden />
          {t('Pelayar ini tidak menyokong notifikasi. Pada iPhone/iPad, tambahkan NoVA ke Skrin Utama dahulu (Kongsi → Tambah ke Skrin Utama), kemudian buka dari sana.')}
        </p>
      )}
      {state === 'unconfigured' && <p className="mt-2 text-caption text-slate">{t('Notifikasi peranti belum disediakan oleh pentadbir.')}</p>}
      {state === 'denied' && <p className="mt-2 text-caption text-slate">{t('Notifikasi disekat untuk laman ini. Benarkan dalam tetapan pelayar, kemudian cuba lagi.')}</p>}
      {(state === 'off' || state === 'on' || state === 'denied') && (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          {state === 'on' ? (
            <Button variant="secondary" loading={busy} onClick={() => void turnOff()}>
              {t('Matikan pada peranti ini')}
            </Button>
          ) : (
            <Button loading={busy} disabled={state === 'denied'} onClick={() => void turnOn()}>
              {t('Hidupkan notifikasi')}
            </Button>
          )}
          {status.data && <span className="text-caption text-slate">{t('Peranti berdaftar: {n}', { n: status.data.devices })}</span>}
        </div>
      )}
      {error && <Notice className="mt-3">{error}</Notice>}
    </section>
  )
}

import { ArrowLeft, ArrowLeftRight, ArrowRight, CalendarDays, Check, FileText, FileStack, Megaphone, ListChecks, Mail, RotateCcw, UserRound } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/app/auth-context'
import { Mascot } from '@/components/brand/mascot'
import { useDisplayName } from '@/components/shell/profile-menu'
import { Button } from '@/components/ui/button'
import { useTileOrder } from '@/hooks/use-tile-order'
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { Skeleton } from '@/components/ui/skeleton'
import { StatusBadge } from '@/components/ui/status-badge'
import { useGatewayQuery } from '@/hooks/use-gateway'
import { t } from '@/i18n'
import { Cms } from '@/lib/content'
import { formatDate, formatDateTime } from '@/lib/format'
import { REF_STATUS_UI } from '@/lib/status-ui'
import { AnnouncementCard } from '../board/board-page'

function greeting(): string {
  const h = new Date().getHours()
  return h < 12 ? t('Selamat pagi') : h < 15 ? t('Selamat tengah hari') : h < 19 ? t('Selamat petang') : t('Selamat malam')
}

/** Ruang Kerja: what a JPP member can do — notices, meetings, request a reference number, templates, e-OPR. */
export function MemberHome() {
  const { roles, state, mode } = useAuth()
  const name = useDisplayName()
  const me = state.status === 'signed_in' ? state.me : null
  const q = useGatewayQuery('dashboard.summary', {}, { enabled: mode === 'live' && roles.some((r) => r !== 'system_admin') })
  const d = q.data
  const position = [me?.membership?.position, me?.membership?.bureau].filter(Boolean).join(' · ')
  const tiles = [
    { to: '/workspace/portal-saya', icon: UserRound, title: t('Portal Saya'), text: t('Permohonan, penilaian dan tindakan anda') },
    { to: '/workspace/papan-notis', icon: Megaphone, title: t('Notis & Pengumuman'), text: t('Baca notis dan makluman terkini JPP') },
    { to: '/workspace/e-mesyuarat', icon: CalendarDays, title: t('Mesyuarat'), text: t('Jadual mesyuarat dan tindakan susulan anda') },
    { to: '/workspace/e-surat', icon: Mail, title: t('Mohon nombor rujukan'), text: t('Muat naik surat untuk kelulusan SUAK') },
    { to: '/workspace/hab-templat', icon: FileStack, title: t('Templat'), text: t('Muat turun atau isi templat rasmi') },
    { to: '/workspace/e-opr', icon: FileText, title: t('e-OPR'), text: t('Bina atau muat naik laporan program anda') },
  ]
  const mine = d?.myReferenceByStatus ?? {}
  const [arranging, setArranging] = useState(false)
  const { order, move, reset, customised } = useTileOrder(me?.email ?? '', tiles.map((x) => x.to))
  const sorted = order.map((id) => tiles.find((x) => x.to === id)!).filter(Boolean)

  return (
    <div className="space-y-6">
      <section aria-label={t('Sambutan')} className="relative overflow-hidden rounded-hero border border-line/70 bg-paper p-6 shadow-soft md:p-10">
        <div className="grid items-center gap-6 md:grid-cols-[1fr_auto]">
          <div>
            <p className="font-mono text-micro uppercase tracking-[0.14em] text-link">{[position, me?.activeSession?.name].filter(Boolean).join(' · ') || t('Ahli JPP')}</p>
            <h1 className="mt-2 max-w-2xl text-h1 font-semibold tracking-[-0.02em] text-heading">
              <Cms id="member.hero.title" ms="Ruang Kerja anda." />
            </h1>
            <p className="mt-3 max-w-xl text-body-lg text-slate">
              {name ? <strong className="font-semibold text-heading">{`${greeting()}, ${name}. `}</strong> : null}
              <Cms id="member.hero.text" ms="Apa yang perlu anda buat hari ini? Mulakan dari kad di bawah." multiline />
            </p>
          </div>
          <Mascot pose="wave" size={180} className="hidden md:block" />
        </div>
      </section>

      <section aria-label={t('Tindakan pantas')} className="space-y-3">
        <div className="flex items-center justify-end gap-2">
          {arranging && customised && <Button size="sm" variant="tertiary" onClick={reset}><RotateCcw />{t('Set semula susunan')}</Button>}
          <Button size="sm" variant="secondary" aria-pressed={arranging} onClick={() => setArranging((v) => !v)}>
            {arranging ? <Check /> : <ArrowLeftRight />}
            {arranging ? t('Selesai menyusun') : t('Susun ikon')}
          </Button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {sorted.map((x, i) => (
            <div key={x.to} className="relative">
              <Link to={x.to} className="group card-lift flex h-full flex-col gap-3 rounded-card border border-line/70 bg-paper p-5 shadow-soft" aria-disabled={arranging} onClick={(e) => arranging && e.preventDefault()}>
                <span className="grid size-12 place-items-center rounded-2xl bg-soft text-link transition-colors group-hover:bg-blue group-hover:text-white">
                  <x.icon className="size-6" aria-hidden />
                </span>
                <span>
                  <span className="block font-display text-body-lg font-semibold text-heading">{x.title}</span>
                  <span className="mt-0.5 block text-caption text-slate">{x.text}</span>
                </span>
              </Link>
              {arranging && (
                <span className="absolute top-2 right-2 flex gap-1">
                  <button type="button" disabled={i === 0} onClick={() => move(x.to, -1)} aria-label={t('Alihkan {title} ke depan', { title: x.title })} className="grid size-9 place-items-center rounded-full border border-line bg-paper text-heading shadow-soft disabled:opacity-40"><ArrowLeft className="size-4" aria-hidden /></button>
                  <button type="button" disabled={i === sorted.length - 1} onClick={() => move(x.to, 1)} aria-label={t('Alihkan {title} ke belakang', { title: x.title })} className="grid size-9 place-items-center rounded-full border border-line bg-paper text-heading shadow-soft disabled:opacity-40"><ArrowRight className="size-4" aria-hidden /></button>
                </span>
              )}
            </div>
          ))}
        </div>
      </section>

      {q.isError && <p role="alert" className="rounded-input border border-red/30 bg-red-100 p-3 text-caption text-red">{q.error.message}</p>}

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <section aria-labelledby="mh-board" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 id="mh-board" className="text-h3 font-bold">{t('Notis terkini')}</h2>
            <Link to="/workspace/papan-notis" className="text-caption font-semibold text-link hover:underline">{t('Lihat semua')}</Link>
          </div>
          {q.isPending && mode === 'live' ? (
            <Skeleton className="h-24 w-full" />
          ) : d && d.board.length > 0 ? (
            <ul className="space-y-3">{d.board.slice(0, 3).map((a) => <li key={a.id}><AnnouncementCard a={a} /></li>)}</ul>
          ) : (
            <Card><EmptyState icon={Megaphone} title={t('Tiada notis aktif')} description={t('Notis terkini dari Sekretariat akan muncul di sini.')} /></Card>
          )}
        </section>

        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle>{t('Mesyuarat akan datang')}</CardTitle></CardHeader>
            {d?.nextMeeting ? (
              <CardBody>
                <Link to={`/workspace/e-mesyuarat/${d.nextMeeting.id}`} className="block rounded-input hover:bg-ice">
                  <p className="font-semibold text-heading">{d.nextMeeting.title}</p>
                  <p className="text-caption text-slate">{formatDateTime(d.nextMeeting.startsAt)}</p>
                  <p className="text-caption text-slate">{d.nextMeeting.location || t('Atas talian')}</p>
                </Link>
              </CardBody>
            ) : (
              <EmptyState compact icon={CalendarDays} pose="calendar" title={t('Tiada mesyuarat dijadualkan')} description={t('Mesyuarat dan status persediaan akan dipaparkan di sini.')} />
            )}
          </Card>

          <Card>
            <CardHeader><CardTitle>{t('Permohonan nombor rujukan saya')}</CardTitle></CardHeader>
            {Object.keys(mine).length > 0 ? (
              <CardBody>
                <ul className="flex flex-wrap gap-2">
                  {(Object.entries(mine) as [keyof typeof REF_STATUS_UI, number][]).map(([s, n]) => (
                    <li key={s}><StatusBadge tone={REF_STATUS_UI[s].tone}>{REF_STATUS_UI[s].label} · {n}</StatusBadge></li>
                  ))}
                </ul>
                <Link to="/workspace/e-surat" className="mt-3 inline-block text-caption font-semibold text-link hover:underline">{t('Buka e-Surat')}</Link>
              </CardBody>
            ) : (
              <EmptyState compact icon={Mail} title={t('Belum ada permohonan')} description={t('Muat naik surat anda untuk mendapatkan nombor rujukan daripada SUAK.')} />
            )}
          </Card>

          <Card>
            <CardHeader><CardTitle>{t('Tindakan saya')}</CardTitle></CardHeader>
            {d && d.openActions.length > 0 ? (
              <ul className="divide-y divide-line">
                {d.openActions.slice(0, 5).map((a) => (
                  <li key={a.id}>
                    <Link to={`/workspace/e-mesyuarat/${a.meetingId}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-ice">
                      <span><span className="block text-body font-semibold text-heading">{a.description}</span><span className="text-caption text-slate">{a.meetingTitle} · {formatDate(a.dueDate)}</span></span>
                      {a.overdue && <StatusBadge tone="rejected">{t('Lewat')}</StatusBadge>}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState compact icon={ListChecks} pose="thumbsup" title={t('Tiada tindakan tertunggak')} description={t('Tindakan susulan mesyuarat yang diberikan kepada anda akan muncul di sini.')} />
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}

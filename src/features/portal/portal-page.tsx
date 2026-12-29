import { CalendarCheck, Check, ChevronDown, Circle, Star, X } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { RefRequestView } from '@shared/api-contract'
import { useAuth } from '@/app/auth-context'
import { useDisplayName } from '@/components/shell/profile-menu'
import { Button } from '@/components/ui/button'
import { Card, CardBody } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Dialog } from '@/components/ui/dialog'
import { TextAreaField } from '@/components/ui/form-field'
import { PageHeader } from '@/components/ui/page-header'
import { QueryState } from '@/components/ui/query-state'
import { StatusBadge } from '@/components/ui/status-badge'
import { useToast } from '@/components/ui/toast'
import { useGatewayMutation, useGatewayQuery } from '@/hooks/use-gateway'
import { useGameOn } from '@/hooks/use-site'
import { t } from '@/i18n'
import { cn } from '@/lib/cn'
import { formatDate, formatDateTime } from '@/lib/format'
import { REF_STATUS_UI } from '@/lib/status-ui'

interface Step {
  label: string
  at: string
  state: 'done' | 'current' | 'todo' | 'stopped'
}

/** The timeline of one request: Dihantar › Dalam semakan › Diluluskan (or Ditolak / Dibatalkan), with date and time where known. */
export function timelineOf(r: RefRequestView): Step[] {
  if (r.status === 'cancelled') return [{ label: t('Dihantar'), at: r.createdAt, state: 'done' }, { label: t('Dibatalkan'), at: '', state: 'stopped' }]
  if (r.status === 'draft') return [{ label: t('Draf'), at: r.createdAt, state: 'current' }, { label: t('Dihantar'), at: '', state: 'todo' }]
  const decided = r.status === 'approved' || r.status === 'rejected'
  return [
    { label: t('Dihantar'), at: r.createdAt, state: 'done' },
    { label: t('Dalam semakan'), at: '', state: decided ? 'done' : 'current' },
    { label: r.status === 'rejected' ? t('Ditolak') : t('Diluluskan'), at: decided ? r.reviewedAt : '', state: r.status === 'approved' ? 'done' : r.status === 'rejected' ? 'stopped' : 'todo' },
  ]
}

function Timeline({ steps }: { steps: Step[] }) {
  return (
    <ol className="mt-3 flex flex-wrap items-start gap-x-6 gap-y-3">
      {steps.map((s) => (
        <li key={s.label} className="flex items-start gap-2" aria-current={s.state === 'current' ? 'step' : undefined}>
          <span className={cn('mt-0.5 grid size-5 shrink-0 place-items-center rounded-full', s.state === 'done' && 'bg-green-100 text-green', s.state === 'current' && 'bg-blue-100 text-link ring-2 ring-blue/40', s.state === 'todo' && 'bg-slate-100 text-slate', s.state === 'stopped' && 'bg-red-100 text-red')}>
            {s.state === 'done' ? <Check className="size-3" aria-hidden /> : s.state === 'stopped' ? <X className="size-3" aria-hidden /> : <Circle className="size-2" aria-hidden />}
          </span>
          <span>
            <span className="block text-caption font-semibold text-heading">{t(s.label)}</span>
            {s.at && <span className="block text-micro text-slate">{formatDateTime(s.at)}</span>}
          </span>
        </li>
      ))}
    </ol>
  )
}

function Stars({ value, onChange }: { value: number; onChange?: (n: number) => void }) {
  return (
    <div role={onChange ? 'radiogroup' : 'img'} aria-label={t('{n} daripada 5 bintang', { n: value })} className="flex gap-1">
      {[1, 2, 3, 4, 5].map((n) =>
        onChange ? (
          <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={t('{n} bintang', { n })} onClick={() => onChange(n)} className="grid size-10 place-items-center rounded-full hover:bg-soft">
            <Star className={cn('size-6', n <= value ? 'fill-amber text-amber' : 'text-slate')} aria-hidden />
          </button>
        ) : (
          <Star key={n} className={cn('size-4', n <= value ? 'fill-amber text-amber' : 'text-line')} aria-hidden />
        ),
      )}
    </div>
  )
}

function FeedbackDialog({ r, onClose }: { r: RefRequestView; onClose: () => void }) {
  const toast = useToast()
  const send = useGatewayMutation('ref.feedback', ['ref.request.list'])
  const [rating, setRating] = useState(r.feedbackRating)
  const [note, setNote] = useState(r.feedbackNote)
  return (
    <Dialog open onClose={onClose} title={t('Nilai perkhidmatan')} description={r.subject} footer={<><Button variant="secondary" onClick={onClose}>{t('Batal')}</Button><Button disabled={rating < 1} loading={send.isPending} onClick={() => send.mutate({ id: r.id, rating, note }, { onSuccess: () => (toast.success(t('Terima kasih atas penilaian anda.')), onClose()) })}>{t('Hantar')}</Button></>}>
      <div className="space-y-4">
        <Stars value={rating} onChange={setRating} />
        <TextAreaField label={t('Satu sebab (pilihan)')} rows={3} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
        {send.error && <p role="alert" className="text-caption text-red">{send.error.message}</p>}
      </div>
    </Dialog>
  )
}

function RequestCard({ r }: { r: RefRequestView }) {
  const toast = useToast()
  const cancel = useGatewayMutation('ref.request.cancel', ['ref.request.list', 'dashboard.summary'])
  const [confirm, setConfirm] = useState(false)
  const [rate, setRate] = useState(false)
  const ui = REF_STATUS_UI[r.status]
  return (
    <Card>
      <CardBody>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-display text-body-lg font-semibold text-heading">{r.subject}</p>
            <p className="text-caption text-slate">{r.letterTypeLabel || r.letterType} · {r.applicationId} · {formatDate(r.createdAt)}</p>
          </div>
          <StatusBadge tone={ui.tone}>{t(ui.label)}</StatusBadge>
        </div>
        <Timeline steps={timelineOf(r)} />
        {r.referenceNumber && <p className="mt-3 font-mono text-caption text-link">{r.referenceNumber}{r.voided && ` · ${t('dibatalkan')}`}</p>}
        {r.status === 'rejected' && r.reviewNote && <p className="mt-3 rounded-input border border-red/30 bg-red-100 p-3 text-caption text-ink"><strong>{t('Sebab penolakan')}:</strong> {r.reviewNote}</p>}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Link to="/workspace/e-surat" className="text-caption font-semibold text-link hover:underline">{t('Buka di e-Surat')}</Link>
          {r.status === 'submitted' && <Button size="sm" variant="secondary" onClick={() => setConfirm(true)}>{t('Batalkan permohonan')}</Button>}
          {r.status === 'approved' && (r.feedbackRating > 0 ? <span className="flex items-center gap-2 text-caption text-slate"><Stars value={r.feedbackRating} />{t('Terima kasih!')}</span> : <Button size="sm" onClick={() => setRate(true)}><Star />{t('Nilai')}</Button>)}
        </div>
      </CardBody>
      <ConfirmDialog open={confirm} title={t('Batalkan permohonan ini?')} description={t('Permohonan yang dibatalkan tidak akan disemak oleh SUAK.')} confirmLabel={t('Batalkan permohonan')} destructive pending={cancel.isPending} error={cancel.error?.message} onClose={() => setConfirm(false)} onConfirm={() => cancel.mutate({ id: r.id }, { onSuccess: () => (toast.success(t('Permohonan dibatalkan.')), setConfirm(false)) })} />
      {rate && <FeedbackDialog r={r} onClose={() => setRate(false)} />}
    </Card>
  )
}

const ATTENDANCE_BADGES = [3, 5, 10] as const

/** Portal Saya: everything of mine in one place. Requests are grouped (in review first, finished folded) with a timeline each. */
export function PortalPage() {
  const { state } = useAuth()
  const name = useDisplayName()
  const me = state.status === 'signed_in' ? state.me : null
  const q = useGatewayQuery('ref.request.list', { scope: 'mine' })
  const dash = useGatewayQuery('dashboard.summary', {})
  const gameOn = useGameOn()
  const streak = useGatewayQuery('mtg.streak', {}, { enabled: gameOn }).data
  const [open, setOpen] = useState(false)
  const profile = [me?.membership?.position, me?.membership?.bureau].filter(Boolean).join(' · ')
  return (
    <div className="space-y-8">
      <PageHeader eyebrow={t('Portal Saya')} title={t('Portal Saya')} description={t('Permohonan, nombor rujukan, tindakan dan penilaian anda di satu tempat.')} />
      <Card>
        <CardBody className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="font-display text-body-lg font-semibold text-heading">{name}</p>
            <p className="text-caption text-slate">{me?.email}</p>
            {profile ? <p className="mt-1 text-caption text-heading">{profile}</p> : <p className="mt-1 text-caption text-slate">{t('Jawatan dan biro ditetapkan oleh SUAK.')}</p>}
          </div>
          <Link to="/workspace/e-surat" className="inline-flex min-h-10 items-center rounded-input bg-blue px-4 text-body font-semibold text-white hover:bg-navy">{t('Mohon nombor rujukan')}</Link>
        </CardBody>
      </Card>

      {gameOn && streak && streak.counted > 0 && (
        <section aria-labelledby="pm-streak" className="space-y-3 rounded-[1.75rem] border border-line bg-paper p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="pm-streak" className="font-display text-h3 font-semibold text-heading">{t('Kehadiran mesyuarat berturut-turut')}</h2>
            <span className="text-caption text-slate tabular">{t('Sekarang {n} · terbaik {best}', { n: streak.current, best: streak.best })}</span>
          </div>
          <p className="text-caption text-slate">{t('Dikira daripada kehadiran yang telah disahkan. Mesyuarat yang anda dimaafkan atau dikecualikan dilangkau; ketidakhadiran tanpa sebab menamatkan kiraan. Hanya anda yang melihat ini.')}</p>
          <ul className="flex flex-wrap gap-2" aria-label={t('Lencana kehadiran')}>
            {ATTENDANCE_BADGES.map((n) => (
              <li key={n} className={cn('inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-micro font-semibold', streak.best >= n ? 'border-transparent bg-lime text-navy-900' : 'border-line text-slate')}>
                <CalendarCheck className="size-3.5" aria-hidden /> {t('{n} mesyuarat', { n })}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="pm-req" className="space-y-3">
        <h2 id="pm-req" className="text-h3 font-semibold">{t('Permohonan saya')}</h2>
        <QueryState query={q} isEmpty={(d) => d.length === 0} empty={{ pose: 'search', title: t('Belum ada permohonan'), description: t('Muat naik surat anda di e-Surat untuk mendapatkan nombor rujukan.') }}>
          {(rows) => {
            const active = rows.filter((r) => r.status === 'draft' || r.status === 'submitted')
            const done = rows.filter((r) => r.status !== 'draft' && r.status !== 'submitted')
            return (
              <div className="space-y-4">
                {active.length === 0 && <p className="text-caption text-slate">{t('Tiada permohonan dalam semakan.')}</p>}
                {active.map((r) => <RequestCard key={r.id} r={r} />)}
                {done.length > 0 && (
                  <div>
                    <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="flex min-h-11 items-center gap-2 text-caption font-semibold text-link">
                      <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} aria-hidden />
                      {t('Selesai')} · {done.length}
                    </button>
                    {open && <div className="mt-3 space-y-4">{done.map((r) => <RequestCard key={r.id} r={r} />)}</div>}
                  </div>
                )}
              </div>
            )
          }}
        </QueryState>
      </section>

      <section aria-labelledby="pm-act" className="space-y-3">
        <h2 id="pm-act" className="text-h3 font-semibold">{t('Tindakan dan peringatan')}</h2>
        <Card>
          {dash.data && dash.data.openActions.length > 0 ? (
            <ul className="divide-y divide-line">
              {dash.data.openActions.map((a) => (
                <li key={a.id}>
                  <Link to={`/workspace/e-mesyuarat/${a.meetingId}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-ice">
                    <span><span className="block font-semibold text-heading">{a.description}</span><span className="text-caption text-slate">{a.meetingTitle} · {t('tarikh akhir')} {formatDate(a.dueDate)}</span></span>
                    {a.overdue && <StatusBadge tone="rejected">{t('Lewat')}</StatusBadge>}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="p-5 text-caption text-slate">{t('Tiada tindakan tertunggak. Peringatan dihantar melalui e-mel mengikut pilihan e-mel anda.')}</p>
          )}
        </Card>
      </section>
    </div>
  )
}

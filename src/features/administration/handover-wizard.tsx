import { ArrowLeft, ArrowRight, Check } from 'lucide-react'
import { useState } from 'react'
import type { HandoverPayload } from '@shared/api-contract'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { FormField } from '@/components/ui/form-field'
import { useToast } from '@/components/ui/toast'
import { useGatewayMutation } from '@/hooks/use-gateway'
import { cn } from '@/lib/cn'
import { t } from '@/i18n'
import { formatDate } from './labels'

const MEMBER_CHOICES: { value: HandoverPayload['members']; title: string; text: string }[] = [
  { value: 'positions', title: 'Bawa ahli dan jawatan', text: 'Semua ahli aktif dibawa dengan jawatan dan biro yang sama.' },
  { value: 'people', title: 'Bawa nama sahaja', text: 'Ahli dibawa tanpa jawatan; SUAK mengisi jawatan baharu kemudian.' },
  { value: 'none', title: 'Mulakan kosong', text: 'Tiada ahli dibawa. Daftar semula di Tetapan & Akses → Pengguna.' },
]

/**
 * Yearly session handover: archive the old session, start the new one, roll the reference series over and carry members
 * across, in one confirmed step (the gateway does it all or nothing).
 */
export function HandoverWizard({ open, onClose, currentName }: { open: boolean; onClose: () => void; currentName: string | null }) {
  const toast = useToast()
  const run = useGatewayMutation('admin.sessions.handover', ['admin.sessions.list', 'session.active', 'admin.series.list', 'admin.users.list', 'public.leaders'])
  const [step, setStep] = useState(0)
  const [form, setForm] = useState<HandoverPayload>({ name: '', startDate: '', endDate: '', members: 'positions', rollSeries: true })
  const [error, setError] = useState<string | null>(null)
  const close = () => {
    setStep(0)
    setError(null)
    run.reset()
    onClose()
  }
  const next = () => {
    if (step === 0) {
      if (!form.name.trim() || !form.startDate || !form.endDate) return setError(t('Lengkapkan semua medan.'))
      if (form.endDate < form.startDate) return setError(t('Tarikh tamat mesti selepas tarikh mula.'))
    }
    setError(null)
    setStep((s) => s + 1)
  }
  const steps = [t('Sesi baharu'), t('Ahli dan siri'), t('Sahkan')]
  const memberLabel = MEMBER_CHOICES.find((m) => m.value === form.members)!.title
  return (
    <Dialog
      open={open}
      onClose={close}
      size="lg"
      title={t('Serah tugas sesi')}
      description={currentName ? t('{name} akan diarkibkan dan sesi baharu menjadi aktif.', { name: currentName }) : t('Sesi baharu akan menjadi aktif.')}
      footer={
        <>
          <Button variant="secondary" onClick={step === 0 ? close : () => setStep((s) => s - 1)}>
            {step === 0 ? t('Batal') : (<><ArrowLeft />{t('Kembali')}</>)}
          </Button>
          {step < 2 ? (
            <Button onClick={next}>{t('Seterusnya')}<ArrowRight /></Button>
          ) : (
            <Button
              loading={run.isPending}
              onClick={() =>
                run.mutate(form, {
                  onSuccess: (r) => {
                    toast.success(t('Serah tugas selesai: {n} ahli dibawa, {s} siri baharu.', { n: r.membersCarried, s: r.seriesRolled }))
                    close()
                  },
                })
              }
            >
              <Check />
              {t('Serah tugas sekarang')}
            </Button>
          )}
        </>
      }
    >
      <ol className="mb-5 flex gap-2" aria-label={t('Langkah')}>
        {steps.map((s, i) => (
          <li key={s} aria-current={i === step ? 'step' : undefined} className={cn('flex-1 rounded-full px-3 py-1.5 text-center text-micro font-semibold', i === step ? 'bg-blue text-white' : i < step ? 'bg-blue-100 text-link' : 'bg-soft text-slate')}>
            {i + 1}. {s}
          </li>
        ))}
      </ol>
      {step === 0 && (
        <div className="space-y-4">
          <FormField label={t('Nama sesi')} placeholder={t('cth. Legasi Ke-73 · Sesi 2027/2028')} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={120} required />
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label={t('Tarikh mula')} type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} required />
            <FormField label={t('Tarikh tamat')} type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} required />
          </div>
        </div>
      )}
      {step === 1 && (
        <div className="space-y-5">
          <fieldset>
            <legend className="mb-2 text-caption font-semibold text-heading">{t('Ahli JPP')}</legend>
            <div role="radiogroup" className="space-y-2">
              {MEMBER_CHOICES.map((m) => (
                <label key={m.value} className={cn('flex cursor-pointer items-start gap-3 rounded-card border p-3', form.members === m.value ? 'border-blue bg-soft' : 'border-line hover:bg-ice')}>
                  <input type="radio" name="handover-members" className="mt-1 size-4 accent-[var(--color-blue)]" checked={form.members === m.value} onChange={() => setForm({ ...form, members: m.value })} />
                  <span><span className="block font-semibold text-heading">{t(m.title)}</span><span className="block text-caption text-slate">{t(m.text)}</span></span>
                </label>
              ))}
            </div>
          </fieldset>
          <label className="flex cursor-pointer items-start gap-3 rounded-card border border-line p-3 hover:bg-ice">
            <input type="checkbox" className="mt-1 size-4 accent-[var(--color-blue)]" checked={form.rollSeries} onChange={(e) => setForm({ ...form, rollSeries: e.target.checked })} />
            <span>
              <span className="block font-semibold text-heading">{t('Mulakan siri nombor rujukan tahun baharu')}</span>
              <span className="block text-caption text-slate">{t('Format, kategori dan nombor fail yang sama; nombor turutan bermula pada 1. Siri tahun lalu kekal sebagai rekod.')}</span>
            </span>
          </label>
        </div>
      )}
      {step === 2 && (
        <div className="space-y-3 text-body">
          <dl className="grid gap-2 rounded-card border border-line bg-ice/60 p-4 text-caption sm:grid-cols-[auto_1fr]">
            <dt className="text-slate">{t('Sesi baharu')}</dt><dd className="font-semibold text-heading">{form.name}</dd>
            <dt className="text-slate">{t('Tempoh')}</dt><dd className="text-heading">{formatDate(form.startDate)} — {formatDate(form.endDate)}</dd>
            <dt className="text-slate">{t('Ahli')}</dt><dd className="text-heading">{t(memberLabel)}</dd>
            <dt className="text-slate">{t('Siri nombor')}</dt><dd className="text-heading">{form.rollSeries ? t('Siri baharu untuk tahun baharu') : t('Tidak diubah')}</dd>
          </dl>
          <p className="rounded-input border border-amber/30 bg-amber-100 p-3 text-caption text-ink">{t('Sesi lama diarkibkan dan tidak boleh diaktifkan semula. Langkah ini dicatat dalam log audit.')}</p>
        </div>
      )}
      {(error || run.error) && <p role="alert" className="mt-4 rounded-input border border-red/30 bg-red-100 p-3 text-caption text-red">{error ?? run.error?.message}</p>}
    </Dialog>
  )
}

import { ShieldAlert } from 'lucide-react'
import { useState } from 'react'
import type { AnonymiseResult } from '@shared/api-contract'
import { Button } from '@/components/ui/button'
import { Card, CardBody } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { FormField } from '@/components/ui/form-field'
import { useToast } from '@/components/ui/toast'
import { useGatewayMutation } from '@/hooks/use-gateway'
import { t } from '@/i18n'

/** Panel Pentadbir → Data (SUAK only): anonymise finished records older than a year. Always previews first. */
export function DataPage() {
  const toast = useToast()
  const run = useGatewayMutation('admin.anonymise')
  const [limit] = useState(() => new Date(Date.now() - 366 * 864e5).toISOString().slice(0, 10))
  const [cutoff, setCutoff] = useState(limit)
  const [preview, setPreview] = useState<AnonymiseResult | null>(null)
  const [confirm, setConfirm] = useState(false)
  return (
    <section aria-labelledby="dt-h" className="space-y-4">
      <h2 id="dt-h" className="text-h3 font-semibold">{t('Anonimkan rekod lama')}</h2>
      <Card>
        <CardBody className="space-y-4">
          <p className="text-body text-slate">{t('Permohonan yang telah selesai sebelum tarikh had hilang teks, surat yang dimuat naik dan nama pemohon. Nombor rujukan yang dikeluarkan, bilangan dan log audit kekal. Tarikh had mesti sekurang-kurangnya setahun yang lalu.')}</p>
          <div className="flex flex-wrap items-end gap-3">
            <FormField label={t('Tarikh had')} type="date" max={limit} value={cutoff} onChange={(e) => (setCutoff(e.target.value), setPreview(null))} />
            <Button variant="secondary" loading={run.isPending && !confirm} onClick={() => run.mutate({ cutoff, dryRun: true }, { onSuccess: setPreview })}>{t('Semak dahulu')}</Button>
          </div>
          {run.error && <p role="alert" className="text-caption text-red">{run.error.message}</p>}
          {preview && (
            <div className="rounded-card border border-amber/40 bg-amber-100 p-4 text-caption text-ink" role="status">
              <p className="flex items-center gap-2 font-semibold"><ShieldAlert className="size-4" aria-hidden />{t('Akan dianonimkan: {n} permohonan, {f} fail, {r} penerima notis, {a} alasan kehadiran.', { n: preview.requests, f: preview.files, r: preview.recipients, a: preview.reasons })}</p>
              <Button className="mt-3" variant="destructive" disabled={preview.requests + preview.recipients + preview.reasons === 0} onClick={() => setConfirm(true)}>{t('Anonimkan sekarang')}</Button>
            </div>
          )}
        </CardBody>
      </Card>
      <ConfirmDialog
        open={confirm}
        title={t('Anonimkan rekod lama?')}
        description={t('Langkah ini tidak boleh dibatalkan. Buat sandaran dahulu di Tetapan jika belum.')}
        confirmLabel={t('Anonimkan')}
        destructive
        pending={run.isPending}
        error={run.error?.message}
        onClose={() => setConfirm(false)}
        onConfirm={() => run.mutate({ cutoff, dryRun: false }, { onSuccess: (r) => (toast.success(t('{n} permohonan dianonimkan.', { n: r.requests })), setConfirm(false), setPreview(null)) })}
      />
    </section>
  )
}

import { ArrowLeft, Download, FileDown } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import type { DownloadResult } from '@shared/api-contract'
import { useAuth } from '@/app/auth-context'
import { Button } from '@/components/ui/button'
import { Card, CardBody } from '@/components/ui/card'
import { FormField, Notice, TextAreaField } from '@/components/ui/form-field'
import { PageHeader } from '@/components/ui/page-header'
import { QueryState } from '@/components/ui/query-state'
import { useToast } from '@/components/ui/toast'
import { useDownloader, useGatewayQuery } from '@/hooks/use-gateway'
import { useDraft } from '@/hooks/use-draft'
import { t } from '@/i18n'
import { callApi } from '@/lib/api'
import { saveFile } from '@/lib/files'
import { fillTemplate } from '@/lib/template-files'

/**
 * Option 2 for an official template: type the answers here and download the template with every blank already filled in.
 * Everything happens in the browser; nothing typed here is sent to the server. The template's own wording is untouched.
 */
export function TemplateFillPage() {
  const { id = '' } = useParams()
  const q = useGatewayQuery('tpl.list', {})
  const tpl = q.data?.find((x) => x.id === id)
  const download = useDownloader()
  const { getToken } = useAuth()
  const toast = useToast()
  const [file, setFile] = useState<DownloadResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const draft = useDraft<Record<string, string>>(`tplfill.${id}`, {})

  useEffect(() => {
    if (!tpl || file) return
    let live = true
    void getToken().then((token) => callApi('tpl.download', { id }, { token })).then((f) => live && setFile(f)).catch((e: unknown) => live && setError(e instanceof Error ? e.message : t('Fail tidak dapat dimuat turun.')))
    return () => {
      live = false
    }
  }, [tpl, id, file, getToken])

  const generate = async () => {
    if (!tpl || !file) return
    setBusy(true)
    setError(null)
    try {
      const out = await fillTemplate(file, tpl.fields, draft.value)
      saveFile(out)
      toast.success(t('Fail yang diisi telah dimuat turun.'))
    } catch (e) {
      setError(e instanceof Error ? e.message : t('Fail tidak dapat diisi.'))
    } finally {
      setBusy(false)
    }
  }

  const filled = tpl ? tpl.fields.filter((f) => draft.value[f.id]?.trim()).length : 0

  return (
    <div className="space-y-6">
      <Link to="/workspace/hab-templat" className="inline-flex items-center gap-1.5 text-caption font-semibold text-link hover:underline">
        <ArrowLeft className="size-4" aria-hidden />
        {t('Kembali ke Templat')}
      </Link>
      <QueryState query={q} isEmpty={() => !tpl} empty={{ icon: FileDown, title: t('Templat tidak ditemui.') }}>
        {() =>
          tpl && (
            <>
              <PageHeader eyebrow={t('Isi dalam talian')} title={tpl.title} description={t('Isi ruang kosong di bawah. Fail yang dimuat turun ialah templat rasmi dengan jawapan anda; semak sebelum menghantar atau mencetak.')} />
              <Notice tone="info">{t('Apa yang anda taip kekal dalam pelayar anda dan tidak dihantar ke pelayan. Anda juga boleh memuat turun templat kosong untuk dicetak.')}</Notice>
              {draft.restored && (
                <p role="status" className="flex flex-wrap items-center gap-3 rounded-input border border-blue/30 bg-soft p-2.5 text-caption text-ink">
                  {t('Jawapan yang belum dimuat turun dipulihkan.')}
                  <button type="button" className="font-semibold text-link hover:underline" onClick={draft.discard}>{t('Mula semula')}</button>
                </p>
              )}
              <Card>
                <CardBody>
                  <form
                    className="grid gap-4 md:grid-cols-2"
                    noValidate
                    onSubmit={(e) => {
                      e.preventDefault()
                      void generate()
                    }}
                  >
                    {tpl.fields.map((f) =>
                      f.type === 'textarea' ? (
                        <div key={f.id} className="md:col-span-2">
                          <TextAreaField label={f.label} rows={3} value={draft.value[f.id] ?? ''} maxLength={600} onChange={(e) => draft.setValue({ ...draft.value, [f.id]: e.target.value })} />
                        </div>
                      ) : (
                        <FormField key={f.id} label={f.label} type={f.type === 'date' ? 'date' : 'text'} value={draft.value[f.id] ?? ''} maxLength={300} onChange={(e) => draft.setValue({ ...draft.value, [f.id]: e.target.value })} />
                      ),
                    )}
                  </form>
                </CardBody>
              </Card>
              {error && <Notice>{error}</Notice>}
              <div className="flex flex-wrap items-center gap-3">
                <Button size="lg" loading={busy} disabled={!file || filled === 0} onClick={() => void generate()}>
                  <FileDown />
                  {t('Muat turun fail yang diisi')}
                </Button>
                <Button size="lg" variant="secondary" onClick={() => void download('tpl.download', { id: tpl.id })}>
                  <Download />
                  {t('Muat turun templat kosong')}
                </Button>
                <span className="text-caption text-slate">{t('{done} daripada {total} medan diisi', { done: filled, total: tpl.fields.length })}</span>
              </div>
            </>
          )
        }
      </QueryState>
    </div>
  )
}

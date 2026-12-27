import { FileUp, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { docxHeadLines } from '@shared/docx-fields'
import { Button } from '@/components/ui/button'
import { Card, CardBody } from '@/components/ui/card'
import { Notice } from '@/components/ui/form-field'
import { useToast } from '@/components/ui/toast'
import { useGatewayMutation, useGatewayQuery } from '@/hooks/use-gateway'
import { FileError, dataUri, shrinkLogo } from '@/lib/files'
import { pdfHeadLines } from '@/lib/pdf-fields'
import { t } from '@/i18n'

const MAX = [120, 160, 200]

/** Tetapan → Kepala surat rasmi: SUAK uploads the official letterhead; NoVA detects it and uses it for every generated letter. */
export function LetterheadCard() {
  const toast = useToast()
  const q = useGatewayQuery('admin.letterhead.get', {})
  const save = useGatewayMutation('admin.letterhead.set', ['admin.letterhead.get'])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [draft, setDraft] = useState<{ lines: string[]; source: string } | null>(null)
  const cur = q.data

  const pick = async (files: FileList | null) => {
    const f = files?.[0]
    if (!f) return
    setBusy(true)
    setError(null)
    try {
      if (/^image\//.test(f.type)) {
        const image = await shrinkLogo(f, 1400, 850_000)
        save.mutate({ image, source: f.name }, { onSuccess: () => toast.success(t('Kepala surat rasmi disimpan.')) })
      } else if (/\.docx$/i.test(f.name) || /\.pdf$/i.test(f.name)) {
        const bytes = new Uint8Array(await f.arrayBuffer())
        const found = /\.pdf$/i.test(f.name) ? await pdfHeadLines(bytes) : docxHeadLines(bytes)
        if (!found.length) throw new FileError(t('Tiada teks kepala surat dapat dikesan dalam fail ini.'))
        setDraft({ lines: [found[0] ?? '', found[1] ?? '', found[2] ?? ''], source: f.name })
      } else throw new FileError(t('Gunakan imej PNG/JPG/WebP, atau fail DOCX/PDF surat rasmi.'))
    } catch (e) {
      setError(e instanceof Error ? e.message : t('Muat naik gagal.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <CardBody className="space-y-4">
        <div>
          <h3 className="text-body font-bold">{t('Kepala surat rasmi')}</h3>
          <p className="mt-1 text-caption text-slate">
            {t('Muat naik imej kepala surat rasmi, atau fail surat rasmi (DOCX/PDF). NoVA mengesan teks kepala surat daripada fail itu dan menjadikannya lalai bagi semua surat yang dijana. Perkataan dalam fail anda tidak diubah; semak sebelum menyimpan.')}
          </p>
        </div>
        {error && <Notice tone="error">{error}</Notice>}
        {cur?.image && (
          <div className="rounded-input border border-line bg-paper p-3">
            <img src={dataUri(cur.image)} alt={t('Kepala surat rasmi semasa')} className="max-h-28 max-w-full object-contain" />
          </div>
        )}
        {!cur?.image && cur && (
          <ol className="rounded-input border border-line bg-ice p-3 text-caption text-ink">
            {cur.lines.filter(Boolean).map((l, i) => <li key={i} className={i === 0 ? 'font-bold' : 'text-slate'}>{l}</li>)}
          </ol>
        )}
        {cur?.source && <p className="text-micro text-slate">{t('Sumber: {name}', { name: cur.source })}</p>}

        {draft && (
          <div className="space-y-2 rounded-input border border-blue/40 p-3">
            <p className="text-caption font-medium">{t('Dikesan daripada {name}. Semak dan betulkan jika perlu:', { name: draft.source })}</p>
            {draft.lines.map((l, i) => (
              <input
                key={i}
                aria-label={t('Baris {n}', { n: i + 1 })}
                maxLength={MAX[i]}
                value={l}
                onChange={(e) => setDraft({ ...draft, lines: draft.lines.map((x, j) => (j === i ? e.target.value : x)) })}
                className="w-full rounded-input border border-line bg-paper px-3 py-2 text-body text-ink"
              />
            ))}
            <div className="flex gap-2">
              <Button
                disabled={!draft.lines[0]?.trim() || save.isPending}
                onClick={() => save.mutate({ lines: draft.lines as [string, string, string], source: draft.source }, { onSuccess: () => (setDraft(null), toast.success(t('Kepala surat rasmi disimpan.'))) })}
              >
                {t('Jadikan lalai')}
              </Button>
              <Button variant="tertiary" onClick={() => setDraft(null)}>{t('Batal')}</Button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-pill bg-navy px-4 text-caption font-medium text-white">
            <FileUp aria-hidden className="size-4" />
            {busy ? t('Memproses…') : t('Muat naik kepala surat')}
            <input type="file" className="sr-only" accept="image/png,image/jpeg,image/webp,.docx,.pdf" disabled={busy} onChange={(e) => (pick(e.target.files), (e.target.value = ''))} />
          </label>
          {cur?.image && (
            <Button variant="tertiary" onClick={() => save.mutate({ removeImage: true })}>
              <Trash2 aria-hidden className="size-4" /> {t('Buang imej')}
            </Button>
          )}
        </div>
      </CardBody>
    </Card>
  )
}

import { ArrowDown, ArrowUp, Archive, Plus, Video, Image as ImageIcon } from 'lucide-react'
import { useState } from 'react'
import type { GalleryItemView, GalleryPayload } from '@shared/api-contract'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Dialog } from '@/components/ui/dialog'
import { FormField, SelectField } from '@/components/ui/form-field'
import { QueryState } from '@/components/ui/query-state'
import { StatusBadge } from '@/components/ui/status-badge'
import { useToast } from '@/components/ui/toast'
import { useGatewayMutation, useGatewayQuery } from '@/hooks/use-gateway'
import { t } from '@/i18n'
import { fileToPayload } from '@/lib/files'

const KEYS = ['gallery.admin', 'gallery.list'] as const

/** Panel Pentadbir → Galeri: photos and YouTube videos for the homepage, in order, with archive. */
export function GalleryAdmin() {
  const q = useGatewayQuery('gallery.admin', {})
  const move = useGatewayMutation('gallery.move', KEYS)
  const del = useGatewayMutation('gallery.delete', KEYS)
  const [editing, setEditing] = useState<GalleryItemView | 'new' | null>(null)
  const [removing, setRemoving] = useState<GalleryItemView | null>(null)
  return (
    <section aria-labelledby="ga-h" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="ga-h" className="text-h3 font-semibold">{t('Galeri laman utama')}</h2>
          <p className="text-caption text-slate">{t('Foto dan video YouTube. Video hanya dimuatkan apabila ditekan.')}</p>
        </div>
        <Button onClick={() => setEditing('new')}><Plus />{t('Tambah item')}</Button>
      </div>
      <Card>
        <QueryState query={q} isEmpty={(d) => d.length === 0} empty={{ pose: 'book', title: t('Galeri masih kosong'), description: t('Tambah foto atau video pertama. Galeri dipaparkan di laman utama selepas ada item.') }}>
          {(rows) => (
            <ul className="divide-y divide-line">
              {rows.map((g, i) => (
                <li key={g.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  {g.kind === 'youtube' ? <Video className="size-5 text-link" aria-hidden /> : <ImageIcon className="size-5 text-link" aria-hidden />}
                  <span className="min-w-0 flex-1"><span className="block truncate font-semibold text-heading">{g.title}</span><span className="block truncate text-caption text-slate">{g.kind === 'youtube' ? `youtube.com/${g.url}` : g.fileName}</span></span>
                  {g.status === 'archived' && <StatusBadge tone="archived">{t('Diarkib')}</StatusBadge>}
                  <Button size="icon" variant="tertiary" aria-label={t('Naikkan {title}', { title: g.title })} disabled={i === 0 || move.isPending} onClick={() => move.mutate({ id: g.id, direction: 'up' })}><ArrowUp /></Button>
                  <Button size="icon" variant="tertiary" aria-label={t('Turunkan {title}', { title: g.title })} disabled={i === rows.length - 1 || move.isPending} onClick={() => move.mutate({ id: g.id, direction: 'down' })}><ArrowDown /></Button>
                  <Button size="sm" variant="secondary" onClick={() => setEditing(g)}>{t('Sunting')}</Button>
                  {g.status !== 'archived' && <Button size="icon" variant="tertiary" aria-label={t('Arkibkan {title}', { title: g.title })} onClick={() => setRemoving(g)}><Archive /></Button>}
                </li>
              ))}
            </ul>
          )}
        </QueryState>
      </Card>
      {editing && <GalleryDialog existing={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      <ConfirmDialog open={Boolean(removing)} title={t('Arkibkan item ini?')} description={t('Item tidak lagi dipaparkan kepada umum. Fail gambar dipadam daripada Drive.')} confirmLabel={t('Arkibkan')} destructive pending={del.isPending} error={del.error?.message} onClose={() => setRemoving(null)} onConfirm={() => removing && del.mutate({ id: removing.id }, { onSuccess: () => setRemoving(null) })} />
    </section>
  )
}

function GalleryDialog({ existing, onClose }: { existing: GalleryItemView | null; onClose: () => void }) {
  const toast = useToast()
  const save = useGatewayMutation('gallery.save', KEYS)
  const [kind, setKind] = useState<'photo' | 'youtube'>(existing?.kind ?? 'photo')
  const [title, setTitle] = useState(existing?.title ?? '')
  const [titleEn, setTitleEn] = useState(existing?.titleEn ?? '')
  const [video, setVideo] = useState(existing?.kind === 'youtube' ? existing.url : '')
  const [file, setFile] = useState<GalleryPayload['file']>()
  const [error, setError] = useState<string | null>(null)
  const submit = () => {
    if (!title.trim()) return setError(t('Tajuk diperlukan.'))
    if (kind === 'youtube' && !video.trim()) return setError(t('Masukkan pautan YouTube.'))
    if (kind === 'photo' && !file && !existing?.fileName) return setError(t('Pilih gambar.'))
    setError(null)
    save.mutate({ id: existing?.id, kind, title, titleEn, video: kind === 'youtube' ? video : undefined, file: kind === 'photo' ? file : undefined, status: 'published' }, { onSuccess: () => (toast.success(t('Galeri dikemas kini.')), onClose()) })
  }
  return (
    <Dialog open onClose={onClose} title={existing ? t('Sunting item galeri') : t('Item galeri baharu')} footer={<><Button variant="secondary" onClick={onClose}>{t('Batal')}</Button><Button loading={save.isPending} onClick={submit}>{t('Simpan')}</Button></>}>
      <div className="space-y-4">
        <SelectField label={t('Jenis')} value={kind} onChange={(e) => setKind(e.target.value as 'photo' | 'youtube')} disabled={Boolean(existing)}>
          <option value="photo">{t('Foto')}</option>
          <option value="youtube">{t('Video YouTube')}</option>
        </SelectField>
        <FormField label={t('Tajuk')} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} required />
        <FormField label={t('Title (English)')} value={titleEn} onChange={(e) => setTitleEn(e.target.value)} maxLength={120} />
        {kind === 'youtube' ? (
          <FormField label={t('Pautan YouTube')} placeholder={t('https://youtu.be/ID')} value={video} onChange={(e) => setVideo(e.target.value)} />
        ) : (
          <label className="block text-caption font-medium text-ink">
            {t('Gambar (JPG, PNG atau WebP; maks 3 MB)')}
            <input type="file" accept="image/png,image/jpeg,image/webp" className="mt-1 block w-full text-caption" onChange={async (e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (!f) return
              try {
                setFile(await fileToPayload(f))
                setError(null)
              } catch (err) {
                setError(err instanceof Error ? err.message : t('Muat naik gagal.'))
              }
            }} />
            {(file?.name ?? existing?.fileName) && <span className="mt-1 block text-link">{file?.name ?? existing?.fileName}</span>}
          </label>
        )}
        {(error || save.error) && <p role="alert" className="text-caption text-red">{error ?? save.error?.message}</p>}
      </div>
    </Dialog>
  )
}

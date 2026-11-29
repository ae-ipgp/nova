import { ExternalLink, EyeOff, Pencil } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card, CardBody } from '@/components/ui/card'
import { StatusBadge } from '@/components/ui/status-badge'
import { buttonVariants } from '@/components/ui/button-variants'
import { registryPage, type RegistryItem } from '@/config/content-registry'
import { t } from '@/i18n'
import { useCms } from '@/lib/content'
import { useLangPref } from '@/lib/prefs'
import { NotFoundPage } from '@/features/shared/not-found-page'

const KIND_LABEL = { text: 'Teks', image: 'Gambar', file: 'Fail', list: 'Senarai' } as const

/** One tab of Panel Pentadbir: every editable text, button, link, photo, file and list of a page, with its current state. */
export function PageEditor() {
  const { page } = useParams()
  const reg = registryPage(page ?? '')
  const { items, edit } = useCms()
  const lang = useLangPref()
  if (!reg) return <NotFoundPage home="/workspace/panel" />

  const preview = (it: RegistryItem): string => {
    const o = items.get(it.id)
    if (it.kind === 'image' || it.kind === 'file') return o ? (o.kind === it.kind ? t('Telah dimuat naik') : '') : t('Belum ada')
    if (it.kind === 'list') {
      try {
        const n = o ? (JSON.parse(o.json) as unknown[]).length : 0
        return n ? t('{n} item', { n }) : t('Belum ada item')
      } catch {
        return t('Belum ada item')
      }
    }
    const text = o ? (lang === 'en' ? o.en || o.ms : o.ms || o.en) : ''
    return text || t(it.ms ?? '')
  }

  return (
    <section aria-labelledby="pe-h" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="pe-h" className="text-h3 font-bold">{t(reg.label)}</h2>
          <p className="text-caption text-slate">{t('Klik Sunting untuk mengubah. Perubahan terus kelihatan pada laman awam. Teks mempunyai versi Bahasa Melayu dan English.')}</p>
        </div>
        <Link to={reg.path} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
          <ExternalLink />
          {t('Buka halaman')}
        </Link>
      </div>
      <ul className="grid gap-3">
        {reg.items.map((it) => {
          const o = items.get(it.id)
          return (
            <li key={it.id}>
              <Card>
                <CardBody className="flex flex-wrap items-center justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-caption font-semibold text-heading">
                      {t(it.label)}
                      <StatusBadge tone="draft">{t(KIND_LABEL[it.kind])}</StatusBadge>
                      {o && !o.hidden && <StatusBadge tone="issued">{t('Disunting')}</StatusBadge>}
                      {o?.hidden && (
                        <StatusBadge tone="rejected">
                          <EyeOff className="size-3" aria-hidden /> {t('Disembunyikan')}
                        </StatusBadge>
                      )}
                    </p>
                    <p className="mt-1 line-clamp-2 whitespace-pre-line text-body text-slate">{preview(it)}</p>
                    <p className="mt-1 font-mono text-micro text-slate/70">{it.id}</p>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => edit({ id: it.id, kind: it.kind, ms: it.ms, url: it.url, hasLink: it.hasLink, multiline: it.multiline, fields: it.fields, title: t(it.label) })}
                  >
                    <Pencil />
                    {t('Sunting')}
                  </Button>
                </CardBody>
              </Card>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

import { Trash2 } from 'lucide-react'
import type { TemplateField } from '@shared/api-contract'
import { Button } from '@/components/ui/button'
import { t } from '@/i18n'

const TYPE_LABEL = { text: 'Teks', textarea: 'Teks panjang', date: 'Tarikh' } as const

/** Staff review what was found in a template: fix labels and types, drop false finds. */
export function FieldReview({ fields, onChange, busy }: { fields: TemplateField[]; onChange: (next: TemplateField[]) => void; busy?: boolean }) {
  if (busy) return <p className="text-caption text-slate" role="status">{t('Menganalisis fail…')}</p>
  if (fields.length === 0) return <p className="text-caption text-slate">{t('Tiada medan kosong dikesan. Templat ini hanya boleh dimuat turun.')}</p>
  const set = (i: number, patch: Partial<TemplateField>) => onChange(fields.map((f, j) => (j === i ? { ...f, ...patch } : f)))
  return (
    <div className="space-y-2">
      <p className="text-caption font-semibold text-heading">{t('{n} medan dikesan. Semak nama dan jenisnya.', { n: fields.length })}</p>
      <ul className="max-h-72 space-y-2 overflow-y-auto pr-1">
        {fields.map((f, i) => (
          <li key={f.id} className="flex flex-wrap items-center gap-2 rounded-input border border-line p-2">
            <input
              aria-label={t('Label medan {n}', { n: i + 1 })}
              className="h-9 min-w-0 flex-1 rounded-input border border-line bg-paper px-2 text-caption text-heading"
              value={f.label}
              maxLength={100}
              onChange={(e) => set(i, { label: e.target.value })}
            />
            <select aria-label={t('Jenis medan {n}', { n: i + 1 })} className="h-9 rounded-input border border-line bg-paper px-2 text-caption text-heading" value={f.type} onChange={(e) => set(i, { type: e.target.value as TemplateField['type'] })}>
              {(Object.keys(TYPE_LABEL) as (keyof typeof TYPE_LABEL)[]).map((k) => (
                <option key={k} value={k}>
                  {t(TYPE_LABEL[k])}
                </option>
              ))}
            </select>
            <Button type="button" size="icon" variant="secondary" aria-label={t('Buang medan {n}', { n: i + 1 })} onClick={() => onChange(fields.filter((_, j) => j !== i))}>
              <Trash2 />
            </Button>
          </li>
        ))}
      </ul>
    </div>
  )
}

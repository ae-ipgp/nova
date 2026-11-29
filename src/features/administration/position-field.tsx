import { useId } from 'react'
import { FormField } from '@/components/ui/form-field'
import { useGatewayQuery } from '@/hooks/use-gateway'
import { t } from '@/i18n'

/** Position input with the list SUAK keeps in Tetapan ("Senarai jawatan") as suggestions; other wording is still allowed. */
export function PositionField({ value, onChange, disabled }: { value: string; onChange: (v: string) => void; disabled?: boolean }) {
  const id = useId()
  const q = useGatewayQuery('admin.settings.get', {}, { staleTime: 5 * 60_000 })
  const options = (q.data?.values.positions_list ?? '').split('\n').map((l) => l.trim()).filter(Boolean)
  return (
    <>
      <FormField label={t('Jawatan')} value={value} list={id} onChange={(e) => onChange(e.target.value)} maxLength={80} disabled={disabled} />
      <datalist id={id}>
        {options.map((o) => (
          <option key={o} value={o} />
        ))}
      </datalist>
    </>
  )
}

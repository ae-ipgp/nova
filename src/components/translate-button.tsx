import { Languages } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useToast } from '@/components/ui/toast'
import { useGatewayMutation } from '@/hooks/use-gateway'
import { t } from '@/i18n'

/** "Terjemah automatik": fills English fields from the Malay ones (Google's machine translation; always read the result). */
export function TranslateButton({ sources, onDone, disabled }: { sources: string[]; onDone: (translated: string[]) => void; disabled?: boolean }) {
  const translate = useGatewayMutation('text.translate', [])
  const toast = useToast()
  const run = async () => {
    try {
      const out: string[] = []
      for (const s of sources) out.push(s.trim() ? (await translate.mutateAsync({ text: s, to: 'en' })).text : '')
      onDone(out)
      toast.success(t('Terjemahan automatik dimasukkan. Sila semak sebelum menyimpan.'))
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t('Terjemahan gagal.'))
    }
  }
  return (
    <Button type="button" size="sm" variant="secondary" loading={translate.isPending} disabled={disabled || sources.every((s) => !s.trim())} onClick={() => void run()}>
      <Languages />
      {t('Terjemah automatik ke English')}
    </Button>
  )
}

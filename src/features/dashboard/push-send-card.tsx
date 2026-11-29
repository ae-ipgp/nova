import { BellRing } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardBody } from '@/components/ui/card'
import { FormField, Notice, SelectField } from '@/components/ui/form-field'
import { useToast } from '@/components/ui/toast'
import { useGatewayMutation } from '@/hooks/use-gateway'
import { t } from '@/i18n'

/** Panel Pentadbir: send a notification to every registered JPP device (e.g. a memo or media statement). */
export function PushSendCard() {
  const send = useGatewayMutation('admin.push.send', [])
  const toast = useToast()
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [url, setUrl] = useState('/workspace/papan-notis')
  const run = (toSelf: boolean) =>
    send.mutate(
      { title, body, url, toSelf },
      {
        onSuccess: (r) => toast.success(toSelf ? t('Ujian dihantar ke peranti anda ({sent}).', { sent: r.sent }) : t('Notifikasi dihantar: {sent} daripada {recipients} peranti.', { sent: r.sent, recipients: r.recipients })),
        onError: (e) => toast.error(e.message),
      },
    )
  return (
    <Card>
      <CardBody className="space-y-4">
        <div>
          <h3 className="flex items-center gap-2 text-body font-bold">
            <BellRing className="size-4 text-link" aria-hidden />
            {t('Hantar notifikasi ke peranti JPP')}
          </h3>
          <p className="mt-1 text-caption text-slate">{t('Untuk memo atau kenyataan media penting. Pengumuman yang diterbitkan sudah dihantar secara automatik; gunakan ini untuk peringatan tambahan.')}</p>
        </div>
        <FormField label={t('Tajuk')} value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} />
        <FormField label={t('Mesej')} value={body} maxLength={200} onChange={(e) => setBody(e.target.value)} />
        <SelectField label={t('Buka halaman apabila diketik')} value={url} onChange={(e) => setUrl(e.target.value)}>
          <option value="/workspace/papan-notis">{t('Papan Notis')}</option>
          <option value="/pengumuman">{t('Pengumuman')}</option>
          <option value="/workspace">{t('Ruang Kerja')}</option>
          <option value="/workspace/e-mesyuarat">{t('e-Mesyuarat')}</option>
        </SelectField>
        <div className="flex flex-wrap gap-2">
          <Button loading={send.isPending} disabled={!title.trim() || !body.trim()} onClick={() => run(false)}>
            {t('Hantar kepada semua')}
          </Button>
          <Button variant="secondary" loading={send.isPending} disabled={!title.trim() || !body.trim()} onClick={() => run(true)}>
            {t('Uji ke peranti saya')}
          </Button>
        </div>
        {send.error && <Notice>{send.error.message}</Notice>}
      </CardBody>
    </Card>
  )
}

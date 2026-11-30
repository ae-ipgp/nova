import { ArrowLeft, Printer } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { ATTENDANCE_LABELS } from '@shared/domain'
import { Button } from '@/components/ui/button'
import { QueryState } from '@/components/ui/query-state'
import { useGatewayQuery } from '@/hooks/use-gateway'
import { formatDate, formatDateTime } from '@/lib/format'
import { qrSvg } from '@/lib/qr'
import { t } from '@/i18n'

/**
 * Printable minutes. Plain A4 layout with the meeting details, who attended, the approved minutes and a QR code that opens
 * the public verification page. No letterhead, motto or wording is added: the minutes are exactly what was approved.
 */
export function MinutesPrintPage() {
  const { id = '' } = useParams()
  const q = useGatewayQuery('mtg.get', { id })
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 print:hidden">
        <Link to={`/workspace/e-mesyuarat/${id}`} className="inline-flex items-center gap-1 text-caption font-medium text-link hover:underline">
          <ArrowLeft className="size-4" aria-hidden />
          {t('Kembali ke mesyuarat')}
        </Link>
        <Button onClick={() => window.print()}>
          <Printer />
          {t('Cetak')}
        </Button>
      </div>
      <QueryState query={q} isEmpty={() => false} empty={{ title: '' }}>
        {(d) => {
          const m = d.meeting
          const minutes = d.minutes
          const approved = minutes?.approvalStatus === 'approved'
          const url = `${window.location.origin}/semak?minit=${encodeURIComponent(m.id)}`
          const present = d.invitees.filter((i) => i.verified && (i.status === 'present' || i.status === 'late'))
          return (
            <article className="print-doc mx-auto max-w-[210mm] space-y-6 rounded-card border border-line bg-paper p-8 shadow-soft print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none">
              <header className="space-y-1 border-b border-line pb-4">
                <p className="text-micro font-semibold uppercase tracking-[0.14em] text-slate">{m.meetingType}</p>
                <h1 className="text-h2 font-semibold">{m.title}</h1>
                <p className="text-body text-slate">{formatDateTime(m.startsAt)} · {m.location || t('Atas talian')}</p>
              </header>
              {present.length > 0 && (
                <section>
                  <h2 className="mb-2 text-micro font-semibold uppercase tracking-[0.14em] text-slate">{t('Kehadiran')}</h2>
                  <ul className="grid gap-x-6 gap-y-1 text-caption sm:grid-cols-2">
                    {present.map((i) => <li key={i.memberId}>{i.name}{i.position && <span className="text-slate"> — {i.position}</span>} <span className="text-slate">({t(ATTENDANCE_LABELS[i.status])})</span></li>)}
                  </ul>
                </section>
              )}
              <section>
                <h2 className="mb-2 text-micro font-semibold uppercase tracking-[0.14em] text-slate">{t('Minit')}</h2>
                {minutes ? <p className="whitespace-pre-line text-body">{minutes.content}</p> : <p className="text-caption text-slate">{t('Minit belum ditulis.')}</p>}
              </section>
              <footer className="flex items-center gap-4 border-t border-line pt-4">
                {approved ? (
                  <>
                    <span className="size-24 shrink-0 text-heading [&>svg]:size-full" role="img" aria-label={t('Kod QR untuk menyemak keaslian minit ini')} dangerouslySetInnerHTML={{ __html: qrSvg(url) }} />
                    <div className="text-caption text-slate">
                      <p className="font-semibold text-heading">{t('Minit diluluskan')} · {formatDate(minutes.approvedAt)}</p>
                      <p>{t('Imbas kod QR untuk menyemak keaslian minit ini.')}</p>
                      <p className="break-all font-mono text-micro">{url}</p>
                    </div>
                  </>
                ) : (
                  <p className="text-caption text-amber">{t('Minit ini belum diluluskan, jadi kod QR belum dikeluarkan.')}</p>
                )}
              </footer>
            </article>
          )
        }}
      </QueryState>
    </div>
  )
}

import { Download } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardBody } from '@/components/ui/card'
import { QueryState } from '@/components/ui/query-state'
import { useDownloader, useGatewayQuery } from '@/hooks/use-gateway'
import { t } from '@/i18n'
import { REF_STATUS_UI } from '@/lib/status-ui'

const num = (n: number | null, suffix = ''): string => (n === null ? '—' : `${n}${suffix}`)

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card>
      <CardBody>
        <p className="text-micro font-semibold uppercase tracking-[0.12em] text-slate">{label}</p>
        <p className="mt-1 font-display text-h1 font-semibold text-heading tabular">{value}</p>
        {hint && <p className="text-caption text-slate">{hint}</p>}
      </CardBody>
    </Card>
  )
}

/** Panel Pentadbir → Statistik: counts from the real records (nothing is estimated) and the year-end package. */
export function StatsPage() {
  const q = useGatewayQuery('admin.stats', {})
  const download = useDownloader()
  const [year, setYear] = useState(() => new Date().getFullYear())
  return (
    <section aria-labelledby="st-h" className="space-y-6">
      <h2 id="st-h" className="text-h3 font-semibold">{t('Statistik')}</h2>
      <QueryState query={q} empty={{ title: t('Tiada data') }}>
        {(s) => {
          const max = Math.max(1, ...s.requests.byMonth.map((m) => Math.max(m.submitted, m.approved)))
          return (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Stat label={t('Permohonan')} value={String(s.requests.total)} />
                <Stat label={t('Kadar kelulusan')} value={num(s.requests.approvalRate, '%')} hint={t('daripada permohonan yang diputuskan')} />
                <Stat label={t('Purata masa semakan')} value={num(s.requests.avgReviewHours, ' j')} />
                <Stat label={t('Penilaian purata')} value={num(s.feedback.average)} hint={t('{n} penilaian', { n: s.feedback.count })} />
                <Stat label={t('Mesyuarat')} value={String(s.meetings.total)} hint={t('{n} akan datang', { n: s.meetings.upcoming })} />
                <Stat label={t('Purata kehadiran')} value={num(s.meetings.avgAttendancePercent, '%')} />
                <Stat label={t('Pengumuman aktif')} value={String(s.announcements.published)} />
                <Stat label={t('Ahli JPP aktif')} value={String(s.members)} />
              </div>
              <Card>
                <CardBody>
                  <h3 className="text-body font-semibold">{t('Enam bulan terakhir')}</h3>
                  <table className="mt-3 w-full text-caption">
                    <caption className="sr-only">{t('Permohonan dihantar dan diluluskan setiap bulan')}</caption>
                    <thead><tr className="text-left text-slate"><th scope="col" className="w-24 py-1">{t('Bulan')}</th><th scope="col">{t('Dihantar')}</th><th scope="col">{t('Diluluskan')}</th></tr></thead>
                    <tbody>
                      {s.requests.byMonth.map((m) => (
                        <tr key={m.month} className="border-t border-line">
                          <th scope="row" className="py-2 text-left font-mono font-normal text-slate">{m.month}</th>
                          <td><span className="flex items-center gap-2"><span className="h-2 rounded-full bg-blue" style={{ width: `${(m.submitted / max) * 100}%`, minWidth: m.submitted ? 6 : 0 }} /><span className="tabular text-heading">{m.submitted}</span></span></td>
                          <td><span className="flex items-center gap-2"><span className="h-2 rounded-full bg-teal" style={{ width: `${(m.approved / max) * 100}%`, minWidth: m.approved ? 6 : 0 }} /><span className="tabular text-heading">{m.approved}</span></span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="mt-3 flex flex-wrap gap-3 text-caption text-slate">
                    {Object.entries(s.requests.byStatus).map(([k, n]) => <span key={k}>{t(REF_STATUS_UI[k as keyof typeof REF_STATUS_UI]?.label ?? k)}: <strong className="text-heading">{n}</strong></span>)}
                  </p>
                </CardBody>
              </Card>
              <Card>
                <CardBody className="flex flex-wrap items-end gap-3">
                  <div className="min-w-0 flex-1">
                    <h3 className="text-body font-semibold">{t('Pakej akhir tahun')}</h3>
                    <p className="text-caption text-slate">{t('ZIP berisi CSV permohonan, daftar nombor, mesyuarat dan pengumuman, serta statistik. Metadata sahaja: tiada teks surat, nama atau fail.')}</p>
                  </div>
                  <label className="text-caption font-medium text-ink">{t('Tahun')}
                    <input type="number" min={2000} max={2100} value={year} onChange={(e) => setYear(Number(e.target.value))} className="mt-1 block h-10 w-28 rounded-input border border-line bg-paper px-3" />
                  </label>
                  <Button onClick={() => void download('admin.year.export', { year })}><Download />{t('Muat turun')}</Button>
                </CardBody>
              </Card>
            </div>
          )
        }}
      </QueryState>
    </section>
  )
}

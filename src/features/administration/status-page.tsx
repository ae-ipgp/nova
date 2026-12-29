import { CheckCircle2, CircleSlash, RefreshCw, TriangleAlert, XCircle } from 'lucide-react'
import type { StatusItem, StatusState } from '@shared/api-contract'
import { Button } from '@/components/ui/button'
import { Card, CardBody } from '@/components/ui/card'
import { QueryState } from '@/components/ui/query-state'
import { useGatewayQuery } from '@/hooks/use-gateway'
import { t } from '@/i18n'
import { cn } from '@/lib/cn'
import { formatDateTime } from '@/lib/format'

const STATE_UI: Record<StatusState, { icon: typeof CheckCircle2; tone: string }> = {
  ok: { icon: CheckCircle2, tone: 'text-green' },
  warn: { icon: TriangleAlert, tone: 'text-amber' },
  fail: { icon: XCircle, tone: 'text-red' },
  off: { icon: CircleSlash, tone: 'text-slate' },
}

/** Plain-language title, what it means now, and what to do when it is not fine. Wording lives here; the gateway sends ids, states and values. */
function describe(i: StatusItem): { title: string; text: string; fix?: string } {
  const v = i.value
  switch (i.id) {
    case 'gateway':
      return { title: t('Pelayan NoVA (Apps Script)'), text: t('Berjalan dan menjawab permintaan ini.') }
    case 'data':
      return i.state === 'ok'
        ? { title: t('Lembaran data (Google Sheets)'), text: t('Dikonfigurasikan.') }
        : { title: t('Lembaran data (Google Sheets)'), text: t('Belum dikonfigurasikan.'), fix: t('Jalankan setupSpreadsheet daripada editor Apps Script.') }
    case 'schema':
      return i.state === 'ok'
        ? { title: t('Versi skema data'), text: t('Versi {n} (terkini).', { n: String(v) }) }
        : { title: t('Versi skema data'), text: t('Versi {n}; versi ini memerlukan {m}.', { n: String(v ?? '—'), m: String(i.extra ?? '') }), fix: t('Jalankan setupSpreadsheet sekali daripada editor Apps Script.') }
    case 'suak':
      return i.state === 'ok'
        ? { title: t('Akaun SUAK'), text: t('{n} akaun SUAK aktif.', { n: String(v) }) }
        : { title: t('Akaun SUAK'), text: t('Tiada akaun SUAK yang aktif.'), fix: t('Daftarkan semula SUAK melalui bootstrap di editor Apps Script.') }
    case 'login':
      if (i.state === 'ok') return { title: t('Log masuk (Supabase)'), text: t('Supabase menjawab dengan baik.') }
      if (i.state === 'off') return { title: t('Log masuk (Supabase)'), text: t('SUPABASE_URL dan SUPABASE_ANON_KEY belum ditetapkan di Apps Script.'), fix: t('Tetapkan kedua-duanya di Project Settings → Script properties.') }
      return { title: t('Log masuk (Supabase)'), text: t('Supabase tidak dapat dicapai (kod {n}).', { n: String(v) }), fix: t('Semak alamat projek di Script properties dan sama ada projek Supabase sedang dijeda (Restore).') }
    case 'drive':
      if (i.state === 'ok') return { title: t('Fail (Google Drive)'), text: t('Folder utama boleh dibuka.') }
      if (i.state === 'off') return { title: t('Fail (Google Drive)'), text: t('Folder utama belum ditetapkan.'), fix: t('Jalankan setupSpreadsheet daripada editor Apps Script.') }
      return { title: t('Fail (Google Drive)'), text: t('Folder utama tidak dapat dibuka.'), fix: t('Pastikan pemilik skrip masih mempunyai akses kepada folder itu.') }
    case 'mail':
      if (i.state === 'off') return { title: t('E-mel harian'), text: t('Tidak dapat dibaca.') }
      return i.state === 'ok'
        ? { title: t('E-mel harian'), text: t('Baki kuota hari ini: {n}.', { n: String(v) }) }
        : { title: t('E-mel harian'), text: t('Baki kuota hari ini: {n}.', { n: String(v) }), fix: t('Kuota hampir habis; hebahan e-mel akan disambung esok.') }
    case 'push':
      return i.state === 'ok'
        ? { title: t('Notifikasi peranti'), text: t('Firebase dipasang.') }
        : { title: t('Notifikasi peranti'), text: t('Tidak dipasang (pilihan).'), fix: t('Hanya perlu jika mahu notifikasi ke telefon; lihat dokumentasi ADR-0003.') }
    case 'triggers':
      if (i.state === 'off') return { title: t('Tugas berjadual'), text: t('Tidak dapat dibaca.') }
      return i.state === 'ok'
        ? { title: t('Tugas berjadual'), text: t('Semua tugas harian dan mingguan dipasang.') }
        : { title: t('Tugas berjadual'), text: t('{n} tugas berjadual tiada.', { n: String(i.extra ?? '') }), fix: t('Jalankan installTriggers sekali daripada editor Apps Script.') }
    case 'activity':
      return i.state === 'ok' ? { title: t('Aktiviti terakhir'), text: formatDateTime(String(v)) } : { title: t('Aktiviti terakhir'), text: t('Belum ada rekod.') }
  }
}

/** Tetapan & Akses → Status sistem: is login, data, files, e-mail and the schedules working? Everything is read live from the gateway. */
export function StatusPage() {
  const q = useGatewayQuery('admin.status', {})
  return (
    <section aria-labelledby="stat-h" className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="stat-h" className="text-h3 font-semibold">{t('Status sistem')}</h2>
          <p className="mt-1 text-caption text-slate">{t('Semakan langsung bahagian-bahagian NoVA. Jika ada yang merah, ikut cadangan di bawahnya.')}</p>
        </div>
        <Button variant="secondary" onClick={() => void q.refetch()} disabled={q.isFetching}>
          <RefreshCw className={cn(q.isFetching && 'animate-spin')} />
          {t('Semak semula')}
        </Button>
      </div>
      <QueryState query={q} empty={{ title: t('Tiada data') }}>
        {(r) => (
          <>
            <ul className="grid gap-3 md:grid-cols-2">
              {r.items.map((i) => {
                const ui = STATE_UI[i.state]
                const d = describe(i)
                const Icon = ui.icon
                return (
                  <li key={i.id}>
                    <Card>
                      <CardBody className="flex gap-3">
                        <Icon className={cn('mt-0.5 size-5 shrink-0', ui.tone)} aria-hidden />
                        <div className="min-w-0">
                          <p className="font-display font-semibold text-heading">{d.title}</p>
                          <p className="text-caption text-slate">{d.text}</p>
                          {d.fix && i.state !== 'ok' && <p className="mt-1 text-caption font-medium text-heading">{d.fix}</p>}
                        </div>
                      </CardBody>
                    </Card>
                  </li>
                )
              })}
            </ul>
            <p className="text-micro text-slate">{t('Diperiksa pada {time}', { time: formatDateTime(r.checkedAt) })}</p>
          </>
        )}
      </QueryState>
    </section>
  )
}

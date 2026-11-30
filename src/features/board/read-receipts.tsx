import { Eye } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useAuth } from '@/app/auth-context'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { QueryState } from '@/components/ui/query-state'
import { useGatewayQuery } from '@/hooks/use-gateway'
import { callApi } from '@/lib/api'
import { formatDateTime } from '@/lib/format'
import { t } from '@/i18n'

const KEY = 'nova.read.'

/** Tells the gateway, once per announcement and device, that this member has opened the board. Failures are silent. */
export function useMarkRead(ids: readonly string[]): void {
  const { getToken, mode, roles } = useAuth()
  const member = roles.some((r) => r === 'member' || r === 'secretariat' || r === 'suak')
  const key = ids.join('|')
  useEffect(() => {
    if (mode !== 'live' || !member) return
    const pending = ids.filter((id) => {
      try {
        return !localStorage.getItem(KEY + id)
      } catch {
        return true
      }
    })
    if (pending.length === 0) return
    let live = true
    void (async () => {
      const token = await getToken()
      for (const id of pending.slice(0, 20)) {
        if (!live) return
        try {
          await callApi('ann.read', { id }, { token })
          try {
            localStorage.setItem(KEY + id, '1')
          } catch {
            /* the gateway is idempotent: a repeat call is harmless */
          }
        } catch {
          /* read receipts are best effort */
        }
      }
    })()
    return () => {
      live = false
    }
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [key, mode, member])
}

/** For SUAK and the secretariat: how many members have seen an announcement, and who has not. */
export function ReadsButton({ id }: { id: string }) {
  const { roles } = useAuth()
  const [open, setOpen] = useState(false)
  if (!roles.includes('suak') && !roles.includes('secretariat')) return null
  return (
    <>
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>
        <Eye />
        {t('Dibaca oleh')}
      </Button>
      {open && <ReadsDialog id={id} onClose={() => setOpen(false)} />}
    </>
  )
}

function ReadsDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const q = useGatewayQuery('ann.reads', { id })
  return (
    <Dialog open onClose={onClose} title={t('Dibaca oleh')} size="lg" footer={<Button variant="secondary" onClick={onClose}>{t('Tutup')}</Button>}>
      <QueryState query={q} empty={{ title: t('Tiada data') }}>
        {(d) => (
          <div className="space-y-4">
            <p className="font-display text-h3 font-semibold text-heading">
              <span className="tabular">{d.count}</span> / <span className="tabular">{d.total}</span> {t('ahli telah membaca')}
            </p>
            <div className="h-2 overflow-hidden rounded-full bg-line" role="img" aria-label={t('{n} daripada {total} ahli telah membaca', { n: d.count, total: d.total })}>
              <div className="h-full rounded-full bg-blue" style={{ width: `${d.total ? Math.round((d.count / d.total) * 100) : 0}%` }} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <section>
                <h3 className="mb-1 text-micro font-semibold uppercase tracking-wide text-slate">{t('Sudah membaca')}</h3>
                <ul className="space-y-1 text-caption">
                  {d.readers.length === 0 && <li className="text-slate">{t('Belum ada.')}</li>}
                  {d.readers.map((r) => <li key={r.name + r.readAt} className="flex justify-between gap-2"><span className="text-heading">{r.name}</span><span className="text-slate">{formatDateTime(r.readAt)}</span></li>)}
                </ul>
              </section>
              <section>
                <h3 className="mb-1 text-micro font-semibold uppercase tracking-wide text-slate">{t('Belum membaca')}</h3>
                <ul className="space-y-1 text-caption">
                  {d.unread.length === 0 && <li className="text-slate">{t('Semua telah membaca.')}</li>}
                  {d.unread.map((n) => <li key={n} className="text-heading">{n}</li>)}
                </ul>
              </section>
            </div>
          </div>
        )}
      </QueryState>
    </Dialog>
  )
}

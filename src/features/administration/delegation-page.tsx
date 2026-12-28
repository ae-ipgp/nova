import { Plus, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import type { DelegationView } from '@shared/api-contract'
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
import { formatDate } from '@/lib/format'

const KEYS = ['delegation.list', 'auth.me'] as const
const TONE = { active: 'approved', expired: 'archived', revoked: 'rejected' } as const
const LABEL = { active: 'Aktif', expired: 'Tamat', revoked: 'Ditarik balik' } as const

/** Tetapan & Akses → Wakil kelulusan (SUAK only): lend reference-number approval to a secretariat member for up to 90 days. */
export function DelegationPage() {
  const q = useGatewayQuery('delegation.list', {})
  const revoke = useGatewayMutation('delegation.revoke', KEYS)
  const [adding, setAdding] = useState(false)
  const [revoking, setRevoking] = useState<DelegationView | null>(null)
  return (
    <section aria-labelledby="dg-h" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="dg-h" className="text-h3 font-semibold">{t('Wakil kelulusan')}</h2>
          <p className="max-w-2xl text-caption text-slate">{t('Pinjamkan kuasa meluluskan nombor rujukan kepada seorang ahli Sekretariat (cth. NSUAK) untuk tempoh terhad, paling lama 90 hari. Setiap kelulusan dicatat dalam log audit dan anda boleh menariknya balik bila-bila masa.')}</p>
        </div>
        <Button onClick={() => setAdding(true)}><Plus />{t('Beri kuasa wakil')}</Button>
      </div>
      <Card>
        <QueryState query={q} isEmpty={(d) => d.length === 0} empty={{ icon: ShieldCheck, pose: 'shield', title: t('Tiada wakil kelulusan'), description: t('Hanya anda (SUAK) boleh meluluskan nombor rujukan sehingga anda memberi kuasa wakil.') }}>
          {(rows) => (
            <ul className="divide-y divide-line">
              {rows.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-heading">{d.delegate.name}{d.delegate.position && <span className="font-normal text-slate"> · {d.delegate.position}</span>}</span>
                    <span className="block text-caption text-slate">{formatDate(d.startsAt)} — {formatDate(d.endsAt)}{d.note ? ` · ${d.note}` : ''}</span>
                  </span>
                  <StatusBadge tone={TONE[d.status]}>{t(LABEL[d.status])}</StatusBadge>
                  {d.status === 'active' && <Button size="sm" variant="secondary" onClick={() => setRevoking(d)}>{t('Tarik balik')}</Button>}
                </li>
              ))}
            </ul>
          )}
        </QueryState>
      </Card>
      {adding && <GrantDialog onClose={() => setAdding(false)} />}
      <ConfirmDialog open={Boolean(revoking)} title={t('Tarik balik kuasa wakil?')} description={t('{name} tidak lagi boleh meluluskan nombor rujukan serta-merta.', { name: revoking?.delegate.name ?? '' })} confirmLabel={t('Tarik balik')} destructive pending={revoke.isPending} error={revoke.error?.message} onClose={() => setRevoking(null)} onConfirm={() => revoking && revoke.mutate({ id: revoking.id }, { onSuccess: () => setRevoking(null) })} />
    </section>
  )
}

function GrantDialog({ onClose }: { onClose: () => void }) {
  const toast = useToast()
  const users = useGatewayQuery('admin.users.list', {})
  const grant = useGatewayMutation('delegation.grant', KEYS)
  const candidates = (users.data ?? []).filter((u) => u.roles.includes('secretariat') && !u.roles.includes('suak') && (u.accountStatus === 'active' || u.accountStatus === 'invited'))
  const [profileId, setProfileId] = useState('')
  const [max] = useState(() => new Date(Date.now() + 90 * 864e5).toISOString().slice(0, 10))
  const [ends, setEnds] = useState(() => new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10))
  const [note, setNote] = useState('')
  return (
    <Dialog open onClose={onClose} title={t('Beri kuasa wakil')} footer={<><Button variant="secondary" onClick={onClose}>{t('Batal')}</Button><Button disabled={!profileId} loading={grant.isPending} onClick={() => grant.mutate({ profileId, endsAt: `${ends}T23:59:59+08:00`, note }, { onSuccess: () => (toast.success(t('Kuasa wakil diberi.')), onClose()) })}>{t('Beri kuasa')}</Button></>}>
      <div className="space-y-4">
        <SelectField label={t('Ahli Sekretariat')} value={profileId} onChange={(e) => setProfileId(e.target.value)}>
          <option value="">{t('Pilih…')}</option>
          {candidates.map((u) => <option key={u.profileId} value={u.profileId}>{u.fullName}{u.position ? ` · ${u.position}` : ''}</option>)}
        </SelectField>
        <FormField label={t('Sehingga')} type="date" max={max} value={ends} onChange={(e) => setEnds(e.target.value)} hint={t('Paling lama 90 hari dari hari ini.')} />
        <FormField label={t('Catatan (pilihan)')} value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} />
        {grant.error && <p role="alert" className="text-caption text-red">{grant.error.message}</p>}
      </div>
    </Dialog>
  )
}

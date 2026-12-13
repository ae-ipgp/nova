import type { DelegationView } from '@shared/api-contract'
import { activeRolesOf, type HandlerContext } from '../context'
import { badRequest, conflict, notFound } from '../errors'
import { notify, envOf } from '../notify'
import type { Row, TableStore } from '../store'
import { asPayload, str } from '../validate'
import { mustGet, nameOf, requireActor } from './common'
import type { Handler } from './types'

const SUAK_ONLY = { kind: 'roles', roles: ['suak'] } as const
const MAX_DAYS = 90

/** The delegation that lets this person approve reference numbers right now, if any. */
export function activeDelegation(store: TableStore, profileId: string, now: Date): Row | undefined {
  return store.all('approval_delegations').find((d) => d.delegate_id === profileId && !d.revoked_at && Date.parse(d.starts_at) <= now.getTime() && Date.parse(d.ends_at) > now.getTime())
}

/** SUAK, or a secretariat member SUAK has lent approval to for a limited time. */
export function canApproveReferences(ctx: HandlerContext): boolean {
  const a = ctx.actor
  if (!a) return false
  if (a.roles.includes('suak')) return true
  return a.roles.includes('secretariat') && Boolean(activeDelegation(ctx.store, a.profile.id, ctx.now))
}

function view(store: TableStore, d: Row, now: Date): DelegationView {
  const status = d.revoked_at ? 'revoked' : Date.parse(d.ends_at) <= now.getTime() ? 'expired' : 'active'
  const m = store.find('jpp_members', (x) => x.profile_id === d.delegate_id && x.membership_status !== 'inactive')
  return { id: d.id, delegate: { profileId: d.delegate_id, name: nameOf(store, d.delegate_id), position: m?.position ?? '' }, startsAt: d.starts_at, endsAt: d.ends_at, note: d.note, grantedBy: nameOf(store, d.created_by), status }
}
const all = (ctx: HandlerContext): DelegationView[] => ctx.store.all('approval_delegations').map((d) => view(ctx.store, d, ctx.now)).sort((a, b) => b.startsAt.localeCompare(a.startsAt))

export const delegationHandlers: { 'delegation.list': Handler<'delegation.list'>; 'delegation.grant': Handler<'delegation.grant'>; 'delegation.revoke': Handler<'delegation.revoke'> } = {
  'delegation.list': { access: SUAK_ONLY, write: false, run: (_p, ctx) => all(ctx) },

  // Only SUAK lends approval, only to an active secretariat member, for at most 90 days, one active delegation per person.
  'delegation.grant': {
    access: SUAK_ONLY,
    write: true,
    run: (raw, ctx) => {
      const actor = requireActor(ctx)
      const p = asPayload(raw)
      const profile = mustGet(ctx.store, 'profiles', str(p, 'profileId', { max: 64 }), 'Pengguna tidak ditemui.')
      if (profile.account_status !== 'active' && profile.account_status !== 'invited') throw badRequest('Akaun ini tidak aktif.')
      const roles = activeRolesOf(ctx.store, profile.id)
      if (roles.includes('suak')) throw badRequest('SUAK sudah mempunyai kuasa ini.')
      if (!roles.includes('secretariat')) throw badRequest('Hanya ahli Sekretariat (cth. NSUAK) boleh diberi kuasa meluluskan.')
      const endsAt = str(p, 'endsAt', { max: 40, label: 'Tarikh tamat' })
      const end = Date.parse(endsAt)
      if (!Number.isFinite(end) || end <= ctx.now.getTime()) throw badRequest('Tarikh tamat mesti pada masa akan datang.')
      if (end - ctx.now.getTime() > MAX_DAYS * 864e5) throw badRequest('Kuasa wakil boleh diberi selama 90 hari sahaja. Beri semula apabila tamat.')
      if (activeDelegation(ctx.store, profile.id, ctx.now)) throw conflict('Orang ini sudah mempunyai kuasa wakil yang aktif. Tarik balik dahulu jika mahu menukar.')
      const note = str(p, 'note', { max: 300, required: false, label: 'Catatan' })
      const row = ctx.store.insert('approval_delegations', { id: ctx.uuid(), created_at: ctx.now.toISOString(), created_by: actor.profile.id, delegate_id: profile.id, starts_at: ctx.now.toISOString(), ends_at: new Date(end).toISOString(), note })
      ctx.audit('delegation.grant', 'delegation', row.id, null, { delegate: profile.id, endsAt: row.ends_at })
      // Security notice (cannot be switched off); best effort.
      notify(envOf(ctx), 'access_changed', profile, { subject: 'Kuasa kelulusan nombor rujukan diberi kepada anda', body: `SUAK memberi anda kuasa meluluskan permohonan nombor rujukan sehingga ${row.ends_at.slice(0, 10)}. Setiap kelulusan dicatat dalam log audit.`, path: '/workspace/e-surat' })
      return all(ctx)
    },
  },

  'delegation.revoke': {
    access: SUAK_ONLY,
    write: true,
    run: (raw, ctx) => {
      const actor = requireActor(ctx)
      const id = str(asPayload(raw), 'id', { max: 64 })
      const d = ctx.store.get('approval_delegations', id)
      if (!d) throw notFound('Kuasa wakil tidak ditemui.')
      if (!d.revoked_at) {
        ctx.store.update('approval_delegations', id, { revoked_at: ctx.now.toISOString(), revoked_by: actor.profile.id })
        ctx.audit('delegation.revoke', 'delegation', id, { delegate: d.delegate_id }, null)
        notify(envOf(ctx), 'access_changed', ctx.store.get('profiles', d.delegate_id), { subject: 'Kuasa kelulusan nombor rujukan ditarik balik', body: 'SUAK telah menarik balik kuasa wakil anda meluluskan permohonan nombor rujukan.', path: '/workspace' })
      }
      return all(ctx)
    },
  },
}

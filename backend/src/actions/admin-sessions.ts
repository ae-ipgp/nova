import { badRequest, conflict, notFound } from '../errors'
import { asPayload, isoDate, oneOf, str } from '../validate'
import { toSessionInfo } from './sessions'
import type { Handler } from './types'

export const adminSessionHandlers: {
  'admin.sessions.list': Handler<'admin.sessions.list'>
  'admin.sessions.create': Handler<'admin.sessions.create'>
  'admin.sessions.activate': Handler<'admin.sessions.activate'>
  'admin.sessions.handover': Handler<'admin.sessions.handover'>
} = {
  'admin.sessions.list': {
    access: { kind: 'roles', roles: ['suak', 'system_admin'] },
    write: false,
    run: (_p, { store }) =>
      store
        .all('jpp_sessions')
        .map(toSessionInfo)
        .sort((a, b) => (b.startDate || '').localeCompare(a.startDate || '')),
  },

  'admin.sessions.create': {
    access: { kind: 'roles', roles: ['suak'] },
    write: true,
    run: (raw, ctx) => {
      const p = asPayload(raw)
      const name = str(p, 'name', { max: 120, label: 'Nama sesi' })
      const startDate = isoDate(p, 'startDate', 'Tarikh mula')
      const endDate = isoDate(p, 'endDate', 'Tarikh tamat')
      if (endDate < startDate) throw badRequest('Tarikh tamat mesti selepas tarikh mula.')
      if (ctx.store.find('jpp_sessions', (s) => s.name.toLowerCase() === name.toLowerCase())) throw conflict('Nama sesi telah wujud.')

      const now = ctx.now.toISOString()
      const row = ctx.store.insert('jpp_sessions', {
        id: ctx.uuid(),
        name,
        start_date: startDate,
        end_date: endDate,
        status: 'planned',
        created_at: now,
        updated_at: now,
        created_by: ctx.actor!.profile.id,
      })
      ctx.audit('session.create', 'jpp_session', row.id, null, { name, startDate, endDate })
      return toSessionInfo(row)
    },
  },

  // The yearly handover in one step, so a half-finished handover can never be left behind (the router holds the lock).
  'admin.sessions.handover': {
    access: { kind: 'roles', roles: ['suak'] },
    write: true,
    run: (raw, ctx) => {
      const p = asPayload(raw)
      const name = str(p, 'name', { max: 120, label: 'Nama sesi' })
      const startDate = isoDate(p, 'startDate', 'Tarikh mula')
      const endDate = isoDate(p, 'endDate', 'Tarikh tamat')
      if (endDate < startDate) throw badRequest('Tarikh tamat mesti selepas tarikh mula.')
      const members = oneOf(p, 'members', ['none', 'people', 'positions'] as const, 'Ahli')
      const rollSeries = p.rollSeries === true
      if (ctx.store.find('jpp_sessions', (s) => s.name.toLowerCase() === name.toLowerCase())) throw conflict('Nama sesi telah wujud.')
      const now = ctx.now.toISOString()
      const actor = ctx.actor!.profile.id
      const old = ctx.store.all('jpp_sessions').filter((s) => s.status === 'active')
      for (const s of old) ctx.store.update('jpp_sessions', s.id, { status: 'archived', updated_at: now })
      const session = ctx.store.insert('jpp_sessions', { id: ctx.uuid(), name, start_date: startDate, end_date: endDate, status: 'active', created_at: now, updated_at: now, created_by: actor })

      let membersCarried = 0
      if (members !== 'none') {
        for (const m of ctx.store.all('jpp_members').filter((x) => old.some((s) => s.id === x.session_id) && x.membership_status !== 'inactive')) {
          if (ctx.store.find('jpp_members', (x) => x.session_id === session.id && x.profile_id === m.profile_id)) continue
          const keep = members === 'positions'
          ctx.store.insert('jpp_members', { id: ctx.uuid(), created_at: now, updated_at: now, created_by: actor, session_id: session.id, profile_id: m.profile_id, position: keep ? m.position : '', bureau: keep ? m.bureau : '', membership_status: 'active', public_listing: keep ? m.public_listing : 'false' })
          membersCarried++
        }
      }

      let seriesRolled = 0
      let seriesSkipped = 0
      if (rollSeries) {
        const year = Number(startDate.slice(0, 4))
        for (const s of ctx.store.all('reference_series').filter((x) => x.active === 'true' && Number(x.year) !== year)) {
          if (ctx.store.find('reference_series', (x) => x.active === 'true' && Number(x.year) === year && (x.category_code || '') === (s.category_code || ''))) {
            seriesSkipped++
            continue
          }
          ctx.store.insert('reference_series', { id: ctx.uuid(), created_at: now, updated_at: now, created_by: actor, prefix: s.prefix, format_pattern: s.format_pattern, year: String(year), next_sequence: '1', padding: s.padding, active: 'true', effective_date: startDate, version: '1', category_code: s.category_code, category_name: s.category_name, file_no: s.file_no, volume: s.volume })
          seriesRolled++
        }
      }
      ctx.audit('session.handover', 'jpp_session', session.id, { archived: old.map((s) => s.id) }, { name, members, rollSeries, membersCarried, seriesRolled })
      return { session: toSessionInfo(session), archived: old.map((s) => s.name).join(', '), membersCarried, seriesRolled, seriesSkipped }
    },
  },

  'admin.sessions.activate': {
    access: { kind: 'roles', roles: ['suak'] },
    write: true,
    run: (raw, ctx) => {
      const p = asPayload(raw)
      const sessionId = str(p, 'sessionId', { max: 64 })
      const target = ctx.store.get('jpp_sessions', sessionId)
      if (!target) throw notFound('Sesi tidak ditemui.')
      if (target.status === 'archived') throw conflict('Sesi yang telah diarkibkan tidak boleh diaktifkan semula.')

      if (target.status !== 'active') {
        const now = ctx.now.toISOString()
        const previous = ctx.store.all('jpp_sessions').filter((s) => s.status === 'active')
        for (const s of previous) ctx.store.update('jpp_sessions', s.id, { status: 'archived', updated_at: now })
        ctx.store.update('jpp_sessions', sessionId, { status: 'active', updated_at: now })
        ctx.audit('session.activate', 'jpp_session', sessionId, { previousActive: previous.map((s) => s.id) }, { active: sessionId })
      }
      return ctx.store.all('jpp_sessions').map(toSessionInfo)
    },
  },
}

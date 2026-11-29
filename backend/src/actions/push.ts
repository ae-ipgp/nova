import type { PushStatus } from '@shared/api-contract'
import { deviceTokens, pushTo, summarise } from '../announce'
import { badRequest } from '../errors'
import type { HandlerContext } from '../context'
import { envOf } from '../notify'
import { asPayload, str } from '../validate'
import { requireActor } from './common'
import type { Handler } from './types'

const JPP = { kind: 'roles', roles: ['member', 'secretariat', 'suak'] } as const
const ADMIN = { kind: 'roles', roles: ['secretariat', 'suak'] } as const
const MAX_DEVICES = 10

const mine = (ctx: HandlerContext) => ctx.store.all('push_tokens').filter((t) => t.profile_id === requireActor(ctx).profile.id && !t.token.startsWith('x:'))
const status = (ctx: HandlerContext): PushStatus => ({ configured: ctx.services.push.configured(), devices: mine(ctx).length })
const validToken = (v: unknown): string => {
  if (typeof v !== 'string' || v.length < 20 || v.length > 4096 || /\s/.test(v) || v.startsWith('x:')) throw badRequest('Token peranti tidak sah.')
  return v
}

/** Device notifications: each person registers their own devices; SUAK/the secretariat can send a message to all of them. */
export const pushHandlers: {
  'me.push.status': Handler<'me.push.status'>
  'me.push.register': Handler<'me.push.register'>
  'me.push.unregister': Handler<'me.push.unregister'>
  'admin.push.send': Handler<'admin.push.send'>
} = {
  'me.push.status': { access: JPP, write: false, run: (_p, ctx) => status(ctx) },

  'me.push.register': {
    access: JPP,
    write: true,
    run: (raw, ctx) => {
      const actor = requireActor(ctx)
      const p = asPayload(raw)
      const token = validToken(p.token)
      const label = typeof p.label === 'string' ? p.label.slice(0, 80) : ''
      const now = ctx.now.toISOString()
      const existing = ctx.store.find('push_tokens', (t) => t.token === token)
      if (existing) ctx.store.update('push_tokens', existing.id, { profile_id: actor.profile.id, label, last_used_at: now })
      else {
        // Keep the newest devices: retire the oldest beyond the limit.
        const devices = mine(ctx).sort((a, b) => a.created_at.localeCompare(b.created_at))
        for (const old of devices.slice(0, Math.max(0, devices.length - (MAX_DEVICES - 1)))) ctx.store.update('push_tokens', old.id, { token: `x:${old.id}`, profile_id: '' })
        ctx.store.insert('push_tokens', { id: ctx.uuid(), profile_id: actor.profile.id, token, label, created_at: now, last_used_at: now })
      }
      return status(ctx)
    },
  },

  'me.push.unregister': {
    access: JPP,
    write: true,
    run: (raw, ctx) => {
      const actor = requireActor(ctx)
      const token = validToken(asPayload(raw).token)
      const row = ctx.store.find('push_tokens', (t) => t.token === token && t.profile_id === actor.profile.id)
      if (row) ctx.store.update('push_tokens', row.id, { token: `x:${row.id}`, profile_id: '' })
      return status(ctx)
    },
  },

  'admin.push.send': {
    access: ADMIN,
    write: false,
    run: (raw, ctx) => {
      const actor = requireActor(ctx)
      const p = asPayload(raw)
      const title = str(p, 'title', { max: 80, label: 'Tajuk' })
      const body = str(p, 'body', { max: 200, label: 'Mesej' })
      const url = typeof p.url === 'string' ? p.url.trim() : ''
      if (url && !/^\/(?!\/)[^\s]*$/.test(url)) throw badRequest('Pautan mesti halaman dalam NoVA, cth. /pengumuman.')
      if (!ctx.services.push.configured()) throw badRequest('Notifikasi peranti belum disediakan pada pelayan ini.')
      const tokens = deviceTokens(envOf(ctx), 'announcement', p.toSelf === true ? actor.profile.id : undefined)
      const sent = pushTo(envOf(ctx), tokens.map((t) => t.token), { title, body: summarise(body, 200), url: url || undefined })
      ctx.audit('push.send', 'push', 'manual', null, { title, recipients: tokens.length, sent })
      return { recipients: tokens.length, sent }
    },
  },
}

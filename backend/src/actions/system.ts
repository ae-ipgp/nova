import type { StatusItem, StatusState } from '@shared/api-contract'
import { SCHEMA_VERSION } from '@shared/schema'
import type { Handler } from './types'
import { findActiveSession, toPublicSession } from './sessions'

/** Live checks only the Apps Script runtime can do. Absent (tests) = reported as unknown/off. Each one must never throw. */
export interface StatusProbes {
  /** HTTP status of the Supabase Auth health endpoint, or null when Supabase is not configured. */
  supabase(): number | null
  /** True when the Drive root folder can be opened, null when it is not configured. */
  drive(): boolean | null
  /** Handler names of the installed time-driven triggers. */
  triggers(): string[]
}

export const REQUIRED_TRIGGERS = ['keepAlive', 'sendScheduledNotices', 'sendReminders', 'backupToDrive', 'sendWeeklyDigestMail'] as const

export interface SystemInfo {
  schemaVersion(): number | null
  configured(): boolean
  probes?: StatusProbes
}

const safe = <T>(fn: (() => T) | undefined, fallback: T): T => {
  try {
    return fn ? fn() : fallback
  } catch {
    return fallback
  }
}

export function systemHandlers(info: SystemInfo): {
  'system.health': Handler<'system.health'>
  'session.active': Handler<'session.active'>
  'admin.status': Handler<'admin.status'>
} {
  return {
    'system.health': {
      access: { kind: 'public' },
      write: false,
      run: (_p, ctx) => ({
        status: 'ok',
        schemaVersion: info.schemaVersion(),
        configured: info.configured(),
        time: ctx.now.toISOString(),
      }),
    },
    'admin.status': {
      access: { kind: 'roles', roles: ['suak'] },
      write: false,
      run: (_p, ctx) => {
        const items: StatusItem[] = []
        const add = (id: StatusItem['id'], state: StatusState, value: StatusItem['value'] = null, extra?: StatusItem['extra']) => items.push({ id, state, value, ...(extra === undefined ? {} : { extra }) })
        add('gateway', 'ok')
        add('data', info.configured() ? 'ok' : 'fail')
        const schema = info.schemaVersion()
        add('schema', schema === SCHEMA_VERSION ? 'ok' : 'warn', schema, SCHEMA_VERSION)
        const profiles = ctx.store.all('profiles')
        const suakIds = new Set(ctx.store.all('user_roles').filter((r) => r.role_key === 'suak' && !r.revoked_at).map((r) => r.profile_id))
        const activeSuak = profiles.filter((p) => p.account_status === 'active' && suakIds.has(p.id)).length
        add('suak', activeSuak > 0 ? 'ok' : 'fail', activeSuak)
        const code = safe(info.probes?.supabase, null)
        add('login', code === null ? 'off' : code < 400 ? 'ok' : 'fail', code)
        const drive = safe(info.probes?.drive, null)
        add('drive', drive === null ? 'off' : drive ? 'ok' : 'fail')
        const quota = safe(() => ctx.services.mail.remainingQuota(), null)
        add('mail', quota === null ? 'off' : quota <= 0 ? 'fail' : quota < 20 ? 'warn' : 'ok', quota)
        add('push', safe(() => ctx.services.push.configured(), false) ? 'ok' : 'off')
        const have = safe(info.probes?.triggers, null)
        const missing = have ? REQUIRED_TRIGGERS.filter((n) => !have.includes(n)).length : null
        add('triggers', missing === null ? 'off' : missing === 0 ? 'ok' : 'warn', have ? have.length : null, missing)
        const last = ctx.store.all('audit_logs').map((a) => String(a.created_at ?? '')).filter(Boolean).sort().pop() ?? null
        add('activity', last ? 'ok' : 'off', last)
        return { checkedAt: ctx.now.toISOString(), items }
      },
    },
    'session.active': {
      access: { kind: 'public' },
      write: false,
      run: (_p, ctx) => {
        const row = findActiveSession(ctx.store)
        return row ? toPublicSession(row) : null
      },
    },
  }
}

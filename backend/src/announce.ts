import { activeRolesOf } from './context'
import { isLive } from './actions/announcements'
import { notify, offKinds, type NotifyEnv } from './notify'
import type { Row } from './store'

/**
 * Announcements and notices reach every JPP member by e-mail and on their devices, automatically, when they go live.
 * Two steps so the sheet lock is held only briefly: `claimAnnouncements` (under the lock) marks them as handled;
 * `deliverAnnouncement` (outside the lock) does the slow sending. Everything is best-effort.
 */
const JPP = ['member', 'secretariat', 'suak']
const PUSH_CHUNK = 200

/** Registered members count even before their first sign-in (they are still JPP and should get the e-mail). */
export const isJppProfile = (env: NotifyEnv, p: Row): boolean => ['active', 'invited'].includes(p.account_status) && activeRolesOf(env.store, p.id).some((r) => JPP.includes(r))

/** Announcements that are live, flagged to notify and not yet handled. Marks them handled. */
export function claimAnnouncements(env: NotifyEnv): Row[] {
  const due = env.store.all('announcements').filter((a) => a.notify === 'true' && !a.notified_at && isLive(a, env.now))
  return due.map((a) => env.store.update('announcements', a.id, { notified_at: env.now.toISOString() }))
}

/** Device tokens of active JPP members who have not switched this kind off. */
export function deviceTokens(env: NotifyEnv, kind: string, only?: string): { token: string; profileId: string }[] {
  const people = new Map(env.store.all('profiles').map((p) => [p.id, p]))
  return env.store
    .all('push_tokens')
    .filter((t) => t.profile_id && !t.token.startsWith('x:') && (!only || t.profile_id === only))
    .filter((t) => {
      const p = people.get(t.profile_id)
      return p && isJppProfile(env, p) && !offKinds(p).includes(kind)
    })
    .map((t) => ({ token: t.token, profileId: t.profile_id }))
}

/** Sends to tokens and forgets the ones the push service rejects. Returns how many were delivered. */
export function pushTo(env: NotifyEnv, tokens: string[], message: { title: string; body: string; url?: string }): number {
  if (!env.services.push.configured() || tokens.length === 0) return 0
  let sent = 0
  for (let i = 0; i < tokens.length; i += PUSH_CHUNK) {
    try {
      const res = env.services.push.send(tokens.slice(i, i + PUSH_CHUNK), message)
      sent += res.sent
      for (const bad of res.invalid) {
        const row = env.store.find('push_tokens', (t) => t.token === bad)
        if (row) env.store.update('push_tokens', row.id, { token: `x:${row.id}`, profile_id: '' })
      }
    } catch (err) {
      console.error(err)
    }
  }
  return sent
}

export const summarise = (text: string, max: number): string => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text)

/** E-mail + device notification for one announcement. Returns the number of people e-mailed. */
export function deliverAnnouncement(env: NotifyEnv, a: Row): number {
  let emailed = 0
  const people = env.store.all('profiles').filter((p) => isJppProfile(env, p))
  for (const p of people) {
    const body = `${summarise(a.body, 700)}${a.file_name ? `\n\nLampiran: ${a.file_name}` : ''}`
    if (notify(env, 'announcement', p, { subject: `Pengumuman: ${a.title}`, body, path: '/workspace/papan-notis', ctaText: 'Baca di NoVA' })) emailed++
  }
  pushTo(
    env,
    deviceTokens(env, 'announcement').map((t) => t.token),
    { title: a.title, body: summarise(a.body.replace(/\s+/g, ' '), 140), url: '/workspace/papan-notis' },
  )
  return emailed
}

/** Claim + deliver in one go (used by tests and by the single-process fallback). */
export function dispatchAnnouncements(env: NotifyEnv): number {
  let n = 0
  for (const a of claimAnnouncements(env)) n += deliverAnnouncement(env, a)
  return n
}

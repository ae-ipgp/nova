import { activeRolesOf } from './context'
import { notify, type NotifyEnv } from './notify'

const DAY = 86_400_000
const MYT = 8 * 3600_000
const mytDate = (ms: number): string => new Date(ms + MYT).toISOString().slice(0, 10)
const mytTime = (iso: string): string => {
  const d = new Date(Date.parse(iso) + MYT)
  return `${d.toISOString().slice(0, 10)} ${d.toISOString().slice(11, 16)}`
}

/**
 * Weekly digest (Monday morning): each JPP member gets ONE e-mail listing their open follow-up actions and the meetings
 * they are invited to in the next 14 days, plus how many announcements went live this week. Someone with nothing to
 * act on and nothing coming up gets nothing. It respects the "e-mel sistem" switch and each person's own opt-out.
 * Returns how many people were e-mailed.
 */
export function sendWeeklyDigest(env: NotifyEnv): number {
  const { store, now } = env
  const today = mytDate(now.getTime())
  const horizon = now.getTime() + 14 * DAY
  const weekAgo = now.getTime() - 7 * DAY
  const newAnnouncements = store.all('announcements').filter((a) => a.status === 'published' && (a.visibility === 'internal' || a.visibility === 'public') && Date.parse(a.publish_at || a.created_at) > weekAgo && Date.parse(a.publish_at || a.created_at) <= now.getTime()).length
  const upcoming = store.all('meetings').filter((m) => m.status === 'scheduled' && Date.parse(m.starts_at) > now.getTime() && Date.parse(m.starts_at) <= horizon)
  let sent = 0
  for (const p of store.all('profiles')) {
    if (p.account_status !== 'active' || !activeRolesOf(store, p.id).some((r) => r === 'member' || r === 'secretariat' || r === 'suak')) continue
    const memberIds = new Set(store.all('jpp_members').filter((m) => m.profile_id === p.id).map((m) => m.id))
    const mine = upcoming.filter((m) => store.all('meeting_invitees').some((i) => i.meeting_id === m.id && memberIds.has(i.member_id)))
    const actions = store.all('meeting_actions').filter((a) => a.owner_id === p.id && a.status !== 'done')
    if (mine.length === 0 && actions.length === 0) continue
    const lines: string[] = []
    if (actions.length) {
      lines.push('Tindakan susulan yang masih terbuka:')
      for (const a of actions.sort((x, y) => (x.due_date || '9').localeCompare(y.due_date || '9')).slice(0, 10)) {
        const late = a.due_date && a.due_date < today ? ' (lewat)' : ''
        lines.push(`- ${a.description}${a.due_date ? ` — tarikh akhir ${a.due_date}${late}` : ''}`)
      }
      lines.push('')
    }
    if (mine.length) {
      lines.push('Mesyuarat dalam 14 hari akan datang:')
      for (const m of mine.sort((x, y) => x.starts_at.localeCompare(y.starts_at)).slice(0, 10)) lines.push(`- ${m.title} — ${mytTime(m.starts_at)}${m.location ? `, ${m.location}` : ''}`)
      lines.push('')
    }
    if (newAnnouncements) lines.push(`${newAnnouncements} pengumuman baharu minggu ini di Papan Notis.`)
    if (notify(env, 'weekly_digest', p, { subject: 'Ringkasan mingguan NoVA anda', body: lines.join('\n').trim(), path: '/workspace', ctaText: 'Buka Ruang Kerja' })) sent++
  }
  return sent
}

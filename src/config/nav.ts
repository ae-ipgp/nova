import { isGameEnabled } from '@/lib/quests'
import { BadgeCheck, Building2, UserRound, FileClock, Hash, KeyRound, Megaphone, ScrollText, Settings2, ShieldCheck, Trophy, Users, type LucideIcon } from 'lucide-react'
import type { RoleKey } from '@shared/domain'
import { MODULES, workspacePath } from './modules'
import { PUBLIC_NAV } from './site'
import { t } from '@/i18n'

export interface NavPage {
  to: string
  label: string
  icon: LucideIcon
  /** Extra words that should find this page in search. */
  keywords?: string
}

const has = (roles: readonly RoleKey[], allowed: readonly RoleKey[]) => roles.some((r) => allowed.includes(r))

/** Workspace destinations visible to these roles (sidebar/rail/dock/search all read this one list). */
export function workspaceModules(roles: readonly RoleKey[]): NavPage[] {
  return MODULES.filter((m) => has(roles, m.navRoles)).map((m) => ({ to: workspacePath(m), label: m.name, icon: m.icon, keywords: m.summary }))
}

export function boardPage(): NavPage {
  return { to: '/workspace/papan-notis', label: t('Papan Notis'), icon: Megaphone, keywords: 'pengumuman notis announcements board' }
}

export function questsPage(): NavPage {
  return { to: '/workspace/misi', label: t('Misi NoVA'), icon: Trophy, keywords: 'misi quest xp game permainan tahap' }
}

export function portalPage(): NavPage {
  return { to: '/workspace/portal-saya', label: t('Portal Saya'), icon: UserRound, keywords: 'my portal permohonan timeline penilaian feedback' }
}

/** The five workspace groups, in menu order. `Ruang Kerja` (home) stands alone above them. */
export const NAV_GROUPS = [
  { id: 'permohonan', label: 'Permohonan', paths: ['/workspace/portal-saya', '/workspace/e-surat', '/workspace/misi'] },
  { id: 'mesyuarat', label: 'Mesyuarat', paths: ['/workspace/e-mesyuarat'] },
  { id: 'notis', label: 'Notis', paths: ['/workspace/hebahan', '/workspace/papan-notis'] },
  { id: 'dokumen', label: 'Dokumen', paths: ['/workspace/hab-templat', '/workspace/e-opr', '/workspace/arkib'] },
  { id: 'pentadbiran', label: 'Pentadbiran', paths: ['/workspace/panel', '/workspace/tetapan-akses'] },
] as const

/** Group of a workspace path, or null for the home page. */
export const groupOf = (to: string): (typeof NAV_GROUPS)[number] | null => NAV_GROUPS.find((g) => (g.paths as readonly string[]).includes(to)) ?? null

/** Items in group order (home first), each tagged with its group id; ungrouped ones go last. */
export function groupItems<T extends { to: string }>(items: T[]): { group: (typeof NAV_GROUPS)[number] | null; items: T[] }[] {
  const out: { group: (typeof NAV_GROUPS)[number] | null; items: T[] }[] = []
  const home = items.filter((i) => i.to === '/workspace')
  if (home.length) out.push({ group: null, items: home })
  for (const g of NAV_GROUPS) {
    const list = items.filter((i) => groupOf(i.to)?.id === g.id).sort((a, b) => g.paths.indexOf(a.to as never) - g.paths.indexOf(b.to as never))
    if (list.length) out.push({ group: g, items: list })
  }
  const rest = items.filter((i) => i.to !== '/workspace' && !groupOf(i.to))
  if (rest.length) out.push({ group: null, items: rest })
  return out
}

/** Every place search can jump to, including Tetapan & Akses sections. */
export function allWorkspacePages(roles: readonly RoleKey[]): NavPage[] {
  const admin: NavPage[] = []
  if (has(roles, ['suak'])) {
    admin.push(
      { to: '/workspace/tetapan-akses/pengguna', label: t('Pengguna'), icon: Users, keywords: 'users peranan roles akaun' },
      { to: '/workspace/tetapan-akses/wakil', label: t('Wakil kelulusan'), icon: ShieldCheck, keywords: 'delegation deputy nsuak approve wakil' },
      { to: '/workspace/tetapan-akses/sesi', label: t('Sesi JPP'), icon: Building2, keywords: 'session legasi' },
      { to: '/workspace/tetapan-akses/nombor', label: t('Nombor rujukan'), icon: Hash, keywords: 'reference series format' },
      { to: '/workspace/tetapan-akses/dokumen', label: t('Jenis dokumen'), icon: FileClock, keywords: 'surat sijil templat jana letter certificate' },
      { to: '/workspace/tetapan-akses/kumpulan', label: t('Kumpulan penerima'), icon: KeyRound, keywords: 'groups nome' },
      { to: '/workspace/tetapan-akses/tetapan', label: t('Tetapan'), icon: Settings2, keywords: 'settings logo favicon jenama brand warna visibility halaman' },
    )
  }
  if (has(roles, ['suak', 'system_admin'])) admin.push({ to: '/workspace/tetapan-akses/audit', label: t('Log audit'), icon: ScrollText, keywords: 'audit log sejarah' })
  return [{ to: '/workspace', label: t('Ruang Kerja'), icon: BadgeCheck, keywords: 'utama home' }, ...(has(roles, ['member', 'secretariat', 'suak']) ? [portalPage(), ...(isGameEnabled() ? [questsPage()] : [])] : []), boardPage(), ...workspaceModules(roles).filter((m) => m.to !== '/workspace'), ...admin]
}

export const publicSearchPages = (): { to: string; label: string; keywords?: string }[] => [
  ...PUBLIC_NAV.map((n) => ({ to: n.to, label: t(n.label), keywords: n.to === '/' ? 'home utama' : undefined })),
  { to: '/privasi', label: t('Dasar Privasi'), keywords: 'privacy' },
  { to: '/log-masuk', label: t('Log Masuk'), keywords: 'login sign in' },
]

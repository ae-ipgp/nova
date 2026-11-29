import type { RoleKey } from '@shared/domain'

/** Pages and areas only JPP (members, the secretariat, SUAK) may open. UX only: the gateway enforces it. */
export const JPP_ROLES: readonly RoleKey[] = ['member', 'secretariat', 'suak']
/** Panel Pentadbir: SUAK, the vice and the secretariat. */
export const ADMIN_PANEL_ROLES: readonly RoleKey[] = ['secretariat', 'suak']

export const isJpp = (roles: readonly RoleKey[]): boolean => roles.some((r) => JPP_ROLES.includes(r))
export const isPanelStaff = (roles: readonly RoleKey[]): boolean => roles.some((r) => ADMIN_PANEL_ROLES.includes(r))

import { useQuery } from '@tanstack/react-query'
import type { SiteConfig } from '@shared/api-contract'
import { callApi } from '@/lib/api'
import { isApiConfigured } from '@/lib/env'
import { setGameEnabled } from '@/lib/quests'

const EMPTY: SiteConfig = { settings: {}, activeSession: null }

/** Public site configuration (contacts, maintenance flag, texts). Cached; works signed out. */
export function useSite() {
  const q = useQuery({
    queryKey: ['gateway', 'site.config', {}],
    queryFn: ({ signal }) => callApi('site.config', {}, { signal }),
    enabled: isApiConfigured,
    staleTime: 5 * 60_000,
    retry: 1,
  })
  return { site: q.data ?? EMPTY, loaded: q.isSuccess, failed: q.isError }
}

/** Whether SUAK has switched on the game layer (Misi NoVA, XP, challenges, badges). Off until the site config says so. */
export function useGameOn(): boolean {
  const { site } = useSite()
  const on = site.settings.game_features === 'true'
  setGameEnabled(on) // read by non-React code (menus, search)
  return on
}

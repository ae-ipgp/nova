import { AREA_RENAMES } from '@shared/schema'
import type { TableStore } from './store'

/**
 * Data migrations run by `setupSpreadsheet` after the tabs exist. Idempotent: running it twice changes nothing.
 * v9: delegated permission keys follow the module rename (nome.* → hebahan.*).
 */
export function migrateData(store: TableStore): { areas: number } {
  let areas = 0
  for (const row of store.all('profile_areas')) {
    const next = AREA_RENAMES[row.area]
    if (next) {
      store.update('profile_areas', row.id, { area: next })
      areas++
    }
  }
  return { areas }
}

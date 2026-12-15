import { useCallback, useState } from 'react'
import { markQuest } from '@/lib/quests'

/**
 * Per-user ordering of dashboard tiles, kept on this device (nothing is sent to the server).
 * `ids` is the default order; unknown ids saved earlier are dropped and new tiles are appended.
 */
export function useTileOrder(userKey: string, ids: readonly string[]) {
  const storageKey = `nova.tiles.${userKey || 'anon'}`
  const read = (): string[] => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? '[]') as unknown
      return Array.isArray(saved) ? saved.filter((x): x is string => typeof x === 'string') : []
    } catch {
      return []
    }
  }
  const [saved, setSaved] = useState<string[]>(read)
  const order = [...saved.filter((id) => ids.includes(id)), ...ids.filter((id) => !saved.includes(id))]
  const persist = (next: string[]) => {
    setSaved(next)
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
    } catch {
      /* order lasts for this visit only */
    }
  }
  const move = useCallback(
    (id: string, by: -1 | 1) => {
      const i = order.indexOf(id)
      const j = i + by
      if (i < 0 || j < 0 || j >= order.length) return
      const next = [...order]
      ;[next[i], next[j]] = [next[j]!, next[i]!]
      persist(next)
      markQuest('arrange')
    },
    // oxlint-disable-next-line react-hooks/exhaustive-deps
    [order.join('|'), storageKey],
  )
  const reset = () => {
    setSaved([])
    try {
      localStorage.removeItem(storageKey)
    } catch {
      /* ignore */
    }
  }
  return { order, move, reset, customised: saved.length > 0 }
}

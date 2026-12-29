/**
 * After a new release the page you already had open may ask for a script file that no longer exists
 * ("Failed to fetch dynamically imported module"). The fix is one clean reload; this guards against reload loops.
 */
const KEY = 'nova.staleReload'

export const isStaleBuildError = (e: unknown): boolean => {
  const msg = e instanceof Error ? e.message : typeof e === 'string' ? e : ''
  return /dynamically imported module|importing a module script failed|error loading dynamically imported|Unable to preload CSS|ChunkLoadError/i.test(msg)
}

/** Clears the app-file caches and reloads, at most once per 30 seconds. Returns false when it already tried recently. */
export async function reloadForNewBuild(): Promise<boolean> {
  try {
    const last = Number(sessionStorage.getItem(KEY) ?? 0)
    if (Date.now() - last < 30_000) return false
    sessionStorage.setItem(KEY, String(Date.now()))
  } catch {
    return false
  }
  try {
    const regs = await navigator.serviceWorker?.getRegistrations?.()
    await Promise.all((regs ?? []).map((r) => r.update().catch(() => undefined)))
    await Promise.all((await caches.keys()).map((k) => caches.delete(k)))
  } catch {
    /* no cache API */
  }
  window.location.reload()
  return true
}

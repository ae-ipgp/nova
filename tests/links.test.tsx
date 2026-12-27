import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { matchRoutes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { routes } from '@/app/routes'

const walk = (d: string, out: string[] = []): string[] => {
  for (const n of readdirSync(d)) {
    const p = join(d, n)
    if (statSync(p).isDirectory()) walk(p, out)
    else if (/\.(ts|tsx)$/.test(n) && !p.includes('i18n')) out.push(p)
  }
  return out
}

/** Every internal address written in the source must land on a real page, not the 404 catch-all. */
describe('internal links', () => {
  const found = new Map<string, string>()
  for (const f of walk('src')) {
    const s = readFileSync(f, 'utf8')
    for (const m of s.matchAll(/['"`](\/(?:workspace|organisasi|kehadiran|pengumuman|hab-templat|arkib|semak|privasi|log-masuk|carian)[A-Za-z0-9\-_/]*)(?:[?#][^'"`]*)?['"`]/g)) {
      if (m[1]!.includes('$')) continue
      found.set(m[1]!.replace(/\/$/, '') || '/', f)
    }
  }
  it('finds a healthy number of links', () => expect(found.size).toBeGreaterThan(25))
  it.each([...found])('%s resolves', (path, file) => {
    const m = matchRoutes(routes, path)
    expect(m, `${path} (in ${file}) matches no route`).not.toBeNull()
    const leaf = m![m!.length - 1]!.route.path
    expect(leaf, `${path} (in ${file}) falls through to the 404 page`).not.toBe('*')
  })
})

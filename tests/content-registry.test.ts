import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { REGISTRY } from '@/config/content-registry'

const walk = (d: string, out: string[] = []): string[] => {
  for (const n of readdirSync(d)) {
    const p = join(d, n)
    if (statSync(p).isDirectory()) walk(p, out)
    else if (/\.tsx$/.test(n)) out.push(p)
  }
  return out
}

describe('content registry', () => {
  const ids = new Set(REGISTRY.flatMap((p) => p.items.map((i) => i.id)))

  it('has unique ids', () => {
    const all = REGISTRY.flatMap((p) => p.items.map((i) => i.id))
    expect(all.length).toBe(ids.size)
  })

  it('lists every editable spot used in the page code, with the same Malay wording', () => {
    const found = new Map<string, string | undefined>()
    for (const f of walk('src')) {
      const s = readFileSync(f, 'utf8')
      if (f.endsWith('content.tsx') || f.endsWith('content-editor.tsx')) continue
      for (const m of s.matchAll(/<(?:Cms|CmsLink|CmsFile)\s+id="([^"]+)"[^>]*?\sms="([^"]*)"/g)) found.set(m[1]!, m[2])
      for (const m of s.matchAll(/<(?:CmsImage|CmsListEditButton)\s+id="([^"]+)"/g)) found.set(m[1]!, undefined)
      for (const m of s.matchAll(/<PublicPage\s+id="([^"]+)"\s+eyebrowMs="([^"]*)"\s+titleMs="([^"]*)"\s+descriptionMs="([^"]*)"/g)) {
        found.set(`${m[1]}.eyebrow`, m[2])
        found.set(`${m[1]}.title`, m[3])
        found.set(`${m[1]}.description`, m[4])
      }
    }
    expect(found.size).toBeGreaterThan(30)
    for (const [id, ms] of found) {
      expect(ids.has(id), `${id} is used in the code but missing from src/config/content-registry.ts`).toBe(true)
      const reg = REGISTRY.flatMap((p) => p.items).find((i) => i.id === id)!
      if (ms !== undefined && reg.ms !== undefined) expect(reg.ms, id).toBe(ms)
    }
  })
})

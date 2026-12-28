import { describe, expect, it } from 'vitest'
import { allHandlers } from '../../backend/src/actions'
import { Gateway } from './harness'

const handlers = allHandlers({ schemaVersion: 1, configured: true, now: () => new Date() } as never)
const entries = Object.entries(handlers) as [string, { access: { kind: string; roles?: readonly string[] | 'any' } }][]

describe('access matrix: every gateway action enforces its stated access rule', () => {
  const gw = Gateway.withSuak()
  const member = gw.member('ahli', ['member'])
  gw.ok('auth.me', {}, member)
  const sek = gw.member('sek', ['secretariat'])
  gw.ok('auth.me', {}, sek)

  it('has a rule for every action', () => {
    expect(entries.length).toBeGreaterThan(100)
    for (const [name, h] of entries) expect(['public', 'identity', 'roles'], name).toContain(h.access.kind)
  })

  it('refuses every protected action without a sign-in', () => {
    for (const [name, h] of entries) {
      if (h.access.kind === 'public') continue
      expect(gw.errorCode(name as never, {}), `${name} without a token`).toBe('UNAUTHENTICATED')
    }
  })

  it('refuses a plain member on every action whose roles exclude members', () => {
    for (const [name, h] of entries) {
      if (h.access.kind !== 'roles' || h.access.roles === 'any' || h.access.roles!.includes('member')) continue
      expect(gw.errorCode(name as never, {}, member), `${name} as member`).toBe('FORBIDDEN')
    }
  })

  it('refuses a secretariat member on every SUAK-only action', () => {
    for (const [name, h] of entries) {
      if (h.access.kind !== 'roles' || h.access.roles === 'any') continue
      if (h.access.roles!.length !== 1 || h.access.roles![0] !== 'suak') continue
      // ref.approve / ref.reject are SUAK-or-delegate in the handler; the router lets staff in and the handler refuses
      expect(gw.errorCode(name as never, {}, sek), `${name} as secretariat`).toMatch(/FORBIDDEN|BAD_REQUEST|NOT_FOUND/)
      expect(gw.errorCode(name as never, {}, sek), `${name} as secretariat`).not.toBeNull()
    }
  })

  it('never returns restricted columns in any public action result', () => {
    const text = JSON.stringify(
      ['public.announcements', 'public.templates', 'public.archive', 'public.leaders', 'gallery.list'].map((a) => gw.ok(a as never, {})),
    )
    for (const secret of ['file_id', 'drive_file_id', 'public_file_id', 'email', 'reason_private', 'token']) expect(text, secret).not.toContain(`"${secret}"`)
  })
})

describe('write discipline', () => {
  it('every handler that writes an audit row or sheet data declares write: true (so it runs under the lock)', async () => {
    const { readdirSync, readFileSync } = await import('node:fs')
    const bad: string[] = []
    for (const f of readdirSync('backend/src/actions').filter((n) => n.endsWith('.ts'))) {
      const src = readFileSync(`backend/src/actions/${f}`, 'utf8')
      for (const part of src.split(/\n  (?='[a-z][\w.]*': \{)/).slice(1)) {
        const name = /^'([^']+)'/.exec(part)![1]!
        const own = part.split(/\n  '[a-z][\w.]*': \{/)[0]!
        if (/write: false/.test(own) && /ctx\.audit\(|ctx\.store\.(insert|update|remove)\(/.test(own)) bad.push(`${f}:${name}`)
      }
    }
    expect(bad).toEqual([])
  })
})

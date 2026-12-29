import { describe, expect, it } from 'vitest'
import { SCHEMA_VERSION } from '../../shared/schema'
import { Gateway, SUAK } from './harness'

describe('admin.status (SUAK status page)', () => {
  it('is SUAK only', () => {
    const gw = Gateway.withSuak()
    const sek = gw.member('sek', ['secretariat'])
    gw.ok('auth.me', {}, sek)
    expect(gw.errorCode('admin.status', {}, sek)).toBe('FORBIDDEN')
    expect(gw.errorCode('admin.status', {})).toBe('UNAUTHENTICATED')
  })

  it('reports ids, states and plain values (no wording), with live probes absent shown as off', () => {
    const gw = Gateway.withSuak()
    const r = gw.ok('admin.status', {}, SUAK.id)
    const by = Object.fromEntries(r.items.map((i) => [i.id, i]))
    expect(by.gateway!.state).toBe('ok')
    expect(by.data!.state).toBe('ok')
    expect(by.suak).toMatchObject({ state: 'ok', value: 1 })
    expect(by.schema).toMatchObject({ state: 'warn', value: 2, extra: SCHEMA_VERSION }) // the harness reports an old schema
    expect(by.login!.state).toBe('off')
    expect(by.drive!.state).toBe('off')
    expect(by.triggers!.state).toBe('off')
    expect(by.activity!.state).toBe('ok')
  })

  it('never writes or audits (read handler)', () => {
    const gw = Gateway.withSuak()
    const before = gw.rows('audit_logs').length
    gw.ok('admin.status', {}, SUAK.id)
    expect(gw.rows('audit_logs').length).toBe(before)
  })
})

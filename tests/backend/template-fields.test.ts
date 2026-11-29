import { describe, expect, it } from 'vitest'
import { file, PDF_B64 } from './fakes'
import { Gateway, SUAK } from './harness'

const FIELDS = [
  { id: 'b0', label: 'Nama', type: 'text', source: 'docx', blanks: [0] },
  { id: 'b1', label: 'Tarikh', type: 'date', source: 'docx', blanks: [1, 2] },
]
const tpl = (over: Record<string, unknown> = {}) => ({ category: 'surat', title: 'Surat Jemputan', description: '', accessLevel: 'internal', file: file('j.pdf', 'application/pdf', PDF_B64), ...over })

describe('template blanks', () => {
  it('stores the reviewed blanks with the file and shows them to JPP, not to the public', () => {
    const gw = Gateway.withSuak()
    const t = gw.ok('tpl.save', tpl({ fields: FIELDS, accessLevel: 'public' }), SUAK.id)
    expect(t.fields).toEqual(FIELDS)
    expect(gw.ok('tpl.list', {}, gw.member('ahli', ['member'])).find((x) => x.id === t.id)?.fields).toHaveLength(2)
    expect(JSON.stringify(gw.ok('public.templates', {}))).not.toContain('Nama')
  })

  it('a new file without reviewed blanks starts with none; correcting the blanks alone keeps the file', () => {
    const gw = Gateway.withSuak()
    const t = gw.ok('tpl.save', tpl({ fields: FIELDS }), SUAK.id)
    const same = gw.ok('tpl.save', { ...tpl({ id: t.id, file: undefined }), fields: [FIELDS[0]] }, SUAK.id)
    expect(same.fields).toHaveLength(1)
    expect(same.version).toBe('1')
    expect(gw.ok('tpl.save', tpl({ id: t.id, file: file('k.pdf', 'application/pdf', PDF_B64) }), SUAK.id).fields).toEqual([])
    expect(gw.ok('tpl.save', tpl({ id: t.id, title: 'Baru', file: undefined }), SUAK.id).fields).toEqual([])
  })

  it('refuses malformed blanks', () => {
    const gw = Gateway.withSuak()
    const bad = (fields: unknown) => gw.errorCode('tpl.save', tpl({ fields }), SUAK.id)
    expect(bad('x')).toBe('BAD_REQUEST')
    expect(bad([{ ...FIELDS[0], label: '' }])).toBe('BAD_REQUEST')
    expect(bad([{ ...FIELDS[0], type: 'script' }])).toBe('BAD_REQUEST')
    expect(bad([{ ...FIELDS[0], id: 'a b' }])).toBe('BAD_REQUEST')
    expect(bad([FIELDS[0], FIELDS[0]])).toBe('BAD_REQUEST')
    expect(bad([{ ...FIELDS[0], blanks: [-1] }])).toBe('BAD_REQUEST')
    expect(bad(Array.from({ length: 81 }, (_, i) => ({ ...FIELDS[0], id: `b${i}` })))).toBe('BAD_REQUEST')
  })
})

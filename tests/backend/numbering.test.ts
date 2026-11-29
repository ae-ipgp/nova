import { describe, expect, it } from 'vitest'
import { formatReference, JPP_STANDARD_PATTERN, validatePattern } from '../../shared/reference-format'
import { file, PDF_B64 } from './fakes'
import { Gateway, SUAK } from './harness'

const letter = () => file('surat.pdf', 'application/pdf', PDF_B64)
const series = (over: Record<string, unknown> = {}) => ({ prefix: 'JPP', pattern: JPP_STANDARD_PATTERN, year: 2026, nextSequence: 65, padding: 0, categoryCode: '100', categoryName: 'Surat keluar', fileNo: '2', volume: '4', active: true, ...over })
const request = (over: Record<string, unknown> = {}) => ({ letterType: '100', subject: 'Jemputan', recipient: 'Pengarah', letterDate: '2026-11-16', letterFile: letter(), submit: true, ...over })

describe('JPP reference format', () => {
  it('formats exactly like JPP/24/100/2 JLD. 4 (65)', () => {
    expect(formatReference({ prefix: 'JPP', pattern: JPP_STANDARD_PATTERN, year: 2024, sequence: 65, padding: 0, category: '100', file: '2', volume: '4' })).toBe('JPP/24/100/2 JLD. 4 (65)')
    expect(validatePattern(JPP_STANDARD_PATTERN)).toBeNull()
    expect(validatePattern('JPP/{YY}/{CAT}')).toMatch(/SEQ/)
    expect(validatePattern('JPP/{ZZ}/{SEQ}')).toMatch(/Token tidak dikenali/)
  })

  it('issues the next serial per category and keeps every category in its own series', () => {
    const gw = Gateway.withSuak()
    gw.ok('admin.series.save', series(), SUAK.id)
    gw.ok('admin.series.save', series({ categoryCode: '200', categoryName: 'Surat jemputan', fileNo: '1', volume: '1', nextSequence: 1 }), SUAK.id)
    const m = gw.member('ahli', ['member'])
    const a = gw.ok('ref.request.save', request(), m)
    const b = gw.ok('ref.request.save', request({ subject: 'Kedua' }), m)
    const c = gw.ok('ref.request.save', request({ letterType: '200', subject: 'Jemputan 200' }), m)
    expect(gw.ok('ref.approve', { id: a.id }, SUAK.id).referenceNumber).toBe('JPP/26/100/2 JLD. 4 (65)')
    expect(gw.ok('ref.approve', { id: b.id }, SUAK.id).referenceNumber).toBe('JPP/26/100/2 JLD. 4 (66)')
    expect(gw.ok('ref.approve', { id: c.id }, SUAK.id).referenceNumber).toBe('JPP/26/200/1 JLD. 1 (1)')
    expect(gw.ok('ref.request.get', { id: c.id }, m).letterTypeLabel).toBe('200 — Surat jemputan')
  })

  it('offers the categories of this year as choices and refuses a category without a series', () => {
    const gw = Gateway.withSuak()
    gw.ok('admin.series.save', series(), SUAK.id)
    gw.ok('admin.series.save', series({ categoryCode: '300', categoryName: 'Lama', year: 2025 }), SUAK.id)
    const m = gw.member('ahli', ['member'])
    expect(gw.ok('ref.options', {}, m).seriesCategories).toEqual([{ code: '100', name: 'Surat keluar' }])
    const r = gw.ok('ref.request.save', request({ letterType: '999' }), m)
    expect(gw.errorCode('ref.approve', { id: r.id }, SUAK.id)).toBe('CONFLICT')
    expect(gw.rows('reference_register')).toHaveLength(0)
  })

  it('a new series for the same year and category replaces the active one, other categories stay', () => {
    const gw = Gateway.withSuak()
    gw.ok('admin.series.save', series(), SUAK.id)
    gw.ok('admin.series.save', series({ categoryCode: '200', categoryName: 'B', fileNo: '1', volume: '1' }), SUAK.id)
    const list = gw.ok('admin.series.save', series({ volume: '5', nextSequence: 1 }), SUAK.id)
    expect(list.filter((s) => s.active).map((s) => `${s.categoryCode}/${s.volume}`).sort()).toEqual(['100/5', '200/1'])
  })

  it('needs the category code, file number and volume that the pattern uses', () => {
    const gw = Gateway.withSuak()
    expect(gw.errorCode('admin.series.save', series({ categoryCode: '' }), SUAK.id)).toBe('BAD_REQUEST')
    expect(gw.errorCode('admin.series.save', series({ fileNo: '' }), SUAK.id)).toBe('BAD_REQUEST')
    expect(gw.errorCode('admin.series.save', series({ volume: '' }), SUAK.id)).toBe('BAD_REQUEST')
    expect(gw.errorCode('admin.series.save', series({ categoryCode: '1 0 0' }), SUAK.id)).toBe('BAD_REQUEST')
  })

  it('lets the vice manage categories only when SUAK gave the area', () => {
    const gw = Gateway.withSuak()
    const vice = gw.member('naib', ['secretariat'])
    expect(gw.errorCode('admin.series.save', series(), vice)).toBe('FORBIDDEN')
    expect(gw.errorCode('admin.series.list', {}, vice)).toBe('FORBIDDEN')
    const profileId = gw.rows('profiles').find((p) => p.email === 'naib@moe-dl.edu.my')!.id
    gw.ok('admin.areas.grant', { profileId, area: 'series.manage' }, SUAK.id)
    expect(gw.ok('admin.series.save', series(), vice)).toHaveLength(1)
    expect(gw.ok('admin.series.list', {}, vice)).toHaveLength(1)
    expect(gw.errorCode('admin.series.list', {}, gw.member('ahli', ['member']))).toBe('FORBIDDEN')
  })
})

describe('request = uploaded letter', () => {
  it('requires the letter to be uploaded before a request is sent, but not for a draft', () => {
    const gw = Gateway.withSuak()
    gw.ok('admin.series.save', series(), SUAK.id)
    const m = gw.member('ahli', ['member'])
    expect(gw.errorCode('ref.request.save', request({ letterFile: undefined }), m)).toBe('BAD_REQUEST')
    const draft = gw.ok('ref.request.save', request({ letterFile: undefined, submit: false }), m)
    expect(draft.status).toBe('draft')
    expect(gw.ok('ref.request.save', request({ id: draft.id }), m).status).toBe('submitted')
  })

  it('SUAK can switch the requirement off in Tetapan', () => {
    const gw = Gateway.withSuak()
    gw.ok('admin.settings.set', { values: { ref_require_file: 'false' } }, SUAK.id)
    expect(gw.ok('ref.request.save', request({ letterFile: undefined }), gw.member('ahli', ['member'])).status).toBe('submitted')
  })

  it('shows the letter to its applicant and to staff, never to another member, and rejects disguised files', () => {
    const gw = Gateway.withSuak()
    const m = gw.member('ahli', ['member'])
    const other = gw.member('lain', ['member'])
    const r = gw.ok('ref.request.save', request(), m)
    expect(r.fileName).toBe('surat.pdf')
    expect(gw.ok('ref.request.file', { id: r.id }, m).base64).toBe(PDF_B64)
    expect(gw.ok('ref.request.file', { id: r.id }, SUAK.id).name).toBe('surat.pdf')
    expect(gw.errorCode('ref.request.file', { id: r.id }, other)).toBe('NOT_FOUND')
    expect(gw.errorCode('ref.request.save', request({ letterFile: file('x.pdf', 'application/pdf', btoa('not a pdf')) }), m)).toBe('BAD_REQUEST')
  })
})

import { strToU8, zipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import { docxHeadLines } from '../../shared/docx-fields'
import { renderLetterHtml } from '../../backend/src/documents'
import { Gateway, SUAK } from './harness'

const png = { name: 'kop.png', mimeType: 'image/png', base64: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]).toString('base64') }

describe('official letterhead', () => {
  it('is SUAK only', () => {
    const gw = Gateway.withSuak()
    const sek = gw.member('sek', ['secretariat'])
    gw.ok('auth.me', {}, sek)
    expect(gw.errorCode('admin.letterhead.set', { lines: ['A', '', ''] }, sek)).toBe('FORBIDDEN')
    expect(gw.errorCode('admin.letterhead.get', {}, sek)).toBe('FORBIDDEN')
  })

  it('saves detected lines and an image, audits, and rejects bad input', () => {
    const gw = Gateway.withSuak()
    const r = gw.ok('admin.letterhead.set', { lines: ['JPP IPGKKB', 'Pejabat X', 'Alamat Y'], source: 'surat.docx', image: png }, SUAK.id)
    expect(r.lines).toEqual(['JPP IPGKKB', 'Pejabat X', 'Alamat Y'])
    expect(r.image?.mimeType).toBe('image/png')
    expect(r.source).toBe('surat.docx')
    expect(gw.rows('audit_logs').some((a) => a.action === 'letterhead.set')).toBe(true)
    expect(gw.errorCode('admin.letterhead.set', { lines: ['', '', ''] }, SUAK.id)).toBe('BAD_REQUEST')
    expect(gw.errorCode('admin.letterhead.set', { lines: ['A'] }, SUAK.id)).toBe('BAD_REQUEST')
    expect(gw.errorCode('admin.letterhead.set', { image: { ...png, mimeType: 'application/pdf' } }, SUAK.id)).toBe('BAD_REQUEST')
    expect(gw.ok('admin.letterhead.set', { removeImage: true }, SUAK.id).image).toBeNull()
  })

  it('renders the artwork instead of the text lines, without adding wording', () => {
    const base = { letterheadLines: ['JPP IPGKKB'], referenceNumber: 'R', dateText: 'D', recipient: 'P', subject: 'S', bodyTemplate: 'Isi', values: {}, signatoryName: 'N', signatoryTitle: 'T', verifyLine: 'V', isDemo: false, kind: 'letter' as const }
    expect(renderLetterHtml(base)).toContain('JPP IPGKKB')
    const html = renderLetterHtml({ ...base, letterheadImage: { mimeType: 'image/png', base64: 'AAAA' } })
    expect(html).toContain('data:image/png;base64,AAAA')
    expect(html).not.toContain('JPP IPGKKB')
  })

  it('auto-detects the first lines of a Word letter, header first, skipping blanks', () => {
    const p = (t: string) => `<w:p><w:r><w:t>${t}</w:t></w:r></w:p>`
    const docx = zipSync({
      'word/header1.xml': strToU8(`<w:hdr>${p('JPP IPGKKB')}${p('Pejabat &amp; Setiausaha')}</w:hdr>`),
      'word/document.xml': strToU8(`<w:document><w:body>${p('_____')}${p('Alamat Kampus')}${p('Tuan,')}</w:body></w:document>`),
    })
    expect(docxHeadLines(docx)).toEqual(['JPP IPGKKB', 'Pejabat & Setiausaha', 'Alamat Kampus'])
  })
})

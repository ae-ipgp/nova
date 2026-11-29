import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import { analyseDocx, fillDocx, formatMalayDate } from '../shared/docx-fields'

const p = (...runs: string[]) => `<w:p><w:pPr><w:jc w:val="left"/></w:pPr>${runs.map((t) => `<w:r><w:rPr><w:b/></w:rPr><w:t xml:space="preserve">${t}</w:t></w:r>`).join('')}</w:p>`
const docx = (body: string) =>
  zipSync({
    '[Content_Types].xml': strToU8('<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>'),
    'word/document.xml': strToU8(`<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}</w:body></w:document>`),
  })
const textOf = (bytes: Uint8Array) => [...strFromU8(unzipSync(bytes)['word/document.xml']!).matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((m) => m[1]).join('|')

describe('DOCX blanks', () => {
  it('finds underscore, dotted and placeholder blanks and labels them from the text before', () => {
    const { fields, blanks } = analyseDocx(docx(p('Nama: ______________') + p('No. Kad Pengenalan: ……………………') + p('Tarikh program: ........') + p('Kepada: {{penerima}} dan [Jawatan]')))
    expect(blanks).toBe(5)
    expect(fields.map((f) => [f.label, f.type])).toEqual([
      ['Nama', 'text'],
      ['No. Kad Pengenalan', 'text'],
      ['Tarikh program', 'date'],
      ['penerima', 'text'],
      ['Jawatan', 'text'],
    ])
  })

  it('labels a lone blank in a table cell by the cell before it, and numbers duplicate labels', () => {
    const { fields } = analyseDocx(docx(p('Alamat') + p('________') + p('Nama: ____') + p('Nama: ____')))
    expect(fields.map((f) => [f.label, f.type])).toEqual([['Alamat', 'textarea'], ['Nama', 'text'], ['Nama (2)', 'text']])
  })

  it('treats a repeated placeholder name as one field', () => {
    const { fields } = analyseDocx(docx(p('Saya {{nama}} dengan ini mengesahkan. Tandatangan {{nama}}')))
    expect(fields).toHaveLength(1)
    expect(fields[0]!.blanks).toEqual([0, 1])
  })

  it('fills blanks without touching the rest of the text or the formatting', () => {
    const bytes = docx(p('Nama: ________') + p('Tarikh: ____'))
    const { fields } = analyseDocx(bytes)
    const out = fillDocx(bytes, fields, { [fields[0]!.id]: 'Ali & Abu <Jr>', [fields[1]!.id]: '2026-11-16' })
    const xml = strFromU8(unzipSync(out)['word/document.xml']!)
    expect(textOf(out)).toBe('Nama: Ali &amp; Abu &lt;Jr&gt;|Tarikh: 16 November 2026')
    expect(xml).toContain('<w:b/>') // run formatting kept
    expect(xml).toContain('<w:jc w:val="left"/>')
  })

  it('fills a blank that Word split across several runs', () => {
    const bytes = docx(p('Nama: _', '___', '___ (penuh)'))
    const { fields, blanks } = analyseDocx(bytes)
    expect(blanks).toBe(1)
    expect(textOf(fillDocx(bytes, fields, { [fields[0]!.id]: 'Siti' }))).toBe('Nama: Siti|| (penuh)')
  })

  it('leaves blanks the person did not fill, and fills placeholders in every place', () => {
    const bytes = docx(p('A: ____') + p('Hadir {{x}} dan {{x}}'))
    const { fields } = analyseDocx(bytes)
    expect(textOf(fillDocx(bytes, fields, {}))).toBe('A: ____|Hadir {{x}} dan {{x}}')
    expect(textOf(fillDocx(bytes, fields, { [fields[1]!.id]: 'Ali' }))).toBe('A: ____|Hadir Ali dan Ali')
  })

  it('rejects files that are not DOCX and formats dates in Malay', () => {
    expect(() => analyseDocx(zipSync({ 'a.txt': strToU8('x') }))).toThrow()
    expect(formatMalayDate('2026-03-05')).toBe('5 Mac 2026')
    expect(formatMalayDate('esok')).toBe('esok')
  })
})

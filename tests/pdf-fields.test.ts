// @vitest-environment node
import { PDFDocument, StandardFonts } from 'pdf-lib'
import { describe, expect, it } from 'vitest'
import { analysePdf, fillPdf, findPdfBlanks, type PdfjsLike } from '@/lib/pdf-fields'

async function pdfjs(): Promise<PdfjsLike> {
  return (await import('pdfjs-dist/legacy/build/pdf.mjs')) as unknown as PdfjsLike
}

async function textPdf(lines: [string, number, number][]): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  const page = doc.addPage([595, 842])
  const font = await doc.embedFont(StandardFonts.Helvetica)
  for (const [s, x, y] of lines) page.drawText(s, { x, y, size: 11, font })
  return doc.save()
}

describe('PDF templates', () => {
  it('uses the fillable fields of a form PDF and fills them', async () => {
    const doc = await PDFDocument.create()
    const page = doc.addPage([595, 842])
    const form = doc.getForm()
    form.createTextField('nama_penuh').addToPage(page, { x: 50, y: 700, width: 200, height: 20 })
    form.createTextField('alamat').addToPage(page, { x: 50, y: 650, width: 200, height: 20 })
    const bytes = await doc.save()
    const { fields } = await analysePdf(bytes)
    expect(fields.map((f) => [f.label, f.type, f.source])).toEqual([['nama penuh', 'text', 'pdf-form'], ['alamat', 'textarea', 'pdf-form']])
    const filled = await fillPdf(bytes, fields, { [fields[0]!.id]: 'Siti Aminah', [fields[1]!.id]: 'Kota Bharu' })
    const out = (await PDFDocument.load(filled)).getForm()
    expect(out.getTextField('nama_penuh').getText()).toBe('Siti Aminah')
    expect(out.getTextField('alamat').getText()).toBe('Kota Bharu')
  })

  it('finds underscore and dotted blanks in a plain PDF, labelled by the text before them', async () => {
    const bytes = await textPdf([['Nama: ____________', 50, 700], ['Tarikh program: ..........', 50, 670], ['Alamat', 50, 640], ['______________', 50, 620]])
    const blanks = await findPdfBlanks(bytes, await pdfjs())
    expect(blanks.map((b) => b.label)).toEqual(['Nama', 'Tarikh program', 'Alamat'])
    expect(blanks.map((b) => b.dots)).toEqual([false, true, false])
    const { fields } = await analysePdf(bytes, await pdfjs())
    expect(fields.map((f) => f.type)).toEqual(['text', 'date', 'textarea'])
  })

  it('writes answers on the blanks and keeps the original text', async () => {
    const bytes = await textPdf([['Nama: ____________', 50, 700], ['Tarikh: ..........', 50, 670]])
    const js = await pdfjs()
    const { fields } = await analysePdf(bytes, js)
    const filled = await fillPdf(bytes, fields, { [fields[0]!.id]: 'Ali bin Abu', [fields[1]!.id]: '2026-11-16' }, js)
    const text = (await (await js.getDocument({ data: filled }).promise.then((d) => d.getPage(1))).getTextContent()).items.map((i) => (i as { str: string }).str).join(' ')
    expect(text).toContain('Nama:')
    expect(text).toContain('Ali bin Abu')
    expect(text).toContain('16 November 2026')
  })

  it('does not choke on characters Helvetica cannot draw', async () => {
    const bytes = await textPdf([['Nama: ________', 50, 700]])
    const js = await pdfjs()
    const { fields } = await analysePdf(bytes, js)
    await expect(fillPdf(bytes, fields, { [fields[0]!.id]: 'Ali 😀 ŞŞ' }, js)).resolves.toBeInstanceOf(Uint8Array)
  })
})

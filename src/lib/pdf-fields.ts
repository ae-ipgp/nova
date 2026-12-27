import { PDFDocument, PDFTextField, StandardFonts, rgb } from 'pdf-lib'
import type { TemplateField } from '@shared/api-contract'
import { formatMalayDate } from '@shared/docx-fields'
import { t } from '@/i18n'

/**
 * Blanks in an official PDF template. Fillable (AcroForm) PDFs use their own fields. Otherwise the blanks are the
 * underscore / dotted lines found in the page text, and the typed answers are written on top of them. The PDF's
 * own content is never changed. Heavy libraries load on demand.
 */
interface TextItem {
  str: string
  transform: number[]
  width: number
  height: number
}
interface PdfPage {
  getTextContent(): Promise<{ items: unknown[] }>
}
export interface PdfjsLike {
  getDocument(src: { data: Uint8Array }): { promise: Promise<{ numPages: number; getPage(n: number): Promise<PdfPage> }> }
}

export interface PdfBlank {
  index: number
  page: number
  x: number
  y: number
  width: number
  size: number
  dots: boolean
  label: string
}

const BLANK = /(_{3,}|\.{4,}|…{2,}|(?:\. ){3,}\.)/g
const tidy = (s: string): string => s.replace(/[\s:;,\-–—([]+$/g, '').replace(/^[\s:;,\-–—)\]]+/g, '').trim()
const lastWords = (s: string, n = 6): string => tidy(s).split(/\s+/).slice(-n).join(' ')
const prettify = (name: string): string => name.replace(/[_.-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').trim() || name

/** pdf.js with its worker (a separate file served from our own site). */
export async function loadPdfjs(): Promise<PdfjsLike> {
  const lib = await import('pdfjs-dist')
  lib.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString()
  return lib as unknown as PdfjsLike
}

export async function findPdfBlanks(bytes: Uint8Array, pdfjs?: PdfjsLike): Promise<PdfBlank[]> {
  const lib = pdfjs ?? (await loadPdfjs())
  const doc = await lib.getDocument({ data: bytes.slice() }).promise
  const blanks: PdfBlank[] = []
  let aboveText = ''
  for (let n = 1; n <= doc.numPages; n++) {
    const content = await (await doc.getPage(n)).getTextContent()
    const items = content.items.filter((i): i is TextItem => typeof (i as TextItem).str === 'string' && Array.isArray((i as TextItem).transform))
    for (const it of items) {
      if (!BLANK.test(it.str)) {
        BLANK.lastIndex = 0
        if (it.str.trim()) aboveText = it.str
        continue
      }
      BLANK.lastIndex = 0
      const x0 = it.transform[4]!
      const y0 = it.transform[5]!
      const size = Math.hypot(it.transform[2]!, it.transform[3]!) || it.height || 11
      const cw = it.str.length ? it.width / it.str.length : 0
      for (const m of it.str.matchAll(BLANK)) {
        const x = x0 + cw * m.index!
        // Text on the same line, to the left of the blank, names it.
        const left = items
          .filter((o) => o !== it && Math.abs(o.transform[5]! - y0) < size * 0.6 && o.transform[4]! < x)
          .sort((a, b) => a.transform[4]! - b.transform[4]!)
          .map((o) => o.str)
          .join(' ')
        const own = it.str.slice(0, m.index!).replace(BLANK, ' ')
        const label = lastWords(`${left} ${own}`) || lastWords(aboveText, 8)
        blanks.push({ index: blanks.length, page: n - 1, x, y: y0, width: cw * m[0].length, size, dots: !m[0].startsWith('_'), label })
      }
    }
  }
  return blanks
}

const typeFor = (label: string): TemplateField['type'] => (/tarikh|date/i.test(label) ? 'date' : /alamat|tujuan|butiran|perkara|huraian|catatan|address|purpose/i.test(label) ? 'textarea' : 'text')

export async function analysePdf(bytes: Uint8Array, pdfjs?: PdfjsLike): Promise<{ fields: TemplateField[]; blanks: number }> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true })
  const formFields = doc.getForm().getFields().filter((f): f is PDFTextField => f instanceof PDFTextField)
  if (formFields.length > 0) {
    return {
      fields: formFields.map((f, i) => ({ id: `f${i}`, label: prettify(f.getName()), type: f.isMultiline() ? 'textarea' : typeFor(f.getName()), source: 'pdf-form', blanks: [], formName: f.getName() })),
      blanks: formFields.length,
    }
  }
  const blanks = await findPdfBlanks(bytes, pdfjs)
  const labels = new Map<string, number>()
  return {
    blanks: blanks.length,
    fields: blanks.map((b) => {
      const base = b.label || t('Medan {v1}', { v1: b.index + 1 })
      const n = (labels.get(base.toLowerCase()) ?? 0) + 1
      labels.set(base.toLowerCase(), n)
      return { id: `b${b.index}`, label: n > 1 ? `${base} (${n})` : base, type: typeFor(base), source: 'pdf-text' as const, blanks: [b.index] }
    }),
  }
}

/** Helvetica covers Latin-1; anything else would make drawing fail, so it becomes "?". */
const safe = (s: string): string => s.replace(/[^\x20-\x7E\xA0-\xFF]/g, '?')

export async function fillPdf(bytes: Uint8Array, fields: TemplateField[], values: Record<string, string>, pdfjs?: PdfjsLike): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true })
  const font = await doc.embedFont(StandardFonts.Helvetica)
  const text = (f: TemplateField): string => {
    const v = (values[f.id] ?? '').trim()
    return safe(f.type === 'date' ? formatMalayDate(v) : v.replace(/\s*\n\s*/g, ' '))
  }

  const formFields = fields.filter((f) => f.source === 'pdf-form')
  if (formFields.length > 0) {
    const form = doc.getForm()
    for (const f of formFields) {
      const v = text(f)
      if (v && f.formName) form.getTextField(f.formName).setText(v)
    }
    form.updateFieldAppearances(font)
    return doc.save()
  }

  const wanted = fields.filter((f) => f.source === 'pdf-text' && text(f))
  if (wanted.length === 0) return doc.save()
  const blanks = await findPdfBlanks(bytes, pdfjs)
  const pages = doc.getPages()
  for (const f of wanted) {
    const v = text(f)
    for (const i of f.blanks) {
      const b = blanks[i]
      const page = b && pages[b.page]
      if (!b || !page) continue
      // A dotted line would show through the answer, so it is covered first; an underscore line is kept as the underline.
      if (b.dots) page.drawRectangle({ x: b.x, y: b.y - b.size * 0.25, width: b.width, height: b.size * 1.1, color: rgb(1, 1, 1) })
      let size = Math.min(Math.max(b.size, 8), 12)
      const room = Math.max(b.width, 90)
      while (size > 6 && font.widthOfTextAtSize(v, size) > room) size -= 0.5
      page.drawText(v, { x: b.x + 1, y: b.y + 1.5, size, font, color: rgb(0, 0, 0.55) })
    }
  }
  return doc.save()
}

/** Auto-detects the letterhead text of an official PDF letter: the first lines at the top of page 1. */
export async function pdfHeadLines(bytes: Uint8Array, max = 3, pdfjs?: PdfjsLike): Promise<string[]> {
  const lib = pdfjs ?? (await loadPdfjs())
  const doc = await lib.getDocument({ data: bytes.slice() }).promise
  const content = await (await doc.getPage(1)).getTextContent()
  const rows = new Map<number, { x: number; s: string }[]>()
  for (const it of content.items as { str?: string; transform?: number[] }[]) {
    if (typeof it.str !== 'string' || !Array.isArray(it.transform) || !it.str.trim()) continue
    const y = Math.round(it.transform[5]! / 3)
    rows.set(y, [...(rows.get(y) ?? []), { x: it.transform[4]!, s: it.str }])
  }
  return [...rows.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([, r]) => r.sort((a, b) => a.x - b.x).map((c) => c.s).join(' ').replace(/\s+/g, ' ').trim())
    .filter((l) => l && !/^[_.…\s]+$/.test(l))
    .slice(0, max)
}

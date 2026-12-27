import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import type { TemplateField } from './api-contract'

/**
 * Finds the blanks in an official Word template and fills them, keeping the document's own formatting.
 * Blanks are: runs of underscores or dots (____ , ……), and placeholders such as {{nama}}, <<nama>> or [Nama].
 * Runs the same in the browser and in tests (pure functions over bytes). The wording of the template is never
 * changed; only the blanks are replaced by what the person typed.
 */
const BODY = 'word/document.xml'
const BLANK = /(_{3,}|\.{4,}|…{2,}|(?:\. ){3,}\.|\{\{[^{}]{1,40}\}\}|<<[^<>]{1,40}>>|\[[A-Za-zÀ-ÿ][^[\]]{0,38}\])/g

interface Run {
  /** Range of the whole <w:t …>…</w:t> element in the XML. */
  tagStart: number
  tagEnd: number
  /** Range of this run's characters in the paragraph text. */
  start: number
  end: number
  text: string
}
interface Para {
  runs: Run[]
  text: string
}
interface Found {
  index: number
  para: number
  start: number
  end: number
  raw: string
  /** Name inside {{…}}, <<…>> or […]; '' for underscores and dots. */
  name: string
  label: string
}

/** All matches of a global pattern (works with older TypeScript lib targets). */
function all(re: RegExp, s: string): RegExpExecArray[] {
  const out: RegExpExecArray[] = []
  const r = new RegExp(re.source, re.flags.includes('g') ? re.flags : `${re.flags}g`)
  for (let m = r.exec(s); m; m = r.exec(s)) {
    out.push(m)
    if (m[0] === '') r.lastIndex++
  }
  return out
}

const ENTITIES: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'" }
const decode = (s: string): string => s.replace(/&(?:amp|lt|gt|quot|apos);|&#(\d+);/g, (m, n) => (n ? String.fromCodePoint(Number(n)) : (ENTITIES[m] ?? m)))
const encode = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function paragraphs(xml: string): Para[] {
  const out: Para[] = []
  for (const p of all(/<w:p[ >][\s\S]*?<\/w:p>/g, xml)) {
    const runs: Run[] = []
    let text = ''
    for (const t of all(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g, p[0])) {
      const decoded = decode(t[1] ?? '')
      const tagStart = p.index + t.index
      runs.push({ tagStart, tagEnd: tagStart + t[0].length, start: text.length, end: text.length + decoded.length, text: decoded })
      text += decoded
    }
    out.push({ runs, text })
  }
  return out
}

const tidy = (s: string): string => s.replace(/[\s:;,\-–—([]+$/g, '').replace(/^[\s:;,\-–—)\]]+/g, '').trim()
const lastWords = (s: string, n = 6): string => tidy(s).split(/\s+/).slice(-n).join(' ')

function findBlanks(paras: Para[]): Found[] {
  const found: Found[] = []
  let previous = ''
  paras.forEach((p, pi) => {
    let from = 0
    for (const m of all(BLANK, p.text)) {
      const raw = m[0]
      const start = m.index
      const name = /^(\{\{|<<|\[)/.test(raw) ? raw.replace(/^(\{\{|<<|\[)|(\}\}|>>|\])$/g, '').replace(/[_]+/g, ' ').trim() : ''
      let label = name || lastWords(p.text.slice(from, start))
      // A blank on its own (e.g. a table cell) is labelled by the text before it: the previous cell/paragraph.
      if (!label) label = lastWords(previous, 8)
      found.push({ index: found.length, para: pi, start, end: start + raw.length, raw, name, label })
      from = start + raw.length
    }
    if (p.text.trim() && !BLANK.test(p.text.replace(BLANK, ''))) previous = p.text
    BLANK.lastIndex = 0
  })
  return found
}

const typeFor = (label: string): TemplateField['type'] => (/tarikh|date|bertarikh/i.test(label) ? 'date' : /alamat|tujuan|butiran|perkara|huraian|catatan|address|purpose/i.test(label) ? 'textarea' : 'text')

/** Blanks of a DOCX grouped into fields. A placeholder name that appears several times becomes one field. */
export function analyseDocx(bytes: Uint8Array): { fields: TemplateField[]; blanks: number } {
  const files = unzipSync(bytes, { filter: (f) => f.name === BODY })
  if (!files[BODY]) throw new Error('Bukan fail DOCX yang sah.')
  const found = findBlanks(paragraphs(strFromU8(files[BODY])))
  const fields: TemplateField[] = []
  const byName = new Map<string, TemplateField>()
  const labels = new Map<string, number>()
  for (const b of found) {
    const key = b.name.toLowerCase()
    const existing = b.name ? byName.get(key) : undefined
    if (existing) {
      existing.blanks.push(b.index)
      continue
    }
    const base = b.label || `Medan ${fields.length + 1}`
    const n = (labels.get(base.toLowerCase()) ?? 0) + 1
    labels.set(base.toLowerCase(), n)
    const f: TemplateField = { id: `b${b.index}`, label: n > 1 ? `${base} (${n})` : base, type: typeFor(base), source: 'docx', blanks: [b.index] }
    fields.push(f)
    if (b.name) byName.set(key, f)
  }
  return { fields, blanks: found.length }
}

const MONTHS = ['Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun', 'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember']
/** 2026-11-16 → 16 November 2026 (anything else is returned as typed). */
export function formatMalayDate(value: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  return m ? `${Number(m[3])} ${MONTHS[Number(m[2]) - 1] ?? m[2]} ${m[1]}` : value
}

/** Values by field id → the filled DOCX. Fields left empty keep their original blank. */
export function fillDocx(bytes: Uint8Array, fields: TemplateField[], values: Record<string, string>): Uint8Array {
  const all = unzipSync(bytes)
  const body = all[BODY]
  if (!body) throw new Error('Bukan fail DOCX yang sah.')
  const xml = strFromU8(body)
  const paras = paragraphs(xml)
  const found = findBlanks(paras)

  const valueOf = new Map<number, string>()
  for (const f of fields) {
    const v = (values[f.id] ?? '').trim()
    if (!v) continue
    const text = f.type === 'date' ? formatMalayDate(v) : v.replace(/\s*\n\s*/g, ' ')
    for (const i of f.blanks) valueOf.set(i, text)
  }

  const edits = new Map<Run, string>()
  // Last blank first: replacing later text never moves earlier positions in the same paragraph.
  for (const b of [...found].reverse()) {
    const value = valueOf.get(b.index)
    if (value === undefined) continue
    const runs = paras[b.para]!.runs.filter((r) => r.end > b.start && r.start < b.end)
    runs.forEach((r, k) => {
      const current = edits.get(r) ?? r.text
      const from = Math.max(b.start, r.start) - r.start
      const to = Math.min(b.end, r.end) - r.start
      edits.set(r, current.slice(0, from) + (k === 0 ? value : '') + current.slice(to))
    })
  }

  let out = xml
  for (const [run, text] of [...edits].sort((a, b) => b[0].tagStart - a[0].tagStart)) {
    out = out.slice(0, run.tagStart) + `<w:t xml:space="preserve">${encode(text)}</w:t>` + out.slice(run.tagEnd)
  }
  all[BODY] = strToU8(out)
  return zipSync(all)
}

/**
 * Auto-detects the letterhead text of an official Word letter: the first non-empty lines of the document
 * (header parts first, then the body). Only text already in the file is returned; nothing is invented.
 */
export function docxHeadLines(bytes: Uint8Array, max = 3): string[] {
  const files = unzipSync(bytes, { filter: (f) => f.name === BODY || /^word\/header\d*\.xml$/.test(f.name) })
  const parts = [...Object.keys(files).filter((k) => k !== BODY).sort(), BODY].filter((k) => files[k])
  if (!files[BODY]) throw new Error('Bukan fail DOCX yang sah.')
  const out: string[] = []
  for (const k of parts) {
    for (const para of strFromU8(files[k]!).split(/<\/w:p>/)) {
      const text = (para.match(/<w:t(?:\s[^>]*)?>[^<]*<\/w:t>/g) ?? []).map((m) => m.replace(/<[^>]+>/g, '')).join('')
        .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
        .replace(/\s+/g, ' ').trim()
      if (text && !BLANK_ONLY.test(text)) out.push(text)
      if (out.length >= max) return out
    }
  }
  return out
}
const BLANK_ONLY = /^[_.…\s]+$/

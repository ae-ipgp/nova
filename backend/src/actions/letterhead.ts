import type { LetterheadResult } from '@shared/api-contract'
import { badRequest } from '../errors'
import type { HandlerContext } from '../context'
import { getSetting } from '../settings'
import { asPayload } from '../validate'
import { requireActor } from './common'
import type { Handler } from './types'
import { readFile } from './uploads'

/** The letterhead artwork is embedded in every generated PDF, so it stays modest in size. */
const MAX_LETTERHEAD_BYTES = 900_000
const LINE_KEYS = ['letterhead_line1', 'letterhead_line2', 'letterhead_line3'] as const
const LINE_MAX = [120, 160, 200] as const

function setSetting(ctx: HandlerContext, key: string, value: string, by: string) {
  const row = { key, value_json: JSON.stringify(value), updated_by: by, updated_at: ctx.now.toISOString() }
  const existing = ctx.store.find('system_settings', (r) => r.key === key)
  if (existing) ctx.store.update('system_settings', existing.id || key, row)
  else ctx.store.insert('system_settings', { id: key, ...row })
}

/** Used by ref.approve: the SUAK-approved letterhead artwork, or null (then the text lines are used). */
export function loadLetterheadImage(ctx: HandlerContext): { mimeType: string; base64: string } | null {
  const id = getSetting(ctx.store, 'letterhead_image_id')
  const f = id ? ctx.services.files.read(id) : null
  return f ? { mimeType: f.mimeType, base64: f.base64 } : null
}

function read(ctx: HandlerContext): LetterheadResult {
  const f = loadLetterheadImage(ctx)
  return {
    image: f ? { name: 'kepala-surat', ...f } : null,
    source: getSetting(ctx.store, 'letterhead_source'),
    lines: [getSetting(ctx.store, LINE_KEYS[0]), getSetting(ctx.store, LINE_KEYS[1]), getSetting(ctx.store, LINE_KEYS[2])],
  }
}

export const letterheadHandlers: { 'admin.letterhead.get': Handler<'admin.letterhead.get'>; 'admin.letterhead.set': Handler<'admin.letterhead.set'> } = {
  'admin.letterhead.get': { access: { kind: 'roles', roles: ['suak'] }, write: false, run: (_p, ctx) => read(ctx) },

  'admin.letterhead.set': {
    access: { kind: 'roles', roles: ['suak'] },
    write: true,
    run: (raw, ctx) => {
      const by = requireActor(ctx).profile.id
      const p = asPayload(raw)
      const changes: string[] = []

      const file = readFile(p, 'image', { images: true, maxBytes: MAX_LETTERHEAD_BYTES })
      if (file || p.removeImage === true) {
        const old = getSetting(ctx.store, 'letterhead_image_id')
        const id = file ? ctx.services.files.save('surat', `kepala-surat-${file.name}`, file.mimeType, file.base64) : ''
        setSetting(ctx, 'letterhead_image_id', id, by)
        if (old) ctx.services.files.trash(old)
        changes.push(file ? 'imej kepala surat diganti' : 'imej kepala surat dibuang')
      }

      if (p.lines !== undefined) {
        if (!Array.isArray(p.lines) || p.lines.length !== 3 || p.lines.some((l) => typeof l !== 'string')) throw badRequest('Tiga baris kepala surat diperlukan.')
        const lines = (p.lines as string[]).map((l) => l.replace(/\s+/g, ' ').trim())
        lines.forEach((l, i) => {
          if (l.length > LINE_MAX[i]!) throw badRequest('Satu baris kepala surat terlalu panjang.')
        })
        if (!lines[0]) throw badRequest('Baris 1 kepala surat tidak boleh kosong.')
        lines.forEach((l, i) => {
          if (getSetting(ctx.store, LINE_KEYS[i]!) !== l) {
            setSetting(ctx, LINE_KEYS[i]!, l, by)
            changes.push(`baris ${i + 1} dikemas kini`)
          }
        })
      }

      if (typeof p.source === 'string') {
        const s = p.source.replace(/[\r\n]+/g, ' ').trim().slice(0, 120)
        if (getSetting(ctx.store, 'letterhead_source') !== s) setSetting(ctx, 'letterhead_source', s, by)
      }
      if (changes.length) ctx.audit('letterhead.set', 'settings', 'letterhead', null, { changes })
      return read(ctx)
    },
  },
}

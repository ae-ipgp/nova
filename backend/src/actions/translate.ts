import { badRequest } from '../errors'
import { asPayload } from '../validate'
import { requireActor } from './common'
import type { Handler } from './types'

const MAX = 2000

/**
 * Machine translation Malay ⇄ English for JPP (cards, notices, letters) and for the editors' "Terjemah automatik" buttons.
 * Uses Google's built-in LanguageApp; nothing is stored. Only signed-in JPP may call it (it uses the owner's daily quota).
 */
export const translateHandlers: { 'text.translate': Handler<'text.translate'> } = {
  'text.translate': {
    access: { kind: 'roles', roles: ['member', 'secretariat', 'suak'] },
    write: false,
    run: (raw, ctx) => {
      requireActor(ctx)
      const p = asPayload(raw)
      const text = typeof p.text === 'string' ? p.text.trim() : ''
      if (!text) throw badRequest('Teks diperlukan.')
      if (text.length > MAX) throw badRequest('Teks terlalu panjang untuk diterjemah (maksimum 2,000 aksara).')
      const to = p.to === 'ms' ? 'ms' : 'en'
      const out = ctx.services.translate.translate(text, to === 'en' ? 'ms' : 'en', to)
      if (!out) throw badRequest('Terjemahan automatik tidak tersedia buat masa ini.')
      return { text: out }
    },
  },
}

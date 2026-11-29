import type { FileService, MailMessage, MailService, PdfService, Services, StoredFile, TranslateService, ZipService, PushService, PushMessage, TaskService } from '../../backend/src/services'

export class FakeServices implements Services {
  readonly store = new Map<string, StoredFile>()
  readonly trashed = new Set<string>()
  /** NoMe notices only. */
  readonly sent: MailMessage[] = []
  /** System emails (receipts, decisions, reminders, security notices). */
  readonly system: MailMessage[] = []
  readonly rendered: string[] = []
  failFor = new Set<string>()
  quota = 100
  pdfShouldFail = false
  private n = 0

  /** Texts passed to machine translation. */
  readonly translated: string[] = []
  translateDown = false
  readonly translate: TranslateService = {
    translate: (text, _from, to) => {
      if (this.translateDown) return null
      this.translated.push(text)
      return `[${to}] ${text}`
    },
  }

  /** Push notifications handed to the push service. */
  readonly pushed: { tokens: string[]; message: PushMessage }[] = []
  invalidTokens = new Set<string>()
  pushConfigured = true
  dispatchRequested = 0
  readonly push: PushService = {
    configured: () => this.pushConfigured,
    send: (tokens, message) => {
      this.pushed.push({ tokens, message })
      const invalid = tokens.filter((t) => this.invalidTokens.has(t))
      return { sent: tokens.length - invalid.length, invalid }
    },
  }
  readonly tasks: TaskService = { runSoon: () => void this.dispatchRequested++ }

  readonly files: FileService = {
    save: (folder, name, mimeType, base64) => {
      const id = `file-${folder}-${++this.n}`
      this.store.set(id, { id, name, mimeType, base64 })
      return id
    },
    read: (id) => (this.trashed.has(id) ? null : (this.store.get(id) ?? null)),
    copy: (id, folder, name) => {
      const src = this.store.get(id)!
      const copy = `file-${folder}-${++this.n}`
      this.store.set(copy, { ...src, id: copy, name })
      return copy
    },
    trash: (id) => void this.trashed.add(id),
  }

  readonly mail: MailService = {
    send: (m) => {
      if (this.failFor.has(m.to)) return { ok: false, error: 'Invalid address' }
      ;(m.html.includes('Makluman NoVA') ? this.system : this.sent).push(m)
      this.quota--
      return { ok: true }
    },
    remainingQuota: () => this.quota,
  }

  zips: { name: string; content: string }[][] = []
  readonly archive: ZipService = {
    zip: (files) => (this.zips.push(files), btoa(`PK-fake-${files.length}`)),
  }

  readonly pdf: PdfService = {
    htmlToPdf: (html) => {
      if (this.pdfShouldFail) throw new Error('renderer down')
      this.rendered.push(html)
      return btoa(`%PDF-1.4 fake ${html.length}`)
    },
  }
}

/** Tiny valid-looking files for upload tests. */
export const PDF_B64 = btoa('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n')
export const PNG_B64 = btoa('\x89PNG\r\n\x1a\n' + 'x'.repeat(40))
export const file = (name: string, mimeType: string, base64: string) => ({ name, mimeType, base64 })

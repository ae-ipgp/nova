import { DRIVE_FOLDERS } from '@shared/schema'
import { getProp, PROP } from './config'
import type { FileService, FolderKey, MailService, PdfService, Services, ZipService, TranslateService, PushService, TaskService } from './services'

/** Google-backed services (Drive, Mail, HTML→PDF). Only constructed inside Apps Script. */
function folder(key: FolderKey): GoogleAppsScript.Drive.Folder {
  const rootId = getProp(PROP.driveRootFolderId)
  if (!rootId) throw new Error('Drive not configured. Run setupSpreadsheet.')
  const root = DriveApp.getFolderById(rootId)
  const name = DRIVE_FOLDERS[key]
  const it = root.getFoldersByName(name)
  return it.hasNext() ? it.next() : root.createFolder(name)
}

const files: FileService = {
  save(key, name, mimeType, base64) {
    const blob = Utilities.newBlob(Utilities.base64Decode(base64), mimeType, name)
    return folder(key).createFile(blob).getId()
  },
  read(fileId) {
    try {
      const f = DriveApp.getFileById(fileId)
      if (f.isTrashed()) return null
      const blob = f.getBlob()
      return { id: fileId, name: f.getName(), mimeType: blob.getContentType() ?? 'application/octet-stream', base64: Utilities.base64Encode(blob.getBytes()) }
    } catch {
      return null
    }
  },
  copy(fileId, key, name) {
    return DriveApp.getFileById(fileId).makeCopy(name, folder(key)).getId()
  },
  trash(fileId) {
    try {
      DriveApp.getFileById(fileId).setTrashed(true)
    } catch {
      /* already gone */
    }
  },
}

const mail: MailService = {
  send(m) {
    try {
      MailApp.sendEmail({ to: m.to, subject: m.subject, body: m.text, htmlBody: m.html, name: m.senderName, replyTo: m.replyTo, noReply: !m.replyTo })
      return { ok: true }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Gagal menghantar' }
    }
  },
  remainingQuota: () => MailApp.getRemainingDailyQuota(),
}

const pdf: PdfService = {
  htmlToPdf(html) {
    const blob = Utilities.newBlob(html, 'text/html', 'document.html').getAs('application/pdf')
    return Utilities.base64Encode(blob.getBytes())
  },
}

const archive: ZipService = {
  zip: (items) => Utilities.base64Encode(Utilities.zip(items.map((f) => Utilities.newBlob(f.content, 'text/plain', f.name)), 'nova-sandaran.zip').getBytes()),
}

const translate: TranslateService = {
  translate: (text, from, to) => {
    try {
      return LanguageApp.translate(text, from, to) || null
    } catch {
      return null
    }
  },
}

/**
 * Device push through Firebase Cloud Messaging (HTTP v1). The service-account key lives ONLY in Script Properties
 * (FCM_SERVICE_ACCOUNT, the JSON key file's text); it is never sent to the browser or stored in a sheet.
 */
interface ServiceAccount {
  client_email: string
  private_key: string
  project_id: string
}

function serviceAccount(): ServiceAccount | null {
  const raw = PropertiesService.getScriptProperties().getProperty('FCM_SERVICE_ACCOUNT')
  if (!raw) return null
  try {
    const sa = JSON.parse(raw) as ServiceAccount
    return sa.client_email && sa.private_key && sa.project_id ? sa : null
  } catch {
    return null
  }
}

function fcmAccessToken(sa: ServiceAccount): string | null {
  const cache = CacheService.getScriptCache()
  const hit = cache.get('fcm_access_token')
  if (hit) return hit
  const b64 = (v: string) => Utilities.base64EncodeWebSafe(v).replace(/=+$/, '')
  const iat = Math.floor(Date.now() / 1000)
  const unsigned = `${b64(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${b64(JSON.stringify({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat, exp: iat + 3600 }))}`
  const sig = Utilities.base64EncodeWebSafe(Utilities.computeRsaSha256Signature(unsigned, sa.private_key)).replace(/=+$/, '')
  const res = UrlFetchApp.fetch('https://oauth2.googleapis.com/token', { method: 'post', payload: { grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${sig}` }, muteHttpExceptions: true })
  if (res.getResponseCode() !== 200) return null
  const body = JSON.parse(res.getContentText()) as { access_token?: string }
  if (!body.access_token) return null
  cache.put('fcm_access_token', body.access_token, 3000)
  return body.access_token
}

const push: PushService = {
  configured: () => serviceAccount() !== null,
  send: (tokens, message) => {
    const sa = serviceAccount()
    const out = { sent: 0, invalid: [] as string[] }
    if (!sa || tokens.length === 0) return out
    try {
      const access = fcmAccessToken(sa)
      if (!access) return out
      const url = `https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`
      const data = { title: message.title, body: message.body, url: message.url ?? '/' }
      const responses = UrlFetchApp.fetchAll(
        tokens.map((token) => ({ url, method: 'post' as const, contentType: 'application/json', headers: { Authorization: `Bearer ${access}` }, payload: JSON.stringify({ message: { token, data, webpush: { headers: { Urgency: 'high', TTL: '86400' } } } }), muteHttpExceptions: true })),
      )
      responses.forEach((r, i) => {
        const code = r.getResponseCode()
        if (code === 200) out.sent++
        else if (code === 404 || (code === 400 && /INVALID_ARGUMENT|UNREGISTERED/.test(r.getContentText()))) out.invalid.push(tokens[i]!)
      })
    } catch (err) {
      console.error(err)
    }
    return out
  },
}

const tasks: TaskService = {
  runSoon: () => {
    try {
      if (!ScriptApp.getProjectTriggers().some((t) => t.getHandlerFunction() === 'dispatchAnnouncements')) ScriptApp.newTrigger('dispatchAnnouncements').timeBased().after(1000).create()
    } catch (err) {
      console.error(err)
    }
  },
}

export const liveServices: Services = { files, mail, pdf, archive, translate, push, tasks }

/**
 * Apps Script entry points. build.mjs exposes these as top-level functions
 * (doGet, doPost, setupSpreadsheet, installTriggers, keepAlive).
 *
 * The web app is deployed "Execute as: Me" (the organisation's Google account)
 * so Sheets and Drive stay private to that account; no user is ever given
 * direct access to the spreadsheets or folders.
 */
import { DRIVE_FOLDERS, SCHEMA_VERSION, SHEETS, SHEET_RENAMES, type Workbook } from '@shared/schema'
import { createSupabaseVerifier, type TokenVerifier } from './auth'
import { bootstrap as runBootstrap } from './bootstrap'
import { seedLaunchDemo } from './demo-seed'
import { sendWeeklyDigest } from './digest'
import { getProp, PROP, setProp, type PropKey } from './config'
import { pingSupabase } from './keep-alive'
import { liveServices } from './live-services'
import { processScheduledNotices } from './actions/notices'
import { backupsToDelete } from './backup'
import { claimAnnouncements, deliverAnnouncement } from './announce'
import { sendDailyReminders } from './notify'
import { withLock } from './lock'
import { handleRequest, type GatewayDeps } from './router'
import { migrateData } from './migrate'
import { ensureSheets, type SetupResult } from './setup'
import { createSheetsIO } from './sheets-io'
import { TableStore } from './store'

type TextOutput = GoogleAppsScript.Content.TextOutput

function json(value: unknown): TextOutput {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON)
}

function bytesToBase64(bytes: GoogleAppsScript.Byte[]): string {
  return Utilities.base64Encode(bytes)
}

function liveVerifier(): TokenVerifier | null {
  const supabaseUrl = getProp(PROP.supabaseUrl)
  const anonKey = getProp(PROP.supabaseAnonKey)
  if (!supabaseUrl || !anonKey) return null
  return createSupabaseVerifier({
    supabaseUrl,
    anonKey,
    httpGet: (url, headers) => {
      const res = UrlFetchApp.fetch(url, { method: 'get', headers, muteHttpExceptions: true })
      return { code: res.getResponseCode(), body: res.getContentText() }
    },
    cache: CacheService.getScriptCache(),
    nowMs: () => Date.now(),
    decodeBase64Url: (input) => {
      const padded = input + '='.repeat((4 - (input.length % 4)) % 4)
      return Utilities.newBlob(Utilities.base64DecodeWebSafe(padded)).getDataAsString()
    },
    hash: (input) => bytesToBase64(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, input, Utilities.Charset.UTF_8)),
  })
}

function liveDeps(): GatewayDeps {
  return {
    now: () => new Date(),
    uuid: () => Utilities.getUuid(),
    openStore: () => new TableStore(createSheetsIO()),
    lock: LockService.getScriptLock(),
    services: liveServices,
    verifier: liveVerifier,
    schemaVersion: () => {
      const v = getProp(PROP.schemaVersion)
      return v ? Number(v) : null
    },
    configured: () => Boolean(getProp(PROP.dataSpreadsheetId) && getProp(PROP.auditSpreadsheetId)),
    probes: {
      supabase: () => {
        const url = getProp(PROP.supabaseUrl)
        const key = getProp(PROP.supabaseAnonKey)
        if (!url || !key) return null
        try {
          return pingSupabase((u, o) => UrlFetchApp.fetch(u, o), url, key)
        } catch {
          return 599 // the address cannot be reached at all (wrong or deleted project)
        }
      },
      drive: () => {
        const id = getProp(PROP.driveRootFolderId)
        if (!id) return null
        try {
          DriveApp.getFolderById(id).getName()
          return true
        } catch {
          return false
        }
      },
      triggers: () => ScriptApp.getProjectTriggers().map((t) => t.getHandlerFunction()),
    },
  }
}

export function doPost(e: GoogleAppsScript.Events.DoPost): TextOutput {
  return json(handleRequest(e?.postData?.contents ?? '', liveDeps()))
}

export function doGet(): TextOutput {
  return json(handleRequest(JSON.stringify({ action: 'system.health', payload: {} }), liveDeps()))
}

// ---------------------------------------------------------------------------
// One-time / repeatable setup (run from the Apps Script editor by the owner)
// ---------------------------------------------------------------------------

function ensureFolder(parent: GoogleAppsScript.Drive.Folder, name: string): GoogleAppsScript.Drive.Folder {
  const it = parent.getFoldersByName(name)
  return it.hasNext() ? it.next() : parent.createFolder(name)
}

function ensureRootFolder(): GoogleAppsScript.Drive.Folder {
  const id = getProp(PROP.driveRootFolderId)
  if (id) return DriveApp.getFolderById(id)
  const folder = DriveApp.createFolder('NoVA')
  setProp(PROP.driveRootFolderId, folder.getId())
  return folder
}

function ensureWorkbook(
  key: PropKey,
  title: string,
  root: GoogleAppsScript.Drive.Folder,
): { ss: GoogleAppsScript.Spreadsheet.Spreadsheet; fresh: boolean } {
  const id = getProp(key)
  if (id) return { ss: SpreadsheetApp.openById(id), fresh: false }
  const ss = SpreadsheetApp.create(title)
  DriveApp.getFileById(ss.getId()).moveTo(root)
  setProp(key, ss.getId())
  return { ss, fresh: true }
}

function setupWorkbook(key: PropKey, title: string, workbook: Workbook, root: GoogleAppsScript.Drive.Folder): SetupResult {
  const { ss, fresh } = ensureWorkbook(key, title, root)
  const placeholder = fresh ? ss.getSheets()[0] : null
  const result = ensureSheets(ss, SHEETS.filter((s) => s.workbook === workbook), SHEET_RENAMES)
  // Remove the default empty tab of a newly created spreadsheet.
  if (placeholder && ss.getSheets().length > 1) ss.deleteSheet(placeholder)
  return result
}

/**
 * Creates (or upgrades) the NoVA Drive folder, both spreadsheets and every
 * tab/column in shared/schema.ts. Safe to run repeatedly; never deletes data.
 */
export function setupSpreadsheet(): void {
  const root = ensureRootFolder()
  for (const name of Object.values(DRIVE_FOLDERS)) ensureFolder(root, name)

  const data = setupWorkbook(PROP.dataSpreadsheetId, 'NoVA — Data', 'data', root)
  const audit = setupWorkbook(PROP.auditSpreadsheetId, 'NoVA — Audit', 'audit', root)
  setProp(PROP.schemaVersion, String(SCHEMA_VERSION))
  const migrated = migrateData(new TableStore(createSheetsIO()))

  console.log(JSON.stringify({ schemaVersion: SCHEMA_VERSION, data, audit, migrated }, null, 2))
}

/**
 * First-run data: role catalogue, first SUAK and a DEMO session. Run once from
 * the editor after setupSpreadsheet, with Script Properties BOOTSTRAP_SUAK_EMAIL
 * (a @moe-dl.edu.my address) and optionally BOOTSTRAP_SUAK_NAME set.
 */
export function bootstrap(): void {
  const suakEmail = getProp(PROP.bootstrapSuakEmail)
  if (!suakEmail) throw new Error('Set Script Property BOOTSTRAP_SUAK_EMAIL first.')
  const result = withLock(LockService.getScriptLock(), () =>
    runBootstrap(new TableStore(createSheetsIO()), {
      suakEmail,
      suakName: getProp(PROP.bootstrapSuakName) ?? '',
      now: new Date(),
      uuid: () => Utilities.getUuid(),
    }),
  )
  console.log(JSON.stringify(result))
}

export function keepAlive(): void {
  const url = getProp(PROP.supabaseUrl)
  const key = getProp(PROP.supabaseAnonKey)
  if (!url || !key) {
    console.warn('keepAlive skipped: SUPABASE_URL / SUPABASE_ANON_KEY not set')
    return
  }
  const code = pingSupabase((u, o) => UrlFetchApp.fetch(u, o), url, key)
  if (code >= 400) console.error(`Supabase health check returned HTTP ${code}`)
}

/**
 * Launch content: clearly labelled DEMO records (announcements, templates, archive, meetings, Hebahan drafts, e-OPR…) so no page
 * opens blank. Run once from the editor after bootstrap(). Sends nothing and issues no reference number; safe to run twice.
 */
export function seedLaunchContent(): void {
  const result = withLock(LockService.getScriptLock(), () => seedLaunchDemo(new TableStore(createSheetsIO()), liveServices, { now: new Date(), uuid: () => Utilities.getUuid() }), 60_000)
  console.log(JSON.stringify(result))
}

/** Sends notices whose scheduled time has arrived. Runs from a time-driven trigger. */
export function sendScheduledNotices(): void {
  dispatchAnnouncements()
  // The lock is held only to claim and to record; the mail itself is sent outside it.
  const sent = processScheduledNotices(new TableStore(createSheetsIO()), liveServices, new Date(), () => Utilities.getUuid(), (fn) => withLock(LockService.getScriptLock(), () => fn(new TableStore(createSheetsIO())), 30_000))
  if (sent) console.log(`Scheduled notices sent: ${sent}`)
}

/**
 * Announcements that have just gone live: e-mail every JPP member and notify their devices.
 * Started a second after an announcement is saved (one-off trigger) and by the 15-minute scheduler for scheduled ones.
 * The sheet lock is held only to claim them; sending happens outside it.
 */
export function dispatchAnnouncements(): void {
  for (const t of ScriptApp.getProjectTriggers()) if (t.getHandlerFunction() === 'dispatchAnnouncements') ScriptApp.deleteTrigger(t)
  const env = () => ({ store: new TableStore(createSheetsIO()), services: liveServices, now: new Date(), uuid: () => Utilities.getUuid() })
  const claimed = withLock(LockService.getScriptLock(), () => claimAnnouncements(env()), 30_000)
  const e = env()
  let emailed = 0
  for (const a of claimed ?? []) emailed += deliverAnnouncement(e, a)
  if (claimed?.length) console.log(`Announcements delivered: ${claimed.length} (${emailed} e-mails)`)
}

/** Monday 08:00 (script time zone): the weekly digest of open actions and coming meetings. */
export function sendWeeklyDigestMail(): void {
  const n = withLock(LockService.getScriptLock(), () => sendWeeklyDigest({ store: new TableStore(createSheetsIO()), services: liveServices, now: new Date(), uuid: () => Utilities.getUuid() }), 30_000)
  if (n) console.log(`Digest e-mails sent: ${n}`)
}

/** Daily 09:00 (script time zone Asia/Kuala_Lumpur): action due-date reminders. */
export function sendReminders(): void {
  const n = withLock(LockService.getScriptLock(), () => sendDailyReminders({ store: new TableStore(createSheetsIO()), services: liveServices, now: new Date(), uuid: () => Utilities.getUuid() }), 30_000)
  if (n) console.log(`Reminders sent: ${n}`)
}

/** Monthly: copy both spreadsheets into the Sandaran folder and keep the newest 12 of each. */
export function backupToDrive(): void {
  const rootId = getProp(PROP.driveRootFolderId)
  if (!rootId) throw new Error('Drive not configured.')
  const folders = DriveApp.getFolderById(rootId).getFoldersByName(DRIVE_FOLDERS.sandaran)
  const target = folders.hasNext() ? folders.next() : DriveApp.getFolderById(rootId).createFolder(DRIVE_FOLDERS.sandaran)
  const stamp = new Date().toISOString().slice(0, 10)
  for (const [key, label] of [[PROP.dataSpreadsheetId, 'Data'], [PROP.auditSpreadsheetId, 'Audit']] as const) {
    const id = getProp(key)
    if (id) DriveApp.getFileById(id).makeCopy(`NoVA — ${label} — ${stamp}`, target)
  }
  const files: { id: string; name: string; createdMs: number }[] = []
  const it = target.getFiles()
  while (it.hasNext()) {
    const f = it.next()
    files.push({ id: f.getId(), name: f.getName(), createdMs: f.getDateCreated().getTime() })
  }
  for (const id of backupsToDelete(files, 12)) DriveApp.getFileById(id).setTrashed(true)
}

/** Installs the time-driven triggers (daily Supabase keep-alive, 15-minute notice scheduler). Idempotent. */
export function installTriggers(): void {
  for (const t of ScriptApp.getProjectTriggers()) {
    if (['keepAlive', 'sendScheduledNotices', 'sendReminders', 'backupToDrive', 'dispatchAnnouncements', 'sendWeeklyDigestMail'].includes(t.getHandlerFunction())) ScriptApp.deleteTrigger(t)
  }
  ScriptApp.newTrigger('keepAlive').timeBased().everyDays(1).atHour(3).create()
  ScriptApp.newTrigger('sendScheduledNotices').timeBased().everyMinutes(15).create()
  ScriptApp.newTrigger('sendReminders').timeBased().everyDays(1).atHour(9).create()
  ScriptApp.newTrigger('backupToDrive').timeBased().onMonthDay(1).atHour(2).create()
  ScriptApp.newTrigger('sendWeeklyDigestMail').timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(8).create()
}

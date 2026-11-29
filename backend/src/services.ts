import type { DRIVE_FOLDERS } from '@shared/schema'

export type FolderKey = keyof typeof DRIVE_FOLDERS

export interface StoredFile {
  id: string
  name: string
  mimeType: string
  base64: string
}

/** Drive access. Implemented over DriveApp in production and in memory in tests. */
export interface FileService {
  save(folder: FolderKey, name: string, mimeType: string, base64: string): string
  read(fileId: string): StoredFile | null
  /** Copies into a folder (used for the public copy of a published document). */
  copy(fileId: string, folder: FolderKey, name: string): string
  trash(fileId: string): void
}

export interface MailMessage {
  to: string
  subject: string
  html: string
  text: string
  replyTo?: string
  senderName: string
}

export interface MailService {
  /** Sends ONE message to ONE recipient. Never throws; returns the failure reason instead. */
  send(message: MailMessage): { ok: true } | { ok: false; error: string }
  remainingQuota(): number
}

export interface PdfService {
  /** HTML (A4) → PDF, base64. */
  htmlToPdf(html: string): string
}

export interface ZipService {
  /** Text files → one ZIP, base64. */
  zip(files: { name: string; content: string }[]): string
}

export interface PushMessage {
  title: string
  body: string
  /** In-app path opened when the notification is tapped. */
  url?: string
}

export interface PushService {
  /** True when Firebase Cloud Messaging credentials are present. */
  configured(): boolean
  /** Sends to device tokens. Never throws. `invalid` lists tokens the push service no longer accepts (to be deleted). */
  send(tokens: string[], message: PushMessage): { sent: number; invalid: string[] }
}

export interface TaskService {
  /** Asks the platform to run the pending-notification dispatcher a moment later, outside the request that asked. */
  runSoon(): void
}

export interface TranslateService {
  /** Machine translation (Apps Script LanguageApp). Returns null when it is unavailable. */
  translate(text: string, from: 'ms' | 'en', to: 'ms' | 'en'): string | null
}

export interface Services {
  files: FileService
  mail: MailService
  pdf: PdfService
  archive: ZipService
  translate: TranslateService
  push: PushService
  tasks: TaskService
}

import type { DownloadResult, TemplateField } from '@shared/api-contract'
import { analyseDocx, fillDocx } from '@shared/docx-fields'
import { t } from '@/i18n'

export const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

export const bytesFromBase64 = (b64: string): Uint8Array => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
export function base64FromBytes(bytes: Uint8Array): string {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}

/** Can blanks be found in this kind of file? (Word and PDF; spreadsheets, slides and images are download-only.) */
export const canAnalyse = (mime: string): boolean => mime === DOCX_MIME || mime === 'application/pdf'

/** Finds the blanks of a template file. Heavy PDF code loads only when a PDF is analysed. */
export async function analyseTemplate(bytes: Uint8Array, mime: string): Promise<{ fields: TemplateField[]; blanks: number }> {
  if (mime === DOCX_MIME) return analyseDocx(bytes)
  if (mime === 'application/pdf') return (await import('./pdf-fields')).analysePdf(bytes)
  return { fields: [], blanks: 0 }
}

/** The template with the typed answers written into its blanks, as a download. */
export async function fillTemplate(file: DownloadResult, fields: TemplateField[], values: Record<string, string>): Promise<DownloadResult> {
  const bytes = bytesFromBase64(file.base64)
  const name = file.name.replace(/(\.[a-z0-9]+)$/i, '-diisi$1')
  if (file.mimeType === DOCX_MIME) return { name, mimeType: file.mimeType, base64: base64FromBytes(fillDocx(bytes, fields, values)) }
  if (file.mimeType === 'application/pdf') return { name, mimeType: file.mimeType, base64: base64FromBytes(await (await import('./pdf-fields')).fillPdf(bytes, fields, values)) }
  throw new Error(t('Jenis fail ini tidak boleh diisi dalam talian.'))
}

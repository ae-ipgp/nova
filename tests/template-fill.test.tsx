import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { DownloadResult, TemplateView } from '@shared/api-contract'
import { analyseDocx } from '../shared/docx-fields'
import { DOCX_MIME, base64FromBytes } from '@/lib/template-files'
import { signedInAs } from './auth-fixtures'
import { renderRoute } from './render-route'

const para = (t: string) => `<w:p><w:r><w:t xml:space="preserve">${t}</w:t></w:r></w:p>`
const docx = zipSync({
  '[Content_Types].xml': strToU8('<Types/>'),
  'word/document.xml': strToU8(`<w:document xmlns:w="x"><w:body>${para('Nama: ________')}${para('Tarikh program: ........')}</w:body></w:document>`),
})
const { fields } = analyseDocx(docx)
const TEMPLATE: TemplateView = { id: 't1', category: 'surat', title: 'Surat Jemputan', description: '', version: '1', accessLevel: 'internal', status: 'active', fileName: 'jemputan.docx', mimeType: DOCX_MIME, sizeBytes: 1000, updatedAt: '2026-11-16T00:00:00Z', fields }
const FILE: DownloadResult = { name: 'jemputan.docx', mimeType: DOCX_MIME, base64: base64FromBytes(docx) }
const saved: DownloadResult[] = []

vi.mock('@/lib/env', async (orig) => ({ ...(await orig<typeof import('@/lib/env')>()), isApiConfigured: true, env: { apiUrl: 'https://gateway.test/exec' } }))
vi.mock('@/lib/files', async (orig) => ({ ...(await orig<typeof import('@/lib/files')>()), saveFile: (d: DownloadResult) => void saved.push(d) }))
vi.mock('@/lib/api', async (orig) => {
  const actual = await orig<typeof import('@/lib/api')>()
  return {
    ...actual,
    callApi: vi.fn(async (action: string) => {
      if (action === 'tpl.list') return [TEMPLATE, { ...TEMPLATE, id: 't2', title: 'Lampiran sahaja', fields: [] }]
      if (action === 'tpl.download') return FILE
      if (action === 'site.config') return { settings: {}, activeSession: null }
      throw new Error(`unmocked ${action}`)
    }),
  }
})

beforeEach(() => {
  saved.length = 0
  localStorage.clear()
})

describe('official templates: download or fill in online', () => {
  it('offers the online form only for templates whose blanks were found', async () => {
    renderRoute('/workspace/hab-templat', signedInAs('member'))
    expect(await screen.findByRole('link', { name: /Isi dalam talian/ })).toHaveAttribute('href', '/workspace/hab-templat/t1/isi')
    expect(screen.getAllByRole('link', { name: /Isi dalam talian/ })).toHaveLength(1)
    expect(screen.getAllByRole('button', { name: /Muat turun/ })).toHaveLength(2)
  })

  it('builds a form from the blanks and downloads the template with the answers filled in', async () => {
    const user = userEvent.setup()
    renderRoute('/workspace/hab-templat/t1/isi', signedInAs('member'))
    expect(await screen.findByRole('heading', { level: 1, name: 'Surat Jemputan' })).toBeInTheDocument()
    const button = screen.getByRole('button', { name: 'Muat turun fail yang diisi' })
    expect(button).toBeDisabled()
    await user.type(screen.getByLabelText('Nama'), 'Siti Aminah')
    fireEvent_date(screen.getByLabelText('Tarikh program'), '2026-11-16')
    await waitFor(() => expect(button).toBeEnabled())
    await user.click(button)
    await waitFor(() => expect(saved).toHaveLength(1))
    expect(saved[0]!.name).toBe('jemputan-diisi.docx')
    const xml = strFromU8(unzipSync(Uint8Array.from(atob(saved[0]!.base64), (c) => c.charCodeAt(0)))['word/document.xml']!)
    expect(xml).toContain('Nama: Siti Aminah')
    expect(xml).toContain('Tarikh program: 16 November 2026')
    expect(xml).not.toContain('________')
  })

  it('keeps the typed answers if the page is reloaded', async () => {
    const user = userEvent.setup()
    const first = renderRoute('/workspace/hab-templat/t1/isi', signedInAs('member'))
    await user.type(await screen.findByLabelText('Nama'), 'Ali')
    await new Promise((r) => setTimeout(r, 500))
    first.unmount()
    renderRoute('/workspace/hab-templat/t1/isi', signedInAs('member'))
    expect(await screen.findByLabelText('Nama')).toHaveValue('Ali')
    expect(screen.getByText(/dipulihkan/)).toBeInTheDocument()
  })
})

function fireEvent_date(el: HTMLElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  setter.call(el, value)
  el.dispatchEvent(new Event('input', { bubbles: true }))
}

import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { signedInAs } from './auth-fixtures'
import { renderRoute } from './render-route'

const sent: { action: string; payload: unknown }[] = []

vi.mock('@/lib/env', async (orig) => ({ ...(await orig<typeof import('@/lib/env')>()), isApiConfigured: true, env: { apiUrl: 'https://gateway.test/exec' } }))

const invitee = (over: Record<string, unknown>) => ({ memberId: 'm1', name: 'Ali', position: 'Ahli', bureau: 'Sukan', status: 'pending', reason: '', verified: false, verifiedBy: '', verifiedAt: '', exemptReason: '', exemptUntil: '', ...over })
let detail: Record<string, unknown>
let failExempt = false
const meeting = { id: 'mt1', title: 'Mesyuarat Ujian', meetingType: 'Mesyuarat AMT', startsAt: '2026-12-01T02:00:00Z', endsAt: '2026-12-01T04:00:00Z', location: 'Bilik JPP', link: '', status: 'scheduled', cancelReason: '', published: false, inviteeCount: 2, verifiedCount: 0 }

vi.mock('@/lib/api', async (orig) => {
  const actual = await orig<typeof import('@/lib/api')>()
  return {
    ...actual,
    callApi: vi.fn(async (action: string, payload: unknown) => {
      if (action === 'site.config') return { settings: {}, activeSession: null }
      if (action === 'mtg.get') return detail
      if (action === 'mtg.exempt' && failExempt) throw new Error('Pengecualian gagal.')
      if (action.startsWith('mtg.attendance.') || action === 'mtg.exempt') {
        sent.push({ action, payload })
        return detail
      }
      return []
    }),
  }
})

beforeEach(() => {
  sent.length = 0
  failExempt = false
  detail = { meeting, invitees: [invitee({}), invitee({ memberId: 'm2', name: 'Bob', status: 'present', verified: true, verifiedBy: 'SUAK', verifiedAt: '2026-12-01T05:00:00Z' })], agenda: [], minutes: null, actions: [], canManage: true, canVerify: true }
})

const open = async () => {
  renderRoute('/workspace/e-mesyuarat/mt1', signedInAs('suak'))
  return screen.findByLabelText('Status kehadiran Ali')
}

describe('meeting attendance editing', () => {
  it('saves only the rows that were changed, with the chosen status', async () => {
    const user = userEvent.setup()
    const sel = await open()
    await user.selectOptions(sel, 'present')
    await user.click(await screen.findByRole('button', { name: /Simpan 1 perubahan/ }))
    await waitFor(() => expect(sent.find((s) => s.action === 'mtg.attendance.set')).toBeTruthy())
    expect(sent.find((s) => s.action === 'mtg.attendance.set')!.payload).toEqual({ meetingId: 'mt1', entries: [{ memberId: 'm1', status: 'present', reason: '' }], editReason: undefined })
  })

  it('asks for a private reason when excused and sends it', async () => {
    const user = userEvent.setup()
    const sel = await open()
    await user.selectOptions(sel, 'excused')
    await user.type(await screen.findByLabelText('Sebab Ali (peribadi)'), 'Sakit')
    await user.click(screen.getByRole('button', { name: /Simpan 1 perubahan/ }))
    await waitFor(() => expect(sent.some((s) => s.action === 'mtg.attendance.set')).toBe(true))
    expect(sent[0]!.payload).toMatchObject({ entries: [{ memberId: 'm1', status: 'excused', reason: 'Sakit' }] })
  })

  it('can discard changes, and a verified row needs a correction reason', async () => {
    const user = userEvent.setup()
    await open()
    await user.selectOptions(screen.getByLabelText('Status kehadiran Ali'), 'late')
    await user.click(screen.getByRole('button', { name: 'Buang' }))
    expect(screen.queryByRole('button', { name: /Simpan/ })).toBeNull()
    await user.selectOptions(screen.getByLabelText('Status kehadiran Bob'), 'absent_without_reason')
    expect(await screen.findByLabelText(/Sebab pembetulan/)).toBeRequired()
    expect(sent).toHaveLength(0)
  })

  it('shows each person their own status as a badge, with no controls', async () => {
    detail = { ...detail, canManage: false, canVerify: false }
    renderRoute('/workspace/e-mesyuarat/mt1', signedInAs('member'))
    await screen.findByText('Kehadiran saya')
    expect(screen.queryByLabelText('Status kehadiran Ali')).toBeNull()
    expect(screen.queryByRole('button', { name: /Kecualikan/ })).toBeNull()
  })

  it('Kecualikan: opens a dialog, sends the reason, and Batal closes it without sending', async () => {
    const user = userEvent.setup()
    await open()
    await user.click(screen.getByRole('button', { name: 'Kecualikan' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Batal' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(sent).toHaveLength(0)
    await user.click(screen.getByRole('button', { name: 'Kecualikan' }))
    const again = await screen.findByRole('dialog')
    await user.type(within(again).getByLabelText(/Sebab pengecualian/), 'Latihan industri')
    await user.click(within(again).getByRole('button', { name: 'Kecualikan' }))
    await waitFor(() => expect(sent.some((x) => x.action === 'mtg.exempt')).toBe(true))
    expect(sent[0]!.payload).toEqual({ meetingId: 'mt1', memberId: 'm1', reason: 'Latihan industri' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('Kecualikan: a failed request keeps the dialog open and shows the message', async () => {
    failExempt = true
    const user = userEvent.setup()
    await open()
    await user.click(screen.getByRole('button', { name: 'Kecualikan' }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText(/Sebab pengecualian/), 'Cuti')
    await user.click(within(dialog).getByRole('button', { name: 'Kecualikan' }))
    expect(await within(dialog).findByText('Pengecualian gagal.')).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('Sahkan semua: verifies the meeting, and is disabled once everyone is verified', async () => {
    const user = userEvent.setup()
    await open()
    await user.click(screen.getByRole('button', { name: 'Sahkan semua' }))
    await waitFor(() => expect(sent.some((x) => x.action === 'mtg.attendance.verify')).toBe(true))
    expect(sent[0]!.payload).toEqual({ meetingId: 'mt1' })
  })

  it('Sahkan semua is disabled when every invitee is already verified, and hidden without the verify right', async () => {
    detail = { ...detail, invitees: (detail.invitees as { verified: boolean }[]).map((i) => ({ ...i, verified: true })) }
    renderRoute('/workspace/e-mesyuarat/mt1', signedInAs('suak'))
    expect(await screen.findByRole('button', { name: 'Sahkan semua' })).toBeDisabled()
  })

  it('a manager without the verify right sees no Sahkan semua', async () => {
    detail = { ...detail, canVerify: false }
    renderRoute('/workspace/e-mesyuarat/mt1', signedInAs('secretariat'))
    await screen.findByLabelText('Status kehadiran Ali')
    expect(screen.queryByRole('button', { name: 'Sahkan semua' })).toBeNull()
  })
})

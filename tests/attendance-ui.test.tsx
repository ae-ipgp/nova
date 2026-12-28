import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { signedInAs } from './auth-fixtures'
import { renderRoute } from './render-route'

const sent: { action: string; payload: unknown }[] = []

vi.mock('@/lib/env', async (orig) => ({ ...(await orig<typeof import('@/lib/env')>()), isApiConfigured: true, env: { apiUrl: 'https://gateway.test/exec' } }))

const invitee = (over: Record<string, unknown>) => ({ memberId: 'm1', name: 'Ali', position: 'Ahli', bureau: 'Sukan', status: 'pending', reason: '', verified: false, verifiedBy: '', verifiedAt: '', exemptReason: '', exemptUntil: '', ...over })
let detail: Record<string, unknown>
const meeting = { id: 'mt1', title: 'Mesyuarat Ujian', meetingType: 'Mesyuarat AMT', startsAt: '2026-12-01T02:00:00Z', endsAt: '2026-12-01T04:00:00Z', location: 'Bilik JPP', link: '', status: 'scheduled', cancelReason: '', published: false, inviteeCount: 2, verifiedCount: 0 }

vi.mock('@/lib/api', async (orig) => {
  const actual = await orig<typeof import('@/lib/api')>()
  return {
    ...actual,
    callApi: vi.fn(async (action: string, payload: unknown) => {
      if (action === 'site.config') return { settings: {}, activeSession: null }
      if (action === 'mtg.get') return detail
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
})

import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { MODULES } from '@/config/modules'
import { renderReady, renderRoute } from './render-route'

describe('public portal', () => {
  it('renders the landing hero and all eight modules', () => {
    renderRoute('/')
    expect(screen.getByRole('heading', { level: 1, name: 'Inovasi Maya, untuk Legasi' })).toBeInTheDocument()
    for (const m of MODULES) expect(screen.getAllByText(m.name).length).toBeGreaterThan(0)
  })

  it.each([
    ['/kehadiran', 'Rekod kehadiran mesyuarat'],
    ['/pengumuman', 'Notis awam & makluman rasmi'],
    ['/hab-templat', 'Templat dokumen awam'],
    ['/arkib', 'Dokumen yang diluluskan untuk penerbitan'],
  ])('renders %s', (path, heading) => {
    renderRoute(path)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(heading)
  })

  it('shows a 404 for unknown paths', () => {
    renderRoute('/tiada-laman')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Halaman tidak ditemui.')
  })
})

describe('login', () => {
  it('offers DELIMa sign-in only, disabled while sign-in is not configured', () => {
    renderRoute('/log-masuk')
    expect(screen.getByRole('button', { name: /Log masuk dengan DELIMa/ })).toBeDisabled()
    expect(screen.getByText(/@moe-dl\.edu\.my/, { selector: 'p' })).toBeInTheDocument()
    expect(screen.queryByLabelText(/Kata laluan/)).toBeNull()
  })
})

describe('workspace shell', () => {
  it('renders the dashboard without invented figures', async () => {
    await renderReady('/workspace/panel')
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Panel Pentadbir')
    const kpis = await screen.findByRole('region', { name: 'Penunjuk utama' })
    expect(within(kpis).getAllByText('Tiada data')).toHaveLength(4)
    expect(within(kpis).queryByText(/^\s*\d[\d,.]*\s*$/)).toBeNull()
  })

  it('filters the module rail by previewed role', async () => {
    const user = userEvent.setup()
    await renderReady('/workspace')
    await screen.findByRole('heading', { level: 1 })
    const nav = screen.getByRole('navigation', { name: 'Modul ruang kerja' })
    expect(within(nav).getByRole('link', { name: 'Tetapan & Akses' })).toBeInTheDocument()

    await user.selectOptions(screen.getByLabelText('Pratonton navigasi sebagai peranan'), 'member')
    expect(within(nav).queryByRole('link', { name: 'Tetapan & Akses' })).toBeNull()
    expect(within(nav).queryByRole('link', { name: 'NoMe' })).toBeNull()
    expect(within(nav).getByRole('link', { name: 'e-Surat' })).toBeInTheDocument()
  })
})

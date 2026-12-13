import { act, fireEvent, render, renderHook, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { EmptyState } from '@/components/ui/empty-state'
import { Crumbs } from '@/components/ui/crumbs'
import { PosterCard, isRecent } from '@/components/ui/poster-card'
import { Words } from '@/components/ui/words'
import { WhatsNewItem } from '@/components/shell/whats-new'
import { useTileOrder } from '@/hooks/use-tile-order'
import { qrSvg } from '@/lib/qr'
import { renderRoute } from './render-route'

beforeEach(() => localStorage.clear())

describe('animated headings', () => {
  it('keep one readable heading text for screen readers and search', () => {
    render(<h1><Words text="Notis awam rasmi" /></h1>)
    expect(screen.getByRole('heading', { name: 'Notis awam rasmi' })).toBeInTheDocument()
    expect(document.querySelectorAll('.words .w')).toHaveLength(3)
  })
})

describe('breadcrumbs', () => {
  it('show Ruang Kerja › module › page and mark the current page', () => {
    render(<MemoryRouter initialEntries={['/workspace/e-mesyuarat']}><Crumbs /></MemoryRouter>)
    expect(screen.getByRole('link', { name: 'Ruang Kerja' })).toHaveAttribute('href', '/workspace')
    expect(screen.getByText('e-Mesyuarat')).toHaveAttribute('aria-current', 'page')
  })
})

describe('poster cards', () => {
  it('carry PENTING / TERKINI / SOROTAN tags and open on click', async () => {
    let opened = false
    render(<PosterCard title="Mesyuarat Agung" category="Program" date={new Date().toISOString()} tags={{ pinned: true, recent: true, highlight: true }} onOpen={() => (opened = true)} />)
    expect(screen.getByText('Penting')).toBeInTheDocument()
    expect(screen.getByText('Terkini')).toBeInTheDocument()
    expect(screen.getByText('Sorotan')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Mesyuarat Agung' }))
    expect(opened).toBe(true)
  })
  it('counts an announcement as new for 7 days only', () => {
    expect(isRecent(new Date(Date.now() - 2 * 864e5).toISOString())).toBe(true)
    expect(isRecent(new Date(Date.now() - 20 * 864e5).toISOString())).toBe(false)
    expect(isRecent('')).toBe(false)
  })
})

describe('per-user tile order', () => {
  it('moves a tile, remembers it per person and can be reset', () => {
    const ids = ['a', 'b', 'c']
    const { result } = renderHook(() => useTileOrder('ali@moe-dl.edu.my', ids))
    expect(result.current.order).toEqual(['a', 'b', 'c'])
    act(() => result.current.move('c', -1))
    expect(result.current.order).toEqual(['a', 'c', 'b'])
    expect(JSON.parse(localStorage.getItem('nova.tiles.ali@moe-dl.edu.my')!)).toEqual(['a', 'c', 'b'])
    const other = renderHook(() => useTileOrder('bob@moe-dl.edu.my', ids))
    expect(other.result.current.order).toEqual(['a', 'b', 'c'])
    const again = renderHook(() => useTileOrder('ali@moe-dl.edu.my', [...ids, 'd']))
    expect(again.result.current.order).toEqual(['a', 'c', 'b', 'd'])
    act(() => result.current.reset())
    expect(result.current.order).toEqual(['a', 'b', 'c'])
  })
})

describe("what's new", () => {
  it('shows a dot until the release notes are opened, then not again', async () => {
    const { unmount } = render(<WhatsNewItem />)
    expect(screen.getByLabelText('Baharu')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Apa yang baharu/ }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Faham' }))
    unmount()
    render(<WhatsNewItem />)
    expect(screen.queryByLabelText('Baharu')).not.toBeInTheDocument()
  })
})

describe('QR code', () => {
  it('is an SVG drawn in the current text colour', () => {
    const svg = qrSvg('https://example.org/semak?minit=abc')
    expect(svg).toContain('<svg')
    expect(svg).toContain('currentColor')
    expect(svg).not.toContain('black')
  })
})

describe('public pages', () => {
  it('have the breadcrumb pills and the print-safe skip link', () => {
    renderRoute('/pengumuman')
    expect(screen.getByRole('navigation', { name: 'Jejak halaman' })).toBeInTheDocument()
    expect(screen.getByText('Langkau ke kandungan')).toBeInTheDocument()
  })
  it('opens the full search page', () => {
    renderRoute('/carian')
    expect(screen.getByRole('searchbox', { name: 'Kata carian' })).toBeInTheDocument()
  })
})

describe('renamed modules keep old addresses working', () => {
  it.each([
    ['/workspace/nome', '/workspace/hebahan'],
    ['/workspace/e-arkib', '/workspace/arkib'],
    ['/workspace/templat/t1/isi', '/workspace/hab-templat/t1/isi'],
    ['/workspace/pengurusan/pengguna?q=a', '/workspace/tetapan-akses/pengguna?q=a'],
    ['/templat', '/hab-templat'],
  ])('%s goes to %s', async (from, to) => {
    const { router } = renderRoute(from)
    await vi.waitFor(() => expect(router.state.location.pathname + router.state.location.search).toBe(to))
  })
})

describe('grouped workspace menu', () => {
  it('orders items into the five groups with home first', async () => {
    const { groupItems } = await import('@/config/nav')
    const g = groupItems(['/workspace/arkib', '/workspace/e-surat', '/workspace', '/workspace/panel', '/workspace/hebahan', '/workspace/e-mesyuarat', '/workspace/portal-saya', '/workspace/hab-templat'].map((to) => ({ to })))
    expect(g.map((x) => x.group?.id ?? 'home')).toEqual(['home', 'permohonan', 'mesyuarat', 'notis', 'dokumen', 'pentadbiran'])
    expect(g[1]!.items.map((i) => i.to)).toEqual(['/workspace/portal-saya', '/workspace/e-surat'])
    expect(g[4]!.items.map((i) => i.to)).toEqual(['/workspace/hab-templat', '/workspace/arkib'])
  })
})

describe('illustrations', () => {
  it('an empty state with a pose draws an SVG scene (no image file needed)', () => {
    render(<EmptyState pose="thumbsup" title="Kosong" />)
    expect(document.querySelector('svg.art')).not.toBeNull()
    expect(document.querySelector('img')).toBeNull()
  })
})

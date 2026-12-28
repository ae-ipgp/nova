import { describe, expect, it } from 'vitest'
import { youtubeId } from '../../backend/src/actions/extras'
import { file, PDF_B64, PNG_B64 } from './fakes'
import { Gateway, SUAK } from './harness'

const series = { prefix: 'JPP', pattern: 'JPP/{YY}/{CAT}/{FILE} JLD. {VOL} ({SEQ})', year: 2026, nextSequence: 65, padding: 0, active: true, categoryCode: '100', categoryName: 'Am', fileNo: '2', volume: '4' }
const request = (over: Record<string, unknown> = {}) => ({ letterType: '100', subject: 'Surat A', recipient: 'Pengarah', purpose: 'Tujuan', letterDate: '2026-11-16', letterFile: file('s.pdf', 'application/pdf', PDF_B64), submit: true, ...over })
const setup = () => {
  const gw = Gateway.withSuak()
  gw.ok('admin.series.save', series, SUAK.id)
  const m = gw.member('ahli', ['member'])
  gw.ok('auth.me', {}, m)
  return { gw, m }
}

describe('feedback on a completed request', () => {
  it('lets only the owner rate an approved request, once per call, with 1–5 stars', () => {
    const { gw, m } = setup()
    const other = gw.member('lain', ['member'])
    gw.ok('auth.me', {}, other)
    const r = gw.ok('ref.request.save', request(), m)
    expect(gw.errorCode('ref.feedback', { id: r.id, rating: 5 }, m)).toBe('CONFLICT')
    gw.ok('ref.approve', { id: r.id }, SUAK.id)
    expect(gw.errorCode('ref.feedback', { id: r.id, rating: 9 }, m)).toBe('BAD_REQUEST')
    expect(gw.errorCode('ref.feedback', { id: r.id, rating: 5 }, other)).toBe('NOT_FOUND')
    const v = gw.ok('ref.feedback', { id: r.id, rating: 4, note: 'Pantas' }, m)
    expect(v).toMatchObject({ feedbackRating: 4, feedbackNote: 'Pantas' })
    expect(gw.errorCode('ref.feedback', { id: r.id, rating: 1 }, m)).toBe('CONFLICT')
  })
})

describe('gallery', () => {
  it('parses YouTube links safely', () => {
    expect(youtubeId('https://youtu.be/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
    expect(youtubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3')).toBe('dQw4w9WgXcQ')
    expect(youtubeId('dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
    expect(youtubeId('https://evil.example/watch?v=dQw4w9WgXcQ')).toBe('')
    expect(youtubeId('javascript:alert(1)')).toBe('')
  })
  it('lets staff add, order and archive items; the public sees only live ones and never a Drive id', () => {
    const { gw, m } = setup()
    gw.ok('gallery.save', { kind: 'youtube', title: 'Video', titleEn: '', video: 'https://youtu.be/dQw4w9WgXcQ', status: 'published' }, SUAK.id)
    const list = gw.ok('gallery.save', { kind: 'photo', title: 'Foto', titleEn: 'Photo', file: file('a.png', 'image/png', PNG_B64), status: 'published' }, SUAK.id)
    expect(list.map((x) => x.title)).toEqual(['Video', 'Foto'])
    const moved = gw.ok('gallery.move', { id: list[1]!.id, direction: 'up' }, SUAK.id)
    expect(moved.map((x) => x.title)).toEqual(['Foto', 'Video'])
    expect(gw.errorCode('gallery.save', { kind: 'youtube', title: 'X', video: 'bukan pautan', status: 'published' }, SUAK.id)).toBe('BAD_REQUEST')
    expect(gw.errorCode('gallery.save', { kind: 'photo', title: 'X', file: file('a.pdf', 'application/pdf', PDF_B64), status: 'published' }, SUAK.id)).toBe('BAD_REQUEST')
    expect(gw.errorCode('gallery.save', { kind: 'youtube', title: 'X', video: 'dQw4w9WgXcQ', status: 'published' }, m)).toBe('FORBIDDEN')
    const pub = gw.ok('gallery.list', {})
    expect(pub).toHaveLength(2)
    expect(JSON.stringify(pub)).not.toContain('file-')
    expect(gw.ok('gallery.image', { id: list[1]!.id }).mimeType).toBe('image/png')
    gw.ok('gallery.delete', { id: list[1]!.id }, SUAK.id)
    expect(gw.ok('gallery.list', {})).toHaveLength(1)
    expect(gw.errorCode('gallery.image', { id: list[1]!.id })).toBe('NOT_FOUND')
  })
})

describe('statistics and the year-end package', () => {
  it('counts requests, approval rate and feedback; staff only', () => {
    const { gw, m } = setup()
    const a = gw.ok('ref.request.save', request(), m)
    const b = gw.ok('ref.request.save', request({ subject: 'B' }), m)
    gw.ok('ref.request.save', request({ subject: 'C' }), m)
    gw.ok('ref.approve', { id: a.id }, SUAK.id)
    gw.ok('ref.reject', { id: b.id, reason: 'Tidak lengkap' }, SUAK.id)
    gw.ok('ref.feedback', { id: a.id, rating: 5 }, m)
    const s = gw.ok('admin.stats', {}, SUAK.id)
    expect(s.requests).toMatchObject({ total: 3, approvalRate: 50, byStatus: { approved: 1, rejected: 1, submitted: 1 } })
    expect(s.requests.byMonth).toHaveLength(6)
    expect(s.feedback).toEqual({ count: 1, average: 5 })
    expect(gw.errorCode('admin.stats', {}, m)).toBe('FORBIDDEN')
  })
  it('exports metadata only: no subject, recipient or names', () => {
    const { gw, m } = setup()
    const a = gw.ok('ref.request.save', request({ subject: 'RAHSIA-SUBJEK', recipient: 'RAHSIA-PENERIMA' }), m)
    gw.ok('ref.approve', { id: a.id }, SUAK.id)
    const z = gw.ok('admin.year.export', { year: 2026 }, SUAK.id)
    expect(z.mimeType).toBe('application/zip')
    const files = gw.services.zips.at(-1)!
    expect(files.map((f) => f.name)).toContain('permohonan.csv')
    const all = files.map((f) => f.content).join('\n')
    expect(all).not.toMatch(/RAHSIA|Nama ahli/)
    expect(all).toContain('JPP/26/100/2 JLD. 4 (65)')
    expect(gw.errorCode('admin.year.export', { year: 1999 }, SUAK.id)).toBe('BAD_REQUEST')
    expect(gw.errorCode('admin.year.export', { year: 2026 }, m)).toBe('FORBIDDEN')
  })
})

describe('anonymising old records', () => {
  const old = () => {
    const { gw, m } = setup()
    gw.clock = new Date('2024-03-01T09:00:00Z')
    gw.ok('admin.series.save', { ...series, year: 2024 }, SUAK.id)
    const a = gw.ok('ref.request.save', request({ subject: 'Surat lama', recipient: 'Penerima lama' }), m)
    gw.ok('ref.approve', { id: a.id }, SUAK.id)
    gw.clock = new Date('2026-11-16T09:00:00Z')
    return { gw, m, a }
  }
  it('requires a cut-off at least a year old, a dry run changes nothing, and it is SUAK only', () => {
    const { gw, m } = old()
    expect(gw.errorCode('admin.anonymise', { cutoff: '2026-10-01', dryRun: true }, SUAK.id)).toBe('BAD_REQUEST')
    expect(gw.errorCode('admin.anonymise', { cutoff: '2025-01-01', dryRun: true }, m)).toBe('FORBIDDEN')
    const dry = gw.ok('admin.anonymise', { cutoff: '2025-01-01', dryRun: true }, SUAK.id)
    expect(dry).toMatchObject({ requests: 1, files: 1, dryRun: true })
    expect(gw.rows('reference_requests')[0]!.subject).toBe('Surat lama')
  })
  it('wipes the text, letter and applicant but keeps the issued number and the audit trail', () => {
    const { gw, a } = old()
    const done = gw.ok('admin.anonymise', { cutoff: '2025-01-01', dryRun: false }, SUAK.id)
    expect(done.requests).toBe(1)
    const row = gw.rows('reference_requests').find((r) => r.id === a.id)!
    expect(row).toMatchObject({ subject: '[dianonimkan]', recipient: '', purpose: '', attachment_file_id: '', applicant_id: 'anonymised' })
    expect(gw.rows('reference_register')).toHaveLength(1)
    // The correspondence log and the Arkib copy held the same subject and recipient: they are wiped too.
    expect(gw.rows('correspondence').every((c) => c.subject === '[dianonimkan]' && c.recipient === '')).toBe(true)
    expect(JSON.stringify(gw.rows('correspondence'))).not.toContain('Penerima lama')
    expect(gw.rows('audit_logs').some((l) => l.action === 'data.anonymise')).toBe(true)
    expect(gw.ok('admin.anonymise', { cutoff: '2025-01-01', dryRun: false }, SUAK.id).requests).toBe(0)
  })
})

describe('staff inbox', () => {
  it('lists waiting requests, oldest first, only to those who may decide them', () => {
    const { gw, m } = setup()
    const sek = gw.member('sek', ['secretariat'])
    gw.ok('auth.me', {}, sek)
    gw.ok('ref.request.save', request({ subject: 'Pertama' }), m)
    gw.clock = new Date(gw.clock.getTime() + 5 * 864e5)
    gw.ok('ref.request.save', request({ subject: 'Kedua' }), m)
    const inbox = gw.ok('staff.inbox', {}, SUAK.id)
    expect(inbox.map((i) => i.title)).toEqual(['Pertama', 'Kedua'])
    expect(inbox[0]).toMatchObject({ kind: 'request', overdue: true })
    expect(inbox[1]!.overdue).toBe(false)
    expect(gw.ok('staff.inbox', {}, sek)).toEqual([])
    expect(gw.errorCode('staff.inbox', {}, m)).toBe('FORBIDDEN')
  })
})

describe('extras audit fixes', () => {
  it('the inbox never lists a deputy\'s own request, but still lists it for SUAK', () => {
    const { gw } = setup()
    const sek = gw.member('sek', ['secretariat'])
    gw.ok('auth.me', {}, sek)
    const pid = gw.rows('profiles').find((p) => p.email === 'sek@moe-dl.edu.my')!.id
    gw.ok('delegation.grant', { profileId: pid, endsAt: new Date(gw.clock.getTime() + 5 * 864e5).toISOString() }, SUAK.id)
    gw.ok('ref.request.save', request({ subject: 'Milik wakil' }), sek)
    expect(gw.ok('staff.inbox', {}, sek)).toEqual([])
    expect(gw.ok('staff.inbox', {}, SUAK.id).map((i) => i.title)).toEqual(['Milik wakil'])
  })

  it('deleted gallery items free their place, and a photo turned into a video loses its picture', () => {
    const { gw } = setup()
    const photo = { kind: 'photo', title: 'Foto', status: 'published', file: file('a.png', 'image/png', PNG_B64) }
    const first = gw.ok('gallery.save', photo, SUAK.id)[0]!
    gw.ok('gallery.save', { id: first.id, kind: 'youtube', title: 'Video', status: 'published', video: 'dQw4w9WgXcQ' }, SUAK.id)
    expect(gw.errorCode('gallery.image', { id: first.id })).toBe('NOT_FOUND')
    expect(gw.rows('gallery_items')[0]).toMatchObject({ file_id: '', file_name: '', kind: 'youtube' })
    for (let i = 0; i < 59; i++) gw.ok('gallery.save', { kind: 'youtube', title: `V${i}`, status: 'published', video: 'dQw4w9WgXcQ' }, SUAK.id)
    expect(gw.errorCode('gallery.save', { kind: 'youtube', title: 'Lebih', status: 'published', video: 'dQw4w9WgXcQ' }, SUAK.id)).toBe('CONFLICT')
    gw.ok('gallery.delete', { id: first.id }, SUAK.id)
    expect(gw.errorCode('gallery.save', { kind: 'youtube', title: 'Muat', status: 'published', video: 'dQw4w9WgXcQ' }, SUAK.id)).toBeNull()
  })
})

import { strToU8, zipSync } from 'fflate'
import { analyseDocx } from '@shared/docx-fields'
import { normaliseEmail } from '@shared/identity'
import { JPP_STANDARD_PATTERN } from '@shared/reference-format'
import { makeAudit } from './context'
import type { Services } from './services'
import type { TableStore } from './store'

export interface SeedInput {
  now: Date
  uuid(): string
}

export interface SeedResult {
  skipped: boolean
  members: number
  announcements: number
  templates: number
  archive: number
  meetings: number
  notices: number
  opr: number
  register: number
}

const DEMO = '(DEMO)'

/** Base64 without Utilities/btoa so the same code runs in Apps Script and in tests. */
function base64(bytes: Uint8Array): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
  let out = ''
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i]!
    const b = bytes[i + 1]
    const c = bytes[i + 2]
    out += chars[a >> 2]! + chars[((a & 3) << 4) | ((b ?? 0) >> 4)]!
    out += b === undefined ? '=' : chars[((b & 15) << 2) | ((c ?? 0) >> 6)]!
    out += c === undefined ? '=' : chars[c & 63]!
  }
  return out
}

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** A minimal, valid .docx whose paragraphs are the given lines. Blanks written as dotted lines are found by the fill-in feature. */
function makeDocx(lines: string[]): Uint8Array {
  const body = lines.map((l) => `<w:p><w:r><w:t xml:space="preserve">${esc(l)}</w:t></w:r></w:p>`).join('')
  return zipSync({
    '[Content_Types].xml': strToU8(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    ),
    '_rels/.rels': strToU8(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    ),
    'word/document.xml': strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}</w:body></w:document>`,
    ),
  })
}

const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

const pageHtml = (title: string, lines: string[]): string =>
  `<html><body style="font-family:sans-serif;padding:32px"><p style="color:#a33;font-weight:bold">CONTOH / DEMO — gantikan dengan dokumen rasmi</p><h1>${esc(title)}</h1>${lines.map((l) => `<p>${esc(l)}</p>`).join('')}</body></html>`

const iso = (d: Date, addDays: number, hour = 0): string => {
  const x = new Date(d.getTime() + addDays * 864e5)
  if (hour) x.setUTCHours(hour, 0, 0, 0)
  return x.toISOString()
}
const ymd = (d: Date, addDays: number): string => iso(d, addDays).slice(0, 10)

/**
 * Launch content: clearly labelled DEMO records so no page opens blank on launch day. Everything here is a draft that
 * SUAK edits or deletes in the workspace; nothing is sent to anyone (no e-mail, no push), no reference number is issued,
 * and the demo accounts are suspended so nobody can sign in as them.
 * Safe to run twice: it does nothing if the demo content is already there.
 */
export function seedLaunchDemo(store: TableStore, services: Services, input: SeedInput): SeedResult {
  const empty: SeedResult = { skipped: true, members: 0, announcements: 0, templates: 0, archive: 0, meetings: 0, notices: 0, opr: 0, register: 0 }
  if (store.all('announcements').some((a) => a.title.includes(DEMO))) return empty
  const session = store.all('jpp_sessions').find((s) => s.status === 'active')
  if (!session) throw new Error('Run bootstrap first: there is no active session.')
  const suak = store.all('user_roles').find((r) => r.role_key === 'suak' && !r.revoked_at)
  const suakId = suak?.profile_id ?? 'system:seed'
  const now = input.now.toISOString()
  const audit = makeAudit(store, input.now, input.uuid, () => 'system:seed')
  const base = { created_at: now, updated_at: now, created_by: suakId }
  const result: SeedResult = { ...empty, skipped: false }

  // 1. Leadership (public "Organisasi") ------------------------------------------------------------------
  const people: [string, string, string][] = [
    ['Yang Dipertua', 'Pimpinan', 'Ahli Contoh Satu'],
    ['Timbalan Yang Dipertua', 'Pimpinan', 'Ahli Contoh Dua'],
    ['Setiausaha Agung Kehormat', 'Sekretariat', 'Ahli Contoh Tiga'],
    ['Naib Setiausaha Agung Kehormat', 'Sekretariat', 'Ahli Contoh Empat'],
    ['Bendahari Agung Kehormat', 'Bendahari', 'Ahli Contoh Lima'],
    ['Naib Bendahari Agung Kehormat', 'Bendahari', 'Ahli Contoh Enam'],
    ['Pengerusi Biro Akademik', 'Biro Akademik', 'Ahli Contoh Tujuh'],
    ['Pengerusi Biro Kebajikan', 'Biro Kebajikan', 'Ahli Contoh Lapan'],
  ]
  const memberIds: string[] = []
  const profileIds: string[] = []
  people.forEach(([position, bureau, name], i) => {
    const profile = store.insert('profiles', {
      id: input.uuid(),
      email: normaliseEmail(`contoh-demo-${i + 1}@moe-dl.edu.my`),
      full_name: `${name} ${DEMO}`,
      // Suspended: these are sample names only and can never sign in.
      account_status: 'suspended',
      created_at: now,
      updated_at: now,
    })
    const m = store.insert('jpp_members', { ...base, id: input.uuid(), session_id: session.id, profile_id: profile.id, position, bureau, membership_status: 'active', public_listing: 'true' })
    memberIds.push(m.id)
    profileIds.push(profile.id)
    result.members++
  })

  // 2. Announcements ----------------------------------------------------------------------------------
  const anns: Record<string, string>[] = [
    { title: `Selamat datang ke NoVA ${DEMO}`, body: 'NoVA ialah ruang digital Pejabat Setiausaha Agung Kehormat JPP IPGKKB. Ini ialah pengumuman contoh; SUAK boleh menyunting atau memadamnya di Ruang Kerja.', category: 'Notis rasmi', pinned: 'true', visibility: 'public', title_en: `Welcome to NoVA ${DEMO}`, body_en: "NoVA is the digital space of the JPP IPGKKB Secretary's Office. This is a sample announcement; SUAK can edit or delete it in the workspace." },
    { title: `Pendaftaran ahli JPP dibuka ${DEMO}`, body: 'Contoh makluman program. Gantikan dengan tarikh dan maklumat sebenar.', category: 'Program', pinned: 'false', visibility: 'public', title_en: '', body_en: '' },
    { title: `Sorotan aktiviti bulan ini ${DEMO}`, body: 'Contoh sorotan. Hebahkan aktiviti terbaik JPP di sini.', category: 'Sorotan', pinned: 'false', visibility: 'public', title_en: '', body_en: '' },
    { title: `Peringatan mesyuarat AMT ${DEMO}`, body: 'Contoh notis dalaman untuk ahli JPP sahaja. Notis ini tidak dipaparkan di laman awam.', category: 'Umum', pinned: 'false', visibility: 'internal', title_en: '', body_en: '' },
  ]
  anns.forEach((a, i) => {
    store.insert('announcements', {
      ...base,
      id: input.uuid(),
      status: 'published',
      publish_at: iso(input.now, -i),
      expires_at: '',
      file_id: '',
      file_name: '',
      // Already "notified": seeding must never e-mail or push anything.
      notify: 'false',
      notified_at: now,
      ...a,
    })
    result.announcements++
  })

  // 3. Templates (one Word with blanks, one PDF) -------------------------------------------------------
  const docxBytes = makeDocx([
    `BORANG PERMOHONAN RUANG (CONTOH ${DEMO})`,
    'Nama pemohon: ................................................',
    'Nombor matrik: ................................................',
    'Nama program: ................................................',
    'Tarikh program: ................................................',
    'Tandatangan: ................................................',
  ])
  const analysed = analyseDocx(docxBytes)
  const docxId = services.files.save('templat', 'Borang-Permohonan-Ruang-CONTOH.docx', DOCX, base64(docxBytes))
  store.insert('hab_templat', { ...base, id: input.uuid(), category: 'Borang', title: `Borang permohonan ruang ${DEMO}`, version: '1', access_level: 'public', drive_file_id: docxId, status: 'published', description: 'Contoh templat Word dengan ruang kosong untuk diisi dalam talian. Gantikan dengan templat rasmi.', file_name: 'Borang-Permohonan-Ruang-CONTOH.docx', mime_type: DOCX, size_bytes: String(docxBytes.length), fields_json: JSON.stringify(analysed.fields) })
  result.templates++
  const tplPdf = services.pdf.htmlToPdf(pageHtml('Templat laporan ringkas (CONTOH)', ['Nama program: ______________________', 'Tarikh: ______________________', 'Disediakan oleh: ______________________']))
  const tplPdfId = services.files.save('templat', 'Templat-Laporan-CONTOH.pdf', 'application/pdf', tplPdf)
  store.insert('hab_templat', { ...base, id: input.uuid(), category: 'Laporan', title: `Templat laporan ringkas ${DEMO}`, version: '1', access_level: 'public', drive_file_id: tplPdfId, status: 'published', description: 'Contoh templat PDF. Gantikan dengan templat rasmi.', file_name: 'Templat-Laporan-CONTOH.pdf', mime_type: 'application/pdf', size_bytes: String(tplPdf.length), fields_json: '[]' })
  result.templates++

  // 4. Archive (Arkib and the public archive) ----------------------------------------------------------
  const archive: [string, string, 'public' | 'internal'][] = [
    [`Garis panduan penggunaan NoVA ${DEMO}`, 'Garis panduan', 'public'],
    [`Minit mesyuarat contoh ${DEMO}`, 'Minit', 'internal'],
    [`Laporan tahunan contoh ${DEMO}`, 'Laporan', 'public'],
  ]
  for (const [title, category, visibility] of archive) {
    const pdf = services.pdf.htmlToPdf(pageHtml(title, ['Dokumen contoh untuk menunjukkan Arkib. Padam dan gantikan dengan dokumen sebenar.']))
    const name = `${title.replace(/[^A-Za-z0-9]+/g, '-')}.pdf`
    const fileId = services.files.save('arkib', name, 'application/pdf', pdf)
    store.insert('arkib_dokumen', {
      ...base,
      id: input.uuid(),
      session_id: session.id,
      module: 'Arkib',
      title,
      category,
      reference_number: '',
      drive_file_id: fileId,
      public_file_id: visibility === 'public' ? services.files.copy(fileId, 'awam', name) : '',
      visibility,
      status: 'active',
      version: '1',
      published_at: visibility === 'public' ? now : '',
      published_by: visibility === 'public' ? suakId : '',
      description: 'Dokumen contoh.',
      file_name: name,
      mime_type: 'application/pdf',
      source_type: 'upload',
      source_id: '',
    })
    result.archive++
  }

  // 5. Meetings: one coming up, one finished with approved minutes and published attendance ---------------
  const mk = (title: string, startDays: number, status: string, published: boolean): string => {
    const m = store.insert('meetings', { ...base, id: input.uuid(), session_id: session.id, title, meeting_type: 'Mesyuarat AMT', starts_at: iso(input.now, startDays, 2), ends_at: iso(input.now, startDays, 4), location: 'Bilik Mesyuarat JPP', organiser_id: profileIds[2] ?? '', status, published_at: published ? now : '', published_by: published ? suakId : '', link: '', cancel_reason: '' })
    memberIds.forEach((mid, i) => {
      const [position, bureau, name] = people[i]!
      store.insert('meeting_invitees', { id: input.uuid(), meeting_id: m.id, member_id: mid, eligibility_snapshot: JSON.stringify({ name: `${name} ${DEMO}`, position, bureau }), created_at: now, exempt_reason: '', exempt_until: '' })
    })
    ;['Pembukaan dan bacaan doa', 'Pengesahan minit mesyuarat lalu', 'Perkara-perkara dibangkitkan'].forEach((t, i) =>
      store.insert('meeting_agendas', { ...base, id: input.uuid(), meeting_id: m.id, sequence: String(i + 1), title: t, presenter: '', notes: '', drive_file_id: '' }),
    )
    result.meetings++
    return m.id
  }
  mk(`Mesyuarat AMT Bil. 2 ${DEMO}`, 5, 'scheduled', false)
  const past = mk(`Mesyuarat AMT Bil. 1 ${DEMO}`, -10, 'completed', true)
  const states = ['present', 'present', 'late', 'present', 'excused', 'present', 'present', 'present']
  memberIds.forEach((mid, i) =>
    store.insert('attendance_records', { ...base, id: input.uuid(), meeting_id: past, member_id: mid, status: states[i] ?? 'present', reason_private: '', verified_by: suakId, verified_at: now, published: 'true' }),
  )
  store.insert('meeting_minutes', { ...base, id: input.uuid(), meeting_id: past, version: '1', content: `Minit contoh ${DEMO}\n\n1. Pembukaan\nContoh minit. Gantikan dengan minit sebenar.\n\n2. Tindakan\nContoh tindakan susulan.`, approval_status: 'approved', approved_by: suakId, approved_at: now })
  store.insert('meeting_actions', { ...base, id: input.uuid(), meeting_id: past, description: `Sediakan laporan program ${DEMO}`, owner_id: profileIds[6] ?? '', due_date: ymd(input.now, 14), status: 'open', last_reminded_on: '' })
  store.insert('meeting_actions', { ...base, id: input.uuid(), meeting_id: past, description: `Kemas kini senarai ahli ${DEMO}`, owner_id: profileIds[3] ?? '', due_date: ymd(input.now, 7), status: 'open', last_reminded_on: '' })

  // 6. Hebahan: drafts only (nothing is sent) ---------------------------------------------------------------
  const group = store.find('hebahan_kumpulan', (g) => g.name === `Semua ahli contoh ${DEMO}`)
  if (!group) store.insert('hebahan_kumpulan', { ...base, id: input.uuid(), name: `Semua ahli contoh ${DEMO}`, profile_ids_json: '[]', active: 'true' })
  const drafts: [string, string, string][] = [
    ['meeting_notice', `Notis mesyuarat AMT Bil. 2 ${DEMO}`, 'Draf contoh. Sunting tarikh, tempat dan penerima sebelum menghantar.'],
    ['reminder', `Peringatan tindakan susulan ${DEMO}`, 'Draf contoh peringatan. Tiada e-mel dihantar sehingga SUAK meluluskan.'],
  ]
  for (const [type, subject, body] of drafts) {
    store.insert('hebahan_notis', { ...base, id: input.uuid(), session_id: session.id, notice_type: type, subject, body, status: 'draft', scheduled_at: '', approved_by: '', approved_at: '', sent_at: '', recipient_spec_json: JSON.stringify({ all: false, roles: [], bureaus: [], groupIds: [], profileIds: [] }), event_at: '', location: '', link: '', meeting_id: '', recipient_count: '0', sent_count: '0', failed_count: '0' })
    result.notices++
  }

  // 7. e-OPR: one draft report ---------------------------------------------------------------------------
  const content = { programName: `Program contoh ${DEMO}`, organiser: 'JPP IPGKKB', date: ymd(input.now, -3), time: '', venue: '', background: 'Latar belakang contoh. Gantikan dengan maklumat sebenar.', objectives: 'Objektif contoh.', execution: 'Pelaksanaan contoh.', participantCount: '', targetGroup: '', parties: '', outcome: '', impact: '', images: [], strengths: '', issues: '', suggestions: '', preparedBy: '' }
  store.insert('opr_reports', { ...base, id: input.uuid(), session_id: session.id, title: content.programName, program_date: content.date, status: 'draft', content_json: JSON.stringify(content), version: '1', final_file_id: '', approved_by: '', approved_at: '', style: 'corporate', review_note: '', reviewed_by: '', submitted_at: '', archive_id: '', image_ids: '[]' })
  result.opr++

  // 8. e-Surat: register entries (sample letters on file). No reference number is issued here. ---------------
  store.insert('correspondence', { ...base, id: input.uuid(), session_id: session.id, direction: 'incoming', reference_id: '', subject: `Surat masuk contoh ${DEMO}`, sender: 'Pihak contoh', recipient: 'JPP IPGKKB', letter_date: ymd(input.now, -6), drive_file_id: '', file_name: '', mime_type: '', note: 'Entri contoh.' })
  store.insert('correspondence', { ...base, id: input.uuid(), session_id: session.id, direction: 'outgoing', reference_id: '', subject: `Surat keluar contoh ${DEMO}`, sender: 'JPP IPGKKB', recipient: 'Pihak contoh', letter_date: ymd(input.now, -2), drive_file_id: '', file_name: '', mime_type: '', note: 'Entri contoh.' })
  result.register += 2

  // 8b. Organisasi page texts (editable in Panel Pentadbir → Organisasi) -----------------------------------------
  const cms = (id: string, kind: string, ms: string, json = ''): void => {
    if (store.get('site_content', id)) return
    store.insert('site_content', { id, kind, ms, en: '', url: '', file_id: '', json, version: '1', updated_at: now, updated_by: suakId, hidden: '' })
  }
  cms('org.profile.text', 'text', `JPP IPGKKB ialah badan perwakilan pelajar yang menyuarakan kepentingan siswa guru dan menganjurkan program kepimpinan, kebajikan dan akademik. Ini teks contoh ${DEMO}; gantikan dengan profil sebenar di Panel Pentadbir.`)
  cms('org.progress', 'list', '', JSON.stringify([
    { title: `Pendigitalan kesetiausahaan ${DEMO}`, status: 'Sedang berjalan', text: 'Contoh kemajuan kerja. Kemas kini di Panel Pentadbir → Organisasi.' },
    { title: `Program kepimpinan siswa ${DEMO}`, status: 'Dirancang', text: 'Contoh kemajuan kerja kedua.' },
    { title: `Kempen kebajikan ${DEMO}`, status: 'Selesai', text: 'Contoh kemajuan kerja yang telah selesai.' },
  ]))
  cms('org.legacy', 'list', '', JSON.stringify([
    { title: `Legasi terdahulu ${DEMO}`, period: 'Sesi contoh', text: 'Contoh legasi kepimpinan terdahulu. Gantikan dengan sejarah sebenar.' },
  ]))

  // 9. Reference series: the JPP pattern from the owner's example (file no. 2, running serial 65). SUAK confirms the
  // category name and volume in Pengurusan → Nombor rujukan before the first real approval.
  const year = input.now.getUTCFullYear()
  if (!store.find('reference_series', (r) => Number(r.year) === year && r.category_code === '100')) {
    store.insert('reference_series', { ...base, id: input.uuid(), prefix: 'JPP', format_pattern: JPP_STANDARD_PATTERN, year: String(year), next_sequence: '65', padding: '0', active: 'true', effective_date: now.slice(0, 10), version: '1', category_code: '100', category_name: `Kategori 100 ${DEMO} — sahkan nama`, file_no: '2', volume: '1' })
  }

  audit('seed.launch_demo', 'system', 'seed', null, { ...result })
  return result
}

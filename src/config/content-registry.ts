import type { ContentKind } from '@shared/api-contract'
import type { ListField } from '@/lib/content'
import { t } from '@/i18n'

/**
 * Every editable spot on the public site, grouped by page. Panel Pentadbir → Laman lists these so SUAK, the vice
 * and the secretariat can edit them without hunting through the site. The ids and Malay defaults must match the
 * <Cms …> usages in the page code (tests/content-registry.test.ts checks the ids).
 */
export interface RegistryItem {
  id: string
  kind: ContentKind
  /** What the item is, in Malay (translated when shown). */
  label: string
  /** Built-in Malay wording (text/link/file label). */
  ms?: string
  /** Built-in link target (links). */
  url?: string
  multiline?: boolean
  hasLink?: boolean
  fields?: ListField[]
}

export interface RegistryPage {
  key: string
  label: string
  /** Where to see the page. */
  path: string
  items: RegistryItem[]
}

const band = (id: string, eyebrow: string, title: string, description: string): RegistryItem[] => [
  { id: `${id}.eyebrow`, kind: 'text', label: t('Teks kecil di atas tajuk'), ms: eyebrow },
  { id: `${id}.title`, kind: 'text', label: t('Tajuk halaman'), ms: title },
  { id: `${id}.description`, kind: 'text', label: t('Keterangan di bawah tajuk'), ms: description, multiline: true },
]

export const PROGRESS_FIELDS: ListField[] = [
  { key: 'title', label: 'Tajuk' },
  { key: 'status', label: 'Status (cth. Sedang berjalan, Selesai)' },
  { key: 'text', label: 'Huraian', multiline: true },
]
export const LEGACY_FIELDS: ListField[] = [
  { key: 'title', label: 'Tajuk (cth. Legasi Ke-71)' },
  { key: 'period', label: 'Tempoh (cth. Sesi 2025/2026)' },
  { key: 'text', label: 'Huraian', multiline: true },
]

export const FAQ_FIELDS: ListField[] = [
  { key: 'q', label: 'Soalan' },
  { key: 'a', label: 'Jawapan', multiline: true },
]

export const REGISTRY: RegistryPage[] = [
  {
    key: 'home',
    label: 'Laman Utama',
    path: '/',
    items: [
      { id: 'home.hero.line1', kind: 'text', label: 'Tajuk utama (baris 1)', ms: 'Inovasi Maya,' },
      { id: 'home.hero.line2', kind: 'text', label: 'Tajuk utama (baris 2, berwarna)', ms: 'untuk Legasi' },
      { id: 'home.hero.text', kind: 'text', label: 'Perenggan pengenalan', ms: 'Satu ruang digital untuk menyelaras persuratan, mesyuarat, dokumentasi dan rekod rasmi JPP IPGKKB.', multiline: true },
      { id: 'home.hero.cta1', kind: 'text', label: 'Butang utama', ms: 'Masuk ke Ruang Kerja', url: '/log-masuk', hasLink: true },
      { id: 'home.hero.cta2', kind: 'text', label: 'Butang kedua', ms: 'Terokai NoVA', url: '#modul', hasLink: true },
      { id: 'home.principle.1.title', kind: 'text', label: 'Kad 1: tajuk', ms: 'Semak dan lulus' },
      { id: 'home.principle.1.text', kind: 'text', label: 'Kad 1: keterangan', ms: 'Nombor rujukan rasmi hanya dikeluarkan selepas kelulusan SUAK.', multiline: true },
      { id: 'home.principle.2.title', kind: 'text', label: 'Kad 2: tajuk', ms: 'Privasi diutamakan' },
      { id: 'home.principle.2.text', kind: 'text', label: 'Kad 2: keterangan', ms: 'Maklumat awam diterbitkan; dokumen dalaman kekal terhad.', multiline: true },
      { id: 'home.principle.3.title', kind: 'text', label: 'Kad 3: tajuk', ms: 'Boleh dijejak' },
      { id: 'home.principle.3.text', kind: 'text', label: 'Kad 3: keterangan', ms: 'Perekodan pengguna, masa, tetapan dan perubahan.', multiline: true },
      { id: 'home.modules.eyebrow', kind: 'text', label: 'Bahagian modul: teks kecil', ms: 'Lapan modul · satu rekod' },
      { id: 'home.modules.title', kind: 'text', label: 'Bahagian modul: tajuk', ms: 'Pusat pendigitalan kesetiausahaan' },
      { id: 'home.modules.text', kind: 'text', label: 'Bahagian modul: keterangan', ms: 'Persuratan, mesyuarat, notis, templat, laporan dan arkib berkongsi identiti pengguna, navigasi dan standard data yang sama.', multiline: true },
      { id: 'home.transparency.eyebrow', kind: 'text', label: 'Bahagian ketelusan: teks kecil', ms: 'Ketelusan awam' },
      { id: 'home.transparency.title', kind: 'text', label: 'Bahagian ketelusan: tajuk', ms: 'Rekod yang disahkan, dipaparkan secara terkawal.' },
      { id: 'home.verify.title', kind: 'text', label: 'Kad semak keaslian: tajuk', ms: 'Semak keaslian surat atau sijil' },
      { id: 'home.verify.text', kind: 'text', label: 'Kad semak keaslian: keterangan', ms: 'Sahkan nombor rujukan yang dikeluarkan oleh NoVA.', multiline: true },
      { id: 'home.verify.cta', kind: 'text', label: 'Kad semak keaslian: butang', ms: 'Semak nombor rujukan', url: '/semak', hasLink: true },
    ],
  },
  {
    key: 'org',
    label: 'Organisasi',
    path: '/organisasi',
    items: [
      ...band('org', 'Organisasi', 'Organisasi', 'Carta organisasi, kepimpinan, kemajuan kerja dan legasi kepimpinan.'),
      { id: 'org.profile.title', kind: 'text', label: 'Tajuk profil', ms: 'Profil' },
      { id: 'org.profile.text', kind: 'text', label: 'Teks profil (jika Tetapan kosong)', ms: 'Belum ditetapkan oleh pentadbir.', multiline: true },
      { id: 'org.chart.title', kind: 'text', label: 'Tajuk carta organisasi', ms: 'Carta organisasi' },
      { id: 'org.chart', kind: 'image', label: 'Gambar carta organisasi' },
      { id: 'org.chart.file', kind: 'file', label: 'Fail carta (PDF) untuk dimuat turun', ms: 'Muat turun carta (PDF)' },
      { id: 'org.progress.title', kind: 'text', label: 'Tajuk kemajuan kerja', ms: 'Kemajuan kerja' },
      { id: 'org.progress', kind: 'list', label: 'Senarai kemajuan kerja', fields: PROGRESS_FIELDS },
      { id: 'org.legacy.title', kind: 'text', label: 'Tajuk legasi kepimpinan', ms: 'Legasi kepimpinan' },
      { id: 'org.legacy', kind: 'list', label: 'Senarai legasi kepimpinan', fields: LEGACY_FIELDS },
    ],
  },
  { key: 'attendance', label: 'Kehadiran', path: '/kehadiran', items: band('attendance', 'Kehadiran', 'Rekod kehadiran mesyuarat', 'Hanya rekod yang telah disahkan dan diterbitkan oleh SUAK dipaparkan.') },
  { key: 'announcements', label: 'Pengumuman', path: '/pengumuman', items: band('announcements', 'Pengumuman', 'Notis awam & makluman rasmi', 'Hebahan dan makluman yang telah diluluskan untuk paparan awam.') },
  { key: 'templates', label: 'Hab Templat', path: '/hab-templat', items: band('templates', 'Hab Templat', 'Templat dokumen awam', 'Templat yang boleh dimuat turun. Semak setiap templat sebelum menggunakannya.') },
  { key: 'archive', label: 'Arkib Awam', path: '/arkib', items: band('archive', 'Arkib Awam', 'Dokumen yang diluluskan untuk penerbitan', 'Dokumen dalaman yang diterbitkan melalui kelulusan SUAK.') },
  { key: 'verify', label: 'Semak Keaslian', path: '/semak', items: band('verify', 'Semak keaslian', 'Semak nombor rujukan', 'Masukkan nombor rujukan pada surat atau sijil untuk mengesahkan sama ada ia dikeluarkan oleh sistem ini.') },
  { key: 'privacy', label: 'Dasar Privasi', path: '/privasi', items: band('privacy', 'Privasi', 'Dasar privasi', 'Bagaimana NoVA mengendalikan data organisasi dan peribadi.') },
  { key: 'login', label: 'Log Masuk', path: '/log-masuk', items: [{ id: 'login.title', kind: 'text', label: 'Tajuk log masuk', ms: 'Log masuk' }] },
  {
    key: 'workspace',
    label: 'Ruang Kerja & Panel',
    path: '/workspace',
    items: [
      { id: 'member.hero.title', kind: 'text', label: 'Ruang Kerja: tajuk', ms: 'Ruang Kerja anda.' },
      { id: 'member.hero.text', kind: 'text', label: 'Ruang Kerja: keterangan', ms: 'Notis, mesyuarat, permohonan nombor rujukan, templat dan e-OPR anda di satu tempat.', multiline: true },
      { id: 'dashboard.hero.title', kind: 'text', label: 'Panel Pentadbir: tajuk', ms: 'Panel Pentadbir' },
      { id: 'dashboard.hero.text', kind: 'text', label: 'Panel Pentadbir: keterangan', ms: 'Ringkasan operasi, tindakan tertunggak dan aktiviti terkini mengikut peranan anda.', multiline: true },
    ],
  },
  {
    key: 'faq',
    label: 'Soalan lazim (Nuri)',
    path: '/',
    items: [{ id: 'faq.items', kind: 'list', label: 'Soalan dan jawapan untuk pembantu Nuri (kosong = soalan asal)', fields: FAQ_FIELDS }],
  },
  {
    key: 'footer',
    label: 'Pengaki',
    path: '/',
    items: [
      { id: 'footer.tagline', kind: 'text', label: 'Moto di pengaki', ms: 'Berwibawa, berintegriti' },
      { id: 'footer.org', kind: 'text', label: 'Nama pejabat di pengaki', ms: 'Pejabat Setiausaha Agung Kehormat' },
    ],
  },
]

export const registryPage = (key: string): RegistryPage | undefined => REGISTRY.find((p) => p.key === key)

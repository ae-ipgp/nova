/**
 * "Apa yang baharu": release notes shown in the What's new panel. Add a new entry at the top for every release;
 * the dot on the profile menu shows until the person opens the panel for that release.
 * Only list things that are really in the release.
 */
export interface ReleaseNote {
  id: string
  date: string
  title: string
  items: { title: string; text: string }[]
}

export const RELEASES: ReleaseNote[] = [
  {
    id: '1.0',
    date: '2026-12-01',
    title: 'NoVA 1.0 — pelancaran',
    items: [
      { title: 'Reka bentuk baharu', text: 'Latar hidup, tajuk bertitik-titik, kad poster, bar jejak halaman dan skrin pemuatan aurora.' },
      { title: 'Tema permata', text: 'Fajar (cerah), Fajar Malam (gelap) dan Automatik dengan peralihan lembut apabila tema ditukar.' },
      { title: 'Nuri boleh diseret', text: 'Pembantu Nuri boleh dialihkan ke mana-mana tepi skrin dan mengingati tempatnya.' },
      { title: 'Poster pengumuman', text: 'Jana poster 4:5 daripada pengumuman dan kongsi melalui WhatsApp.' },
      { title: 'Susun ikon pantas', text: 'Susun semula ikon di Ruang Kerja mengikut keutamaan anda; disimpan pada peranti ini.' },
      { title: 'Cetakan rasmi', text: 'Setiap halaman rasmi dicetak bersih pada kertas A4, tanpa menu dan hiasan.' },
    ],
  },
]

export const LATEST_RELEASE = RELEASES[0]!.id

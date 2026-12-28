import { Art, type ArtName } from '@/components/brand/art'
import { t } from '@/i18n'

const STATIONS: { art: ArtName; title: string; text: string }[] = [
  { art: 'letters', title: 'Tulis dan muat naik', text: 'Anda sediakan surat dan memuat naiknya di e-Surat. Tiada kertas, tiada beratur.' },
  { art: 'search', title: 'SUAK menyemak', text: 'SUAK membaca permohonan anda. Jika ditolak, sebabnya ditulis dengan jelas.' },
  { art: 'celebrate', title: 'Nombor dikeluarkan', text: 'Selepas diluluskan, nombor rujukan rasmi dikeluarkan dan dicatat selama-lamanya.' },
  { art: 'welcome', title: 'Sesiapa boleh menyemak', text: 'Sesiapa sahaja boleh menyemak sama ada nombor itu sah di halaman Semak Keaslian.' },
]

/** How a letter becomes an official number: four plain steps in a calm grid (no scroll tricks, nothing overlaps). */
export function Journey() {
  return (
    <section aria-labelledby="journey-h" className="py-16 md:py-24">
      <div className="container-content">
        <p className="font-mono text-micro uppercase tracking-[0.14em] text-link">{t('Perjalanan sepucuk surat')}</p>
        <h2 id="journey-h" className="mt-2 max-w-2xl text-h1 font-semibold">{t('Dari meja anda ke nombor rasmi')}</h2>
        <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STATIONS.map((s, i) => (
            <li key={s.title} className="flex flex-col rounded-card border border-line bg-paper p-5 shadow-soft">
              <span className="grid size-9 place-items-center rounded-full bg-lime font-display font-semibold tabular text-navy-900">{i + 1}</span>
              <div className="mx-auto my-4 grid h-[7.5rem] place-items-center"><Art name={s.art} size={112} /></div>
              <p className="font-display text-body-lg font-semibold text-heading">{t(s.title)}</p>
              <p className="mt-1 text-caption text-slate">{t(s.text)}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

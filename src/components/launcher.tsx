import { BadgeCheck, CalendarCheck2, FileStack, Mail, Megaphone, Search, Users, UserRound, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/app/auth-context'
import { useSearch } from '@/components/search-palette'
import { Reveal } from '@/components/reveal'
import { t } from '@/i18n'
import { isJpp } from '@/lib/access'

interface Task {
  icon: LucideIcon
  title: string
  text: string
  /** Where it goes for a signed-in JPP member; visitors who must sign in first go to the login page. */
  to: string
  member?: boolean
}

const TASKS: Task[] = [
  { icon: Mail, title: 'Mohon nombor rujukan', text: 'Muat naik surat anda untuk kelulusan SUAK.', to: '/workspace/e-surat', member: true },
  { icon: FileStack, title: 'Isi atau muat turun templat', text: 'Borang rasmi, diisi terus dalam talian.', to: '/hab-templat' },
  { icon: UserRound, title: 'Jejak permohonan saya', text: 'Lihat setiap langkah dan nilai perkhidmatan.', to: '/workspace/portal-saya', member: true },
  { icon: BadgeCheck, title: 'Semak keaslian surat', text: 'Pastikan nombor rujukan itu sah.', to: '/semak' },
  { icon: Megaphone, title: 'Baca pengumuman', text: 'Notis dan poster terkini JPP.', to: '/pengumuman' },
  { icon: CalendarCheck2, title: 'Kehadiran mesyuarat', text: 'Rekod kehadiran untuk ahli JPP.', to: '/kehadiran', member: true },
  { icon: Users, title: 'Kenali pasukan JPP', text: 'Carta organisasi dan kepimpinan.', to: '/organisasi' },
]

/** "What do you need today?": the home page starts from the student's task, not from our module list. */
export function Launcher() {
  const { roles } = useAuth()
  const jpp = isJpp(roles)
  const search = useSearch()
  return (
    <section aria-labelledby="perlu" className="relative z-10 pt-4 pb-14">
      <div className="container-content">
        <h2 id="perlu" className="mb-6 text-h1 font-semibold">{t('Apa yang anda perlukan hari ini?')}</h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {TASKS.map((x, i) => {
            const Icon = x.icon
            return (
              <Reveal as="li" key={x.title} delay={i * 50}>
                <Link to={x.member && !jpp ? '/log-masuk' : x.to} className="launch group flex h-full items-start gap-4 rounded-[1.75rem] border border-line bg-paper p-5 shadow-soft transition-[transform,box-shadow] duration-[var(--dur-hover)] ease-[var(--ease)] hover:-translate-y-1 hover:shadow-lift">
                  <span className="launch-icon sticker grid size-12 shrink-0 place-items-center rounded-[1.1rem] bg-lime text-navy-900"><Icon className="size-6" aria-hidden /></span>
                  <span>
                    <span className="block font-display text-body-lg font-semibold text-heading">{t(x.title)}</span>
                    <span className="mt-0.5 block text-caption text-slate">{t(x.text)}</span>
                    {x.member && !jpp && <span className="mt-1 block text-micro font-semibold text-link">{t('Log masuk diperlukan')}</span>}
                  </span>
                </Link>
              </Reveal>
            )
          })}
          <Reveal as="li" delay={TASKS.length * 50}>
            <button type="button" onClick={search.open} className="launch flex h-full w-full items-start gap-4 rounded-[1.75rem] border-2 border-dashed border-line bg-transparent p-5 text-left transition-colors hover:border-blue hover:bg-paper">
              <span className="grid size-12 shrink-0 place-items-center rounded-[1.1rem] bg-soft text-link"><Search className="size-6" aria-hidden /></span>
              <span><span className="block font-display text-body-lg font-semibold text-heading">{t('Cari apa-apa')}</span><span className="mt-0.5 block text-caption text-slate">{t('Tekan Ctrl+K atau / pada papan kekunci.')}</span></span>
            </button>
          </Reveal>
        </ul>
      </div>
    </section>
  )
}

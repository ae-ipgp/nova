import { ArrowRight, ArrowUpRight, BadgeCheck, CalendarCheck2, FileCheck2, History, Megaphone, ShieldCheck, Stamp } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Journey } from '@/components/journey'
import { Launcher } from '@/components/launcher'
import { GallerySection } from '@/components/gallery'
import { HeroRing } from '@/components/brand/hero-ring'
import { buttonVariants } from '@/components/ui/button-variants'
import { EmptyState } from '@/components/ui/empty-state'
import { Eyebrow } from '@/components/ui/eyebrow'
import { Skeleton } from '@/components/ui/skeleton'
import { MODULES } from '@/config/modules'
import { SITE } from '@/config/site'
import { useAuth } from '@/app/auth-context'
import { useGatewayQuery } from '@/hooks/use-gateway'
import { usePublic } from '@/hooks/use-public'
import { isJpp } from '@/lib/access'
import { isApiConfigured } from '@/lib/env'
import { formatDate } from '@/lib/format'
import { t } from '@/i18n'
import { Reveal } from '@/components/reveal'
import { Cms, CmsLink, useCmsText } from '@/lib/content'
import { Words } from '@/components/ui/words'
import { cn } from '@/lib/cn'

const PRINCIPLES = [
  { icon: Stamp, title: 'Semak dan lulus', text: 'Nombor rujukan rasmi hanya dikeluarkan selepas kelulusan SUAK.' },
  { icon: ShieldCheck, title: 'Privasi diutamakan', text: 'Maklumat awam diterbitkan; dokumen dalaman kekal terhad.' },
  { icon: History, title: 'Boleh dijejak', text: 'Perekodan pengguna, masa, tetapan dan perubahan.' },
] as const

export function HomePage() {
  const line1 = useCmsText('home.hero.line1', 'Inovasi Maya,')
  const line2 = useCmsText('home.hero.line2', 'untuk Legasi')
  return (
    <>
      <section className="relative">
        <div className="container-content relative grid items-center gap-12 pt-10 pb-20 md:pt-16 lg:grid-cols-[1.1fr_1fr] lg:pb-28">
          <div>
            <p className="animate-rise inline-flex items-center gap-2 rounded-full border border-line bg-paper/70 px-3 py-1 font-mono text-micro uppercase tracking-[0.16em] text-link backdrop-blur">
              <span className="size-2 rounded-full bg-lime ring-2 ring-navy/20" aria-hidden />
              {SITE.organisation}
            </p>
            <h1 className="hero-title mt-6 mb-6">
              <span className="line"><span className="dith"><Words text={line1} /></span></span>{' '}
              <span className="line"><em><Words text={line2} from={line1.split(/\s+/).length} /></em></span>
            </h1>
            <p className="animate-rise max-w-xl text-body-lg text-slate [animation-delay:200ms]">
              <Cms id="home.hero.text" ms="Mohon nombor rujukan, isi borang, semak kehadiran dan jejak permohonan anda: semuanya di satu tempat untuk JPP IPGKKB." multiline />
            </p>
            <div className="animate-rise mt-9 flex flex-wrap gap-3 [animation-delay:280ms]">
              <CmsLink id="home.hero.cta1" to="/log-masuk" ms="Masuk ke Ruang Kerja" className={cn(buttonVariants({ size: 'lg' }), 'btn-lift')}>
                <ArrowRight />
              </CmsLink>
              <CmsLink id="home.hero.cta2" to="#modul" ms="Terokai NoVA" className={cn(buttonVariants({ variant: 'secondary', size: 'lg' }), 'btn-lift')} />
            </div>
          </div>
          <HeroRing />
        </div>
      </section>

      <Launcher />

      <section aria-labelledby="prinsip" className="relative z-10">
        <h2 id="prinsip" className="sr-only">{t('Prinsip NoVA')}</h2>
        <div className="container-content">
          <ul className="grid gap-4 md:grid-cols-3">
            {PRINCIPLES.map(({ icon: Icon, title, text }, i) => (
              <Reveal as="li" key={title} delay={i * 90} className="card-lift flex gap-4 rounded-card border border-line/70 bg-paper p-6 shadow-soft">
                <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-soft text-link"><Icon className="size-5" aria-hidden /></span>
                <div><p className="font-display font-semibold text-heading"><Cms id={`home.principle.${i + 1}.title`} ms={title} /></p><p className="mt-1 text-caption text-slate"><Cms id={`home.principle.${i + 1}.text`} ms={text} multiline /></p></div>
              </Reveal>
            ))}
          </ul>
        </div>
      </section>

      <Journey />

      <section id="modul" className="band mt-20 scroll-mt-20 py-20 md:mt-28 md:py-28" aria-labelledby="modul-heading">
        <div className="container-content">
          <div className="grid gap-6 md:grid-cols-[1fr_1.2fr] md:items-end">
            <div className="blob-head">
              <p className="font-mono text-micro font-medium uppercase tracking-[0.14em] text-sky"><Cms id="home.modules.eyebrow" ms="Lapan modul · satu rekod" /></p>
              <h2 id="modul-heading" className="mt-3 text-h1 font-semibold"><Cms id="home.modules.title" ms="Pusat pendigitalan kesetiausahaan" /></h2>
            </div>
            <p className="text-body-lg text-sky/85 md:pb-1"><Cms id="home.modules.text" ms="Persuratan, mesyuarat, notis, templat, laporan dan arkib berkongsi identiti pengguna, navigasi dan standard data yang sama." multiline /></p>
          </div>
          <ol className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:auto-rows-fr">
            {MODULES.map((m, i) => {
              const Icon = m.icon
              const big = i === 0
              const wide = i === 5
              return (
                <Reveal as="li" key={m.code} delay={(i % 4) * 80} className={cn('group flex flex-col rounded-card border border-white/15 bg-white/[0.06] p-6 transition-[transform,background-color,border-color] duration-[var(--dur-hover)] ease-[var(--ease)] hover:-translate-y-1 hover:border-lime hover:bg-white/10', big && 'lg:col-span-2 lg:row-span-2 lg:p-8', wide && 'lg:col-span-2')}>
                  <div className="flex items-center justify-between"><span className="font-mono text-micro text-sky/70">{m.code}</span><span className={cn('grid place-items-center rounded-2xl bg-lime text-navy-900', big ? 'size-14' : 'size-10')}><Icon className={big ? 'size-7' : 'size-5'} aria-hidden /></span></div>
                  <p className={cn('mt-auto pt-8 font-display font-semibold text-white', big ? 'text-h2' : 'text-h3')}>{t(m.name)}</p>
                  <p className={cn('mt-2 text-sky/80', big ? 'text-body-lg' : 'text-caption')}>{t(m.summary)}</p>
                </Reveal>
              )
            })}
          </ol>
        </div>
      </section>

      <Transparency />

      <GallerySection />

      <section className="border-t border-line bg-soft/50 py-16" aria-labelledby="semak-h">
        <div className="container-content flex flex-col items-center gap-4 text-center">
          <span className="grid size-16 place-items-center rounded-2xl bg-paper text-link shadow-soft">
            <BadgeCheck className="size-8" aria-hidden />
          </span>
          <h2 id="semak-h" className="text-h2 font-bold">
            <Cms id="home.verify.title" ms="Semak keaslian surat atau sijil" />
          </h2>
          <p className="max-w-xl text-body text-slate">
            <Cms id="home.verify.text" ms="Sahkan nombor rujukan yang dikeluarkan oleh NoVA." multiline />
          </p>
          <CmsLink id="home.verify.cta" to="/semak" ms="Semak nombor rujukan" className={buttonVariants({ size: 'lg' })} />
        </div>
      </section>
    </>
  )
}

function Transparency() {
  const ann = usePublic('public.announcements')
  const { roles } = useAuth()
  const jpp = isJpp(roles)
  // Attendance is for JPP only; visitors never request it.
  const att = useGatewayQuery('public.attendance', {}, { enabled: jpp })
  const docs = usePublic('public.archive')
  return (
    <section className="py-20 md:py-24" aria-labelledby="ketelusan">
      <div className="container-content">
        <Eyebrow><Cms id="home.transparency.eyebrow" ms="Ketelusan awam" /></Eyebrow>
        <h2 id="ketelusan" className="mt-3 max-w-2xl text-h1 font-semibold"><Cms id="home.transparency.title" ms="Rekod yang disahkan, dipaparkan secara terkawal." /></h2>
        <div className={`mt-10 grid gap-5 ${jpp ? 'lg:grid-cols-3' : 'lg:grid-cols-2'}`}>
          {jpp && (<Card2 title={t('Kehadiran')} to="/kehadiran" icon={CalendarCheck2} state={att} empty={t('Belum ada rekod kehadiran yang diterbitkan.')} items={(d) => d.meetings.slice(0, 3).map((m) => ({ k: m.id, t: m.title, s: t('{v1} hadir · {v2}', { v1: m.counts.present + m.counts.late, v2: formatDate(m.startsAt) }) }))} />)}
          <Card2 title={t('Pengumuman')} to="/pengumuman" icon={Megaphone} state={ann} empty={t('Belum ada pengumuman rasmi.')} items={(d) => d.slice(0, 3).map((a) => ({ k: a.id, t: a.title, s: `${t(a.category)} · ${formatDate(a.publishAt)}` }))} />
          <Card2 title={t('Dokumen awam')} to="/arkib" icon={FileCheck2} state={docs} empty={t('Belum ada dokumen yang diluluskan untuk penerbitan.')} items={(d) => d.slice(0, 3).map((x) => ({ k: x.id, t: x.title, s: `${t(x.category)} · ${formatDate(x.publishedAt)}` }))} />
        </div>
      </div>
    </section>
  )
}

interface QueryLike<T> { isPending: boolean; isError: boolean; data?: T }
function Card2<T>({ title, to, icon, state, empty, items }: { title: string; to: string; icon: typeof Megaphone; state: QueryLike<T>; empty: string; items: (d: T) => { k: string; t: string; s: string }[] }) {
  const rows = state.data ? items(state.data) : []
  return (
    <article className="card-lift flex flex-col rounded-card border border-line/70 bg-paper shadow-soft">
      <header className="flex items-center justify-between border-b border-line px-5 py-4">
        <h3 className="text-body font-bold">{title}</h3>
        <Link to={to} className="inline-flex items-center gap-1 text-caption font-medium text-link hover:underline">{t('Lihat semua')}<ArrowUpRight className="size-3.5" aria-hidden /></Link>
      </header>
      {isApiConfigured && state.isPending ? (
        <div className="space-y-3 p-5" aria-busy="true"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></div>
      ) : rows.length > 0 ? (
        <ul className="divide-y divide-line">{rows.map((r) => <li key={r.k} className="px-5 py-3"><p className="font-semibold text-heading">{r.t}</p><p className="text-caption text-slate">{r.s}</p></li>)}</ul>
      ) : (
        <EmptyState icon={icon} title={t('Tiada rekod lagi')} description={state.isError ? t('Data tidak dapat dimuatkan buat masa ini.') : empty} className="flex-1" />
      )}
    </article>
  )
}

import { Check, Flame, Trophy } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Card, CardBody } from '@/components/ui/card'
import { PageHeader } from '@/components/ui/page-header'
import { useGatewayQuery } from '@/hooks/use-gateway'
import { t } from '@/i18n'
import { cn } from '@/lib/cn'
import { bestStreak, LEVELS, markQuest, monthBadges, monthlyDone, monthlyXp, MONTHLY_BONUS, MONTHLY_GOALS, MONTHLY_XP, useMonthly, progress, QUESTS, STREAK_BADGES, useDoneQuests, useWeekly, visitToday, WEEKLY_BONUS, WEEKLY_XP, weeklyChallenges } from '@/lib/quests'

/** Misi NoVA: learn the app by doing real things. Missions about requests are completed from the person's own requests. */
export function QuestsPage() {
  const done = useDoneQuests()
  const mine = useGatewayQuery('ref.request.list', { scope: 'mine' })
  const [streak] = useState(() => visitToday())
  const week = useWeekly()
  const month = useMonthly()
  const mdone = monthlyDone(month)
  const badges = monthBadges()
  const best = Math.max(streak, bestStreak())
  const challenges = weeklyChallenges(week.week)
  useEffect(() => {
    const r = mine.data ?? []
    if (r.some((x) => x.status !== 'draft')) markQuest('submit')
    if (r.some((x) => x.status === 'approved')) markQuest('approved')
    if (r.some((x) => x.feedbackRating > 0)) markQuest('rate')
  }, [mine.data])
  const p = progress(done, week.total + monthlyXp(month))
  return (
    <div className="space-y-8">
      <PageHeader eyebrow={t('Misi NoVA')} title={t('Misi NoVA')} description={t('Selesaikan misi kecil untuk mengenali NoVA. Kemajuan disimpan pada peranti ini sahaja.')} />
      <Card className="overflow-hidden">
        <CardBody className="grid gap-6 md:grid-cols-[auto_1fr_auto] md:items-center">
          <span className="sticker grid size-20 place-items-center rounded-[1.6rem] bg-lime text-navy-900"><Trophy className="size-10" aria-hidden /></span>
          <div>
            <p className="text-micro font-bold uppercase tracking-[0.14em] text-link">{t('Tahap {n}', { n: p.level })}</p>
            <p className="font-display text-h1 font-semibold text-heading">{t(p.title)}</p>
            <div className="mt-3 h-3 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuemin={0} aria-valuemax={p.next} aria-valuenow={p.into} aria-label={t('Kemajuan tahap')}>
              <div className="h-full rounded-full bg-blue transition-[width] duration-[var(--dur-reveal)] ease-[var(--ease)]" style={{ width: `${(p.into / p.next) * 100}%` }} />
            </div>
            <p className="mt-1 text-caption text-slate tabular">{t('{xp} XP · {n} / {total} misi', { xp: p.xp, n: done.filter((d) => QUESTS.some((q) => q.id === d)).length, total: QUESTS.length })}</p>
          </div>
          <div className="flex items-center gap-2 rounded-full border border-line bg-ice px-4 py-2" title={t('Hari berturut-turut anda membuka ruang kerja')}>
            <Flame className="size-5 text-amber" aria-hidden />
            <span className="font-display text-h3 font-semibold tabular text-heading">{streak}</span>
            <span className="text-caption text-slate">{t('hari')}</span>
          </div>
        </CardBody>
      </Card>
      <section aria-labelledby="acara" className="space-y-3 rounded-[1.75rem] border border-line bg-paper p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="acara" className="font-display text-h3 font-semibold text-heading">{t('Acara minggu ini')}</h2>
          <span className="text-caption text-slate tabular">{t('{n} / 3 selesai', { n: challenges.filter((c) => week.done.includes(c)).length })}{week.paid ? ` · ${t('Bonus diterima')}` : ''}</span>
        </div>
        <p className="text-caption text-slate">{t('Tiga cabaran baharu setiap minggu: {xp} XP setiap satu, tambah {bonus} XP jika ketiga-tiganya siap. Tetap semula Isnin.', { xp: WEEKLY_XP, bonus: WEEKLY_BONUS })}</p>
        <ul className="grid gap-2 sm:grid-cols-3">
          {challenges.map((c) => {
            const q = QUESTS.find((x) => x.id === c)!
            const ok = week.done.includes(c)
            return (
              <li key={c} className={cn('flex items-center gap-3 rounded-2xl border px-4 py-3', ok ? 'border-green/40 bg-green-100/50' : 'border-line')}>
                <span className={cn('grid size-8 shrink-0 place-items-center rounded-xl', ok ? 'bg-lime text-navy-900' : 'bg-soft text-slate')}>{ok ? <Check className="size-4" aria-hidden /> : <span className="text-micro font-bold">+{WEEKLY_XP}</span>}</span>
                <span className="text-caption font-medium text-heading">{t(q.title)}</span>
              </li>
            )
          })}
        </ul>
        <ul className="flex flex-wrap gap-2 pt-1" aria-label={t('Lencana hari berturut-turut')}>
          {STREAK_BADGES.map((d) => (
            <li key={d} className={cn('inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-micro font-semibold', best >= d ? 'border-transparent bg-lime text-navy-900' : 'border-line text-slate')}>
              <Flame className="size-3.5" aria-hidden /> {t('{n} hari', { n: d })}
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="bulan" className="space-y-3 rounded-[1.75rem] border border-line bg-paper p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="bulan" className="font-display text-h3 font-semibold text-heading">{t('Cabaran bulan ini')}</h2>
          <span className="text-caption text-slate">{new Date(`${month.month}-01T00:00:00Z`).toLocaleDateString('ms-MY', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</span>
        </div>
        <p className="text-caption text-slate">{t('Dua matlamat setiap bulan: {xp} XP setiap satu, tambah {bonus} XP jika kedua-duanya tercapai. Kiraan ini hanya pada peranti anda dan bermula semula setiap bulan.', { xp: MONTHLY_XP, bonus: MONTHLY_BONUS })}</p>
        <ul className="grid gap-2 sm:grid-cols-2">
          {([[t('Hadir {n} hari dalam bulan ini', { n: MONTHLY_GOALS.days }), month.days.length, MONTHLY_GOALS.days, mdone.days], [t('Siapkan {n} cabaran mingguan', { n: MONTHLY_GOALS.weekly }), month.weekly, MONTHLY_GOALS.weekly, mdone.weekly]] as const).map(([label, now, goal, ok]) => (
            <li key={label} className={cn('rounded-2xl border px-4 py-3', ok ? 'border-green/40 bg-green-100/50' : 'border-line')}>
              <div className="flex items-center justify-between gap-2 text-caption font-medium text-heading"><span>{label}</span><span className="tabular text-slate">{Math.min(now, goal)} / {goal}</span></div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-soft" role="progressbar" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={Math.min(now, goal)} aria-label={label}><div className="h-full rounded-full bg-lime" style={{ width: `${Math.min(100, (now / goal) * 100)}%` }} /></div>
            </li>
          ))}
        </ul>
        {mdone.all && <p className="text-caption font-semibold text-heading">{t('Lencana bulan ini diterima.')}</p>}
        {badges.length > 0 && <p className="text-caption text-slate">{t('Lencana bulanan anda: {n}', { n: badges.length })}</p>}
      </section>
      <ul className="grid gap-3 sm:grid-cols-2">
        {QUESTS.map((q) => {
          const ok = done.includes(q.id)
          return (
            <li key={q.id} className={cn('flex items-start gap-4 rounded-[1.5rem] border p-5 transition-colors', ok ? 'border-green/40 bg-green-100/50' : 'border-line bg-paper')}>
              <span className={cn('grid size-10 shrink-0 place-items-center rounded-2xl', ok ? 'bg-lime text-navy-900' : 'bg-soft text-slate')}>{ok ? <Check className="size-5" aria-hidden /> : <span className="font-display font-semibold tabular">+{q.xp}</span>}</span>
              <span>
                <span className="block font-display text-body-lg font-semibold text-heading">{t(q.title)}</span>
                <span className="block text-caption text-slate">{t(q.text)}</span>
                <span className="mt-1 block text-micro font-semibold uppercase tracking-wide text-link">{ok ? t('Selesai') : `${q.xp} XP`}</span>
              </span>
            </li>
          )
        })}
      </ul>
      <p className="text-caption text-slate">{t('Tahap: {levels}.', { levels: LEVELS.map((l) => t(l)).join(' → ') })}</p>
    </div>
  )
}

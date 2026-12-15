import { Check, Flame, Trophy } from 'lucide-react'
import { useEffect } from 'react'
import { Card, CardBody } from '@/components/ui/card'
import { PageHeader } from '@/components/ui/page-header'
import { useGatewayQuery } from '@/hooks/use-gateway'
import { t } from '@/i18n'
import { cn } from '@/lib/cn'
import { LEVELS, markQuest, progress, QUESTS, useDoneQuests, visitToday } from '@/lib/quests'

/** Misi NoVA: learn the app by doing real things. Missions about requests are completed from the person's own requests. */
export function QuestsPage() {
  const done = useDoneQuests()
  const mine = useGatewayQuery('ref.request.list', { scope: 'mine' })
  const streak = visitToday()
  useEffect(() => {
    const r = mine.data ?? []
    if (r.some((x) => x.status !== 'draft')) markQuest('submit')
    if (r.some((x) => x.status === 'approved')) markQuest('approved')
    if (r.some((x) => x.feedbackRating > 0)) markQuest('rate')
  }, [mine.data])
  const p = progress(done)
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

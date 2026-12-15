import { Sparkles } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { LATEST_RELEASE, RELEASES } from '@/config/whats-new'
import { t } from '@/i18n'
import { formatDate } from '@/lib/format'
import { markQuest } from '@/lib/quests'

const KEY = 'nova.whatsnew.seen'
const seen = (): string | null => {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

/** Menu entry + dialog with the release notes. The dot disappears once this release has been opened. */
export function WhatsNewItem({ onOpen }: { onOpen?: () => void }) {
  const [open, setOpen] = useState(false)
  const [unseen, setUnseen] = useState(() => seen() !== LATEST_RELEASE)
  const close = () => {
    setOpen(false)
    try {
      localStorage.setItem(KEY, LATEST_RELEASE)
    } catch {
      /* the dot may show again: harmless */
    }
    setUnseen(false)
  }
  return (
    <>
      <button
        type="button"
        onClick={() => {
          onOpen?.()
          markQuest('news')
          setOpen(true)
        }}
        className="flex w-full items-center gap-2 rounded-input px-3 py-2 text-left text-caption text-ink hover:bg-soft"
      >
        <Sparkles className="size-4" aria-hidden />
        {t('Apa yang baharu')}
        {unseen && <span className="ml-auto size-2 rounded-full bg-electric" aria-label={t('Baharu')} />}
      </button>
      <Dialog open={open} onClose={close} title={t('Apa yang baharu')} size="lg" footer={<Button onClick={close}>{t('Faham')}</Button>}>
        <div className="space-y-6">
          {RELEASES.map((r) => (
            <section key={r.id} aria-label={t(r.title)}>
              <h3 className="font-display text-h3 font-semibold text-heading">{t(r.title)}</h3>
              <p className="text-micro text-slate">{formatDate(r.date)}</p>
              <ul className="mt-3 space-y-3">
                {r.items.map((i) => (
                  <li key={i.title} className="rounded-card border border-line bg-ice/60 p-3">
                    <p className="font-semibold text-heading">{t(i.title)}</p>
                    <p className="text-caption text-slate">{t(i.text)}</p>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </Dialog>
    </>
  )
}

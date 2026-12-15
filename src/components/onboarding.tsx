import { useEffect, useState } from 'react'
import { useAuth } from '@/app/auth-context'
import { Art, type ArtName } from '@/components/brand/art'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { cn } from '@/lib/cn'
import { markQuest } from '@/lib/quests'
import { t } from '@/i18n'
import { isPanelStaff } from '@/lib/access'

const KEY = 'nova.onboarded'
const EVENT = 'nova:tour'

interface Step {
  art: ArtName
  title: string
  text: string
}

const MEMBER_STEPS: Step[] = [
  { art: 'welcome', title: 'Selamat datang ke NoVA', text: 'Ruang digital Pejabat Setiausaha Agung Kehormat. Mulakan dari kad "Apa yang perlu anda buat hari ini".' },
  { art: 'letters', title: 'Mohon nombor rujukan', text: 'Muat naik surat anda di e-Surat. SUAK menyemak, dan nombor rasmi hanya dikeluarkan selepas diluluskan.' },
  { art: 'search', title: 'Jejak dan cari', text: 'Portal Saya menunjukkan setiap langkah permohonan anda. Tekan Ctrl+K atau / untuk mencari apa-apa.' },
  { art: 'celebrate', title: 'Tanya Nuri', text: 'Butang bulat di tepi skrin ialah Nuri. Seret ke mana-mana tepi, dan tekan untuk jawapan pantas.' },
]
const STAFF_STEP: Step = { art: 'inbox', title: 'Peti masuk anda', text: 'Di Panel Pentadbir, Peti masuk menghimpunkan semua yang menunggu keputusan anda. Tekan j / k untuk bergerak.' }

/** Opens the tour again (used by the profile menu). */
export const openTour = (): void => {
  window.dispatchEvent(new Event(EVENT))
}

/** First-visit tour (once per device) in the member's language, with an extra Inbox step for staff. Skippable and replayable. */
export function Onboarding() {
  const { roles, mode } = useAuth()
  const [open, setOpen] = useState(false)
  const [i, setI] = useState(0)
  useEffect(() => {
    const show = () => (setI(0), setOpen(true))
    window.addEventListener(EVENT, show)
    let timer = 0
    try {
      if (mode === 'live' && !localStorage.getItem(KEY)) timer = window.setTimeout(show, 1800)
    } catch {
      /* storage blocked: no automatic tour */
    }
    return () => (window.removeEventListener(EVENT, show), window.clearTimeout(timer))
  }, [mode])
  const steps = isPanelStaff(roles) ? [...MEMBER_STEPS.slice(0, 3), STAFF_STEP, MEMBER_STEPS[3]!] : MEMBER_STEPS
  const close = () => {
    try {
      localStorage.setItem(KEY, '1')
    } catch {
      /* the tour may show again: harmless */
    }
    setOpen(false)
  }
  const s = steps[i]!
  const last = i === steps.length - 1
  return (
    <Dialog open={open} onClose={close} title={t(s.title)} footer={<><Button variant="tertiary" onClick={close}>{t('Langkau')}</Button>{i > 0 && <Button variant="secondary" onClick={() => setI(i - 1)}>{t('Kembali')}</Button>}<Button onClick={() => (last ? (markQuest('tour'), close()) : setI(i + 1))}>{last ? t('Mula guna') : t('Seterusnya')}</Button></>}>
      <div className="text-center">
        <Art name={s.art} size={200} />
        <p className="mx-auto mt-2 max-w-sm text-body text-slate">{t(s.text)}</p>
        <div className="mt-4 flex justify-center gap-1.5" aria-hidden>
          {steps.map((_, n) => <span key={n} className={cn('h-1.5 rounded-full transition-all', n === i ? 'w-6 bg-blue' : 'w-1.5 bg-line')} />)}
        </div>
        <p className="sr-only" aria-live="polite">{i + 1} / {steps.length}</p>
      </div>
    </Dialog>
  )
}

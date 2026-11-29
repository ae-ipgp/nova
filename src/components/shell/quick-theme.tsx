import { Moon, Sun } from 'lucide-react'
import { t } from '@/i18n'
import { cn } from '@/lib/cn'
import { resolveTheme, setThemePref, useThemePref } from '@/lib/prefs'

/** One tap between the light and dark look (the full choice of themes is in the appearance menu). */
export function QuickTheme({ className }: { className?: string }) {
  const pref = useThemePref()
  const dark = resolveTheme(pref, typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches) === 'lazuardi'
  return (
    <button
      type="button"
      onClick={() => setThemePref(dark ? 'mutiara' : 'lazuardi')}
      aria-label={dark ? t('Guna tema cerah') : t('Guna tema gelap')}
      className={cn('hidden size-10 place-items-center rounded-full text-slate transition-colors hover:bg-soft hover:text-heading 2xl:grid', className)}
    >
      {dark ? <Sun className="size-[1.125rem]" aria-hidden /> : <Moon className="size-[1.125rem]" aria-hidden />}
    </button>
  )
}

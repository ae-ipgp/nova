import { useAuth } from '@/app/auth-context'
import { useGatewayQuery } from '@/hooks/use-gateway'
import { useLangPref } from '@/lib/prefs'

/**
 * Card text that follows the reader's language: when English is chosen and the author wrote no English version,
 * the Malay text is translated automatically (Google LanguageApp via the gateway) and cached for the session.
 * Until the translation arrives, the original is shown. Letters and documents themselves are never translated.
 */
export function AutoText({ text, en, className }: { text: string; en?: string; className?: string }) {
  const lang = useLangPref()
  const { mode, roles } = useAuth()
  const need = lang === 'en' && !en?.trim() && text.trim().length > 0 && text.length <= 2000 && mode === 'live' && roles.length > 0
  const q = useGatewayQuery('text.translate', { text, to: 'en' }, { enabled: need, staleTime: Infinity, gcTime: 60 * 60_000, retry: false })
  const shown = lang === 'en' ? en?.trim() || q.data?.text || text : text
  return <span className={className}>{shown}</span>
}

import { useEffect } from 'react'
import { useToast } from '@/components/ui/toast'
import { t } from '@/i18n'
import { onQuestDone } from '@/lib/quests'

/** Says "Misi selesai +XP" when a mission is completed anywhere in the app. */
export function QuestToaster() {
  const toast = useToast()
  useEffect(() => onQuestDone((q) => toast.success(t('Misi selesai: {title} (+{xp} XP)', { title: t(q.title), xp: q.xp }))), [toast])
  return null
}

import { useQuery } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { ContentItem, ContentKind } from '@shared/api-contract'
import { useAuth } from '@/app/auth-context'
import { ContentEditor } from '@/components/content-editor'
import { usePublic } from '@/hooks/use-public'
import { t } from '@/i18n'
import { callApi } from '@/lib/api'
import { isApiConfigured } from '@/lib/env'
import { dataUri, saveFile } from '@/lib/files'
import { useLangPref } from '@/lib/prefs'
import { Zoomable } from '@/components/ui/image-viewer'

/**
 * Admin-editable page content. Put `<Cms id="home.hero.title" ms="Teks Melayu" />` where a text should be editable:
 * the built-in wording (Malay source, English from the dictionary) is shown until SUAK overrides it in "Mod suntingan".
 * Links, photos, files and lists work the same way (CmsLink, CmsImage, CmsFile, useCmsList).
 */
export interface ListField {
  key: string
  label: string
  multiline?: boolean
  /** A link field: validated by the gateway. */
  url?: boolean
}

export interface EditSpec {
  id: string
  kind: ContentKind
  /** Malay source of the built-in text (for text/link/file labels). */
  ms?: string
  /** Built-in link target. */
  url?: string
  /** Offer the "link" field. */
  hasLink?: boolean
  multiline?: boolean
  fields?: ListField[]
  title?: string
}

interface Ctx {
  items: Map<string, ContentItem>
  canEdit: boolean
  /** Opens the content editor (used by Panel Pentadbir → page tabs). */
  edit: (spec: EditSpec) => void
}

const ContentContext = createContext<Ctx>({ items: new Map(), canEdit: false, edit: () => undefined })
// oxlint-disable-next-line react/only-export-components
export const useCms = () => useContext(ContentContext)

export function ContentProvider({ children }: { children: ReactNode }) {
  const { roles } = useAuth()
  const q = usePublic('public.content')
  const [spec, setSpec] = useState<EditSpec | null>(null)
  const canEdit = roles.includes('suak') || roles.includes('secretariat')
  const items = useMemo(() => new Map((q.data ?? []).map((i) => [i.id, i] as const)), [q.data])
  const edit = useCallback((s: EditSpec) => setSpec(s), [])
  const value = useMemo<Ctx>(() => ({ items, canEdit, edit }), [items, canEdit, edit])
  return (
    <ContentContext value={value}>
      {children}
      {spec && <ContentEditor spec={spec} item={items.get(spec.id) ?? null} onClose={() => setSpec(null)} />}
    </ContentContext>
  )
}

function pick(item: ContentItem | undefined, lang: 'ms' | 'en'): string {
  if (!item) return ''
  return lang === 'en' ? item.en || item.ms : item.ms || item.en
}

/** The text of an editable piece (for places that need a string, e.g. the animated headline). */
// oxlint-disable-next-line react/only-export-components
export function useCmsText(id: string, ms: string): string {
  const { items } = useCms()
  const lang = useLangPref()
  const item = items.get(id)
  if (item?.hidden) return ''
  return (item?.kind === 'text' && pick(item, lang)) || t(ms)
}

/** An editable piece of text. `ms` is the built-in Malay wording (English comes from the dictionary). Edited in Panel Pentadbir → page tabs. */
export function Cms({ id, ms }: { id: string; ms: string; multiline?: boolean; hasLink?: boolean }) {
  const { items } = useCms()
  const lang = useLangPref()
  const item = items.get(id)
  if (item?.hidden) return null
  return <>{(item?.kind === 'text' && pick(item, lang)) || t(ms)}</>
}

/** A link or button whose label and target SUAK can change. Style it with className (e.g. buttonVariants). */
export function CmsLink({ id, to, ms, className, children }: { id: string; to: string; ms: string; className?: string; children?: ReactNode }) {
  const { items } = useCms()
  const lang = useLangPref()
  const item = items.get(id)
  if (item?.hidden) return null
  const label = (item?.kind === 'text' && pick(item, lang)) || t(ms)
  const target = (item?.kind === 'text' && item.url) || to
  const content = (
    <>
      {label}
      {children}
    </>
  )
  if (target.startsWith('/')) return <Link to={target} className={className}>{content}</Link>
  const external = /^https:/.test(target)
  return (
    <a href={target} className={className} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
      {content}
    </a>
  )
}

function useContentFile(item: ContentItem | undefined) {
  const id = item?.id ?? ''
  return useQuery({
    queryKey: ['gateway', 'public.content.file', id, item?.version],
    queryFn: ({ signal }) => callApi('public.content.file', { id }, { signal }),
    enabled: isApiConfigured && Boolean(item) && (item?.kind === 'image' || item?.kind === 'file'),
    staleTime: Infinity,
  })
}

/** A photo SUAK can replace. `src` is the built-in image (may be empty: nothing is shown until a photo is uploaded). */
export function CmsImage({ id, src, alt, className, zoom = true }: { id: string; src?: string; alt: string; className?: string; zoom?: boolean }) {
  const { items } = useCms()
  const item = items.get(id)
  const file = useContentFile(item?.kind === 'image' ? item : undefined)
  const shown = file.data ? dataUri(file.data) : src
  if (item?.hidden || !shown) return null
  const img = <img src={shown} alt={alt} className={className} loading="lazy" draggable={false} />
  return zoom ? <Zoomable src={shown} title={alt}>{img}</Zoomable> : img
}

/** A downloadable file (PDF, DOCX, …) with an editable label. Nothing shows until SUAK uploads a file. */
export function CmsFile({ id, ms, className }: { id: string; ms: string; className?: string }) {
  const { items } = useCms()
  const lang = useLangPref()
  const [busy, setBusy] = useState(false)
  const item = items.get(id)
  if (item?.hidden || item?.kind !== 'file') return null
  const label = pick(item, lang) || t(ms)
  return (
    <button
      type="button"
      className={className}
      disabled={busy}
      onClick={async () => {
        setBusy(true)
        try {
          const f = await callApi('public.content.file', { id })
          if (f) saveFile(f)
        } finally {
          setBusy(false)
        }
      }}
    >
      {label}
    </button>
  )
}

export interface CmsListItem {
  [key: string]: string
}

/** Items of an admin-edited list (empty until SUAK adds some). */
// oxlint-disable-next-line react/only-export-components
export function useCmsList(id: string): CmsListItem[] {
  const { items } = useCms()
  const item = items.get(id)
  return useMemo(() => {
    if (!item || item.kind !== 'list' || item.hidden) return []
    try {
      const data = JSON.parse(item.json) as unknown
      return Array.isArray(data) ? (data as CmsListItem[]) : []
    } catch {
      return []
    }
  }, [item])
}

/** The language-aware value of a list item field: `title` / `titleEn`. */
// oxlint-disable-next-line react/only-export-components
export function listText(it: CmsListItem, key: string, lang: 'ms' | 'en'): string {
  return lang === 'en' ? it[`${key}En`] || it[key] || '' : it[key] || it[`${key}En`] || ''
}

import type { ReactNode } from 'react'
import { Crumbs } from '@/components/ui/crumbs'
import { Eyebrow } from '@/components/ui/eyebrow'
import { Cms } from '@/lib/content'

/**
 * Header band shared by public portal sub-pages. The three texts are admin-editable (Mod suntingan);
 * pass the Malay source in eyebrowMs / titleMs / descriptionMs. `title` overrides titleMs for data-driven titles.
 */
export function PublicPage({
  id,
  eyebrowMs,
  titleMs,
  descriptionMs,
  title,
  children,
}: {
  id: string
  eyebrowMs: string
  titleMs: string
  descriptionMs: string
  title?: ReactNode
  children?: ReactNode
}) {
  return (
    <>
      <section className="page-head border-b border-line/70 bg-soft/40 backdrop-blur-[2px]">
        <div className="container-content py-12 md:py-16">
          <Crumbs current={typeof title === 'string' ? title : undefined} />
          <Eyebrow>
            <Cms id={`${id}.eyebrow`} ms={eyebrowMs} />
          </Eyebrow>
          <h1 className="mt-3 text-h1 font-semibold">{title ?? <Cms id={`${id}.title`} ms={titleMs} />}</h1>
          <p className="mt-3 max-w-2xl text-body-lg text-slate">
            <Cms id={`${id}.description`} ms={descriptionMs} multiline />
          </p>
        </div>
      </section>
      <section className="container-content py-12">{children}</section>
    </>
  )
}

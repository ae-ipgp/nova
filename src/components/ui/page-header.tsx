import { Crumbs } from './crumbs'
import { Eyebrow } from './eyebrow'
import { Words } from './words'

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  crumbs = true,
}: {
  eyebrow?: string
  title: string
  description?: React.ReactNode
  actions?: React.ReactNode
  crumbs?: boolean
}) {
  return (
    <header className="page-head">
      {crumbs && <Crumbs current={title} />}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          {eyebrow && <Eyebrow className="mb-2">{eyebrow}</Eyebrow>}
          <h1 className="text-h1 font-semibold">
            <Words text={title} />
          </h1>
          {description && <p className="mt-2 max-w-2xl text-body-lg text-slate">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
      </div>
    </header>
  )
}

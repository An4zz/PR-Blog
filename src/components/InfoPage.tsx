import type { ReactNode } from 'react'
import { usePageTitle } from '../hooks/usePageTitle'

/** Shared layout for the plain-text pages (privacy, accessibility). */
export default function InfoPage({
  title,
  updated,
  children,
}: {
  title: string
  updated: string
  children: ReactNode
}) {
  usePageTitle(title)
  return (
    <div className="h-full overflow-y-auto">
      <article
        className="mx-auto w-full max-w-2xl px-4 py-6 text-slate-700
          [&_a]:text-sky-700 [&_a]:underline
          [&_h2]:mt-6 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-slate-900
          [&_p]:mt-2 [&_ul]:mt-2 [&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-1 [&_ul]:pl-5"
      >
        <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
        <p className="text-sm text-slate-500">Last updated {updated}</p>
        {children}
      </article>
    </div>
  )
}

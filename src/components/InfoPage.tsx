import type { ReactNode } from 'react'
import PageHeader from './PageHeader'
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
    <>
      <PageHeader title={title} below={<p>Last updated {updated}</p>} />
      <article
        className="mx-auto w-full max-w-2xl px-4 pb-12 pt-4 text-lg
          [&_a]:text-lagoon [&_a]:underline
          [&_h2]:mt-8 [&_h2]:font-display [&_h2]:text-2xl
          [&_p]:mt-2 [&_ul]:mt-2 [&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-1 [&_ul]:pl-5"
      >
        {children}
      </article>
    </>
  )
}

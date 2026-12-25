import type { ReactNode } from 'react'
import TileStrip from './TileStrip'

/** The guava band at the top of a page: its title, then any actions. */
export default function PageHeader({
  title,
  above,
  below,
  children,
}: {
  title: ReactNode
  /** Sits over the title, such as a link back. */
  above?: ReactNode
  /** Sits under the title, such as dates. */
  below?: ReactNode
  children?: ReactNode
}) {
  return (
    <>
      <div className="bg-guava">
        <div className="mx-auto flex w-full max-w-[77.5rem] flex-col items-start px-4 pb-6 pt-3 md:px-6 md:pb-8">
          {above}
          <div className="flex w-full flex-wrap items-end justify-between gap-x-10 gap-y-4">
            <div className="flex min-w-0 flex-col gap-3">
              <h1 className="animate-rise text-4xl md:text-[3.25rem]">{title}</h1>
              {below}
            </div>
            {children}
          </div>
        </div>
      </div>
      <TileStrip />
    </>
  )
}

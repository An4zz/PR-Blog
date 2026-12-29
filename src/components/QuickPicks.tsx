import { Link } from 'react-router-dom'
import Icon from './Icon'
import { PICKS } from '../data/picks'
import { findLabel, findPath, readSearch } from '../lib/find'

/** One tap to the closest coffee, beach and so on. */
export default function QuickPicks() {
  return (
    <nav
      aria-label="Find near me"
      className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 py-1 md:mx-0 md:flex-wrap md:overflow-visible md:px-0"
    >
      {PICKS.map((pick) => (
        <Link
          key={pick.id}
          to={findPath(pick, null)}
          className="flex h-[4.75rem] w-[5.6rem] shrink-0 flex-col items-center justify-center gap-1 rounded-xl border-2 border-ink bg-sun font-bold transition-transform hover:-translate-y-0.5 active:scale-95 md:h-12 md:w-auto md:flex-row md:gap-2 md:rounded-full md:px-4"
        >
          <Icon name={pick.icon} size={24} />
          {pick.label}
        </Link>
      ))}
    </nav>
  )
}

/** Goes under a search box, to offer what a search like "coffee in Rincón" asks for. */
export function SearchShortcut({ typed, replace }: { typed: string; replace?: boolean }) {
  const search = readSearch(typed)
  return (
    <div role="status">
      {search && (
        <Link
          to={findPath(search.pick, search.area)}
          replace={replace}
          className="mt-3 flex min-h-13 animate-pop items-center gap-3 rounded-lg border-2 border-ink bg-sun px-4 py-2.5 font-bold hover:bg-white"
        >
          <Icon name={search.pick.icon} />
          <span className="min-w-0 flex-1 underline underline-offset-4">
            {findLabel(search.pick, search.area)}
          </span>
        </Link>
      )}
    </div>
  )
}

import { Link, NavLink, useLocation, useMatch } from 'react-router-dom'
import { textButton } from './tripStyles'
import { useAuth } from '../context/AuthContext'

function navClass({ isActive }: { isActive: boolean }) {
  return `inline-flex min-h-11 items-center rounded-md px-4 font-bold ${
    isActive ? 'bg-ink text-white' : 'hover:bg-shoal'
  }`
}

/** The site name and, on bigger screens, the menu. Phones use the TabBar. */
export default function Header() {
  const { session, signOut, configured } = useAuth()
  const { pathname } = useLocation()
  // On a phone, a place or trip starts with its own photo or title instead.
  const place = useMatch('/location/:id')
  const trip = useMatch('/trips/:id')
  const ownTop = place || (trip && trip.params.id !== 'new')

  return (
    <header className={`bg-guava ${ownTop ? 'hidden md:block' : ''}`}>
      <div className="mx-auto flex w-full max-w-[77.5rem] flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 pb-2 pt-4 md:px-6 md:py-5">
        <Link
          to="/"
          className="inline-flex min-h-11 items-center font-display text-3xl leading-none md:text-[2.1rem]"
        >
          Vaya Conmigo
        </Link>

        <nav aria-label="Main" className="hidden flex-wrap items-center gap-1 md:flex">
          <NavLink to="/" end className={navClass}>
            Places
          </NavLink>
          <NavLink to="/trips" className={navClass}>
            Trips
          </NavLink>
          {session && (
            <>
              <NavLink to="/add" className={navClass}>
                Add a place
              </NavLink>
              <NavLink to="/feedback" className={navClass}>
                Feedback
              </NavLink>
              <button
                type="button"
                onClick={() => void signOut()}
                className={`px-3 hover:text-ink! ${textButton}`}
              >
                Log out
              </button>
            </>
          )}
        </nav>
        {!session && configured && (
          <Link
            to="/login"
            state={{ from: pathname }}
            className={`hover:text-ink! md:px-3 ${textButton}`}
          >
            Log in
          </Link>
        )}
      </div>
    </header>
  )
}

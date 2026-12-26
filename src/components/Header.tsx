import { Link, NavLink, useLocation, useMatch } from 'react-router-dom'
import Avatar from './Avatar'
import { textButton } from './tripStyles'
import { useAuth } from '../context/AuthContext'

function navClass({ isActive }: { isActive: boolean }) {
  return `inline-flex min-h-11 items-center rounded-md px-4 font-bold ${
    isActive ? 'bg-ink text-white' : 'hover:bg-shoal'
  }`
}

/** The site name and, on bigger screens, the menu. Phones use the TabBar. */
export default function Header() {
  const { session, viewer, displayName, configured } = useAuth()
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
          className="inline-flex min-h-11 items-center font-display text-2xl leading-none min-[360px]:text-3xl md:text-[2.1rem]"
        >
          Vente Conmigo
        </Link>

        <div className="flex items-center gap-1 lg:gap-3">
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
              </>
            )}
          </nav>
          {session && (
            <NavLink
              to="/profile"
              aria-label={`${displayName}, your profile`}
              title={`Logged in as ${displayName}`}
              className={({ isActive }) =>
                `flex min-h-11 items-center gap-2 rounded-full p-0.5 pr-3 font-bold md:pr-0.5 lg:pr-4 ${
                  isActive ? 'bg-ink text-white' : 'hover:bg-shoal'
                }`
              }
            >
              <Avatar
                userId={viewer.userId}
                name={displayName}
                className="h-11 w-11 text-lg"
              />
              {/* Phones have room for a first name, and tablets only for the picture. */}
              <span className="max-w-[4.5rem] truncate md:hidden">
                {displayName.split(' ')[0]}
              </span>
              <span className="hidden max-w-40 truncate lg:inline">{displayName}</span>
            </NavLink>
          )}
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
      </div>
    </header>
  )
}

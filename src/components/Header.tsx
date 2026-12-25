import { Link, NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

function navClass({ isActive }: { isActive: boolean }) {
  return `rounded-md px-2 py-1.5 text-sm font-medium transition-colors sm:px-3 ${
    isActive
      ? 'bg-sky-700 text-white'
      : 'text-slate-600 hover:bg-slate-100'
  }`
}

/** Left out on phones so every link fits on one row. */
function NavIcon({ children }: { children: string }) {
  return (
    <span aria-hidden className="mr-1 hidden sm:inline">
      {children}
    </span>
  )
}

export default function Header() {
  const { session, signOut, configured } = useAuth()
  const location = useLocation()

  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3">
      <Link to="/" className="flex items-center gap-2">
        <span className="text-2xl" aria-hidden>
          🌴
        </span>
        <span className="text-lg font-bold text-slate-900">
          Vaya Conmigo
        </span>
      </Link>

      <nav aria-label="Main" className="flex flex-wrap items-center gap-1">
        <NavLink to="/" end className={navClass}>
          <NavIcon>🗺️</NavIcon>Map
        </NavLink>
        <NavLink to="/list" className={navClass}>
          <NavIcon>📋</NavIcon>List
        </NavLink>
        <NavLink to="/trips" className={navClass}>
          <NavIcon>🧳</NavIcon>Trips
        </NavLink>
        {session && (
          <NavLink to="/add" className={navClass}>
            <NavIcon>➕</NavIcon>Add
          </NavLink>
        )}
        {session && (
          <NavLink to="/feedback" className={navClass}>
            <NavIcon>💬</NavIcon>Feedback
          </NavLink>
        )}

        {session ? (
          <button
            type="button"
            onClick={() => void signOut()}
            className="rounded-md border border-slate-300 px-2 py-1.5 text-sm text-slate-600 hover:bg-slate-50 sm:ml-2 sm:px-3"
          >
            Log out
          </button>
        ) : (
          configured && (
            <Link
              to="/login"
              state={{ from: location.pathname }}
              className="rounded-md border border-slate-300 px-2 py-1.5 text-sm text-slate-600 hover:bg-slate-50 sm:ml-2 sm:px-3"
            >
              Log in
            </Link>
          )
        )}
      </nav>
    </header>
  )
}

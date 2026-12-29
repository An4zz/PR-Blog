import { useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import Avatar from './Avatar'
import Icon from './Icon'
import Modal from './Modal'
import { useAuth } from '../context/AuthContext'
import type { IconName } from '../lib/icons'

const TAB =
  'flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg text-sm font-bold'

/** The phone menu, always in reach of a thumb. Bigger screens use the Header. */
export default function TabBar() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <nav
        aria-label="Main"
        className="sticky bottom-0 z-20 flex gap-1 scheme-only-light bg-ink px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 text-white md:hidden"
      >
        <Tab to="/" icon="other" also={['/location', '/find']}>
          Places
        </Tab>
        <Tab to="/trips" icon="trip">
          Trips
        </Tab>
        <Tab to="/add" icon="plus">
          Add
        </Tab>
        <button type="button" onClick={() => setOpen(true)} className={TAB}>
          <Icon name="more" />
          More
        </button>
      </nav>
      {open && <MoreMenu onClose={() => setOpen(false)} />}
    </>
  )
}

function Tab({
  to,
  icon,
  also,
  children,
}: {
  to: string
  icon: IconName
  /** Other parts of the site that belong to this tab. */
  also?: string[]
  children: ReactNode
}) {
  const { pathname } = useLocation()
  const on = also?.some((path) => pathname.startsWith(path))
  return (
    <NavLink
      to={to}
      end={to === '/'}
      className={({ isActive }) => `${TAB} ${isActive || on ? 'bg-sun text-ink' : ''}`}
    >
      <Icon name={icon} />
      {children}
    </NavLink>
  )
}

const ROW =
  'flex min-h-13 items-center border-b-2 border-mist text-left text-lg font-bold'

function MoreMenu({ onClose }: { onClose: () => void }) {
  const { session, viewer, displayName, signOut, configured } = useAuth()
  const { pathname } = useLocation()
  return (
    <Modal label="More" onClose={onClose} className="items-end bg-scrim p-0!">
      <div className="flex w-full flex-col rounded-t-2xl bg-white px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl">More</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mr-3 flex h-11 w-11 items-center justify-center"
          >
            <Icon name="close" size={20} />
          </button>
        </div>
        {session && (
          <>
            <Link to="/profile" onClick={onClose} className={`gap-3 py-2 ${ROW}`}>
              <Avatar
                userId={viewer.userId}
                name={displayName}
                className="h-10 w-10"
              />
              <span className="min-w-0">
                <span className="block truncate leading-tight">{displayName}</span>
                <span className="block text-base font-medium text-soft">
                  Your profile
                </span>
              </span>
            </Link>
            <Link to="/feedback" onClick={onClose} className={ROW}>
              Feedback people sent
            </Link>
          </>
        )}
        <Link to="/privacy" onClick={onClose} className={ROW}>
          Privacy
        </Link>
        <Link to="/accessibility" onClick={onClose} className={ROW}>
          Accessibility
        </Link>
        {session ? (
          <button
            type="button"
            onClick={() => {
              void signOut()
              onClose()
            }}
            className={ROW}
          >
            Log out
          </button>
        ) : (
          configured && (
            <Link
              to="/login"
              state={{ from: pathname }}
              onClick={onClose}
              className={ROW}
            >
              Log in
            </Link>
          )
        )}
      </div>
    </Modal>
  )
}

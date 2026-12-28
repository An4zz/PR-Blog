import { Link } from 'react-router-dom'
import FeedbackButton from './FeedbackButton'
import TileStrip from './TileStrip'

const LINK = 'inline-flex min-h-11 items-center underline underline-offset-4'

/** At the bottom of every page. */
export default function Footer() {
  return (
    <>
      <TileStrip />
      <footer className="scheme-only-light bg-ink text-white">
        <div className="mx-auto flex w-full max-w-[77.5rem] flex-wrap items-center justify-between gap-x-8 gap-y-2 px-4 py-5 md:px-6">
          <span className="font-display text-2xl">Ven Conmigo</span>
          <nav
            aria-label="Site information"
            className="flex flex-wrap items-center gap-x-6 gap-y-1"
          >
            <Link to="/privacy" className={LINK}>
              Privacy
            </Link>
            <Link to="/accessibility" className={LINK}>
              Accessibility
            </Link>
            <FeedbackButton />
          </nav>
          <p className="w-full text-sm">
            Island map drawn from data ©{' '}
            <a href="https://www.openstreetmap.org/copyright" className="underline">
              OpenStreetMap
            </a>{' '}
            contributors, Overture Maps Foundation
          </p>
        </div>
      </footer>
    </>
  )
}

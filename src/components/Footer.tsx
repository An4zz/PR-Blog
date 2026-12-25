import { Link } from 'react-router-dom'
import FeedbackButton from './FeedbackButton'

/** Slim bar on every page. The feedback button lives here rather than floating
 *  so it never covers page content or the map's required attribution. */
export default function Footer() {
  return (
    <footer className="flex items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-1.5 text-sm">
      <nav aria-label="Site information" className="flex gap-4">
        <Link to="/privacy" className="py-1 text-slate-600 hover:underline">
          Privacy
        </Link>
        <Link to="/accessibility" className="py-1 text-slate-600 hover:underline">
          Accessibility
        </Link>
      </nav>
      <FeedbackButton />
    </footer>
  )
}

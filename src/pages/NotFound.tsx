import { Link } from 'react-router-dom'
import TileStrip from '../components/TileStrip'
import { secondaryButton } from '../components/tripStyles'
import { usePageTitle } from '../hooks/usePageTitle'

export default function NotFound() {
  usePageTitle('Page not found')
  return (
    <>
      <TileStrip />
      <div className="flex flex-col items-center gap-4 px-4 py-14 text-center">
        <h1 className="text-3xl">Page not found.</h1>
        <Link to="/" className={secondaryButton}>
          All places
        </Link>
      </div>
    </>
  )
}

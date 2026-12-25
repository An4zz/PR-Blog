import { usePageTitle } from '../hooks/usePageTitle'

export default function NotFound() {
  usePageTitle('Page not found')
  return (
    <h1 className="p-8 text-center text-slate-500">Page not found.</h1>
  )
}

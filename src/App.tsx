import { useEffect, useLayoutEffect, useRef } from 'react'
import {
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigationType,
} from 'react-router-dom'
import Header from './components/Header'
import ProtectedRoute from './components/ProtectedRoute'
import Footer from './components/Footer'
import TabBar from './components/TabBar'
import Places from './pages/Places'
import Find from './pages/Find'
import AddLocation from './pages/AddLocation'
import LocationDetail from './pages/LocationDetail'
import Login from './pages/Login'
import ResetPassword from './pages/ResetPassword'
import ProfilePage from './pages/Profile'
import Trips from './pages/Trips'
import TripPage from './pages/TripPage'
import TripFormPage from './pages/TripForm'
import TripWrapUpPage from './pages/TripWrapUp'
import JoinTrip from './pages/JoinTrip'
import CleanPhotos from './pages/CleanPhotos'
import FeedbackPage from './pages/Feedback'
import Privacy from './pages/Privacy'
import Accessibility from './pages/Accessibility'
import NotFound from './pages/NotFound'

export default function App() {
  const { pathname, search } = useLocation()
  const navigationType = useNavigationType()
  const mainRef = useRef<HTMLElement>(null)
  const lastPath = useRef(pathname)

  // A new page starts at the top; going back keeps the browser's own position.
  // Runs before the pages' effects, so a trip can still scroll itself to today.
  useLayoutEffect(() => {
    if (navigationType !== 'POP') window.scrollTo(0, 0)
    // Only for a change of page, not of the filters in its address.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname])

  // On navigation, move focus to the new page so keyboard and screen reader
  // users start there instead of on the link they just left.
  useEffect(() => {
    if (lastPath.current === pathname) return
    lastPath.current = pathname
    mainRef.current?.focus({ preventScroll: true })
  }, [pathname])

  return (
    <div className="flex min-h-dvh flex-col">
      {/* A button, not an #anchor link: the router owns the URL hash. */}
      <button
        type="button"
        onClick={() => mainRef.current?.focus()}
        className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[1100] focus:rounded-md focus:bg-ink focus:px-4 focus:py-2 focus:text-white"
      >
        Skip to main content
      </button>
      <Header />
      <main ref={mainRef} tabIndex={-1} className="isolate flex-1">
        <Routes>
          <Route path="/" element={<Places />} />
          <Route path="/find" element={<Find />} />
          {/* The list used to be its own page. */}
          <Route
            path="/list"
            element={<Navigate to={{ pathname: '/', search }} replace />}
          />
          <Route path="/login" element={<Login />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/location/:id" element={<LocationDetail />} />
          <Route
            path="/add"
            element={
              <ProtectedRoute>
                <AddLocation />
              </ProtectedRoute>
            }
          />
          <Route
            path="/location/:id/edit"
            element={
              <ProtectedRoute>
                <AddLocation />
              </ProtectedRoute>
            }
          />
          <Route
            path="/feedback"
            element={
              <ProtectedRoute>
                <FeedbackPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <ProfilePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/clean-photos"
            element={
              <ProtectedRoute>
                <CleanPhotos />
              </ProtectedRoute>
            }
          />
          <Route path="/trips" element={<Trips />} />
          <Route path="/trips/:id" element={<TripPage />} />
          <Route
            path="/trips/new"
            element={
              <ProtectedRoute>
                <TripFormPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/trips/:id/edit"
            element={
              <ProtectedRoute>
                <TripFormPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/trips/:id/wrap-up"
            element={
              <ProtectedRoute>
                <TripWrapUpPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/trips/join/:code"
            element={
              <ProtectedRoute>
                <JoinTrip />
              </ProtectedRoute>
            }
          />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/accessibility" element={<Accessibility />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <Footer />
      <TabBar />
    </div>
  )
}

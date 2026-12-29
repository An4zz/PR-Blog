import { Fragment, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import AddToTrip from '../components/AddToTrip'
import CommentThread from '../components/CommentThread'
import Hours from '../components/Hours'
import Icon from '../components/Icon'
import { IslandLocator } from '../components/IslandMap'
import PhotoGallery from '../components/PhotoGallery'
import { PlacePhoto } from '../components/PlaceCard'
import PostCard from '../components/PostCard'
import PostForm from '../components/PostForm'
import Price from '../components/Price'
import QuickFacts from '../components/QuickFacts'
import Score from '../components/Score'
import StreetMap from '../components/StreetMap'
import TileStrip from '../components/TileStrip'
import WantToGoButton from '../components/WantToGoButton'
import {
  dangerButton,
  primaryButton,
  secondaryButton,
  sectionTitle,
  sunButton,
  textButton,
} from '../components/tripStyles'
import { typeLabel } from '../data/categories'
import { usePageTitle } from '../hooks/usePageTitle'
import { useLocations } from '../hooks/useLocations'
import { useTrips } from '../hooks/useTrips'
import { useAuth } from '../context/AuthContext'
import { deleteLocation } from '../data/locations'
import { canDeleteLocation, canEdit } from '../lib/permissions'
import { directionsUrl, nearby, placeKind, withTown } from '../lib/places'
import type { Post } from '../lib/types'
import { webLink } from '../lib/webLink'

export default function LocationDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { locations, loading, reload } = useLocations()
  const { session, viewer } = useAuth()

  const [addingReview, setAddingReview] = useState(false)
  const [editingPost, setEditingPost] = useState<Post | null>(null)

  const places = useMemo(() => locations.map(withTown), [locations])
  const place = places.find((l) => l.id === id)
  const { trips } = useTrips()
  const visits = trips.filter(
    (t) =>
      t.status === 'finished' && t.items.some((i) => i.done && i.location_id === id)
  )
  usePageTitle(place?.name ?? 'Place')

  if (!place) {
    return (
      <>
        <TileStrip />
        <div className="flex flex-col items-center gap-4 px-4 py-14 text-center">
          {loading ? (
            <p role="status">Loading…</p>
          ) : (
            <>
              <h1 className="text-3xl">That place could not be found.</h1>
              <Link to="/" className={secondaryButton}>
                All places
              </Link>
            </>
          )}
        </div>
      </>
    )
  }

  const { town } = place
  const website = webLink(place.website_url ?? '')
  const closest = nearby(place, places, 3)

  async function handleDeleteLocation() {
    if (!place) return
    if (!confirm(`Delete "${place.name}" and all its reviews? This cannot be undone.`))
      return
    await deleteLocation(place.id)
    await reload()
    navigate('/')
  }

  async function afterPostSaved() {
    setAddingReview(false)
    setEditingPost(null)
    await reload()
  }

  return (
    <article>
      <PhotoGallery photos={place.photos} name={place.name} layout="phone" />
      {place.photos.length > 0 && (
        <div className="md:hidden">
          <TileStrip />
        </div>
      )}
      <div className={place.photos.length > 0 ? 'md:bg-guava' : 'bg-guava'}>
        <div className="mx-auto w-full max-w-[77.5rem] px-4 pb-6 pt-4 md:px-6 md:pb-8 md:pt-2">
          <Link
            to="/"
            onClick={(e) => {
              // Back to the same filters when that's where they came from.
              if (window.history.state?.idx > 0) {
                e.preventDefault()
                navigate(-1)
              }
            }}
            className={`${textButton} hover:text-ink! ${
              // On a phone the photo has its own back button.
              place.photos.length > 0 ? 'hidden! md:inline-flex!' : ''
            }`}
          >
            <Icon name="back" size={20} />
            Back
          </Link>
          <div className="mt-1 flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
            <div className="min-w-0">
              <h1 className="animate-rise text-[2.4rem] md:text-[3.5rem]">
                {place.name}
              </h1>
              {place.nickname && (
                <p className="mt-2 break-words text-lg font-bold md:text-xl">
                  We call it “{place.nickname}”
                </p>
              )}
              <p
                className={`mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 md:text-lg md:[&_*]:text-ink ${
                  place.photos.length > 0 ? '' : '[&_*]:text-ink'
                }`}
              >
                <span>{placeKind(place)}</span>
                <Score average={place.avgRating} reviews={place.postCount} />
                <Price place={place} />
              </p>
              {place.address && <p className="mt-1 break-words">{place.address}</p>}
            </div>
            <div className="flex w-full flex-wrap gap-2.5 *:flex-1 *:whitespace-nowrap md:w-auto md:*:flex-none">
              <a
                href={directionsUrl(place)}
                target="_blank"
                rel="noopener noreferrer"
                className={primaryButton}
              >
                <Icon name="go" size={20} />
                Directions
              </a>
              <WantToGoButton place={place} />
              <AddToTrip item={{ name: place.name, location_id: place.id }} />
              {website && (
                <a
                  href={website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={secondaryButton}
                >
                  <Icon name="link" size={20} />
                  Website
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
      <div className={place.photos.length > 0 ? 'hidden md:block' : ''}>
        <TileStrip />
      </div>

      <div className="mx-auto w-full max-w-[77.5rem] px-4 pb-10 pt-1 md:px-6 md:pb-16 md:pt-8">
        <PhotoGallery photos={place.photos} name={place.name} layout="desktop" />

        <div className="flex flex-col gap-10 lg:flex-row lg:items-start lg:gap-16">
          <div className="min-w-0 flex-1">
            <Hours
              key={`hours ${place.id}`}
              place={place}
              canChange={session !== null}
              onSaved={reload}
            />
            <QuickFacts
              key={place.id}
              place={place}
              canChange={session !== null}
              onSaved={reload}
            />
            <section aria-labelledby="reviews" className="pt-5 md:pt-0">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <h2 id="reviews" className={sectionTitle}>
                  What we thought
                </h2>
                {session ? (
                  !addingReview &&
                  !editingPost && (
                    <button
                      type="button"
                      onClick={() => setAddingReview(true)}
                      className={sunButton}
                    >
                      Add your review
                    </button>
                  )
                ) : (
                  <Link
                    to="/login"
                    state={{ from: `/location/${place.id}` }}
                    className={secondaryButton}
                  >
                    Log in to review
                  </Link>
                )}
              </div>

              {addingReview && (
                <div className="mb-6 rounded-2xl bg-mist p-4 md:p-5">
                  <PostForm
                    locationId={place.id}
                    onSaved={afterPostSaved}
                    onCancel={() => setAddingReview(false)}
                  />
                </div>
              )}

              <div className="flex flex-col gap-8">
                {place.posts.map((post) =>
                  editingPost?.id === post.id ? (
                    <div key={post.id} className="rounded-2xl bg-mist p-4 md:p-5">
                      <PostForm
                        locationId={place.id}
                        existing={post}
                        onSaved={afterPostSaved}
                        onCancel={() => setEditingPost(null)}
                      />
                    </div>
                  ) : (
                    <PostCard
                      key={post.id}
                      post={post}
                      onEdit={setEditingPost}
                      onChanged={reload}
                      // With one review, the gallery already shows its photos.
                      showPhotos={place.postCount > 1}
                    />
                  )
                )}
                {place.postCount === 0 && !addingReview && (
                  <p className="text-soft">Nobody has reviewed this one yet.</p>
                )}
              </div>
            </section>

            <section className="mt-10 border-t-2 border-mist pt-8">
              <CommentThread target={{ locationId: place.id }} />
            </section>
          </div>

          <aside className="lg:w-[23.5rem] lg:shrink-0">
            <div className="-mx-4 flex flex-col gap-4 overflow-hidden bg-guava px-4 py-6 md:mx-0 md:rounded-2xl md:p-6">
              <h2 className={sectionTitle}>
                {closest.length > 0 && town
                  ? `While you’re in ${town.name}`
                  : 'Where it is'}
              </h2>
              {town && (
                <div className="mx-auto w-full max-w-sm">
                  <IslandLocator town={town} />
                </div>
              )}
              <div className="h-80 overflow-hidden rounded-2xl border-2 border-ink">
                <StreetMap
                  places={places}
                  focus={[[place.latitude, place.longitude]]}
                  town={town?.name ?? null}
                  current={place.id}
                />
              </div>
              {closest.length > 0 && (
                <ul className="flex flex-col gap-3">
                  {closest.map(({ place: other, miles }) => (
                    <li key={other.id}>
                      <Link
                        to={`/location/${other.id}`}
                        className="group flex items-center gap-3.5"
                      >
                        <PlacePhoto place={other} className="h-20 w-24" />
                        <span className="min-w-0">
                          <strong className="block break-words text-lg font-extrabold leading-tight group-hover:underline">
                            {other.name}
                          </strong>
                          <span>
                            {typeLabel(other)}, {milesAway(miles)}
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="mt-4 flex flex-col gap-3 text-soft">
              <p>
                Added by {place.author_name},{' '}
                {new Date(place.created_at).toLocaleDateString('en-US', {
                  dateStyle: 'long',
                })}
              </p>
              {visits.length > 0 && (
                <p>
                  Trips that went here:{' '}
                  {visits.map((t, i) => (
                    <Fragment key={t.id}>
                      {i > 0 && ', '}
                      <Link to={`/trips/${t.id}`} className="text-lagoon underline">
                        {t.title}
                      </Link>
                    </Fragment>
                  ))}
                </p>
              )}
              {canEdit(place, viewer) && (
                <div className="flex flex-wrap gap-2.5">
                  <Link to={`/location/${place.id}/edit`} className={secondaryButton}>
                    Edit place
                  </Link>
                  {canDeleteLocation(place, viewer) && (
                    <button
                      type="button"
                      onClick={handleDeleteLocation}
                      className={dangerButton}
                    >
                      Delete place
                    </button>
                  )}
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>
    </article>
  )
}

function milesAway(miles: number): string {
  if (miles < 0.1) return 'next door'
  const rounded = miles.toFixed(1)
  return `${rounded} ${rounded === '1.0' ? 'mile' : 'miles'} away`
}

import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import ErrorNote from '../components/ErrorNote'
import Icon from '../components/Icon'
import PageHeader from '../components/PageHeader'
import PhotosUpload from '../components/PhotosUpload'
import { PriceInput } from '../components/Price'
import RatingStars from '../components/RatingStars'
import TileStrip from '../components/TileStrip'
import TripItemPicker from '../components/TripItemPicker'
import {
  card,
  field,
  primaryButton,
  secondaryButton,
  sectionTitle,
  textButton,
} from '../components/tripStyles'
import { useAuth } from '../context/AuthContext'
import { insertPost, linkPostToTrip, uploadPhotos } from '../data/posts'
import { ensureLocation, updateItem, updateTrip } from '../data/trips'
import { useAction } from '../hooks/useAction'
import { useLocations } from '../hooks/useLocations'
import { usePageTitle } from '../hooks/usePageTitle'
import { useTrips } from '../hooks/useTrips'
import { findDuplicates } from '../lib/geo'
import {
  dayDate,
  isMember,
  isOrganizer,
  isPlace,
  itemIcon,
  itemReviews,
  locationOf,
} from '../lib/trips'
import type { TripItem, TripWithDetails } from '../lib/types'
import { MAX } from '../lib/limits'

/** A review being written, before it's posted. */
interface Draft {
  rating: number
  price: number | null
  notes: string
  files: File[]
}

/** Drafts by account and trip, so that leaving to add a new place doesn't lose them. */
const keptDrafts = new Map<string, Record<string, Draft>>()

export default function TripWrapUpPage() {
  usePageTitle('Wrap up a trip')
  const { id } = useParams()
  const { trips, loading } = useTrips()
  const { viewer } = useAuth()
  const trip = trips.find((t) => t.id === id)

  if (!trip || !isMember(trip, viewer)) {
    return (
      <>
        <TileStrip />
        <p role="status" className="px-4 py-14 text-center">
          {loading ? 'Loading…' : 'Only the people on a trip can wrap it up.'}
        </p>
      </>
    )
  }
  return <WrapUp trip={trip} />
}

/** Tick what happened and rate it. Ratings become reviews on the blog. */
function WrapUp({ trip }: { trip: TripWithDetails }) {
  const navigate = useNavigate()
  const { viewer, displayName } = useAuth()
  const draftsKey = `${viewer.userId} ${trip.id}`
  const { reload: reloadTrips } = useTrips()
  const { reload: reloadLocations } = useLocations()
  const { busy, error, run } = useAction()
  const [drafts, setDrafts] = useState<Record<string, Draft>>(
    () => keptDrafts.get(draftsKey) ?? {}
  )
  useEffect(() => {
    keptDrafts.set(draftsKey, drafts)
  }, [draftsKey, drafts])
  const [posted, setPosted] = useState(0)
  const [adding, setAdding] = useState(false)

  const finished = trip.status === 'finished'
  const organizer = isOrganizer(trip, viewer)
  // Drafts for things since unticked don't count.
  const ready = trip.items.filter((i) => i.done && drafts[i.id])
  const done = trip.items.filter((i) => i.done).length

  const groups = [
    ...trip.days.map((day, i) => ({
      key: day.id,
      title: [`Day ${i + 1}`, dayDate(trip, i), day.title].filter(Boolean).join(', '),
      items: trip.items.filter((x) => x.day_id === day.id),
    })),
    {
      key: 'ideas',
      title: 'Ideas without a day',
      items: trip.items.filter((x) => x.day_id === null),
    },
  ].filter((g) => g.items.length > 0)

  /** Post each drafted review, clearing drafts as they go so a retry after an
   *  error doesn't post the same review twice. */
  async function postDrafts() {
    let count = 0
    try {
      for (const item of ready) {
        const draft = drafts[item.id]
        // Photos first, so a storage error can't leave a review without them.
        const photo_urls = await uploadPhotos(draft.files)
        const location_id = await ensureLocation(item, displayName)
        await insertPost({
          location_id,
          rating: draft.rating,
          // Left out when there is none, so saving works before the column exists.
          ...(draft.price && { price: draft.price }),
          notes: draft.notes.trim() || null,
          photo_urls,
          author_name: displayName,
          trip_item_id: item.id,
        })
        count++
        setDrafts((all) => {
          const rest = { ...all }
          delete rest[item.id]
          return rest
        })
      }
    } finally {
      if (count > 0) setPosted((n) => n + count)
      await Promise.all([reloadLocations(), reloadTrips()])
    }
  }

  async function finish() {
    if (
      !confirm(
        'Finish this trip? Its page, including names, dates and notes, becomes public for anyone who visits the site. You can make it private again later.'
      )
    )
      return
    const ok = await run(async () => {
      await postDrafts()
      await updateTrip(trip.id, { status: 'finished' })
      await reloadTrips()
    })
    if (ok) navigate(`/trips/${trip.id}`)
  }

  return (
    <>
      <PageHeader
        title={`How was ${trip.title}?`}
        above={
          <Link to={`/trips/${trip.id}`} className={`${textButton} hover:text-ink!`}>
            <Icon name="back" size={20} />
            {finished ? 'Back to the trip' : 'Back to the plan'}
          </Link>
        }
        below={
          <p>Tick what you did and tap the stars. Everyone rates for themselves.</p>
        }
      />
      <div className="mx-auto flex w-full max-w-[77.5rem] flex-col gap-5 px-4 pb-10 pt-6 md:px-6 md:pb-16 md:pt-9">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
          <div className="flex min-w-0 flex-1 flex-col gap-5">
            {groups.map((group) => (
              <section key={group.key} className="flex flex-col gap-2">
                <h2 className="text-xl font-extrabold leading-tight">{group.title}</h2>
                <ul className="grid grid-cols-1 items-start gap-3 md:grid-cols-2">
                  {group.items.map((item) => (
                    <WrapUpItem
                      key={item.id}
                      item={item}
                      trip={trip}
                      busy={busy}
                      draft={drafts[item.id]}
                      onDraft={(draft) => {
                        setPosted(0)
                        setDrafts((all) => ({ ...all, [item.id]: draft }))
                      }}
                      run={run}
                    />
                  ))}
                </ul>
              </section>
            ))}
            {groups.length === 0 && (
              <p className="text-slate-700">
                Nothing here yet. Add what you did, then rate it.
              </p>
            )}
            <button
              type="button"
              onClick={() => setAdding(true)}
              className={`self-start ${secondaryButton}`}
            >
              Add something else you did
            </button>
          </div>

          <section
            aria-labelledby="summary"
            className={`flex flex-col gap-3 p-4 lg:sticky lg:top-4 lg:w-80 lg:shrink-0 ${card}`}
          >
            <h2 id="summary" className={sectionTitle}>
              Your wrap-up
            </h2>
            <dl className="grid grid-cols-[1fr_auto] gap-y-2">
              <dt>Done</dt>
              <dd className="font-bold">{done}</dd>
              <dt>Ready to post</dt>
              <dd className="font-bold">{ready.length}</dd>
              <dt>Saved for next time</dt>
              <dd className="font-bold">{trip.items.length - done}</dd>
            </dl>
            <ErrorNote message={error} />
            <button
              type="button"
              disabled={busy || ready.length === 0}
              onClick={() => run(postDrafts)}
              className={primaryButton}
            >
              {busy
                ? 'Saving…'
                : ready.length === 0
                  ? 'Rate something to post it'
                  : `Post ${ready.length} ${ready.length === 1 ? 'review' : 'reviews'}`}
            </button>
            <p role="status" className="text-sm text-slate-700">
              {posted > 0
                ? `Posted ${posted} ${posted === 1 ? 'review' : 'reviews'} to the blog.`
                : 'Reviews are public. You can come back and rate the rest later.'}
            </p>
            {!finished &&
              (organizer ? (
                <div className="flex flex-col gap-2 border-t-2 border-mist pt-3">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={finish}
                    className={secondaryButton}
                  >
                    Finish trip
                  </button>
                  <p className="text-sm text-slate-600">
                    Moves it to the trip log, where anyone can see it. People on the
                    trip can still add ratings.
                  </p>
                </div>
              ) : (
                <p className="border-t-2 border-mist pt-3 text-sm text-slate-600">
                  The organizer can move this trip to the log when everyone is done.
                </p>
              ))}
          </section>
        </div>

        {adding && (
          <TripItemPicker
            trip={trip}
            dayId={null}
            title="Add something you did"
            done
            onClose={() => setAdding(false)}
          />
        )}
      </div>
    </>
  )
}

function WrapUpItem({
  item,
  trip,
  busy,
  draft,
  onDraft,
  run,
}: {
  item: TripItem
  trip: TripWithDetails
  busy: boolean
  draft: Draft | undefined
  onDraft: (draft: Draft) => void
  run: (action: () => Promise<unknown>) => Promise<boolean>
}) {
  const { locations, reload: reloadLocations } = useLocations()
  const { reload: reloadTrips } = useTrips()
  const { viewer } = useAuth()
  const [showMore, setShowMore] = useState(false)

  const place = locationOf(item, locations)
  const reviews = itemReviews(item, locations)
  const mine = reviews.find((r) => r.user_id === viewer.userId)
  const others = reviews.filter((r) => r !== mine)
  // A review I already wrote for this place, outside of any trip.
  const earlier = place?.posts.find(
    (p) => p.user_id === viewer.userId && p.trip_item_id === null
  )
  const duplicates =
    !place && item.latitude !== null && item.longitude !== null
      ? findDuplicates(locations, [item.name], {
          lat: item.latitude,
          lng: item.longitude,
        })
      : []

  function save(change: () => Promise<unknown>) {
    void run(async () => {
      await change()
      await Promise.all([reloadTrips(), reloadLocations()])
    })
  }

  return (
    <li data-photo-drop className={`flex flex-col gap-1 py-2 pl-2 pr-4 ${card}`}>
      <label className="flex min-h-11 cursor-pointer items-center gap-2">
        <span className="flex w-9 shrink-0 justify-center">
          <input
            type="checkbox"
            checked={item.done}
            disabled={busy}
            onChange={(e) =>
              save(() => updateItem(item.id, { done: e.target.checked }))
            }
            className="h-5 w-5 accent-ink"
          />
        </span>
        <Icon name={itemIcon(item, locations)} size={20} />
        <span className="min-w-0 break-words text-lg font-extrabold leading-tight">
          {item.name}
        </span>
      </label>

      <div className="flex flex-col items-start gap-2 pb-1 pl-11 text-sm text-slate-600">
        {!item.done ? (
          <p>Not ticked. It’s saved as an idea for next time.</p>
        ) : !isPlace(item) ? (
          <p>A note, so there’s nothing to rate.</p>
        ) : mine ? (
          <p>
            You gave it ★ {mine.rating}.{' '}
            <Link
              to={`/location/${mine.location_id}`}
              className="text-sky-700 underline"
            >
              Edit your review
            </Link>
          </p>
        ) : (
          <>
            <RatingStars
              size="lg"
              value={draft?.rating ?? 0}
              label={`Rate ${item.name}`}
              onChange={(rating) =>
                onDraft({ price: null, notes: '', files: [], ...draft, rating })
              }
            />
            {draft && (
              <PriceInput
                value={draft.price}
                label={`Price of ${item.name}`}
                onChange={(price) => onDraft({ ...draft, price })}
              />
            )}
            {draft && !showMore && (
              <button
                type="button"
                onClick={() => setShowMore(true)}
                className={secondaryButton}
              >
                Add a note or photos
              </button>
            )}
            {draft && showMore && (
              <div className="flex w-full flex-col gap-2">
                <textarea
                  rows={3}
                  aria-label={`Notes on ${item.name}`}
                  placeholder="Best time to go, what to order, parking tips…"
                  value={draft.notes}
                  maxLength={MAX.text}
                  onChange={(e) => onDraft({ ...draft, notes: e.target.value })}
                  className={field}
                />
                <PhotosUpload
                  files={draft.files}
                  onFilesChange={(files) => onDraft({ ...draft, files })}
                />
              </div>
            )}
            {!draft && earlier && (
              <button
                type="button"
                disabled={busy}
                onClick={() => save(() => linkPostToTrip(earlier.id, item.id))}
                className={secondaryButton}
              >
                Use my review from {new Date(earlier.created_at).toLocaleDateString()}
              </button>
            )}
            {!place && <p>New place. It joins the blog when you post your rating.</p>}
            {duplicates.map((d) => (
              <button
                key={d.id}
                type="button"
                disabled={busy}
                onClick={() => save(() => updateItem(item.id, { location_id: d.id }))}
                className={secondaryButton}
              >
                Same as {d.name}, already on the blog
              </button>
            ))}
          </>
        )}
        {item.done && item.day_id === null && (
          <select
            aria-label={`Which day was ${item.name}?`}
            value=""
            disabled={busy}
            onChange={(e) =>
              save(() => updateItem(item.id, { day_id: e.target.value }))
            }
            className="min-h-11 w-full rounded-md border-2 border-ink bg-white px-2"
          >
            <option value="">Which day was it?</option>
            {trip.days.map((d, i) => (
              <option key={d.id} value={d.id}>
                {[`Day ${i + 1}`, dayDate(trip, i), d.title].filter(Boolean).join(', ')}
              </option>
            ))}
          </select>
        )}
        {item.done && others.length > 0 && (
          <p>{others.map((r) => `${r.author_name} gave it ${r.rating}`).join(', ')}.</p>
        )}
      </div>
    </li>
  )
}

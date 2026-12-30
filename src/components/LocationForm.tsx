import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import FactsPicker from './FactsPicker'
import HoursFinder, { type HoursSearch } from './HoursFinder'
import HoursPicker from './HoursPicker'
import GoogleLinkFill from './GoogleLinkFill'
import Icon from './Icon'
import LocationPicker from './LocationPicker'
import PageHeader from './PageHeader'
import PlaceNameField from './PlaceNameField'
import PhotosUpload from './PhotosUpload'
import { PriceInput } from './Price'
import RatingStars from './RatingStars'
import TypePicker from './TypePicker'
import { field, primaryButton, secondaryButton, sectionTitle } from './tripStyles'
import { typeLabel, typesOf } from '../data/categories'
import { deleteLocation, insertLocation, updateLocation } from '../data/locations'
import { lookUpContact, type GooglePlace } from '../data/googlePlace'
import type { IslandPlace } from '../data/islandPlaces'
import { insertPost, uploadPhotos } from '../data/posts'
import { addItem, addReservedItem, deleteItem } from '../data/trips'
import { useLocations } from '../hooks/useLocations'
import { useSavedPlaces } from '../hooks/useSavedPlaces'
import { useTrips } from '../hooks/useTrips'
import { useAuth } from '../context/AuthContext'
import { findDuplicates } from '../lib/geo'
import { hoursProblem, islandToday, readHours } from '../lib/hours'
import { friendlyError } from '../lib/errors'
import { mapsLink } from '../lib/mapsLink'
import { plain } from '../lib/names'
import { dayLabel } from '../lib/trips'
import type { CategoryId, FactId, Location, NewLocation, PlaceHours, TripSpot } from '../lib/types'
import { MAX } from '../lib/limits'
import { findUrl } from '../lib/googleLink'
import { webLink } from '../lib/webLink'

/** Whether a saved Google Maps link was made from the pin or address. */
function isAutomatic(link: string, place: Location): boolean {
  return link === mapsLink(place) || link === mapsLink({ ...place, address: null })
}

const sameTimes = (a: PlaceHours | null, b: PlaceHours | null) =>
  JSON.stringify(a?.times) === JSON.stringify(b?.times)

export default function LocationForm({
  existing,
  startingName = '',
  startingPlace,
  spot,
}: {
  existing?: Location
  /** What to call a new place to begin with, such as what was searched for. */
  startingName?: string
  /** The one it is from the island list, to fill in what's known about it. */
  startingPlace?: IslandPlace
  /** Where to put a new place on the trip it's being added from. */
  spot?: TripSpot
}) {
  const navigate = useNavigate()
  const { locations, reload } = useLocations()
  const { displayName } = useAuth()
  const { ready: canSave, setSaved } = useSavedPlaces()
  const { trips, reload: reloadTrips } = useTrips()
  const trip = spot && trips.find((t) => t.id === spot.trip_id)
  const isEdit = Boolean(existing)

  const [name, setName] = useState(existing?.name ?? startingName)
  const [nickname, setNickname] = useState(existing?.nickname ?? '')
  const [types, setTypes] = useState<CategoryId[]>(
    existing ? typesOf(existing) : startingPlace ? [startingPlace.category] : []
  )
  const [facts, setFacts] = useState<FactId[]>(
    existing?.facts ??
      (startingPlace?.knownFor && startingPlace.knownFor !== 'fast food'
        ? [startingPlace.knownFor]
        : [])
  )
  const [hours, setHours] = useState<PlaceHours | null>(() => readHours(existing?.hours))
  const [phone, setPhone] = useState(existing?.phone ?? startingPlace?.phone ?? '')
  // Without the columns there is nowhere to save these to yet.
  const canSaveHours = (existing ? [existing] : locations).some((l) => l.hours !== undefined)
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
    existing
      ? { lat: existing.latitude, lng: existing.longitude }
      : startingPlace
        ? { lat: startingPlace.lat, lng: startingPlace.lng }
        : null
  )
  const [website, setWebsite] = useState(existing?.website_url ?? startingPlace?.website ?? '')
  const [gmaps, setGmaps] = useState(() =>
    // An automatic link is made again on save, so that it follows the pin.
    existing?.gmaps_url && !isAutomatic(existing.gmaps_url, existing)
      ? existing.gmaps_url
      : ''
  )
  const [address, setAddress] = useState(existing?.address ?? startingPlace?.address ?? '')
  const [showLink, setShowLink] = useState(false)
  // What the last Google link filled in.
  const filledName = useRef('')
  const filledType = useRef<CategoryId | null>(null)
  const filledWebsite = useRef('')
  const filledPhone = useRef(startingPlace?.phone ?? '')
  /** Hours from OpenStreetMap, which can be out of date. */
  const [foundHours, setFoundHours] = useState<PlaceHours | null>(null)
  const [hoursChecked, setHoursChecked] = useState(false)
  const [hoursSearch, setHoursSearch] = useState<HoursSearch>(null)
  const latestHoursSearch = useRef(0)
  const stillFound = foundHours !== null && sameTimes(hours, foundHours)

  // First review (create mode only).
  const [been, setBeen] = useState(!spot || spot.done)
  const [rating, setRating] = useState(5)
  const [price, setPrice] = useState<number | null>(null)
  const [notes, setNotes] = useState('')
  const [files, setFiles] = useState<File[]>([])

  const [busy, setBusy] = useState(false)
  const [finding, setFinding] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Duplicate suggestions: existing locations that are nearby or name-match.
  const duplicates = useMemo(
    () => (isEdit ? [] : findDuplicates(locations, [name, nickname], coords)),
    [isEdit, locations, coords, name, nickname]
  )

  /** Fills in hours and a phone number, but never over ones that were typed in. */
  function fillContact(found: Pick<GooglePlace, 'hours' | 'phone'>) {
    // Clear the last place's, unless they've been changed since.
    setHours((now) => (!now || sameTimes(now, foundHours) ? found.hours : now))
    setFoundHours(found.hours)
    setHoursChecked(false)
    // Read now: by the time React runs the update below, it has the new one.
    const last = filledPhone.current
    setPhone((now) => (!now.trim() || now === last ? (found.phone ?? '') : now))
    filledPhone.current = found.phone ?? ''
  }

  async function findHours(called: string, at: { lat: number; lng: number }, listed = '') {
    const search = ++latestHoursSearch.current
    setHoursSearch('looking')
    try {
      const found = await lookUpContact(called, at)
      if (search !== latestHoursSearch.current) return
      fillContact({ hours: found.hours, phone: listed || found.phone })
      setHoursSearch(found.hours ? 'found' : 'none')
    } catch {
      if (search === latestHoursSearch.current) setHoursSearch('failed')
    }
  }

  // A place from the Find page arrives picked already.
  useEffect(() => {
    if (!startingPlace) return
    const { name, lat, lng, phone } = startingPlace
    // Waits a moment, so that a page that's opened and closed doesn't ask twice.
    const timer = setTimeout(() => void findHours(name, { lat, lng }, phone ?? ''))
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function fillFrom(place: GooglePlace, isPicked = false) {
    if (canSaveHours) {
      latestHoursSearch.current++
      setHoursSearch(null)
      if (!isEdit || place.hours || place.phone) fillContact(place)
      if (isPicked && place.name && place.coords)
        void findHours(place.name, place.coords, place.phone ?? '')
      else if (place.hours) setHoursSearch('found')
    }
    if (isPicked) filledName.current = place.name ?? ''
    else if (place.name) {
      // A name typed before pasting is the family's own, so keep it as well.
      const typed = name.trim()
      // A search for part of the real name isn't a name of their own.
      const isSearch = name === startingName && plain(place.name).includes(plain(typed))
      const isOwn =
        typed &&
        !isSearch &&
        name !== filledName.current &&
        plain(typed) !== plain(place.name)
      if (isOwn && !nickname.trim()) setNickname(typed)
      // With both names typed in already, leave them alone.
      if (!isOwn || !nickname.trim()) {
        setName(place.name)
        filledName.current = place.name
      }
    }
    // Swap the last link's type for this one's, but keep any that were picked.
    const picked = types.filter((t) => t !== filledType.current)
    const found = place.category && !picked.includes(place.category) ? place.category : null
    setTypes(found ? [...picked, found] : picked)
    filledType.current = found
    // When editing, don't lose a pin or address that the link doesn't have.
    if (place.coords || !isEdit) setCoords(place.coords)
    if (place.address || !isEdit) setAddress(place.address ?? '')
    setGmaps(place.url)
    // Clear the last link's website, but keep one that was typed in.
    if (place.website || website === filledWebsite.current) {
      setWebsite(place.website ?? '')
    }
    filledWebsite.current = place.website ?? ''
  }

  /** Returns the id of the new thing on the trip. */
  function putOnTrip(
    { trip_id, reservation, ...where }: TripSpot,
    place: Location
  ): Promise<string> {
    const item = { ...where, name: place.name, location_id: place.id }
    return reservation
      ? addReservedItem(trip_id, item, reservation, displayName)
      : addItem(trip_id, item, displayName)
  }

  /** It was on the blog after all, so put that one on the trip. */
  async function pickExisting(to: TripSpot, place: Location) {
    setError(null)
    setBusy(true)
    try {
      await putOnTrip(to, place)
      await reloadTrips()
      navigate(-1)
    } catch (err) {
      setError(friendlyError(err))
      setBusy(false)
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!name.trim()) return setError('Please enter a name.')
    if (types.length === 0) return setError('Please pick at least one type.')
    if (!coords) return setError('Please set the location on the map.')
    const websiteLink = webLink(website)
    if (website.trim() && !websiteLink) {
      return setError('That website doesn’t look like a web link. Copy it again, or leave it empty.')
    }
    // Sharing from Google can put the place's name around the link.
    const gmapsLink = webLink(findUrl(gmaps) ?? gmaps)
    if (gmaps.trim() && !gmapsLink) {
      return setError('That Google Maps link doesn’t look like a web link. Copy it again, or leave it empty.')
    }
    const problem = hoursProblem(hours?.times ?? [])
    if (problem) return setError(problem)
    const openHours = readHours(hours && { ...hours, note: hours.note?.trim() || null })
    const sameHours =
      JSON.stringify(openHours) === JSON.stringify(readHours(existing?.hours))

    setBusy(true)
    try {
      const payload: NewLocation = {
        name: name.trim(),
        category: types[0],
        latitude: coords.lat,
        longitude: coords.lng,
        website_url: websiteLink,
        // Left out when there is none, so saving works before the columns exist.
        ...((nickname.trim() || existing?.nickname) && {
          nickname: nickname.trim() || null,
        }),
        ...((types.length > 1 || existing?.other_types) && {
          other_types: types.slice(1),
        }),
        ...((facts.length > 0 || existing?.facts) && { facts }),
        ...(canSaveHours && {
          // Left alone, they were last checked when they were before.
          hours:
            openHours && (hoursChecked || (!sameHours && !stillFound))
              ? { ...openHours, checked: islandToday() }
              : openHours,
          phone: phone.trim() || null,
        }),
        ...((address.trim() || existing?.address) && {
          address: address.trim() || null,
        }),
        gmaps_url:
          gmapsLink ??
          mapsLink({
            latitude: coords.lat,
            longitude: coords.lng,
            address: address.trim(),
          }),
        author_name: existing?.author_name ?? displayName,
      }

      if (isEdit && existing) {
        await updateLocation(existing.id, payload)
        await reload()
        navigate(`/location/${existing.id}`)
        return
      }

      // Upload photos FIRST so a storage error can't leave an orphan location
      // with no review.
      const photo_urls = been && files.length ? await uploadPhotos(files) : []
      const location = await insertLocation(payload)
      let itemId: string | null = null
      try {
        if (spot) itemId = await putOnTrip(spot, location)
        if (been) {
          await insertPost({
            location_id: location.id,
            rating,
            // Left out when there is none, so saving works before the column exists.
            ...(price && { price }),
            notes: notes.trim() || null,
            photo_urls,
            author_name: displayName,
            // On a trip still being planned, it's about an earlier visit.
            ...(spot?.done && itemId && { trip_item_id: itemId }),
          })
        } else if (!spot) await setSaved(location.id, true)
      } catch (err) {
        // Don't leave them behind, or trying again adds a second one.
        if (itemId) await deleteItem(itemId)
        await deleteLocation(location.id)
        throw err
      }
      await Promise.all([reload(), spot && reloadTrips()])
      if (spot) navigate(-1)
      else navigate(`/location/${location.id}`)
    } catch (err) {
      setError(friendlyError(err))
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader
        title={isEdit ? 'Edit place' : 'Add a place'}
        below={
          spot && (
            <p>
              It goes on the site and on{' '}
              <strong>
                {[trip?.title ?? 'your trip', trip && dayLabel(trip, spot.day_id)]
                  .filter(Boolean)
                  .join(', ')}
              </strong>
              .
            </p>
          )
        }
      />
      <form
        onSubmit={handleSubmit}
        className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 pb-12 pt-6"
      >
        {isEdit ? (
          <label className="flex flex-col gap-1">
            <span className="text-sm font-medium text-slate-700">Name *</span>
            <input
              value={name}
              maxLength={MAX.name}
              onChange={(e) => setName(e.target.value)}
              className={field}
            />
          </label>
        ) : (
          <PlaceNameField
            value={name}
            onChange={setName}
            startOpen={startingName !== '' && !startingPlace}
            onSiteHint={
              spot ? 'On the site already: put it on your trip' : 'On the site already: open it'
            }
            onPickExisting={(place) => {
              if (busy) return
              if (spot) void pickExisting(spot, place)
              else navigate(`/location/${place.id}`)
            }}
            onFill={(place) => fillFrom(place, true)}
            onPasteLink={() => setShowLink(true)}
          />
        )}
        <GoogleLinkFill
          open={showLink}
          onToggle={() => setShowLink((shown) => !shown)}
          knownAs={name}
          onFill={fillFrom}
        />

        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-slate-700">What we call it</span>
          <input
            value={nickname}
            maxLength={MAX.name}
            onChange={(e) => setNickname(e.target.value)}
            placeholder="Optional, e.g. The chicken place"
            className={field}
          />
        </label>

        {/* Duplicate suggestions */}
        {duplicates.length > 0 && (
          <div className="rounded-xl bg-sun p-4">
            <p className="font-bold">
              {spot
                ? 'Is it one of these existing places? Tap it to put it on your trip instead of creating a duplicate:'
                : 'Is it one of these existing places? Add your review there instead of creating a duplicate:'}
            </p>
            <ul className="mt-2 flex flex-col gap-1">
              {duplicates.map((l) => {
                const place = (
                  <>
                    <Icon name={l.category} size={20} />
                    {l.name}
                    {l.nickname && `, “${l.nickname}”`} ({typeLabel(l)})
                  </>
                )
                const look =
                  'inline-flex min-h-11 items-center gap-2 text-left font-bold underline'
                return (
                  <li key={l.id}>
                    {spot ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => pickExisting(spot, l)}
                        className={look}
                      >
                        {place}
                      </button>
                    ) : (
                      <Link to={`/location/${l.id}`} className={look}>
                        {place}
                      </Link>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        )}

        <TypePicker value={types} onChange={setTypes} />
        <FactsPicker types={types} part="meals" value={facts} onChange={setFacts} />

        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium text-slate-700">Location *</span>
          <LocationPicker
            value={coords}
            onChange={setCoords}
            onAddress={setAddress}
            onFinding={setFinding}
          />
        </div>

        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-slate-700">Address</span>
          <input
            value={address}
            maxLength={MAX.address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Filled in from the search, or type your own"
            className={field}
          />
        </label>

        <div className="flex flex-wrap gap-5">
          <label className="flex flex-1 flex-col gap-1">
            <span className="text-sm font-medium text-slate-700">Website</span>
            <input
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://…"
              className={field}
            />
          </label>
          <label className="flex flex-1 flex-col gap-1">
            <span className="text-sm font-medium text-slate-700">Google Maps link</span>
            <input
              value={gmaps}
              onChange={(e) => setGmaps(e.target.value)}
              placeholder="Auto-filled from the pin if blank"
              className={field}
            />
          </label>
        </div>

        {canSaveHours && (
          <div className="flex flex-col gap-3">
            <h2 className={sectionTitle}>Hours and phone</h2>
            <HoursFinder
              search={hoursSearch}
              unchecked={stillFound}
              checked={hoursChecked}
              onChecked={setHoursChecked}
              name={name.trim()}
              address={address.trim()}
              onFind={
                hours === null && name.trim() && coords
                  ? () => void findHours(name.trim(), coords, phone.trim())
                  : null
              }
            />
            <HoursPicker
              hours={hours}
              onHours={setHours}
              phone={phone}
              onPhone={setPhone}
            />
          </div>
        )}

        <div className="flex flex-col gap-3">
          <h2 className={sectionTitle}>Good to know</h2>
          <p>Optional. Pick what you know and leave the rest blank.</p>
          <FactsPicker types={types} part="rest" value={facts} onChange={setFacts} />
        </div>

        {/* First review (create mode only) */}
        {!isEdit && (spot || canSave) && (
          <fieldset>
            <legend className="mb-1 text-sm font-medium text-slate-700">
              Have you been?
            </legend>
            <div className="flex flex-wrap gap-2">
              {[
                { value: true, label: 'Yes, I’ll review it' },
                { value: false, label: spot ? 'Not yet' : 'Not yet, I want to go' },
              ].map(({ value, label }) => (
                <label
                  key={label}
                  className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border-2 border-ink bg-white px-4 font-bold has-checked:bg-sun has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ink"
                >
                  <input
                    type="radio"
                    name="been"
                    checked={been === value}
                    onChange={() => setBeen(value)}
                    className="h-4 w-4 accent-ink"
                  />
                  {label}
                </label>
              ))}
            </div>
            {!been && (
              <p className="mt-2 text-slate-600">
                {spot
                  ? 'Everyone can see the place, but only people on the trip can see the plan.'
                  : 'Everyone can see the place, but only you can see it’s on your list.'}
              </p>
            )}
          </fieldset>
        )}
        {!isEdit && been && (
          <div className="flex flex-col gap-4 rounded-2xl bg-mist p-4 md:p-5">
            <h2 className={sectionTitle}>Your review</h2>
            <div className="flex flex-col gap-1">
              <span className="text-sm font-medium text-slate-700">Rating</span>
              <RatingStars value={rating} onChange={setRating} size="lg" />
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-sm font-medium text-slate-700">Price</span>
              <PriceInput value={price} onChange={setPrice} />
            </div>
            <label className="flex flex-col gap-1">
              <span className="text-sm font-medium text-slate-700">
                Notes &amp; tips
              </span>
              <textarea
                value={notes}
                maxLength={MAX.text}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                placeholder="What did you love or hate? Local tips…"
                className={field}
              />
            </label>
            <div className="flex flex-col gap-1">
              <span className="text-sm font-medium text-slate-700">Photos</span>
              <PhotosUpload files={files} onFilesChange={setFiles} />
            </div>
          </div>
        )}

        {error && (
          <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <div className="flex gap-3">
          <button type="submit" disabled={busy || finding} className={primaryButton}>
            {busy
              ? 'Saving…'
              : finding
                ? 'Finding address…'
                : isEdit
                  ? 'Save changes'
                  : 'Add place'}
          </button>
          <button
            type="button"
            onClick={() => navigate(-1)}
            className={secondaryButton}
          >
            Cancel
          </button>
        </div>
      </form>
    </>
  )
}

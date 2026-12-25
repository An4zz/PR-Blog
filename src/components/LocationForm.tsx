import { useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import GoogleLinkFill from './GoogleLinkFill'
import Icon from './Icon'
import LocationPicker from './LocationPicker'
import PageHeader from './PageHeader'
import PhotosUpload from './PhotosUpload'
import RatingStars from './RatingStars'
import { field, primaryButton, secondaryButton, sectionTitle } from './tripStyles'
import { CATEGORIES, getCategory } from '../data/categories'
import { insertLocation, updateLocation } from '../data/locations'
import type { GooglePlace } from '../data/googlePlace'
import { insertPost, uploadPhotos } from '../data/posts'
import { useLocations } from '../hooks/useLocations'
import { useAuth } from '../context/AuthContext'
import { findDuplicates } from '../lib/geo'
import { friendlyError } from '../lib/errors'
import { mapsLink } from '../lib/mapsLink'
import { plain } from '../lib/names'
import type { CategoryId, Location, NewLocation } from '../lib/types'

/** Whether a saved Google Maps link was made from the pin or address. */
function isAutomatic(link: string, place: Location): boolean {
  return link === mapsLink(place) || link === mapsLink({ ...place, address: null })
}

export default function LocationForm({ existing }: { existing?: Location }) {
  const navigate = useNavigate()
  const { locations, reload } = useLocations()
  const { user } = useAuth()
  const isEdit = Boolean(existing)

  const [name, setName] = useState(existing?.name ?? '')
  const [nickname, setNickname] = useState(existing?.nickname ?? '')
  const [category, setCategory] = useState<CategoryId>(existing?.category ?? 'beach')
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
    existing ? { lat: existing.latitude, lng: existing.longitude } : null
  )
  const [website, setWebsite] = useState(existing?.website_url ?? '')
  const [gmaps, setGmaps] = useState(() =>
    // An automatic link is made again on save, so that it follows the pin.
    existing?.gmaps_url && !isAutomatic(existing.gmaps_url, existing)
      ? existing.gmaps_url
      : ''
  )
  const [authorName, setAuthorName] = useState(
    existing?.author_name ??
      (user?.user_metadata?.name as string | undefined) ??
      user?.email?.split('@')[0] ??
      ''
  )

  const [address, setAddress] = useState(existing?.address ?? '')
  // What the last Google link filled in.
  const filledName = useRef('')
  const filledWebsite = useRef('')

  // First review (create mode only).
  const [rating, setRating] = useState(5)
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

  function fillFromGoogle(place: GooglePlace) {
    if (place.name) {
      // A name typed before pasting is the family's own, so keep it as well.
      const typed = name.trim()
      const isOwn = typed && name !== filledName.current && plain(typed) !== plain(place.name)
      if (isOwn && !nickname.trim()) setNickname(typed)
      // With both names typed in already, leave them alone.
      if (!isOwn || !nickname.trim()) {
        setName(place.name)
        filledName.current = place.name
      }
    }
    if (place.category) setCategory(place.category)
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

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!name.trim()) return setError('Please enter a name.')
    if (!coords) return setError('Please set the location on the map.')
    if (!authorName.trim()) return setError('Please enter your name.')

    setBusy(true)
    try {
      const payload: NewLocation = {
        name: name.trim(),
        category,
        latitude: coords.lat,
        longitude: coords.lng,
        website_url: website.trim() || null,
        // Left out when there is none, so saving works before the columns exist.
        ...((nickname.trim() || existing?.nickname) && {
          nickname: nickname.trim() || null,
        }),
        ...((address.trim() || existing?.address) && {
          address: address.trim() || null,
        }),
        gmaps_url:
          gmaps.trim() ||
          mapsLink({
            latitude: coords.lat,
            longitude: coords.lng,
            address: address.trim(),
          }),
        author_name: authorName.trim(),
      }

      if (isEdit && existing) {
        await updateLocation(existing.id, payload)
        await reload()
        navigate(`/location/${existing.id}`)
        return
      }

      // Upload photos FIRST so a storage error can't leave an orphan location
      // with no review.
      const photo_urls = files.length ? await uploadPhotos(files) : []
      const location = await insertLocation(payload)
      await insertPost({
        location_id: location.id,
        rating,
        notes: notes.trim() || null,
        photo_urls,
        author_name: authorName.trim(),
      })
      await reload()
      navigate(`/location/${location.id}`)
    } catch (err) {
      setError(friendlyError(err))
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader title={isEdit ? 'Edit place' : 'Add a place'} />
      <form
        onSubmit={handleSubmit}
        className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 pb-12 pt-6"
      >
        <GoogleLinkFill knownAs={name} onFill={fillFromGoogle} />

        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-slate-700">Name *</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Flamenco Beach"
            className={field}
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-slate-700">What we call it</span>
          <input
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            placeholder="Optional, e.g. The chicken place"
            className={field}
          />
        </label>

        {/* Duplicate suggestions */}
        {duplicates.length > 0 && (
          <div className="rounded-xl bg-sun p-4">
            <p className="font-bold">
              Is it one of these existing places? Add your review there instead of
              creating a duplicate:
            </p>
            <ul className="mt-2 flex flex-col gap-1">
              {duplicates.map((l) => (
                <li key={l.id}>
                  <Link
                    to={`/location/${l.id}`}
                    className="inline-flex min-h-11 items-center gap-2 font-bold underline"
                  >
                    <Icon name={l.category} size={20} />
                    {l.name}
                    {l.nickname && `, “${l.nickname}”`} ({getCategory(l.category).label})
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}

        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-slate-700">Type *</span>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as CategoryId)}
            className={field}
          >
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </label>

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

        {/* First review (create mode only) */}
        {!isEdit && (
          <div className="flex flex-col gap-4 rounded-2xl bg-mist p-4 md:p-5">
            <h2 className={sectionTitle}>Your review</h2>
            <div className="flex flex-col gap-1">
              <span className="text-sm font-medium text-slate-700">Rating</span>
              <RatingStars value={rating} onChange={setRating} size="lg" />
            </div>
            <label className="flex flex-col gap-1">
              <span className="text-sm font-medium text-slate-700">
                Notes &amp; tips
              </span>
              <textarea
                value={notes}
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

        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-slate-700">Your name *</span>
          <input
            value={authorName}
            onChange={(e) => setAuthorName(e.target.value)}
            className={field}
          />
        </label>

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

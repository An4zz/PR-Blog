import { Link } from 'react-router-dom'
import Icon from './Icon'
import Price from './Price'
import Score from './Score'
import SmallPhoto from './SmallPhoto'
import WantToGoButton from './WantToGoButton'
import { textButton } from './tripStyles'
import { factsFrom } from '../data/facts'
import { openStatus, readHours } from '../lib/hours'
import { placeKind, type MappedPlace } from '../lib/places'

/** A place in the list: a row on phones, a tile on bigger screens. */
export default function PlaceCard({
  place,
  onPoint,
  onShowOnMap,
}: {
  place: MappedPlace
  /** Called with the place while it's pointed at, then with null. */
  onPoint: (place: MappedPlace | null) => void
  onShowOnMap: () => void
}) {
  const point = () => onPoint(place)
  const leave = () => onPoint(null)
  const quote = place.posts.find((p) => p.notes)?.notes
  const facts = factsFrom(place.facts)
  const hours = readHours(place.hours)
  const status = hours && openStatus(hours, new Date())
  return (
    <article
      onMouseEnter={point}
      onMouseLeave={leave}
      onFocus={point}
      onBlur={leave}
      className="group relative flex h-full gap-3.5 border-b-2 border-mist py-3.5 sm:flex-col sm:gap-3 sm:border-0 sm:py-0"
    >
      <div className="relative shrink-0 self-start sm:w-full">
        <PlacePhoto
          place={place}
          className="h-32 w-28 sm:aspect-4/3 sm:h-auto sm:w-full"
        />
        <WantToGoButton place={place} compact />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {/* Stretched, so that tapping anywhere but the buttons opens the place. */}
        <Link
          to={`/location/${place.id}`}
          className="break-words text-xl font-extrabold leading-tight after:absolute after:inset-0 group-hover:underline"
        >
          {place.name}
        </Link>
        {place.nickname && (
          <span className="break-words font-bold">We call it “{place.nickname}”</span>
        )}
        <span className="flex flex-col text-[0.95rem] sm:flex-row sm:flex-wrap sm:gap-x-3">
          <span className="text-soft">{placeKind(place)}</span>
          <Score average={place.avgRating} reviews={place.postCount} />
          <Price place={place} />
        </span>
        {status && (
          <span className={`text-[0.95rem] ${status.open ? 'font-bold' : 'text-soft'}`}>
            {status.text}
          </span>
        )}
        {facts.length > 0 && (
          <span className="text-[0.95rem] font-semibold">
            {facts
              .map((f, i) => (i === 0 ? f.label : f.label.toLowerCase()))
              .join(', ')}
          </span>
        )}
        {quote && <span className="line-clamp-2 sm:line-clamp-3">“{quote}”</span>}
        <button
          type="button"
          onClick={onShowOnMap}
          className={`relative z-10 mt-auto self-start text-[0.95rem] text-lagoon hover:text-ink ${textButton}`}
        >
          <Icon name="map" size={19} />
          <span>
            Show on map<span className="sr-only">: {place.name}</span>
          </span>
        </button>
      </div>
    </article>
  )
}

/** The place's first photo, or tiles and its icon until it has one. */
export function PlacePhoto({
  place,
  className,
}: {
  place: MappedPlace
  className: string
}) {
  const photo = place.photos[0]
  return (
    <span
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-mist ${className}`}
    >
      {photo ? (
        <SmallPhoto
          url={photo}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
      ) : (
        <span
          className="losa flex h-full w-full items-center justify-center"
          style={{ backgroundSize: '56px' }}
        >
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-ink text-white">
            <Icon name={place.category} size={28} />
          </span>
        </span>
      )}
    </span>
  )
}

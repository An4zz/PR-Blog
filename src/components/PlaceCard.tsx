import { Link } from 'react-router-dom'
import Icon from './Icon'
import Score from './Score'
import { placeKind, type MappedPlace } from '../lib/places'

/** A place in the list: a row on phones, a tile on bigger screens. */
export default function PlaceCard({
  place,
  onPoint,
}: {
  place: MappedPlace
  /** Called with the place's town while it's pointed at, then with null. */
  onPoint: (town: string | null) => void
}) {
  const point = () => onPoint(place.town?.name ?? null)
  const leave = () => onPoint(null)
  const quote = place.posts.find((p) => p.notes)?.notes
  return (
    <Link
      to={`/location/${place.id}`}
      onMouseEnter={point}
      onMouseLeave={leave}
      onFocus={point}
      onBlur={leave}
      className="group flex h-full gap-3.5 border-b-2 border-mist py-3.5 sm:flex-col sm:gap-3 sm:border-0 sm:py-0"
    >
      <PlacePhoto
        place={place}
        className="h-32 w-28 sm:aspect-4/3 sm:h-auto sm:w-full"
      />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <strong className="break-words text-xl font-extrabold leading-tight group-hover:underline">
          {place.name}
        </strong>
        <span className="flex flex-col text-[0.95rem] sm:flex-row sm:flex-wrap sm:gap-x-3">
          <span className="text-soft">{placeKind(place)}</span>
          <Score average={place.avgRating} reviews={place.postCount} />
        </span>
        {quote && <span className="line-clamp-2 sm:line-clamp-3">“{quote}”</span>}
      </span>
    </Link>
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
        <img
          src={photo}
          alt=""
          loading="lazy"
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

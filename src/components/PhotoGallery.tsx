import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Icon from './Icon'
import Lightbox from './Lightbox'
import SmallPhoto from './SmallPhoto'

interface Props {
  photos: string[]
  /** The place in the photos. */
  name: string
  /** The two screens lay photos out in different parts of the page. */
  layout: 'phone' | 'desktop'
}

const SHOWN = 4

/** Everyone's photos of a place: one big, the rest beside or below it. */
export default function PhotoGallery({ photos, name, layout }: Props) {
  const navigate = useNavigate()
  const [open, setOpen] = useState<number | null>(null)
  if (photos.length === 0) return null

  const shown = photos.slice(0, SHOWN)
  const photo = (i: number, className: string) => (
    <button
      key={photos[i]}
      type="button"
      onClick={() => setOpen(i)}
      aria-label={`Expand photo ${i + 1} of ${photos.length} of ${name}`}
      className={`relative cursor-zoom-in overflow-hidden ${className}`}
    >
      {i === 0 ? (
        <img
          src={photos[i]}
          alt=""
          // Lazy, so the layout that's hidden never downloads its photos.
          loading="lazy"
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <SmallPhoto
          url={photos[i]}
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}
      {i === SHOWN - 1 && photos.length > SHOWN && (
        <span className="absolute inset-0 flex items-center justify-center bg-scrim scheme-only-light text-2xl font-extrabold text-white">
          +{photos.length - SHOWN}
        </span>
      )}
    </button>
  )
  const rest = shown.slice(1).map((_, i) => i + 1)

  return (
    <>
      {layout === 'phone' ? (
        <div className="md:hidden">
          <div className="relative">
            {photo(0, 'block h-[min(26rem,60svh)] w-full')}
            <button
              type="button"
              onClick={() =>
                window.history.state?.idx > 0 ? navigate(-1) : navigate('/')
              }
              aria-label="Back"
              className="absolute left-4 top-4 flex h-12 w-12 items-center justify-center rounded-full bg-white"
            >
              <Icon name="back" />
            </button>
          </div>
          {rest.length > 0 && (
            <div className="grid auto-cols-fr grid-flow-col gap-1.5 pt-1.5">
              {rest.map((i) => photo(i, 'h-28'))}
            </div>
          )}
        </div>
      ) : (
        <div
          className={`mb-11 hidden h-[30rem] gap-3 md:grid ${
            rest.length > 0 ? 'grid-cols-[3fr_2fr]' : ''
          }`}
        >
          {photo(0, 'rounded-2xl')}
          {rest.length > 0 && (
            <div
              className={`grid gap-3 ${rest.length === 3 ? 'grid-cols-2 grid-rows-2' : ''}`}
            >
              {rest.map((i) =>
                photo(
                  i,
                  `rounded-2xl ${rest.length === 3 && i === 1 ? 'row-span-2' : ''}`
                )
              )}
            </div>
          )}
        </div>
      )}

      {open !== null && (
        <Lightbox
          photos={photos}
          index={open}
          onClose={() => setOpen(null)}
          onIndex={setOpen}
        />
      )}
    </>
  )
}

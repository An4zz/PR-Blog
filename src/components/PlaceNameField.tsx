import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import Icon from './Icon'
import { field } from './tripStyles'
import { getCategory, typeLabel } from '../data/categories'
import type { GooglePlace } from '../data/googlePlace'
import { isSamePlace, matchPlaces, wordTest, type IslandPlace } from '../data/islandPlaces'
import { useIslandPlaces } from '../hooks/useIslandPlaces'
import { useLocations } from '../hooks/useLocations'
import type { IconName } from '../lib/icons'
import { isCalled, plain } from '../lib/names'
import type { Location } from '../lib/types'
import { MAX } from '../lib/limits'

const MAX_ON_SITE = 4
/** Pixels wanted below the field for the list, before scrolling to make room. */
const LIST_ROOM = 400

interface Props {
  value: string
  onChange: (name: string) => void
  /** Show suggestions straight away, for a name that was typed on another page. */
  startOpen: boolean
  /** What picking a place that's already on the site does. */
  onSiteHint: string
  onPickExisting: (place: Location) => void
  /** Called with the details of a place picked from the island list. */
  onFill: (place: GooglePlace) => void
  /** Opens the box for pasting a Google link. */
  onPasteLink: () => void
}

/** The name of a new place, suggesting ones on the site and around the island. */
export default function PlaceNameField({
  value,
  onChange,
  startOpen,
  onSiteHint,
  onPickExisting,
  onFill,
  onPasteLink,
}: Props) {
  const id = useId()
  const { locations } = useLocations()
  const [open, setOpen] = useState(startOpen)
  /** The option the arrow keys are on, or -1 for none. */
  const [active, setActive] = useState(-1)
  const [note, setNote] = useState<string | null>(null)
  const box = useRef<HTMLDivElement>(null)

  const typed = value.trim()
  const searchable = open && typed.length >= 3
  const { places, failed } = useIslandPlaces(open && typed.length > 0)

  const matching = useMemo(() => {
    if (!searchable) return []
    const matches = wordTest(typed)
    return locations.filter(
      (l) => isCalled(l, typed) || matches(plain(`${l.name} ${l.nickname ?? ''}`))
    )
  }, [searchable, typed, locations])
  const onSite = matching.slice(0, MAX_ON_SITE)
  const onIsland = useMemo(
    () =>
      searchable && places
        ? matchPlaces(places, typed, (p) => !matching.some((l) => isSamePlace(l, p)))
        : [],
    [searchable, typed, places, matching]
  )
  const count = onSite.length + onIsland.length

  useEffect(() => {
    // On a phone, the keyboard and menu bar would cover the list.
    const field = box.current
    if (!searchable || !field) return
    const height = window.visualViewport?.height ?? window.innerHeight
    if (height - field.getBoundingClientRect().bottom < LIST_ROOM) {
      field.scrollIntoView({ block: 'start' })
    }
  }, [searchable])

  useEffect(() => {
    if (!open) return
    const closeOutside = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', closeOutside)
    return () => document.removeEventListener('pointerdown', closeOutside)
  }, [open])

  function type(name: string) {
    setNote(null)
    setActive(-1)
    setOpen(true)
    onChange(name)
  }

  function pickFromIsland({ name, category, address, lat, lng, website, phone }: IslandPlace) {
    setOpen(false)
    setActive(-1)
    onChange(name)
    onFill({
      url: '',
      name,
      category,
      address,
      coords: { lat, lng },
      approximate: false,
      website,
      hours: null,
      phone,
      incomplete: false,
    })
    setNote(
      `Details filled in below${website ? '' : ', except a website'}. Check that the pin is in the right spot.`
    )
  }

  function pick(index: number) {
    if (index < onSite.length) {
      setOpen(false)
      onPickExisting(onSite[index])
    } else pickFromIsland(onIsland[index - onSite.length])
  }

  function handleKey(e: KeyboardEvent) {
    if (!searchable || e.nativeEvent.isComposing) return
    if (e.key === 'Escape') setOpen(false)
    else if (e.key === 'ArrowDown' && count) setActive((active + 1) % count)
    else if (e.key === 'ArrowUp' && count) setActive(active <= 0 ? count - 1 : active - 1)
    else if (e.key === 'Enter' && active >= 0 && active < count) pick(active)
    else return
    e.preventDefault()
  }

  return (
    <div ref={box} className="flex scroll-mt-4 flex-col gap-2 rounded-2xl bg-sun p-4 md:p-5">
      <label htmlFor={`${id}-name`} className="text-lg font-extrabold">
        Search for the place *
      </label>
      <div className="relative">
        <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center">
          <Icon name="search" size={22} />
        </span>
        <input
          id={`${id}-name`}
          role="combobox"
          aria-expanded={searchable && count > 0}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${id}-${active}` : undefined}
          value={value}
          maxLength={MAX.name}
          onChange={(e) => type(e.target.value)}
          onKeyDown={handleKey}
          onBlur={(e) => {
            // Tabbing to the Google Maps link keeps it there to be used.
            if (e.relatedTarget && !box.current?.contains(e.relatedTarget)) setOpen(false)
          }}
          placeholder="Start typing, e.g. Flamenco Beach"
          autoComplete="off"
          enterKeyHint="search"
          className={`${field} pl-11!`}
        />
        {searchable && (
          <div className="absolute z-[1000] mt-1 max-h-96 w-full overflow-auto rounded-md border-2 border-ink bg-white">
            <ul id={`${id}-list`} role="listbox" aria-label="Places with this name">
              {onSite.map((l, i) => (
                <Option
                  key={l.id}
                  id={`${id}-${i}`}
                  active={i === active}
                  icon={l.category}
                  name={l.nickname ? `${l.name}, “${l.nickname}”` : l.name}
                  detail={`${typeLabel(l)}. ${onSiteHint}`}
                  onPick={() => pick(i)}
                />
              ))}
              {onIsland.map((p, i) => (
                <Option
                  key={`${p.lat},${p.lng},${p.name}`}
                  id={`${id}-${onSite.length + i}`}
                  active={onSite.length + i === active}
                  icon={p.category}
                  name={p.name}
                  detail={`${getCategory(p.category).label}. ${p.address}`}
                  onPick={() => pick(onSite.length + i)}
                />
              ))}
            </ul>
            <p role="status" className="px-3 py-2 text-slate-600 empty:hidden">
              {!places && !failed && 'Loading places around the island…'}
              {failed && 'Places around the island didn’t load. You can still type the name.'}
              {places && count === 0 && 'No place by that name on our list.'}
            </p>
            {(places || failed) && (
              <p className="border-t border-slate-200 px-3 py-2 text-slate-600">
                Not listed?{' '}
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${typed}, Puerto Rico`)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block py-2 font-bold text-lagoon underline underline-offset-4"
                >
                  Find it in Google Maps
                </a>
                , then{' '}
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false)
                    onPasteLink()
                  }}
                  className="py-2 font-bold text-lagoon underline underline-offset-4"
                >
                  paste its share link
                </button>
                .
              </p>
            )}
          </div>
        )}
      </div>
      <p role="status" className="empty:hidden">
        {note ?? (typed ? null : 'Pick it from the list to fill in the rest. Not there? Just type its name.')}
      </p>
    </div>
  )
}

function Option({
  id,
  active,
  icon,
  name,
  detail,
  onPick,
}: {
  id: string
  active: boolean
  icon: IconName
  name: string
  detail: string
  onPick: () => void
}) {
  const row = useRef<HTMLLIElement>(null)
  useEffect(() => {
    if (active) row.current?.scrollIntoView({ block: 'nearest' })
  }, [active])

  return (
    <li
      ref={row}
      id={id}
      role="option"
      aria-selected={active}
      // Keeps the cursor in the name field.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onPick}
      className={`flex min-h-12 cursor-pointer items-center gap-3 px-3 py-2 hover:bg-mist ${
        active ? 'bg-mist' : ''
      }`}
    >
      <Icon name={icon} size={22} />
      <span className="min-w-0 wrap-anywhere">
        <span className="block font-bold">{name}</span>
        <span className="block text-sm text-slate-600">{detail}</span>
      </span>
    </li>
  )
}

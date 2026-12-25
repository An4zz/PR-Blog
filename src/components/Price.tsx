import { useId } from 'react'
import { count } from '../lib/places'
import { priceMeaning } from '../lib/price'
import type { LocationWithStats } from '../lib/types'
import { textButton } from './tripStyles'

const SCALE = [1, 2, 3, 4, 5]

/** A price as dollar signs, with the rest of the five faded out. */
export function PriceSigns({ value }: { value: number }) {
  return (
    <span className="whitespace-nowrap" title={priceMeaning(value)}>
      <span aria-hidden className="font-extrabold">
        {'$'.repeat(value)}
        <span className="font-medium opacity-35">{'$'.repeat(5 - value)}</span>
      </span>
      <span className="sr-only">
        Price {value} out of 5, {priceMeaning(value)}
      </span>
    </span>
  )
}

/** A place's price and whether it's ours or looked up; nothing without one. */
export default function Price({ place }: { place: LocationWithStats }) {
  if (place.price === null) return null
  return (
    <span className="whitespace-nowrap">
      <PriceSigns value={place.price} />{' '}
      <span className="font-medium text-soft">
        ({place.priceCount > 0 ? count(place.priceCount, 'price') : 'looked up'})
      </span>
    </span>
  )
}

/** Picks a price. Unlike stars it can be left out, so it can also be cleared. */
export function PriceInput({
  value,
  onChange,
  label = 'Price',
}: {
  value: number | null
  onChange: (value: number | null) => void
  /** Names the input for screen readers when a page has several. */
  label?: string
}) {
  const name = useId()
  return (
    <div className="flex flex-wrap items-center gap-x-3">
      <div
        role="radiogroup"
        aria-label={label}
        className="inline-flex text-3xl font-extrabold leading-none"
      >
        {SCALE.map((n) => (
          <label
            key={n}
            className="relative flex h-11 w-9 cursor-pointer items-center justify-center rounded transition-transform hover:scale-110 has-focus-visible:outline-2 has-focus-visible:outline-sky-700"
          >
            <input
              type="radio"
              name={name}
              value={n}
              checked={value === n}
              onChange={() => onChange(n)}
              aria-label={`${n} out of 5, ${priceMeaning(n)}`}
              className="sr-only"
            />
            <span aria-hidden className={n <= (value ?? 0) ? '' : 'font-medium opacity-35'}>
              $
            </span>
          </label>
        ))}
      </div>
      <span className="text-sm text-slate-600">
        {value === null ? 'Optional. What one person spends.' : priceMeaning(value)}
      </span>
      {value !== null && (
        <button
          type="button"
          onClick={() => onChange(null)}
          aria-label={`Clear ${label.toLowerCase()}`}
          className={`text-sm ${textButton}`}
        >
          Clear
        </button>
      )}
    </div>
  )
}

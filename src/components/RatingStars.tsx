import { useId } from 'react'

interface Props {
  value: number
  /** When provided, renders an interactive star input. */
  onChange?: (value: number) => void
  size?: 'sm' | 'md' | 'lg'
  /** Names the input for screen readers when a page has several. */
  label?: string
}

const SIZES = { sm: 'text-lg', md: 'text-xl', lg: 'text-[min(3rem,11.5vw)]' }
const STARS = [1, 2, 3, 4, 5]
const STAR_PATH =
  'M12 2.6l2.8 6.2 6.7.7-5 4.5 1.4 6.6L12 17.2l-5.9 3.4L7.5 14l-5-4.5 6.7-.7z'
/** The same star, left of its middle. */
const HALF_PATH = 'M12 2.6V17.2l-5.9 3.4L7.5 14l-5-4.5 6.7-.7z'

/** Star `n` of a rating. Filled, half and empty differ in shape as well as color. */
function Star({ n, value }: { n: number; value: number }) {
  const full = value >= n
  const half = !full && value >= n - 0.5
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      className={`h-[1em] w-[1em] ${full || half ? 'text-ink' : 'text-slate-400'}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.4}
      strokeLinejoin="round"
    >
      <path d={STAR_PATH} fill={full ? 'currentColor' : 'none'} />
      {half && <path d={HALF_PATH} fill="currentColor" stroke="none" />}
    </svg>
  )
}

/** Shows a rating, or picks one from 1 to 5 in half steps. */
export default function RatingStars({
  value,
  onChange,
  size = 'md',
  label = 'Rating',
}: Props) {
  const name = useId()
  const className = `inline-flex items-center ${SIZES[size]} leading-none`

  if (!onChange) {
    return (
      <div className={className} role="img" aria-label={`Rating: ${value} out of 5`}>
        {STARS.map((n) => (
          <Star key={n} n={n} value={value} />
        ))}
      </div>
    )
  }

  // Native radio buttons, so arrow keys and screen readers work as expected. Each
  // half of a star is its own button, except the first star: 1 is the lowest rating.
  return (
    <div className={`${className} flex-wrap`} role="radiogroup" aria-label={label}>
      {STARS.map((n) => (
        <span
          key={n}
          className="relative rounded px-0.5 transition-transform hover:scale-110 has-focus-visible:outline-2 has-focus-visible:outline-sky-700"
        >
          <Star n={n} value={value} />
          <span className="absolute inset-0 flex">
            {(n === 1 ? [1] : [n - 0.5, n]).map((v) => (
              <label key={v} className="relative flex-1 cursor-pointer">
                <input
                  type="radio"
                  name={name}
                  value={v}
                  checked={value === v}
                  onChange={() => onChange(v)}
                  aria-label={`${v} star${v > 1 ? 's' : ''}`}
                  className="sr-only"
                />
              </label>
            ))}
          </span>
        </span>
      ))}
      {value > 0 && (
        <span aria-hidden className="ml-1 min-w-[2ch] text-lg font-bold">
          {value}
        </span>
      )}
    </div>
  )
}

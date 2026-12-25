import { useId } from 'react'

interface Props {
  value: number
  /** When provided, renders an interactive star input. */
  onChange?: (value: number) => void
  size?: 'sm' | 'md' | 'lg'
  /** Names the input for screen readers when a page has several. */
  label?: string
}

const SIZES = { sm: 'text-sm', md: 'text-lg', lg: 'text-2xl' }

/** Filled and empty stars differ in shape as well as color. */
function Star({ filled }: { filled: boolean }) {
  return (
    <span
      aria-hidden
      className={filled ? 'text-amber-600' : 'text-slate-500'}
    >
      {filled ? '★' : '☆'}
    </span>
  )
}

export default function RatingStars({ value, onChange, size = 'md', label = 'Rating' }: Props) {
  const name = useId()
  const stars = [1, 2, 3, 4, 5]
  const className = `inline-flex ${SIZES[size]} leading-none`

  if (!onChange) {
    return (
      <div className={className} role="img" aria-label={`Rating: ${value} out of 5`}>
        {stars.map((n) => (
          <Star key={n} filled={n <= value} />
        ))}
      </div>
    )
  }

  // Native radio buttons, so arrow keys and screen readers work as expected.
  return (
    <div className={className} role="radiogroup" aria-label={label}>
      {stars.map((n) => (
        <label
          key={n}
          className="relative cursor-pointer rounded px-0.5 transition-transform hover:scale-110 has-focus-visible:outline-2 has-focus-visible:outline-sky-700"
        >
          <input
            type="radio"
            name={name}
            value={n}
            checked={value === n}
            onChange={() => onChange(n)}
            aria-label={`${n} star${n > 1 ? 's' : ''}`}
            className="sr-only"
          />
          <Star filled={n <= value} />
        </label>
      ))}
    </div>
  )
}

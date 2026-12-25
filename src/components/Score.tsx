import { count } from '../lib/places'

/** A place's average, such as "★ 4.5 (2 reviews)". */
export default function Score({
  average,
  reviews,
}: {
  average: number
  reviews: number
}) {
  if (reviews === 0)
    return <span className="font-semibold text-soft">No reviews yet</span>
  return (
    <span className="whitespace-nowrap font-bold">
      <span aria-hidden>★ </span>
      <span className="sr-only">Rated </span>
      {average.toFixed(1)}
      <span className="sr-only"> out of 5</span>{' '}
      <span className="font-medium text-soft">({count(reviews, 'review')})</span>
    </span>
  )
}

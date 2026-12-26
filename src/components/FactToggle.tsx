import type { Fact } from '../data/facts'

/** One fact as a button that stays pressed. */
export default function FactToggle({
  fact,
  on,
  onToggle,
}: {
  fact: Fact
  on: boolean
  onToggle: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onToggle}
      className="min-h-11 shrink-0 rounded-full border-2 border-ink bg-white px-4 font-bold hover:bg-mist aria-pressed:bg-ink aria-pressed:text-white"
    >
      {fact.label}
    </button>
  )
}

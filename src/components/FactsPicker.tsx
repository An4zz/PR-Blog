import FactToggle from './FactToggle'
import { factGroupsFor, MEALS, toggleFact } from '../data/facts'
import type { CategoryId, FactId } from '../lib/types'

/** Pick what's true of a place. Anything left alone counts as not known. */
export default function FactsPicker({
  types,
  part = 'all',
  value,
  onChange,
}: {
  types: CategoryId[]
  /** Just the meals, or everything but them. */
  part?: 'all' | 'meals' | 'rest'
  value: FactId[]
  onChange: (facts: FactId[]) => void
}) {
  const groups = factGroupsFor(types, value).filter(
    (g) => part === 'all' || (g === MEALS) === (part === 'meals')
  )
  if (groups.length === 0) return null
  return (
    <div className="flex flex-col gap-4">
      {groups.map((group) => (
        <fieldset key={group.label} className="min-w-0">
          <legend className="mb-1.5 text-sm font-medium text-slate-700">
            {group.label}
          </legend>
          <div className="flex flex-wrap gap-2">
            {group.facts.map((fact) => (
              <FactToggle
                key={fact.id}
                fact={fact}
                on={value.includes(fact.id)}
                onToggle={() => onChange(toggleFact(value, fact))}
              />
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  )
}

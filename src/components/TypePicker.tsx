import Icon from './Icon'
import { field } from './tripStyles'
import { CATEGORIES } from '../data/categories'
import type { CategoryId } from '../lib/types'

/** Pick everything a place is. The first type is the main one. */
export default function TypePicker({
  autoFocus = false,
  value,
  onChange,
}: {
  autoFocus?: boolean
  value: CategoryId[]
  onChange: (types: CategoryId[]) => void
}) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-2">
      <legend className="mb-1 text-sm font-medium text-slate-700">
        Type * (pick all that fit)
      </legend>
      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((c, i) => (
          <label
            key={c.id}
            className="relative inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md border-2 border-ink bg-white px-3 font-bold hover:bg-mist has-checked:bg-ink has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-lagoon"
          >
            <input
              type="checkbox"
              autoFocus={autoFocus && i === 0}
              checked={value.includes(c.id)}
              onChange={(e) =>
                onChange(
                  e.target.checked ? [...value, c.id] : value.filter((t) => t !== c.id)
                )
              }
              className="sr-only"
            />
            <Icon name={c.id} size={20} />
            {c.label}
          </label>
        ))}
      </div>
      {value.length > 1 && (
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-slate-700">
            Main type (used for its icon)
          </span>
          <select
            value={value[0]}
            onChange={(e) => {
              const main = e.target.value as CategoryId
              onChange([main, ...value.filter((t) => t !== main)])
            }}
            className={field}
          >
            {CATEGORIES.filter((c) => value.includes(c.id)).map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
      )}
    </fieldset>
  )
}

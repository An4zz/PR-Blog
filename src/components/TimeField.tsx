import { useId } from 'react'
import { field, secondaryButton } from './tripStyles'

/** An optional, estimated time of day. Null means no time. */
export default function TimeField({
  value,
  onChange,
  label = 'Rough time (optional)',
}: {
  value: string | null
  onChange: (time: string | null) => void
  label?: string
}) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-slate-700">
        {label}
      </label>
      <div className="flex gap-2">
        <input
          id={id}
          type="time"
          value={value?.slice(0, 5) ?? ''}
          onChange={(e) => onChange(e.target.value || null)}
          className={`min-w-0 ${field}`}
        />
        {value && (
          <button type="button" onClick={() => onChange(null)} className={`shrink-0 ${secondaryButton}`}>
            Clear time
          </button>
        )}
      </div>
    </div>
  )
}

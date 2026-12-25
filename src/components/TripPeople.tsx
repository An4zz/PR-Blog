import type { TripMember } from '../lib/types'

const COLORS = ['bg-sky-700', 'bg-emerald-700', 'bg-violet-700', 'bg-pink-700', 'bg-amber-700']

export default function TripPeople({ members }: { members: TripMember[] }) {
  return (
    <ul aria-label="Who’s on this trip" className="flex flex-wrap gap-x-3 gap-y-1.5">
      {members.map((m, i) => (
        <li key={m.id} className="flex items-center gap-1.5 text-sm text-slate-700">
          <span
            aria-hidden
            className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold text-white ${COLORS[i % COLORS.length]}`}
          >
            {m.name.trim().charAt(0).toUpperCase()}
          </span>
          {m.name}
        </li>
      ))}
    </ul>
  )
}

import type { TripMember } from '../lib/types'

const COLORS = [
  'bg-ink text-white',
  'bg-sun text-ink',
  'bg-lagoon text-white',
  'bg-white text-ink',
]

/** A circle with someone's initial, beside their name. */
export function Avatar({ name, className }: { name: string; className: string }) {
  return (
    <span
      aria-hidden
      className={`flex shrink-0 items-center justify-center rounded-full font-extrabold ${className}`}
    >
      {name.trim().charAt(0).toUpperCase()}
    </span>
  )
}

export default function TripPeople({ members }: { members: TripMember[] }) {
  return (
    <ul aria-label="Who’s on this trip" className="flex flex-wrap gap-x-4 gap-y-2">
      {members.map((m, i) => (
        <li key={m.id} className="flex items-center gap-2 font-semibold">
          <Avatar
            name={m.name}
            className={`h-8 w-8 border-2 border-ink text-sm ${COLORS[i % COLORS.length]}`}
          />
          {m.name}
        </li>
      ))}
    </ul>
  )
}

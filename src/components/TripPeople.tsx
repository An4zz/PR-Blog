import Avatar from './Avatar'
import type { TripMember } from '../lib/types'

const COLORS = [
  'bg-ink text-white',
  'bg-sun text-ink',
  'bg-lagoon text-white',
  'bg-white text-ink',
]

export default function TripPeople({ members }: { members: TripMember[] }) {
  return (
    <ul aria-label="Who’s on this trip" className="flex flex-wrap gap-x-4 gap-y-2">
      {members.map((m, i) => (
        <li key={m.id} className="flex items-center gap-2 font-semibold">
          <Avatar
            userId={m.user_id}
            name={m.name}
            className="h-8 w-8 text-sm"
            plain={COLORS[i % COLORS.length]}
          />
          {m.name}
        </li>
      ))}
    </ul>
  )
}

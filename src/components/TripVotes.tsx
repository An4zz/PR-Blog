import Icon from './Icon'
import { useAuth } from '../context/AuthContext'
import { setVote, type Vote } from '../data/trips'
import type { TripItem, TripMember } from '../lib/types'

/** "I'm going", like and dislike for something on a trip, and who chose what. */
export default function TripVotes({
  item,
  members,
  busy,
  save,
}: {
  item: TripItem
  members: TripMember[]
  busy: boolean
  save: (change: () => Promise<void>) => Promise<boolean>
}) {
  const { viewer } = useAuth()
  const votersFor = (ids: string[]) =>
    members.filter((m) => m.user_id !== null && ids.includes(m.user_id))
  const going = votersFor(item.going ?? [])
  const likes = votersFor(item.likes)
  const dislikes = votersFor(item.dislikes ?? [])

  function toggleProps(vote: Vote, voters: TripMember[], onColors: string) {
    const on = voters.some((m) => m.user_id === viewer.userId)
    return {
      type: 'button' as const,
      'aria-pressed': on,
      disabled: busy,
      onClick: () => save(() => setVote(item, vote, !on)),
      className: `inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border-2 px-3 font-extrabold ${
        on ? `border-ink ${onColors}` : 'border-slate-300 bg-white hover:border-ink'
      }`,
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div role="group" aria-label={`Votes on ${item.name}`} className="flex gap-2">
        {/* Hidden until supabase/trip-votes.sql has been run. */}
        {item.going && (
          <button {...toggleProps('going', going, 'bg-sun')}>
            <Icon name="check" size={20} />
            I’m going
          </button>
        )}
        <button
          {...toggleProps('like', likes, 'bg-lagoon text-white')}
          aria-label={`Like, ${likes.length} so far`}
        >
          <Icon name="like" size={20} />
          {likes.length}
        </button>
        {item.dislikes && (
          <button
            {...toggleProps('dislike', dislikes, 'bg-ink text-white')}
            aria-label={`Dislike, ${dislikes.length} so far`}
          >
            <Icon name="dislike" size={20} />
            {dislikes.length}
          </button>
        )}
      </div>
      <div className="flex flex-wrap gap-x-3 empty:hidden">
        <Voters label="Going" voters={going} />
        <Voters label="Liked by" voters={likes} />
        <Voters label="Disliked by" voters={dislikes} />
      </div>
    </div>
  )
}

function Voters({ label, voters }: { label: string; voters: TripMember[] }) {
  if (voters.length === 0) return null
  return (
    <p className="text-sm">
      <strong>{label}:</strong> {voters.map((m) => m.name).join(', ')}
    </p>
  )
}

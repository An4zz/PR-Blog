import { useState } from 'react'
import { Link } from 'react-router-dom'
import { PriceSigns } from './Price'
import RatingStars from './RatingStars'
import CommentThread from './CommentThread'
import Lightbox from './Lightbox'
import Avatar from './Avatar'
import SmallPhoto from './SmallPhoto'
import { textButton } from './tripStyles'
import { deletePost } from '../data/posts'
import { useAuth } from '../context/AuthContext'
import { useTrips } from '../hooks/useTrips'
import { canEdit } from '../lib/permissions'
import type { Post } from '../lib/types'

interface Props {
  post: Post
  onEdit: (post: Post) => void
  onChanged: () => void
  showPhotos: boolean
}

export default function PostCard({ post, onEdit, onChanged, showPhotos }: Props) {
  const { viewer } = useAuth()
  const { trips } = useTrips()
  // Only found when the viewer may see the trip.
  const trip =
    post.trip_item_id !== null
      ? trips.find((t) => t.items.some((i) => i.id === post.trip_item_id))
      : undefined
  const [showThread, setShowThread] = useState(false)
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)

  async function handleDelete() {
    if (!confirm('Delete this review?')) return
    await deletePost(post.id)
    onChanged()
  }

  return (
    <article>
      <div className="flex items-center gap-3">
        <Avatar
          userId={post.user_id}
          name={post.author_name}
          className="h-12 w-12 text-lg"
        />
        <div className="min-w-0 flex-1">
          <h3 className="break-words text-lg font-extrabold leading-tight">
            {post.author_name}
          </h3>
          <div className="flex flex-wrap items-center gap-x-3">
            <RatingStars value={post.rating} size="sm" />
            {post.price && <PriceSigns value={post.price} />}
          </div>
          {trip && (
            <p className="text-[0.95rem] text-soft">
              From{' '}
              <Link to={`/trips/${trip.id}`} className="text-lagoon underline">
                {trip.title}
              </Link>
            </p>
          )}
        </div>
        <span className="shrink-0 self-start text-right text-[0.95rem] text-soft">
          {new Date(post.created_at).toLocaleDateString('en-US', {
            dateStyle: 'medium',
          })}
        </span>
      </div>

      {post.notes && (
        <p className="mt-3.5 max-w-prose whitespace-pre-wrap break-words text-lg">
          {post.notes}
        </p>
      )}

      {showPhotos && post.photo_urls.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {post.photo_urls.map((url, i) => (
            <button
              key={url}
              type="button"
              onClick={() => setLightboxIndex(i)}
              className="cursor-zoom-in"
              aria-label={`Expand photo ${i + 1} of ${post.photo_urls.length} from ${post.author_name}’s review`}
            >
              <SmallPhoto
                url={url}
                className="h-24 w-24 rounded-md object-cover transition-opacity hover:opacity-90"
              />
            </button>
          ))}
        </div>
      )}

      {lightboxIndex !== null && (
        <Lightbox
          photos={post.photo_urls}
          index={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
          onIndex={setLightboxIndex}
        />
      )}

      <div className="mt-2 flex flex-wrap items-center gap-x-5">
        <button
          type="button"
          onClick={() => setShowThread((s) => !s)}
          aria-expanded={showThread}
          className={textButton}
        >
          {showThread ? 'Hide replies' : `Reply to ${post.author_name.split(' ')[0]}`}
        </button>
        {canEdit(post, viewer) && (
          <>
            <button type="button" onClick={() => onEdit(post)} className={textButton}>
              Edit
            </button>
            <button type="button" onClick={handleDelete} className={textButton}>
              Delete
            </button>
          </>
        )}
      </div>

      {showThread && (
        <div className="mt-3 rounded-2xl bg-mist p-4">
          <CommentThread target={{ postId: post.id }} compact />
        </div>
      )}
    </article>
  )
}

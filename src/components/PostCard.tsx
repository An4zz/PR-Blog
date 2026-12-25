import { useState } from 'react'
import { Link } from 'react-router-dom'
import RatingStars from './RatingStars'
import CommentThread from './CommentThread'
import Lightbox from './Lightbox'
import { deletePost } from '../data/posts'
import { useAuth } from '../context/AuthContext'
import { useTrips } from '../hooks/useTrips'
import { canEdit } from '../lib/permissions'
import type { Post } from '../lib/types'

interface Props {
  post: Post
  onEdit: (post: Post) => void
  onChanged: () => void
}

export default function PostCard({ post, onEdit, onChanged }: Props) {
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
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-start justify-between gap-2">
        <span className="font-semibold text-slate-900">{post.author_name}</span>
        <RatingStars value={post.rating} size="sm" />
      </div>
      <span className="text-xs text-slate-500">
        {new Date(post.created_at).toLocaleDateString()}
        {trip && (
          <>
            {' · from '}
            <Link to={`/trips/${trip.id}`} className="text-sky-700 underline">
              {trip.title}
            </Link>
          </>
        )}
      </span>

      {post.notes && (
        <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">
          {post.notes}
        </p>
      )}

      {post.photo_urls.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {post.photo_urls.map((url, i) => (
            <button
              key={url}
              type="button"
              onClick={() => setLightboxIndex(i)}
              className="cursor-zoom-in"
              aria-label={`Expand photo ${i + 1} of ${post.photo_urls.length} from ${post.author_name}’s review`}
            >
              <img
                src={url}
                alt=""
                loading="lazy"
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

      <div className="mt-3 flex items-center gap-4 text-sm">
        <button
          type="button"
          onClick={() => setShowThread((s) => !s)}
          aria-expanded={showThread}
          className="text-sky-700 hover:underline"
        >
          {showThread ? 'Hide discussion' : 'Reply / discuss'}
        </button>
        {canEdit(post, viewer) && (
          <>
            <button
              type="button"
              onClick={() => onEdit(post)}
              className="text-slate-500 hover:text-slate-700"
            >
              Edit
            </button>
            <button
              type="button"
              onClick={handleDelete}
              className="text-slate-500 hover:text-red-600"
            >
              Delete
            </button>
          </>
        )}
      </div>

      {showThread && (
        <div className="mt-3 border-t border-slate-100 pt-3">
          <CommentThread target={{ postId: post.id }} compact />
        </div>
      )}
    </div>
  )
}

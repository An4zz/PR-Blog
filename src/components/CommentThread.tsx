import { useEffect, useState, type FormEvent } from 'react'
import Avatar from './Avatar'
import { fetchComments, insertComment, deleteComment } from '../data/comments'
import { field, secondaryButton, sectionTitle } from './tripStyles'
import { useProfiles } from '../hooks/useProfiles'
import { useAuth } from '../context/AuthContext'
import { canEdit } from '../lib/permissions'
import type { Comment } from '../lib/types'
import { MAX } from '../lib/limits'

type Target = { locationId: string } | { postId: string }

/** A flat comment thread for a location or a post: lists comments and, when
 *  logged in, lets you add comments and delete
 *  your own. */
export default function CommentThread({
  target,
  compact = false,
}: {
  target: Target
  compact?: boolean
}) {
  const { session, viewer, displayName } = useAuth()
  const { withName } = useProfiles()
  const [comments, setComments] = useState<Comment[]>([])
  const [loading, setLoading] = useState(true)
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)

  const key = 'locationId' in target ? target.locationId : target.postId

  useEffect(() => {
    let active = true
    fetchComments(target)
      .then((c) => active && setComments(c))
      .catch(() => active && setComments([]))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  async function add(e: FormEvent) {
    e.preventDefault()
    if (!body.trim()) return
    setBusy(true)
    try {
      const created = await insertComment({
        location_id: 'locationId' in target ? target.locationId : null,
        post_id: 'postId' in target ? target.postId : null,
        body: body.trim(),
        author_name: displayName,
      })
      setComments((prev) => [...prev, created])
      setBody('')
    } finally {
      setBusy(false)
    }
  }

  async function remove(id: string) {
    setComments((prev) => prev.filter((c) => c.id !== id))
    try {
      await deleteComment(id)
    } catch {
      // reload on failure to resync
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {compact ? (
        <h4 className="font-bold">Replies</h4>
      ) : (
        <h2 className={sectionTitle}>Questions and tips</h2>
      )}

      {loading ? (
        <p role="status" className="text-soft">
          Loading comments…
        </p>
      ) : comments.length === 0 ? (
        <p className="text-soft">No comments yet.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {comments.map(withName).map((c) => (
            <li key={c.id} className="border-l-4 border-sun py-0.5 pl-3">
              <div className="flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-2 font-bold">
                  <Avatar
                    userId={c.user_id}
                    name={c.author_name}
                    className="h-8 w-8 text-sm"
                  />
                  {c.author_name}
                </span>
                <span className="text-sm text-soft">
                  {new Date(c.created_at).toLocaleDateString()}
                </span>
              </div>
              <p className="whitespace-pre-wrap break-words">{c.body}</p>
              {canEdit(c, viewer) && (
                <button
                  type="button"
                  onClick={() => remove(c.id)}
                  aria-label={`Delete comment by ${c.author_name}`}
                  className="min-h-11 text-sm font-bold underline hover:text-red-700"
                >
                  Delete
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {session ? (
        <form onSubmit={add} className="flex flex-col gap-2">
          <textarea
            value={body}
            maxLength={MAX.text}
            onChange={(e) => setBody(e.target.value)}
            rows={2}
            placeholder="Add a comment…"
            aria-label="Add a comment"
            className={field}
          />
          <button
            type="submit"
            disabled={busy || !body.trim()}
            className={`self-start ${secondaryButton}`}
          >
            {busy ? 'Posting…' : 'Comment'}
          </button>
        </form>
      ) : (
        <p className="text-soft">Log in to join the discussion.</p>
      )}
    </div>
  )
}

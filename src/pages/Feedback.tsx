import { useEffect, useState } from 'react'
import { deleteFeedback, fetchFeedback, setFeedbackStatus } from '../data/feedback'
import PageHeader from '../components/PageHeader'
import { textButton } from '../components/tripStyles'
import { usePageTitle } from '../hooks/usePageTitle'
import type { Feedback } from '../lib/types'

export default function FeedbackPage() {
  usePageTitle('Feedback')
  const [items, setItems] = useState<Feedback[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<'open' | 'all'>('open')

  useEffect(() => {
    let active = true
    fetchFeedback()
      .then((d) => active && setItems(d))
      .catch(
        (e) => active && setError(e instanceof Error ? e.message : 'Failed to load')
      )
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [])

  async function toggle(item: Feedback) {
    const status = item.status === 'open' ? 'resolved' : 'open'
    setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, status } : i)))
    await setFeedbackStatus(item.id, status)
  }

  async function remove(id: string) {
    if (!confirm('Delete this feedback?')) return
    setItems((prev) => prev.filter((i) => i.id !== id))
    await deleteFeedback(id)
  }

  const visible = items.filter((i) => filter === 'all' || i.status === 'open')

  return (
    <>
      <PageHeader title="Feedback">
        <div role="group" aria-label="Show" className="flex gap-2">
          {(['open', 'all'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              aria-pressed={filter === f}
              className={`min-h-11 rounded-full border-2 border-ink px-5 font-bold capitalize ${
                filter === f ? 'bg-ink text-white' : 'bg-white'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </PageHeader>
      <div className="mx-auto w-full max-w-2xl px-4 pb-12 pt-6">
        {loading && (
          <p role="status" className="text-center text-slate-500">
            Loading…
          </p>
        )}
        {error && (
          <p role="alert" className="rounded-md bg-red-50 p-3 text-center text-red-700">
            {error}
          </p>
        )}
        {!loading && !error && visible.length === 0 && (
          <p className="py-12 text-center text-slate-500">
            No {filter === 'open' ? 'open ' : ''}feedback yet.
          </p>
        )}

        <div className="flex flex-col gap-3">
          {visible.map((item) => (
            <div
              key={item.id}
              className={`rounded-2xl border-2 p-4 ${
                item.status === 'resolved'
                  ? 'border-slate-200 bg-slate-50'
                  : 'border-ink bg-white'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-lg font-extrabold">
                  {item.type === 'bug' ? 'Bug' : 'Suggestion'}
                </span>
                <span className="text-sm text-soft">
                  {new Date(item.created_at).toLocaleString()}
                </span>
              </div>
              <p className="mt-2 whitespace-pre-wrap break-words">{item.message}</p>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 text-sm text-soft">
                {item.author_name && <span>by {item.author_name}</span>}
                {item.page && <span>on {item.page}</span>}
                {item.status === 'resolved' && (
                  <span className="font-medium text-emerald-700">resolved</span>
                )}
              </div>
              <div className="mt-1 flex gap-5">
                <button
                  type="button"
                  onClick={() => toggle(item)}
                  className={textButton}
                >
                  {item.status === 'open' ? 'Mark resolved' : 'Reopen'}
                </button>
                <button
                  type="button"
                  onClick={() => remove(item.id)}
                  className={textButton}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  )
}

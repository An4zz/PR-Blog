import { useState, type FormEvent } from 'react'
import { useLocation } from 'react-router-dom'
import Modal from './Modal'
import { field, primaryButton } from './tripStyles'
import { submitFeedback } from '../data/feedback'
import { useAuth } from '../context/AuthContext'
import { friendlyError } from '../lib/errors'
import type { FeedbackType } from '../lib/types'
import { MAX } from '../lib/limits'

/** A button on every page (in the footer) that opens a quick bug/suggestion form. */
export default function FeedbackButton() {
  const { session, displayName } = useAuth()
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const [type, setType] = useState<FeedbackType>('bug')
  const [message, setMessage] = useState('')
  // null until it's typed in, so it follows who is logged in.
  const [typedName, setName] = useState<string | null>(null)
  const name = typedName ?? (session ? displayName : '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  function close() {
    setOpen(false)
    setError(null)
    setDone(false)
    setMessage('')
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!message.trim()) return
    setBusy(true)
    setError(null)
    try {
      await submitFeedback({
        type,
        message: message.trim(),
        page: location.pathname + location.hash,
        author_name: name.trim() || null,
      })
      setDone(true)
    } catch (err) {
      setError(friendlyError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-11 items-center rounded-md bg-sun px-4 font-bold text-ink hover:bg-white"
      >
        Feedback
      </button>

      {open && (
        <Modal
          label="Send feedback"
          onClose={close}
          className="items-end bg-scrim sm:items-center"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-5">
            {done ? (
              <div className="flex flex-col items-center gap-3 py-4 text-center">
                <p role="status" className="font-medium text-slate-800">
                  Thanks! Your {type === 'bug' ? 'bug report' : 'suggestion'} was sent.
                </p>
                <button type="button" onClick={close} className={primaryButton}>
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-2xl">Send feedback</h2>
                  <button
                    type="button"
                    onClick={close}
                    aria-label="Close"
                    className="-mr-3 h-11 w-11 text-2xl"
                  >
                    ×
                  </button>
                </div>

                <div className="flex gap-2">
                  {(['bug', 'suggestion'] as FeedbackType[]).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setType(t)}
                      aria-pressed={type === t}
                      className={`min-h-11 flex-1 rounded-md border-2 border-ink px-3 font-bold ${
                        type === t ? 'bg-ink text-white' : 'bg-white hover:bg-mist'
                      }`}
                    >
                      {t === 'bug' ? 'Bug' : 'Suggestion'}
                    </button>
                  ))}
                </div>

                <label className="flex flex-col gap-1">
                  <span className="text-sm font-medium text-slate-700">
                    {type === 'bug' ? 'What went wrong?' : 'What would make it better?'}
                  </span>
                  <textarea
                    value={message}
                    maxLength={MAX.text}
                    onChange={(e) => setMessage(e.target.value)}
                    rows={4}
                    data-autofocus
                    placeholder={
                      type === 'bug'
                        ? 'Describe the bug and what you were doing…'
                        : 'Describe your idea…'
                    }
                    className={field}
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-sm font-medium text-slate-700">
                    Your name (optional)
                  </span>
                  <input
                    value={name}
                    maxLength={MAX.person}
                    onChange={(e) => setName(e.target.value)}
                    className={field}
                  />
                </label>

                <p className="text-sm text-soft">
                  Anyone with an account here can read feedback, so leave out anything
                  private.
                </p>

                {error && (
                  <p
                    role="alert"
                    className="rounded-md bg-red-50 p-2 text-sm text-red-700"
                  >
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={busy || !message.trim()}
                  className={primaryButton}
                >
                  {busy ? 'Sending…' : 'Send feedback'}
                </button>
              </form>
            )}
          </div>
        </Modal>
      )}
    </>
  )
}

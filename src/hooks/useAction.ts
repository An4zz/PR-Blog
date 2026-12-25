import { useState } from 'react'
import { friendlyError } from '../lib/errors'

/** Runs a save, tracking whether it's in progress and why it last failed. */
export function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  /** Resolves to whether it worked. */
  async function run(action: () => Promise<unknown>): Promise<boolean> {
    setBusy(true)
    setError(null)
    try {
      await action()
      return true
    } catch (e) {
      setError(friendlyError(e))
      return false
    } finally {
      setBusy(false)
    }
  }

  return { busy, error, run }
}

import { useEffect, useState } from 'react'
import ErrorNote from '../components/ErrorNote'
import PageHeader from '../components/PageHeader'
import { primaryButton } from '../components/tripStyles'
import { useAuth } from '../context/AuthContext'
import { cleanPhoto, fetchUncleanPhotos } from '../data/cleanPhotos'
import { useAction } from '../hooks/useAction'
import { usePageTitle } from '../hooks/usePageTitle'

/** Lets an admin shrink photos from before uploads were cleaned (/clean-photos). */
export default function CleanPhotos() {
  usePageTitle('Clean up photos')
  const { viewer } = useAuth()
  return (
    <>
      <PageHeader title="Clean up photos" />
      <div className="mx-auto flex w-full max-w-xl flex-col items-start gap-5 px-4 pb-12 pt-6">
        {viewer.isAdmin ? <Cleaner /> : <p>Only the person who runs the site can do this.</p>}
      </div>
    </>
  )
}

function Cleaner() {
  const [left, setLeft] = useState<string[] | null>(null)
  const [cleaned, setCleaned] = useState(0)
  const { busy, error, run } = useAction()

  useEffect(() => {
    void run(async () => setLeft(await fetchUncleanPhotos()))
    // Only when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function cleanAll() {
    void run(async () => {
      // One at a time: full-size photos can exhaust a phone's memory.
      for (const path of left ?? []) {
        await cleanPhoto(path)
        setLeft((paths) => (paths ?? []).filter((p) => p !== path))
        setCleaned((n) => n + 1)
      }
    })
  }

  return (
    <>
      <p>
        This shrinks older photos, removes hidden details like where they were taken, and
        makes the small copies that lists use. It replaces the originals.
      </p>
      <p role="status" className="text-lg font-bold">
        {left === null
          ? busy && 'Checking the photos…'
          : left.length === 0
            ? `All done${cleaned > 0 ? `. ${cleaned} photos cleaned up` : ''}.`
            : busy
              ? `Cleaning up. ${left.length} to go. Keep this page open.`
              : `${left.length} photos to clean up.`}
      </p>
      <ErrorNote message={error} />
      {left !== null && left.length > 0 && (
        <button type="button" disabled={busy} onClick={cleanAll} className={primaryButton}>
          {error ? 'Try again' : 'Clean up photos'}
        </button>
      )}
    </>
  )
}

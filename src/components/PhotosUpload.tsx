import { useEffect, useMemo, useRef, useState } from 'react'
import SmallPhoto from './SmallPhoto'
import { usePhotoDrop } from '../hooks/usePhotoDrop'

interface Props {
  /** Newly-selected files to upload. */
  files: File[]
  onFilesChange: (files: File[]) => void
  /** Already-uploaded photo URLs (when editing); can be removed individually. */
  existingUrls?: string[]
  onExistingChange?: (urls: string[]) => void
}

/** Some computers don't label iPhone photos (HEIC) with a type, so go by name. */
const isPhoto = (f: File) =>
  f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name)

/** Multi-photo picker: choose several images or drag them onto the surrounding
 *  review, preview them, and remove any. */
export default function PhotosUpload({
  files,
  onFilesChange,
  existingUrls = [],
  onExistingChange,
}: Props) {
  const previews = useMemo(
    () => files.map((f) => ({ file: f, url: URL.createObjectURL(f) })),
    [files]
  )

  useEffect(() => {
    return () => previews.forEach((p) => URL.revokeObjectURL(p.url))
  }, [previews])

  const rootRef = useRef<HTMLDivElement>(null)
  const [skipped, setSkipped] = useState<string[]>([])

  function addFiles(added: File[]) {
    const photos = added.filter(isPhoto)
    setSkipped(added.filter((f) => !isPhoto(f)).map((f) => f.name))
    if (photos.length) onFilesChange([...files, ...photos])
  }

  const dropping = usePhotoDrop(rootRef, addFiles)

  return (
    <div
      ref={rootRef}
      data-dropping={dropping || undefined}
      className="flex flex-col gap-2"
    >
      <div className="flex flex-wrap gap-2">
        {existingUrls.map((url, i) => (
          <div key={url} className="relative">
            <SmallPhoto url={url} className="h-20 w-20 rounded-md object-cover" />
            {onExistingChange && (
              <button
                type="button"
                onClick={() =>
                  onExistingChange(existingUrls.filter((u) => u !== url))
                }
                className="absolute -right-1 -top-1 flex h-7 w-7 items-center justify-center rounded-full bg-ink text-base text-white"
                aria-label={`Remove saved photo ${i + 1}`}
              >
                ×
              </button>
            )}
          </div>
        ))}
        {previews.map((p, i) => (
          <div key={p.url} className="relative">
            <img
              src={p.url}
              alt=""
              className="h-20 w-20 rounded-md object-cover"
            />
            <button
              type="button"
              onClick={() => onFilesChange(files.filter((_, idx) => idx !== i))}
              className="absolute -right-1 -top-1 flex h-7 w-7 items-center justify-center rounded-full bg-ink text-base text-white"
              aria-label={`Remove new photo ${i + 1}`}
            >
              ×
            </button>
          </div>
        ))}
        <label className="relative flex h-20 w-20 cursor-pointer items-center justify-center rounded-md border-2 border-dashed border-slate-500 text-2xl text-slate-500 hover:bg-slate-50 has-focus-visible:outline-2 has-focus-visible:outline-sky-700">
          <span aria-hidden>+</span>
          <input
            type="file"
            accept="image/*"
            multiple
            onChange={(e) => {
              addFiles(Array.from(e.target.files ?? []))
              e.target.value = '' // allow re-picking the same file
            }}
            aria-label="Add photos"
            className="sr-only"
          />
        </label>
      </div>
      <span className="text-sm text-soft">
        <span className="pointer-fine:hidden">
          Add one or more photos (tap + to choose).
        </span>
        <span className="hidden pointer-fine:inline">
          {dropping
            ? 'Drop to add to this review.'
            : 'Drag photos in from your computer, or click + to choose.'}
        </span>
      </span>
      <span role="status" className="text-sm text-red-700 empty:hidden">
        {skipped.length > 0 &&
          `Only photos can be added, so we skipped ${skipped.join(', ')}.`}
      </span>
    </div>
  )
}

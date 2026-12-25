import { useEffect, useEffectEvent, useState, type RefObject } from 'react'

/** What counts as "the review": photos can be dropped anywhere inside it. */
const ZONE = 'form, [data-photo-drop]'

const hasFiles = (e: DragEvent) => e.dataTransfer?.types.includes('Files') ?? false

/** Accept files dragged from the computer onto the review around `ref`.
 *  Returns whether some are being held over it right now.
 *
 *  Listens on the whole window because a file that misses the review would
 *  otherwise open in the tab, losing everything typed so far. */
export function usePhotoDrop(
  ref: RefObject<HTMLElement | null>,
  onDrop: (files: File[]) => void
): boolean {
  const [over, setOver] = useState(false)
  const handleDrop = useEffectEvent(onDrop)

  useEffect(() => {
    // Browsers also offer pictures already on the page as files. Dragging one
    // of those is a slip, not a new photo.
    let fromPage = false

    function isOverZone(e: DragEvent) {
      const zone = ref.current?.closest(ZONE)
      // Compare nearest zones, so one review never takes another's photos.
      return (
        !!zone && e.target instanceof Element && e.target.closest(ZONE) === zone
      )
    }

    function onDragStart() {
      fromPage = true
    }
    function onDragEnd() {
      fromPage = false
    }
    function onDragOver(e: DragEvent) {
      if (!e.dataTransfer || !hasFiles(e)) return
      const accept = !fromPage && isOverZone(e)
      setOver(accept)
      // Several reviews can be open, each listening: only the one under the
      // pointer may turn the refusal into a copy.
      if (accept) e.dataTransfer.dropEffect = 'copy'
      else if (!e.defaultPrevented) e.dataTransfer.dropEffect = 'none'
      e.preventDefault()
    }
    function onDragLeave(e: DragEvent) {
      // No related target means the pointer left the window.
      if (!e.relatedTarget) setOver(false)
    }
    function onDropEvent(e: DragEvent) {
      if (!e.dataTransfer || !hasFiles(e)) return
      e.preventDefault()
      setOver(false)
      if (!fromPage && isOverZone(e)) handleDrop(Array.from(e.dataTransfer.files))
    }

    window.addEventListener('dragstart', onDragStart)
    window.addEventListener('dragend', onDragEnd)
    window.addEventListener('dragover', onDragOver)
    window.addEventListener('dragleave', onDragLeave)
    window.addEventListener('drop', onDropEvent)
    return () => {
      window.removeEventListener('dragstart', onDragStart)
      window.removeEventListener('dragend', onDragEnd)
      window.removeEventListener('dragover', onDragOver)
      window.removeEventListener('dragleave', onDragLeave)
      window.removeEventListener('drop', onDropEvent)
    }
  }, [ref])

  return over
}

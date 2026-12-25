import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import Modal from './Modal'
import { primaryButton, secondaryButton } from './tripStyles'

/** Pixels on each side of the finished picture. */
const SIZE = 512
const MAX_ZOOM = 4

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}

/** Drag and zoom a photo until the right part is in the circle. */
export default function PhotoCropper({
  photo,
  onDone,
  onClose,
}: {
  photo: HTMLCanvasElement
  onDone: (cropped: Blob) => void
  onClose: () => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [zoom, setZoom] = useState(1)
  // The point of the photo in the middle of the circle, as a share of its size.
  const [center, setCenter] = useState({ x: 0.5, y: 0.5 })
  const [failed, setFailed] = useState(false)

  /** The side of the square being kept, in the photo's own pixels. */
  const side = Math.min(photo.width, photo.height) / zoom
  // Clamped here, not when moving, so zooming out can't show past the edge.
  const x = clamp(center.x * photo.width, side / 2, photo.width - side / 2)
  const y = clamp(center.y * photo.height, side / 2, photo.height - side / 2)

  // What's on screen is the finished picture, so there's nothing to recompute.
  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d')
    if (!ctx) return
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(photo, x - side / 2, y - side / 2, side, side, 0, 0, SIZE, SIZE)
  }, [photo, x, y, side])

  /** Move the kept square by a distance in the photo's own pixels. */
  function move(dx: number, dy: number) {
    setCenter({ x: (x + dx) / photo.width, y: (y + dy) / photo.height })
  }

  function handleDrag(e: PointerEvent<HTMLCanvasElement>) {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
    const scale = side / e.currentTarget.clientWidth
    move(-e.movementX * scale, -e.movementY * scale)
  }

  function handleKey(e: KeyboardEvent) {
    const arrow = ARROWS[e.key]
    if (!arrow) return
    e.preventDefault()
    move(arrow[0] * side * 0.04, arrow[1] * side * 0.04)
  }

  return (
    <Modal
      label="Position your photo"
      onClose={onClose}
      className="items-start overflow-y-auto bg-ink/60"
    >
      <div className="flex w-full max-w-sm flex-col items-center gap-5 rounded-2xl bg-white p-5 md:mt-12">
        <h2 className="self-start font-display text-2xl leading-tight">
          Position your photo
        </h2>
        <canvas
          ref={canvasRef}
          width={SIZE}
          height={SIZE}
          tabIndex={0}
          role="application"
          aria-label="Your photo. Drag it, or use the arrow keys, to choose the part to show."
          data-autofocus
          onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
          onPointerMove={handleDrag}
          onKeyDown={handleKey}
          className="aspect-square w-full max-w-72 cursor-grab touch-none rounded-full border-3 border-ink active:cursor-grabbing"
        />
        <label className="flex w-full items-center gap-3 font-bold">
          Zoom
          <input
            type="range"
            min={1}
            max={MAX_ZOOM}
            step={0.05}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="h-11 flex-1 accent-ink"
          />
        </label>
        {failed && (
          <p role="alert" className="text-red-700">
            That didn’t work. Please try another photo.
          </p>
        )}
        <div className="flex w-full gap-2">
          <button
            type="button"
            onClick={() =>
              canvasRef.current?.toBlob(
                (blob) => (blob ? onDone(blob) : setFailed(true)),
                'image/jpeg',
                0.85
              )
            }
            className={`flex-1 ${primaryButton}`}
          >
            Use photo
          </button>
          <button type="button" onClick={onClose} className={secondaryButton}>
            Cancel
          </button>
        </div>
      </div>
    </Modal>
  )
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n))
}

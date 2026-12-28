/** Longest side of a stored photo: sharp in the full-screen viewer, but a small
 *  fraction of the size of a phone original. */
const MAX_DIMENSION = 1920
const JPEG_QUALITY = 0.8

/** Shortest side of the small copy, because lists crop photos to fill a tile. */
const SMALL_SIDE = 480
const SMALL_QUALITY = 0.7

/** Decode via <img>, which applies EXIF rotation and lets Safari open HEIC. */
async function decode(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    return img
  } catch {
    throw new Error(
      `This browser can’t open “${file.name}”. Please remove it, or save it as a JPEG and add it again.`
    )
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** A photo as a canvas just big enough to crop a profile picture from. */
export async function loadForCrop(file: File): Promise<HTMLCanvasElement> {
  const img = await decode(file)
  const scale = Math.min(1, 1200 / Math.min(img.naturalWidth, img.naturalHeight))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error(`Couldn’t open “${file.name}”. Please try again.`)
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  return canvas
}

/** Draw a photo as a JPEG at `scale`. Only the pixels are copied, so hidden
 *  details such as GPS coordinates are left behind. */
async function toJpeg(
  img: HTMLImageElement,
  scale: number,
  quality: number,
  name: string
): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))

  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error(`Couldn’t resize “${name}”. Please try again.`)
  // JPEG has no transparency; without this, clear areas would turn black.
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', quality)
  )
  // Free the pixels now; iOS Safari limits total canvas memory.
  canvas.width = canvas.height = 0
  if (!blob) throw new Error(`Couldn’t resize “${name}”. Please try again.`)
  return blob
}

export interface ShrunkPhoto {
  /** For the full-screen viewer and big covers. */
  full: Blob
  /** For lists, thumbnails and map pins. */
  small: Blob
}

/** Shrink a photo to web-sized JPEGs without its hidden details. A GIF keeps its
 *  original as the full size, so it stays animated. */
export async function shrinkPhoto(file: File): Promise<ShrunkPhoto> {
  const img = await decode(file)
  const { naturalWidth: width, naturalHeight: height } = img
  return {
    full:
      file.type === 'image/gif'
        ? file
        : await toJpeg(
            img,
            Math.min(1, MAX_DIMENSION / Math.max(width, height)),
            JPEG_QUALITY,
            file.name
          ),
    small: await toJpeg(
      img,
      Math.min(1, SMALL_SIDE / Math.min(width, height)),
      SMALL_QUALITY,
      file.name
    ),
  }
}

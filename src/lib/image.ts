/** Longest side of a stored photo: sharp in the full-screen viewer, but a small
 *  fraction of the size of a phone original. */
const MAX_DIMENSION = 1920
const JPEG_QUALITY = 0.8

/** Formats every browser can display, so the original is safe to store as is. */
const WEB_FORMATS = ['image/jpeg', 'image/png', 'image/webp']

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

/** Shrink a photo to a web-sized JPEG. Re-encoding also drops metadata such as
 *  GPS coordinates. GIFs are returned untouched to keep their animation. */
export async function shrinkPhoto(file: File): Promise<File> {
  if (file.type === 'image/gif') return file

  const img = await decode(file)
  const scale = Math.min(
    1,
    MAX_DIMENSION / Math.max(img.naturalWidth, img.naturalHeight)
  )
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))

  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error(`Couldn’t resize “${file.name}”. Please try again.`)
  // JPEG has no transparency; without this, clear areas would turn black.
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY)
  )
  // Free the pixels now; iOS Safari limits total canvas memory.
  canvas.width = canvas.height = 0
  if (!blob) throw new Error(`Couldn’t resize “${file.name}”. Please try again.`)

  // Already small and well compressed: re-encoding would only make it bigger.
  if (scale === 1 && blob.size >= file.size && WEB_FORMATS.includes(file.type)) {
    return file
  }
  const name = file.name.replace(/\.[^.]*$/, '') + '.jpg'
  return new File([blob], name, { type: 'image/jpeg' })
}

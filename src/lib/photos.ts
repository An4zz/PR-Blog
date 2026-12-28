/** Where a photo's small copy is kept in the photos bucket. */
export function smallPath(path: string): string {
  return `small/${path.replace(/\.[^.]*$/, '')}.jpg`
}

/** The address of a photo's small copy, given the address of the photo. */
export function smallUrl(url: string): string {
  return url.replace(/(\/photos\/)([^/]+)$/, (_, bucket, path) => bucket + smallPath(path))
}

/** For an <img>'s error event: show the full photo if it has no small copy. */
export function showFullPhoto(img: HTMLImageElement, url: string): void {
  if (img.src !== url) img.src = url
}

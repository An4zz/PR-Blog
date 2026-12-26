import { showFullPhoto, smallUrl } from '../lib/photos'

/** The small copy of a review photo, for anywhere it isn't shown big.
 *  Decorative, so what's around it should say what it is. */
export default function SmallPhoto({
  url,
  className,
}: {
  /** The full photo's address, as saved on the review. */
  url: string
  className: string
}) {
  return (
    <img
      src={smallUrl(url)}
      alt=""
      loading="lazy"
      onError={(e) => showFullPhoto(e.currentTarget, url)}
      className={className}
    />
  )
}

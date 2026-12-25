import { iconSvg, type IconName } from '../lib/icons'

/** A decorative icon; always pair it with text or a label. */
export default function Icon({
  name,
  size,
  filled,
  className = '',
}: {
  name: IconName
  size?: number
  filled?: boolean
  className?: string
}) {
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 ${className}`}
      // Fixed markup from lib/icons, never anything a person typed.
      dangerouslySetInnerHTML={{ __html: iconSvg(name, size, filled) }}
    />
  )
}

import type { CSSProperties, ReactNode } from 'react'
import Icon from './Icon'
import { useProfiles } from '../hooks/useProfiles'
import { AVATAR_COLORS, lookOf, type AvatarLook } from '../lib/avatars'

/** Someone's picture in a circle. Decorative, so always put it beside their name.
 *  `className` sets the circle's size and the size of an initial in it. */
export default function Avatar({
  userId,
  name,
  className,
  plain = 'bg-sun text-ink',
}: {
  userId: string | null
  name: string
  className: string
  /** Colors for someone who hasn't set up a profile. */
  plain?: string
}) {
  const { profiles } = useProfiles()
  const profile = userId === null ? undefined : profiles.get(userId)
  return profile ? (
    <AvatarCircle look={lookOf(profile)} name={name} className={className} />
  ) : (
    <Circle className={`${plain} ${className}`}>{initial(name)}</Circle>
  )
}

/** The same circle for a look that isn't saved yet. */
export function AvatarCircle({
  look,
  name,
  className,
}: {
  look: AvatarLook
  name: string
  className: string
}) {
  return (
    <Circle
      className={className}
      style={{
        backgroundColor: AVATAR_COLORS[look.color].hex,
        color: AVATAR_COLORS[look.line].hex,
      }}
    >
      {look.photo ? (
        <img src={look.photo} alt="" className="h-full w-full object-cover" />
      ) : look.icon ? (
        <Icon
          name={look.icon}
          className="h-[66%] w-[66%] [&>svg]:h-full [&>svg]:w-full"
        />
      ) : (
        initial(name)
      )}
    </Circle>
  )
}

function Circle({
  className,
  style,
  children,
}: {
  className: string
  style?: CSSProperties
  children: ReactNode
}) {
  return (
    <span
      aria-hidden
      style={style}
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-ink font-extrabold ${className}`}
    >
      {children}
    </span>
  )
}

function initial(name: string): string {
  return name.trim().charAt(0).toUpperCase()
}

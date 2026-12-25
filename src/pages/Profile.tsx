import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { AvatarCircle } from '../components/Avatar'
import ErrorNote from '../components/ErrorNote'
import Icon from '../components/Icon'
import PageHeader from '../components/PageHeader'
import PhotoCropper from '../components/PhotoCropper'
import {
  field,
  primaryButton,
  secondaryButton,
  sectionTitle,
} from '../components/tripStyles'
import { useAuth } from '../context/AuthContext'
import { saveProfile } from '../data/profiles'
import { useAction } from '../hooks/useAction'
import { usePageTitle } from '../hooks/usePageTitle'
import { useProfiles } from '../hooks/useProfiles'
import {
  AVATAR_COLORS,
  DEFAULT_LOOK,
  lineFor,
  lookOf,
  standsOut,
  type AvatarColor,
  type AvatarLook,
} from '../lib/avatars'
import { loadForCrop } from '../lib/image'
import { ICON_GROUPS, iconLabel } from '../lib/profileIcons'

const COLORS = Object.keys(AVATAR_COLORS) as AvatarColor[]
/** How the icons that aren't picked look. */
const PLAIN: AvatarLook = { ...DEFAULT_LOOK, color: 'white' }

/** Your name and the picture beside it. */
export default function ProfilePage() {
  usePageTitle('Your profile')
  const { viewer } = useAuth()
  const { loading, error } = useProfiles()

  // Without the saved profile, saving could wipe a picture we failed to load.
  if (loading || error) {
    return (
      <>
        <PageHeader title="Your profile" />
        <div className="mx-auto w-full max-w-[77.5rem] px-4 py-8 md:px-6">
          {error ? <ErrorNote message={error} /> : <p role="status">Loading…</p>}
        </div>
      </>
    )
  }
  return <ProfileForm key={viewer.userId} />
}

function ProfileForm() {
  const { user, viewer, displayName, signOut } = useAuth()
  const { profiles, setProfile } = useProfiles()
  const { busy, error, run } = useAction()
  const picking = useAction()

  const saved = viewer.userId === null ? undefined : profiles.get(viewer.userId)
  const [name, setName] = useState(displayName)
  const [look, setLook] = useState<AvatarLook>(() =>
    saved ? lookOf(saved) : DEFAULT_LOOK
  )
  // A photo that was just cropped; `look.photo` then points at it.
  const [newPhoto, setNewPhoto] = useState<Blob | null>(null)
  const [cropping, setCropping] = useState<HTMLCanvasElement | null>(null)
  const [done, setDone] = useState(false)

  const { photo } = look
  useEffect(() => {
    if (photo?.startsWith('blob:')) return () => URL.revokeObjectURL(photo)
  }, [photo])

  function change(patch: Partial<AvatarLook>) {
    setLook((l) => ({ ...l, ...patch }))
    setDone(false)
  }

  function applyCropped(blob: Blob) {
    setCropping(null)
    setNewPhoto(blob)
    change({ photo: URL.createObjectURL(blob) })
  }

  function handleSave(e: FormEvent) {
    e.preventDefault()
    setDone(false)
    void run(async () => {
      const previous = saved?.photo_path ?? null
      const profile = await saveProfile(
        {
          name: name.trim(),
          photo_path: photo && !newPhoto ? previous : null,
          icon: look.icon,
          color: look.color,
          line: look.line,
        },
        photo ? newPhoto : null,
        previous
      )
      setProfile(profile)
      setNewPhoto(null)
      setLook(lookOf(profile))
      setName(profile.name)
      setDone(true)
    })
  }

  return (
    <>
      <PageHeader
        title="Your profile"
        below={
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <button
              type="button"
              onClick={() => void signOut()}
              className={secondaryButton}
            >
              Log out
            </button>
            <p className="font-semibold break-all">{user?.email}</p>
          </div>
        }
      >
        <div
          // Replays the pop whenever the picture changes.
          key={`${photo} ${look.icon} ${look.color} ${look.line}`}
          className="animate-pop"
        >
          <AvatarCircle
            look={look}
            name={name}
            className="h-24 w-24 border-3 text-5xl md:h-36 md:w-36 md:text-7xl"
          />
        </div>
      </PageHeader>

      <form
        onSubmit={handleSave}
        className="mx-auto w-full max-w-[77.5rem] px-4 py-8 md:px-6 md:py-12"
      >
        <div className="grid gap-x-16 gap-y-9 md:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
          <div className="flex flex-col gap-9">
            <label className="flex flex-col gap-2">
              <span className={sectionTitle}>Name</span>
              <input
                required
                pattern=".*\S.*"
                maxLength={60}
                autoComplete="name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value)
                  setDone(false)
                }}
                className={field}
              />
              <span className="text-soft">
                Your name and picture show on everything you’ve posted. Change them here
                and they change everywhere.
              </span>
            </label>

            <section className="flex flex-col items-start gap-3">
              <h2 className={sectionTitle}>Photo</h2>
              <div className="flex flex-wrap gap-2">
                <label
                  className={`cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ink ${secondaryButton}`}
                >
                  <Icon name="camera" />
                  {photo ? 'Change photo' : 'Choose a photo'}
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      e.target.value = '' // allow re-picking the same file
                      if (file)
                        void picking.run(async () => setCropping(await loadForCrop(file)))
                    }}
                  />
                </label>
                {photo && (
                  <button
                    type="button"
                    onClick={() => {
                      setNewPhoto(null)
                      change({ photo: null })
                    }}
                    className={secondaryButton}
                  >
                    Remove
                  </button>
                )}
              </div>
              <ErrorNote message={picking.error} />
            </section>
          </div>

          <div className="flex flex-col gap-9">
            {!photo && (
              <div className="grid gap-x-12 gap-y-6 lg:grid-cols-2">
                <ColorChoices
                  label="Background"
                  colors={COLORS}
                  picked={look.color}
                  onPick={(color) => change({ color, line: lineFor(color, look.line) })}
                />
                <ColorChoices
                  label="Lines"
                  // The rest would be hard to see on this background.
                  colors={COLORS.filter((c) => standsOut(c, look.color))}
                  picked={look.line}
                  onPick={(line) => change({ line })}
                />
              </div>
            )}

            <section className="flex flex-col gap-6">
              <h2 className={sectionTitle}>Icon</h2>
              {[{ label: 'Your initial', icons: [] }, ...ICON_GROUPS].map((group) => (
                <fieldset key={group.label}>
                  <legend className="text-lg font-extrabold">{group.label}</legend>
                  <div className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(3.25rem,1fr))] gap-2.5 md:grid-cols-[repeat(auto-fill,minmax(4rem,1fr))] md:gap-3.5">
                    {(group.icons.length > 0
                      ? group.icons
                      : ([[null, 'Your initial']] as const)
                    ).map(([icon, label]) => {
                      const checked = !photo && look.icon === icon
                      return (
                        <Choice
                          key={label}
                          group="icon"
                          label={label}
                          checked={checked}
                          onPick={() => {
                            setNewPhoto(null)
                            change({ icon, photo: null })
                          }}
                        >
                          <AvatarCircle
                            look={{ ...(checked ? look : PLAIN), photo: null, icon }}
                            name={name}
                            className="aspect-square w-full text-2xl md:text-3xl"
                          />
                        </Choice>
                      )
                    })}
                  </div>
                </fieldset>
              ))}
            </section>
          </div>
        </div>

        {/* Stays in view, above the phone tab bar, to show each change. */}
        <div className="sticky mt-9 bottom-[calc(4.5rem+max(0.5rem,env(safe-area-inset-bottom)))] flex flex-col gap-2 rounded-2xl border-2 border-ink bg-white p-3 md:bottom-4">
          <ErrorNote message={error} />
          <div className="flex items-center gap-3">
            <AvatarCircle look={look} name={name} className="h-12 w-12 text-lg" />
            <span className="min-w-0 flex-1 font-extrabold">
              <span className="block truncate">{name}</span>
              {!photo && look.icon && (
                <span className="block truncate text-sm font-medium text-soft">
                  {iconLabel(look.icon)}
                </span>
              )}
              <span role="status" className="block text-sm text-lagoon empty:hidden">
                {done && 'Saved'}
              </span>
            </span>
            <button type="submit" disabled={busy} className={primaryButton}>
              {busy ? 'Saving…' : 'Save profile'}
            </button>
          </div>
        </div>
      </form>

      {cropping && (
        <PhotoCropper
          photo={cropping}
          onDone={applyCropped}
          onClose={() => setCropping(null)}
        />
      )}
    </>
  )
}

function ColorChoices({
  label,
  colors,
  picked,
  onPick,
}: {
  label: string
  colors: AvatarColor[]
  picked: AvatarColor
  onPick: (color: AvatarColor) => void
}) {
  return (
    <fieldset>
      <legend className={sectionTitle}>{label}</legend>
      <div className="mt-4 flex flex-wrap gap-3">
        {colors.map((color) => (
          <Choice
            key={color}
            group={label}
            label={AVATAR_COLORS[color].label}
            checked={picked === color}
            onPick={() => onPick(color)}
          >
            <span
              className="block h-11 w-11 rounded-full border-2 border-ink"
              style={{ backgroundColor: AVATAR_COLORS[color].hex }}
            />
          </Choice>
        ))}
      </div>
    </fieldset>
  )
}

/** One round option in a set where only one can be picked. */
function Choice({
  group,
  label,
  checked,
  onPick,
  children,
}: {
  group: string
  label: string
  checked: boolean
  onPick: () => void
  children: ReactNode
}) {
  return (
    <label
      title={label}
      className="relative cursor-pointer rounded-full ring-ink ring-offset-3 transition-transform hover:-translate-y-0.5 has-checked:ring-3 has-focus-visible:outline-3 has-focus-visible:outline-offset-8 has-focus-visible:outline-ink"
    >
      <input
        type="radio"
        name={group}
        aria-label={label}
        checked={checked}
        onChange={onPick}
        // Keeps an option reached by keyboard clear of the save bar.
        className="sr-only scroll-mb-48"
      />
      {children}
    </label>
  )
}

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
  textButton,
} from '../components/tripStyles'
import { useAuth } from '../context/AuthContext'
import { saveProfile } from '../data/profiles'
import { useAction } from '../hooks/useAction'
import { useLocations } from '../hooks/useLocations'
import { usePageTitle } from '../hooks/usePageTitle'
import { useProfiles } from '../hooks/useProfiles'
import { useTrips } from '../hooks/useTrips'
import {
  AVATAR_COLORS,
  DEFAULT_LOOK,
  lookOf,
  type AvatarColor,
  type AvatarLook,
} from '../lib/avatars'
import { loadForCrop } from '../lib/image'
import { PROFILE_ICON_LABELS, type ProfileIcon } from '../lib/profileIcons'

const ICONS = Object.keys(PROFILE_ICON_LABELS) as ProfileIcon[]
const COLORS = Object.keys(AVATAR_COLORS) as AvatarColor[]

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
  const { user, viewer, displayName, changeName, signOut } = useAuth()
  const { profiles, setProfile } = useProfiles()
  const { reload: reloadLocations } = useLocations()
  const { reload: reloadTrips } = useTrips()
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
          photo_path: photo && !newPhoto ? previous : null,
          icon: look.icon,
          color: look.color,
        },
        photo ? newPhoto : null,
        previous
      )
      setProfile(profile)
      setNewPhoto(null)
      setLook(lookOf(profile))

      const newName = name.trim()
      if (newName !== displayName) {
        await changeName(newName)
        await Promise.all([reloadLocations(), reloadTrips()])
      }
      setName(newName)
      setDone(true)
    })
  }

  return (
    <>
      <PageHeader
        title="Your profile"
        below={<p className="font-semibold break-all">{user?.email}</p>}
      >
        <div
          // Replays the pop whenever the picture changes.
          key={`${photo} ${look.icon} ${look.color}`}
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
        className="mx-auto grid w-full max-w-[77.5rem] gap-x-16 gap-y-9 px-4 py-8 md:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] md:px-6 md:py-12"
      >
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
              Changing it also updates what you’ve already posted.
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
          <fieldset>
            <legend className={sectionTitle}>Icon</legend>
            <div className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(3.25rem,1fr))] gap-2.5 md:grid-cols-[repeat(auto-fill,minmax(4.25rem,1fr))] md:gap-4">
              {[null, ...ICONS].map((icon) => (
                <Choice
                  key={icon ?? 'initial'}
                  group="icon"
                  label={icon ? PROFILE_ICON_LABELS[icon] : 'Your initial'}
                  checked={!photo && look.icon === icon}
                  onPick={() => {
                    setNewPhoto(null)
                    change({ icon, photo: null })
                  }}
                >
                  <AvatarCircle
                    look={{
                      photo: null,
                      icon,
                      color: !photo && look.icon === icon ? look.color : 'white',
                    }}
                    name={name}
                    className="aspect-square w-full text-2xl md:text-3xl"
                  />
                </Choice>
              ))}
            </div>
          </fieldset>

          {!photo && (
            <fieldset>
              <legend className={sectionTitle}>Color</legend>
              <div className="mt-4 flex flex-wrap gap-3">
                {COLORS.map((color) => (
                  <Choice
                    key={color}
                    group="color"
                    label={AVATAR_COLORS[color].label}
                    checked={look.color === color}
                    onPick={() => change({ color })}
                  >
                    <span
                      className={`block h-12 w-12 rounded-full border-2 border-ink ${AVATAR_COLORS[color].className}`}
                    />
                  </Choice>
                ))}
              </div>
            </fieldset>
          )}

          <ErrorNote message={error} />
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border-t-2 border-mist pt-6">
            <button type="submit" disabled={busy} className={primaryButton}>
              {busy ? 'Saving…' : 'Save profile'}
            </button>
            <button type="button" onClick={() => void signOut()} className={textButton}>
              Log out
            </button>
            <span role="status" className="font-bold text-lagoon">
              {done && 'Saved'}
            </span>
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
        className="sr-only"
      />
      {children}
    </label>
  )
}

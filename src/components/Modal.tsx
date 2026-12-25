import { useLayoutEffect, useRef, type ReactNode } from 'react'

interface Props {
  /** Accessible name, announced when the dialog opens. */
  label: string
  onClose: () => void
  className?: string
  children: ReactNode
}

/** Full-screen modal backdrop built on the native <dialog>, which keeps
 *  keyboard focus inside, closes on Esc, and returns focus to the opener.
 *  Mark a child with `data-autofocus` to focus it first. */
export default function Modal({ label, onClose, className = '', children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)

  // Layout effect: its cleanup runs before the element leaves the page, which
  // close() needs in order to return focus.
  useLayoutEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    dialog.showModal()
    dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    return () => dialog.close()
  }, [])

  return (
    <dialog
      ref={ref}
      aria-label={label}
      // Ignore the late event from a close-then-reopen (React StrictMode).
      onClose={() => {
        if (!ref.current?.open) onClose()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      className={`fixed inset-0 m-0 flex h-full max-h-none w-full max-w-none justify-center p-4 text-ink ${className}`}
    >
      {children}
    </dialog>
  )
}

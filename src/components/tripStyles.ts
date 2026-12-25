/** Shared controls. Buttons are at least 44px tall for thumbs. */
const button =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-4 text-center font-bold disabled:opacity-50'

export const primaryButton = `${button} bg-ink text-white hover:bg-lagoon`

export const secondaryButton = `${button} border-2 border-ink bg-white text-ink hover:bg-mist`

export const sunButton = `${button} border-2 border-ink bg-sun text-ink hover:bg-white`

export const dangerButton = `${button} border-2 border-red-700 bg-white text-red-700 hover:bg-red-50`

export const textButton =
  'inline-flex min-h-11 items-center gap-2 font-bold underline underline-offset-4 hover:text-lagoon'

export const field =
  'min-h-12 w-full rounded-md border-2 border-ink bg-white px-3 py-2'

export const card = 'rounded-2xl border-2 border-ink bg-white'

export const sectionTitle = 'font-display text-[1.65rem] leading-tight md:text-[2.1rem]'

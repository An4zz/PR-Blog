import type { Location } from './types'

/** Lower case without accents, so "Raíces" and "raices" compare as equal. */
export function plain(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

/** Whether a place's real name or the family's name for it contains `text`. */
export function isCalled(
  place: Pick<Location, 'name' | 'nickname'>,
  text: string
): boolean {
  const needle = plain(text.trim())
  return [place.name, place.nickname ?? ''].some((n) => plain(n).includes(needle))
}

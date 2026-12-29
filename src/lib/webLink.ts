/** A web address that is safe to open, or null. */
export function webLink(text: string): string | null {
  const typed = text.trim()
  if (!typed || /\s/.test(typed)) return null
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(typed) ? typed : `https://${typed}`)
    return /^https?:$/.test(url.protocol) && url.hostname.includes('.') ? url.href : null
  } catch {
    return null
  }
}

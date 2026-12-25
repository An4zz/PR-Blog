/** "1 PM" or "1:30 PM" for a database time such as 13:30:00. */
export function formatTime(time: string): string {
  const [hours, minutes] = time.split(':')
  const h = Number(hours)
  return `${h % 12 || 12}${minutes === '00' ? '' : `:${minutes}`} ${h < 12 ? 'AM' : 'PM'}`
}

/** Sorts by time of day, with anything that has no time last. */
export function compareTimes(a: string | null, b: string | null): number {
  return (a ?? '99').localeCompare(b ?? '99')
}

/** Calendar day in a user's timezone — not UTC unless they are on UTC. */

export function dateKeyInZone(timeZone: string, date = new Date()): string {
  try {
    const stamp = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date)
    const m = stamp.match(/(\d{4})-(\d{2})-(\d{2})/)
    if (m) return `${m[1]}-${m[2]}-${m[3]}`
  } catch {
    /* fall through */
  }
  return date.toISOString().slice(0, 10)
}

export function browserTimeZone(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
    if (tz && tz.length >= 3 && tz.length <= 64) return tz
  } catch {
    /* ignore */
  }
  return 'UTC'
}

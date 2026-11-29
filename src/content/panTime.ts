// The daily pan changes at midnight New York time, for every player everywhere, so everyone plays
// the same puzzle on the same day and it unlocks at one moment worldwide.

export const PAN_TIME_ZONE = 'America/New_York'

const parts = new Intl.DateTimeFormat('en-US', {
  timeZone: PAN_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

/** New York wall-clock time at `ms`: year, month (1–12), day, hour, minute, second. */
function wallClock(ms: number) {
  const p = Object.fromEntries(parts.formatToParts(new Date(ms)).map((x) => [x.type, x.value]))
  return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour, min: +p.minute, s: +p.second }
}

/** The pan date at `ms`: the calendar date in New York, YYYY-MM-DD. */
export function panDate(ms: number): string {
  const { y, m, d } = wallClock(ms)
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

/** How far New York's wall clock is ahead of UTC at `ms` (negative: −5 h, or −4 h in summer). */
function offset(ms: number): number {
  const w = wallClock(ms)
  return Date.UTC(w.y, w.m - 1, w.d, w.h, w.min, w.s) - Math.floor(ms / 1000) * 1000
}

/** The moment of the next New York midnight after `ms` (when the next pan unlocks), in ms. */
export function nextPanAt(ms: number): number {
  const { y, m, d } = wallClock(ms)
  const midnight = Date.UTC(y, m - 1, d + 1) // tomorrow 00:00 on New York's clock, read as UTC
  const guess = midnight - offset(ms)
  return midnight - offset(guess) // re-check the offset at that moment (daylight saving)
}

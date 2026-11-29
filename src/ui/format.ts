// Display helpers for dates, countdowns and counts.

import { nextPanAt } from '../content/panTime'

/** "SAT 28 NOV" */
export function formatPanDate(ms: number): string {
  const parts = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).formatToParts(new Date(ms))
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? ''
  return `${get('weekday')} ${get('day')} ${get('month')}`.toUpperCase()
}

/** Time left until the next pan unlocks (midnight in New York, for everyone): "14:02:11". */
export function untilMidnight(ms: number): string {
  const total = Math.max(0, Math.floor((nextPanAt(ms) - ms) / 1000))
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(Math.floor(total / 3600))}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`
}

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six']

/** 3 → "three"; falls back to digits past six. */
export function numberWord(n: number): string {
  return WORDS[n] ?? String(n)
}

/** "2026-11-27" → that local day's midnight, in ms. */
export function dateMs(date: string): number {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d).getTime()
}

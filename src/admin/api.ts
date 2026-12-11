// Typed client for the admin API (scripts/admin/api.mjs), served by `npm run admin`.
import type { Area, Difficulty, Filter, TagValue } from '../engine'

export interface Puzzle {
  id: string
  area: Area
  prompt: string
  poolId: string
  difficulty: Difficulty
  vein: string
  filters: Filter[]
  popPower?: number
  picks?: Record<string, number>
}

export interface Scheduled {
  /** "YYYY-MM-DD-N": round N of that day. */
  key: string
  date: string
  round: number
  number: number
  status: 'past' | 'live' | 'queued'
  puzzle: Puzzle
  summary: { vein: number; verdict: string; favourite: string | null; veinCount: number } | null
  warnings: string[]
}

export interface State {
  today: string
  puzzles: Scheduled[]
}

export interface Named {
  name: string
  share: number
}

export interface Step {
  rule: string
  before: number
  after: number
  /** Of the first answers that reach this sieve, the share it lets through. */
  keep: number
  inBand: boolean
  stillIn: number
  missing: number
  kept: Named[]
  out: Named[]
}

interface Metric {
  value: number
  min: number
  max?: number
  verdict: string
}

export interface Preview {
  problems: string[]
  steps?: Step[]
  difficulty?: { vein: Metric; size: Metric; firstKeeps: Metric; notable: Metric; famous: Metric & { names: string[] } }
  onTarget?: boolean
}

/** An answer, its share of first answers and the sieve that catches it (0–4), or null for the vein. */
export interface Played extends Named {
  caught: number | null
}

export interface Detail extends Scheduled {
  preview: Preview
  pool: { title: string; rules: string; size: number }
  picks: Played[]
  vein: Played[]
}

export interface Found extends Played {
  passes: boolean[]
  values: (TagValue | null)[]
}

async function call<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, { method, headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error ?? `${res.status}`)
  return data as T
}

export const api = {
  state: () => call<State>('GET', '/api/state'),
  round: (key: string) => call<Detail>('GET', `/api/round/${key}`),
  find: (key: string, q: string) => call<Found[]>('GET', `/api/round/${key}/find?q=${encodeURIComponent(q)}`),
  /** `to`: another round's key (the two swap) or a date (its first free round). */
  move: (from: string, to: string) => call<{ swapped: boolean }>('POST', '/api/move', { from, to }),
}

/** 0.069 → "6.9%" */
export const pct = (x: number) => (x >= 0.1 ? (x * 100).toFixed(0) : (x * 100).toFixed(x >= 0.01 ? 1 : 2)) + '%'

/** Calendar arithmetic on YYYY-MM-DD strings (no time zones). */
export function addDays(date: string, n: number) {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)
}

/** "2026-11-30" → "Mon 30 Nov" */
export function dayLabel(date: string) {
  const d = new Date(`${date}T12:00:00Z`)
  return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
}

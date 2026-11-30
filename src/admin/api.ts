// Typed client for the admin API (scripts/admin/api.mjs), served by `npm run admin`.
import type { Difficulty, Filter, TagValue } from '../engine'

export const LEVELS: Difficulty[] = ['easy', 'medium', 'hard', 'expert']

/** A puzzle being written: a puzzle file, possibly incomplete, with an id once scheduled. */
export interface Draft {
  id?: string
  prompt: string
  poolId: string
  difficulty: Difficulty
  vein: string
  filters: Filter[]
  popPower?: number
  picks?: Record<string, number>
}

export interface Scheduled {
  date: string
  number: number
  status: 'past' | 'live' | 'queued'
  puzzle: Draft & { id: string }
  summary: { strike: number; verdict: string; trap: string | null; goldCount: number; fresh: number; freshOk: boolean } | null
  warnings: string[]
}

export interface DraftFile {
  file: string
  draft: Draft | null
  problems: string[]
}

export interface Job {
  id: string
  kind: 'claude' | 'publish'
  title: string
  status: 'running' | 'done' | 'failed'
  log: string[]
  started: number
  ended: number | null
  result: string | null
}

export interface State {
  today: string
  puzzles: Scheduled[]
  drafts: DraftFile[]
  jobs: Job[]
}

export interface TagInfo {
  tag: string
  kind: 'boolean' | 'number' | 'string' | 'list'
  coverage: number
  values?: { value: string | number | boolean; count: number }[]
  min?: number
  max?: number
  p10?: number
  median?: number
  p90?: number
}

export interface PoolInfo {
  id: string
  title: string
  rules: string
  built: string
  size: number
  top: string[]
  tags: TagInfo[]
}

export interface Named {
  name: string
  share: number
}

export interface Freshness {
  filters: { k: number; label: string; kind: string; test: string; verdict: 'fresh' | 'STALE' | 'REPEAT'; where: string[] }[]
  notes: string[]
  fresh: number
  timePlace: number
  kinds: string[]
  ok: boolean
}

export interface Step {
  label: string
  sides: { pass: string; fail: string }
  before: number
  after: number
  cut: number
  /** Of the panners still in, the share on the side that stays in. */
  keep: number
  balanced: boolean
  wording: string[]
  stillIn: number
  missing: number
  kept: Named[]
  out: Named[]
}

export interface Preview {
  problems: string[]
  poolSize?: number
  mostPicked?: Named[]
  steps?: Step[]
  balance?: { bigger: number; mixed: boolean; allInBand: boolean; wordingOk: boolean; ok: boolean }
  trap?: { name: string; shareOfLeft: number } | null
  gold?: { count: number; share: number; names: string[] }
  difficulty?: {
    level: Difficulty
    strike: { value: number; min: number; max: number; verdict: string }
    firstKeeps: { value: number; min: number; verdict: string }
    atClaim: { value: number; max: number; verdict: string }
  }
  onTarget?: boolean
  verify?: { name: string; why: string }[]
  freshness?: Freshness
}

export interface Found {
  id: string
  name: string
  pop: number
  tags: Record<string, TagValue>
}

async function call<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, { method, headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error ?? `${res.status}`)
  return data as T
}

export const api = {
  state: () => call<State>('GET', '/api/state'),
  pools: () => call<PoolInfo[]>('GET', '/api/pools'),
  find: (poolId: string, q: string) => call<Found[]>('GET', `/api/pool/${poolId}/find?q=${encodeURIComponent(q)}`),
  preview: (draft: Draft, date?: string) => call<Preview>('POST', '/api/preview', { draft, date }),
  move: (from: string, to: string) => call<{ swapped: boolean }>('POST', '/api/move', { from, to }),
  scheduleFile: (file: string, date: string) => call<{ date: string; id: string }>('POST', '/api/schedule', { file, date }),
  unschedule: (date: string) => call<{ file: string }>('POST', '/api/unschedule', { date }),
  updatePuzzle: (date: string, draft: Draft) => call('POST', '/api/puzzle', { date, draft }),
  saveDraft: (draft: Draft, file?: string) => call<{ file: string }>('POST', '/api/draft', { draft, file }),
  deleteDraft: (file: string) => call('POST', '/api/draft/delete', { file }),
  /** A new draft (optionally meant for `forDate`), or a revision of a draft ({ file }) or scheduled pan ({ date }). */
  claude: (request: string, opts: { target?: { file: string } | { date: string }; forDate?: string } = {}) => call<{ id: string }>('POST', '/api/claude', { request, ...opts }),
  git: () => call<{ changes: string[] }>('GET', '/api/git'),
  publish: (message: string) => call<{ id: string }>('POST', '/api/publish', { message }),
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

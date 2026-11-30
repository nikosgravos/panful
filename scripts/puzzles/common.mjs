// Shared helpers for the puzzle queue scripts. Mirrors the engine's rules (src/engine) in plain
// JS so drafts can be checked in a second, without a build.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
export const PUZZLES_DIR = join(ROOT, 'src', 'content', 'puzzles')
export const POOLS_DIR = join(ROOT, 'src', 'content', 'pools')
export const DRAFTS_DIR = join(ROOT, 'drafts')

/**
 * Today's pan date, YYYY-MM-DD: the calendar date in New York. Pans change at midnight New York
 * time for every player (see src/content/panTime.ts), so the queue counts New York days too.
 */
export function localDate(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
}

/** A calendar date `n` days after `date` (plain calendar arithmetic, no time zones). */
export function addDays(date, n) {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)
}

/** Scheduled puzzles, oldest first: { date, number, file, puzzle }. */
export function scheduled() {
  if (!existsSync(PUZZLES_DIR)) return []
  return readdirSync(PUZZLES_DIR)
    .filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))
    .sort()
    .map((f, i) => ({ date: f.slice(0, 10), number: i + 1, file: join(PUZZLES_DIR, f), puzzle: JSON.parse(readFileSync(join(PUZZLES_DIR, f), 'utf8')) }))
}

/** Pool ids in src/content/pools. */
export function poolIds() {
  return existsSync(POOLS_DIR) ? readdirSync(POOLS_DIR).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort() : []
}

// Loaded pools, reloaded when the file changes (the admin page stays up while pools are rebuilt).
const pools = new Map()
const loadedAt = new Map()
export function loadPool(id) {
  const file = join(POOLS_DIR, `${id}.json`)
  if (!existsSync(file)) throw new Error(`No pool "${id}" in src/content/pools (build it with: npm run pool:build ${id})`)
  const mtime = statSync(file).mtimeMs
  if (!pools.has(id) || loadedAt.get(id) !== mtime) {
    loadedAt.set(id, mtime)
    const data = JSON.parse(readFileSync(file, 'utf8'))
    const norm = (t) => t.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
    // Derived tags, as the engine's makeAnswer adds them.
    for (const a of data.answers) {
      // As the engine: a trailing bracketed disambiguation, "The Office (2001)", doesn't count.
      const bare = a.name.replace(/\s*\([^()]*\)\s*$/, '').trim() || a.name
      a.tags.letters = norm(bare).replace(/[^a-z]/g, '').length
      a.tags.words = bare.split(/\s+/).filter((w) => /[a-z0-9]/i.test(w)).length
    }
    pools.set(id, data)
  }
  return pools.get(id)
}

const OPS = ['==', '!=', '<', '<=', '>', '>=', 'includes', 'excludes']

/**
 * Difficulty levels: the share of panners who should strike gold, how many filter 1 should keep and
 * how many may reach the Claim Jumper. Mirrors DIFFICULTY, BALANCE and NEGATION in
 * src/engine/audit.ts (src/content/sync.test.ts fails if they drift). `npm run check-puzzles` runs
 * the full audit.
 */
export const DIFFICULTY = {
  easy: { min: 0.04, max: 0.12, firstKeeps: 0.5, atClaim: 0.2 },
  medium: { min: 0.015, max: 0.06, firstKeeps: 0.4, atClaim: 0.12 },
  hard: { min: 0.005, max: 0.03, firstKeeps: 0.35, atClaim: 0.07 },
  expert: { min: 0.0015, max: 0.012, firstKeeps: 0.35, atClaim: 0.04 },
}

/** Coin-flip sides: the share kept by each filter, and how often the smaller and bigger side must stay in. */
export const BALANCE = { min: 0.35, max: 0.65, minEachWay: 1 }

/** A "not X" side: the catch-all that statistics favour. */
export const NEGATION = /\b(not|non|no|never|none|neither|nor|without|other|others|elsewhere|anywhere|anything|everything)\b|n't\b/i

/** Wording problems with a filter's sides (mirrors sideWording in the engine). */
export function sideWording(sides) {
  const out = []
  for (const [k, s] of Object.entries(sides ?? {})) if (NEGATION.test(s)) out.push(`the ${k === 'pass' ? 'stays-in' : 'knocked-out'} side "${s}" is a "not X" side; name what it is instead`)
  const words = (s) => String(s).trim().split(/\s+/).length
  if (sides?.pass && sides?.fail && Math.abs(words(sides.pass) - words(sides.fail)) > 3) out.push(`the sides differ a lot in length ("${sides.pass}" / "${sides.fail}"); a much longer side looks like the catch-all`)
  return out
}

export function fits(answer, test) {
  const v = answer.tags[test.tag]
  if (v === undefined) return false
  if (test.op === 'includes') return Array.isArray(v) && v.includes(String(test.value))
  if (test.op === 'excludes') return Array.isArray(v) && !v.includes(String(test.value))
  if (Array.isArray(v)) return false
  switch (test.op) {
    case '==': return v === test.value
    case '!=': return v !== test.value
    case '<': return typeof v === 'number' && v < test.value
    case '<=': return typeof v === 'number' && v <= test.value
    case '>': return typeof v === 'number' && v > test.value
    case '>=': return typeof v === 'number' && v >= test.value
    default: return false
  }
}

/** Problems with a draft's shape, its pool and its tags. Empty = fine. */
export function checkDraft(draft) {
  const problems = []
  if (!draft.prompt?.trim()) problems.push('missing "prompt"')
  if (!draft.poolId) problems.push('missing "poolId"')
  if (!Array.isArray(draft.filters) || draft.filters.length !== 5) problems.push('needs exactly 5 filters')
  if (!draft.vein?.trim?.()) problems.push('needs a "vein": a short name for what the gold answers share, revealed after the pan (e.g. "Solo hits sung only by women")')
  if (!DIFFICULTY[draft.difficulty]) problems.push(`needs "difficulty": one of ${Object.keys(DIFFICULTY).join(', ')}`)
  let pool = null
  try {
    pool = draft.poolId ? loadPool(draft.poolId) : null
  } catch (e) {
    problems.push(e.message)
  }
  ;(draft.filters ?? []).forEach((f, k) => {
    for (const field of ['label', 'text', 'receipt']) if (!f[field]?.trim?.()) problems.push(`filter ${k + 1}: missing "${field}"`)
    for (const side of ['pass', 'fail']) if (!f.sides?.[side]?.trim?.()) problems.push(`filter ${k + 1}: missing "sides.${side}" (the two halves shown before the reveal)`)
    if (f.hint !== undefined) problems.push(`filter ${k + 1}: "hint" is no longer used; show the cutoff as "sides": { "pass", "fail" }`)
    if (!f.test?.tag) problems.push(`filter ${k + 1}: missing test.tag`)
    else if (!OPS.includes(f.test.op)) problems.push(`filter ${k + 1}: unknown op "${f.test.op}"`)
    else if (pool && !pool.answers.some((a) => a.tags[f.test.tag] !== undefined)) problems.push(`filter ${k + 1}: no answer in pool "${draft.poolId}" has a "${f.test.tag}" tag`)
  })
  return problems
}

/** The answer the Claim Jumper takes in a puzzle: the most-picked answer that fits all five. */
export function trapOf(puzzle) {
  let pool
  try {
    pool = loadPool(puzzle.poolId).answers
  } catch {
    return null
  }
  const power = puzzle.popPower ?? 3
  const weight = (a) => (puzzle.picks ? (puzzle.picks[a.id] ?? 0) : (a.pop ?? 0) ** power)
  let best = null
  for (const a of pool) if (puzzle.filters.every((f) => fits(a, f.test)) && (!best || weight(a) > weight(best))) best = a
  return best?.name ?? null
}

/** The ids of a puzzle's gold answers: everything that fits all five except the Claim Jumper's target. */
export function goldOf(puzzle) {
  let pool
  try {
    pool = loadPool(puzzle.poolId).answers
  } catch {
    return null
  }
  const fitting = pool.filter((a) => puzzle.filters.every((f) => fits(a, f.test)))
  const trap = trapOf(puzzle)
  return new Set(fitting.filter((a) => a.name !== trap).map((a) => a.id))
}

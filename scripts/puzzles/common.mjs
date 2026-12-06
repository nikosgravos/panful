// Shared helpers for the puzzle queue scripts. Mirrors the engine's rules (src/engine) in plain
// JS so drafts can be checked in a second, without a build.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { countLetters, countWords } from '../util.mjs'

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

/** Rounds in a day. */
export const ROUND_COUNT = 5

/** The areas; a day's five rounds come from five different ones. Mirrors AREAS in src/engine/game.ts. */
export const AREAS = ['food', 'home', 'nature', 'world', 'sport', 'music', 'screen', 'games', 'culture']

/** A round's file name: YYYY-MM-DD-N.json, N = the round (1–5). Its key is the name without .json. */
export const SLOT_FILE = /^(\d{4}-\d{2}-\d{2})-([1-5])\.json$/
export const SLOT_KEY = /^(\d{4}-\d{2}-\d{2})-([1-5])$/

/**
 * Scheduled rounds, oldest first: { key, date, round, number, file, puzzle }. `number` is the
 * day's number (the earliest day is #1); `key` is "YYYY-MM-DD-N".
 */
export function scheduled() {
  if (!existsSync(PUZZLES_DIR)) return []
  const files = readdirSync(PUZZLES_DIR).filter((f) => SLOT_FILE.test(f)).sort()
  const days = [...new Set(files.map((f) => f.slice(0, 10)))]
  return files.map((f) => {
    const [, date, round] = SLOT_FILE.exec(f)
    return { key: f.slice(0, -5), date, round: Number(round), number: days.indexOf(date) + 1, file: join(PUZZLES_DIR, f), puzzle: JSON.parse(readFileSync(join(PUZZLES_DIR, f), 'utf8')) }
  })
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
  if (!existsSync(file)) throw new Error(`No pool "${id}" in src/content/pools (write scripts/pools/lists/${id}.txt, then: npm run pool:list ${id})`)
  const mtime = statSync(file).mtimeMs
  if (!pools.has(id) || loadedAt.get(id) !== mtime) {
    loadedAt.set(id, mtime)
    const data = JSON.parse(readFileSync(file, 'utf8'))
    // Derived tags, as the engine's makeAnswer adds them.
    for (const a of data.answers) {
      a.tags.letters = countLetters(a.name)
      a.tags.words = countWords(a.name)
    }
    pools.set(id, data)
  }
  return pools.get(id)
}

const OPS = ['==', '!=', '<', '<=', '>', '>=', 'includes', 'excludes']

/**
 * Difficulty levels, as the audit's targets: the share of first answers already in the vein, how
 * much sieve 1 lets through, how many answers the vein holds, how many are well known, and how many of the 10
 * best-known answers may be in the vein. Mirrors DIFFICULTY in src/engine/audit.ts
 * (src/content/sync.test.ts fails if they drift). `npm run check-puzzles` runs the full audit.
 */
export const DIFFICULTY = {
  easy: { min: 0.04, max: 0.2, firstKeeps: 0.5, notable: 3, famous: 2, size: [4, 10] },
  medium: { min: 0.015, max: 0.1, firstKeeps: 0.4, notable: 2, famous: 1, size: [3, 8] },
  hard: { min: 0.005, max: 0.05, firstKeeps: 0.35, notable: 1, famous: 1, size: [3, 6] },
}

/** What each sieve should let through of the first answers that reach it, and how much broader than the one above it it may be. Mirrors AUDIT_TARGETS. */
export const SHAPE = { min: 0.15, max: 0.85, reorder: 0.2, ruleLength: 30 }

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
  if (!Array.isArray(draft.filters) || draft.filters.length !== 5) problems.push('needs exactly 5 sieves ("filters")')
  if (!draft.vein?.trim?.()) problems.push('needs a "vein": a short name for what the vein answers share, revealed after the day (e.g. "Spiders with two-word names")')
  if (!DIFFICULTY[draft.difficulty]) problems.push(`needs "difficulty": one of ${Object.keys(DIFFICULTY).join(', ')}`)
  if (!AREAS.includes(draft.area)) problems.push(`needs "area": one of ${AREAS.join(', ')} (a day's five rounds come from five different areas)`)
  let pool = null
  try {
    pool = draft.poolId ? loadPool(draft.poolId) : null
  } catch (e) {
    problems.push(e.message)
  }
  ;(draft.filters ?? []).forEach((f, k) => {
    if (!f.rule?.trim?.()) problems.push(`sieve ${k + 1}: missing "rule" (what it lets through, in a few plain words)`)
    else if (f.rule.length > SHAPE.ruleLength) problems.push(`sieve ${k + 1}: "${f.rule}" is ${f.rule.length} characters; keep rules to ${SHAPE.ruleLength} so they read in a glance`)
    for (const old of ['label', 'sides', 'text', 'receipt', 'missingReceipt', 'hint']) if (f[old] !== undefined) problems.push(`sieve ${k + 1}: "${old}" is no longer used; a sieve is just { rule, test, ifMissing? }`)
    if (!f.test?.tag) problems.push(`sieve ${k + 1}: missing test.tag`)
    else if (!OPS.includes(f.test.op)) problems.push(`sieve ${k + 1}: unknown op "${f.test.op}"`)
    else if (pool && !pool.answers.some((a) => a.tags[f.test.tag] !== undefined)) problems.push(`sieve ${k + 1}: no answer in pool "${draft.poolId}" has a "${f.test.tag}" tag`)
  })
  return problems
}

/** The vein's favourite: the most-picked answer that passes all five (the obvious strike). */
export function favouriteOf(puzzle) {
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

/** The ids of a puzzle's vein: every answer that passes all five sieves. */
export function goldOf(puzzle) {
  let pool
  try {
    pool = loadPool(puzzle.poolId).answers
  } catch {
    return null
  }
  return new Set(pool.filter((a) => puzzle.filters.every((f) => fits(a, f.test))).map((a) => a.id))
}

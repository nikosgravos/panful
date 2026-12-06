// Changes to the schedule and the drafts, shared by `npm run puzzle:add` and the admin page.
// Rounds live in src/content/puzzles/YYYY-MM-DD-N.json (N = 1–5, the day's round); a round is
// addressed by its key "YYYY-MM-DD-N". Drafts live in drafts/*.json (not committed).

import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { DRAFTS_DIR, PUZZLES_DIR, ROUND_COUNT, SLOT_KEY, checkDraft, scheduled } from './common.mjs'
import { blockingProblems, previewDraft } from './preview.mjs'

/** Shape problems, then a question asked twice or a vein too small: any of them blocks scheduling. */
function scheduleProblems(draft) {
  const shape = checkDraft(draft)
  return shape.length ? shape : blockingProblems(previewDraft(draft))
}

const NL = String.fromCharCode(10)
const listed = (lead, items) => [lead, ...items.map((p) => `- ${p}`)].join(NL)

const DATE = /^\d{4}-\d{2}-\d{2}$/
const fileOf = (key) => join(PUZZLES_DIR, `${key}.json`)
const keyOf = (date, round) => `${date}-${round}`
const write = (file, data) => writeFileSync(file, JSON.stringify(data, null, 2) + NL)

/** The first free round on `date`, or null when the day is full. */
export function freeSlot(date) {
  for (let r = 1; r <= ROUND_COUNT; r++) if (!existsSync(fileOf(keyOf(date, r)))) return keyOf(date, r)
  return null
}

/** `where`: a key (that exact round) or a date (its first free round). Throws when there's no room. */
function slotFor(where) {
  if (SLOT_KEY.test(where)) return where
  if (!DATE.test(where)) throw new Error('give a date (YYYY-MM-DD) or a round (YYYY-MM-DD-N)')
  const key = freeSlot(where)
  if (!key) throw new Error(`${where} already has its ${ROUND_COUNT} rounds`)
  return key
}

/** Areas already on a day, leaving out one round. */
const areasOn = (date, exceptKey) => scheduled().filter((p) => p.date === date && p.key !== exceptKey).map((p) => p.puzzle.area)

/** "songs-women" → itself if free, else "songs-women-2", "songs-women-3" … */
export function uniqueId(raw, taken) {
  const base = String(raw).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'pan'
  let id = base
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`
  return id
}

/** A round file's fields, in a stable order. */
function puzzleFields(id, draft) {
  const { area, prompt, poolId, difficulty, vein, filters, picks, popPower } = draft
  return { id, area, prompt, poolId, difficulty, vein, filters, ...(picks ? { picks } : {}), ...(popPower ? { popPower } : {}) }
}

/**
 * Puts a draft on `where`: a date (its first free round) or a free round's key. A day's rounds
 * come from different areas. The round keeps the draft's "id" if it has one, else gets one from
 * `name` (made unique). A draft file in drafts/ moves to drafts/queued/.
 */
export function queueDraft(draft, where, { file, name } = {}) {
  const problems = scheduleProblems(draft)
  if (problems.length) throw new Error(listed('Not queued:', problems))
  const key = slotFor(where)
  const date = key.slice(0, 10)
  if (existsSync(fileOf(key))) throw new Error(`${key} already has a round`)
  if (areasOn(date).includes(draft.area)) throw new Error(`${date} already has a "${draft.area}" round; a day's rounds come from three different areas`)
  const taken = new Set(scheduled().map((p) => p.puzzle.id))
  const id = draft.id && !taken.has(draft.id) ? draft.id : uniqueId(draft.id ?? name ?? (file ? basename(file, '.json') : draft.prompt), taken)
  mkdirSync(PUZZLES_DIR, { recursive: true })
  write(fileOf(key), puzzleFields(id, draft))
  if (file && resolve(file).startsWith(resolve(DRAFTS_DIR)) && existsSync(file)) {
    const done = join(DRAFTS_DIR, 'queued')
    mkdirSync(done, { recursive: true })
    renameSync(file, join(done, `${key}-${basename(file)}`))
  }
  return { key, date, id }
}

/**
 * Moves the round `from` (a key) to `toWhere`: a key (if that round is taken, the two swap) or a
 * date (its first free round).
 */
export function movePuzzle(from, toWhere) {
  if (!SLOT_KEY.test(from)) throw new Error('from must be a round: YYYY-MM-DD-N')
  if (!existsSync(fileOf(from))) throw new Error(`${from} has no round`)
  if (DATE.test(toWhere) && toWhere === from.slice(0, 10)) return { swapped: false }
  const to = slotFor(toWhere)
  if (from === to) return { swapped: false }
  if (existsSync(fileOf(to))) {
    const tmp = join(PUZZLES_DIR, `.swap-${Date.now()}.tmp`)
    renameSync(fileOf(to), tmp)
    renameSync(fileOf(from), fileOf(to))
    renameSync(tmp, fileOf(from))
    return { swapped: true }
  }
  renameSync(fileOf(from), fileOf(to))
  return { swapped: false }
}

/** Takes the round `key` off the schedule and back into drafts/ (it keeps its id). */
export function unschedulePuzzle(key) {
  if (!SLOT_KEY.test(key) || !existsSync(fileOf(key))) throw new Error(`${key} has no round`)
  const puzzle = JSON.parse(readFileSync(fileOf(key), 'utf8'))
  const file = freeDraftFile(puzzle.id)
  mkdirSync(DRAFTS_DIR, { recursive: true })
  write(file, puzzle)
  unlinkSync(fileOf(key))
  return { file: relative(file) }
}

/** Replaces the round `key` (keeping its permanent id). */
export function updatePuzzle(key, draft) {
  if (!SLOT_KEY.test(key) || !existsSync(fileOf(key))) throw new Error(`${key} has no round`)
  const problems = scheduleProblems(draft)
  if (problems.length) throw new Error(listed('Not saved:', problems))
  if (areasOn(key.slice(0, 10), key).includes(draft.area)) throw new Error(`${key.slice(0, 10)} already has a "${draft.area}" round`)
  const { id } = JSON.parse(readFileSync(fileOf(key), 'utf8'))
  write(fileOf(key), puzzleFields(id, draft))
}

// Drafts.

const relative = (file) => `drafts/${basename(file)}`
const draftPath = (file) => {
  const path = join(DRAFTS_DIR, basename(file))
  if (!path.endsWith('.json')) throw new Error('drafts are .json files')
  return path
}
function freeDraftFile(name) {
  const taken = new Set(existsSync(DRAFTS_DIR) ? readdirSync(DRAFTS_DIR).map((f) => f.replace(/\.json$/, '')) : [])
  return join(DRAFTS_DIR, `${uniqueId(name, taken)}.json`)
}

/** Drafts waiting in drafts/ (not the queued copies): { file, draft, problems }. */
export function listDrafts() {
  if (!existsSync(DRAFTS_DIR)) return []
  return readdirSync(DRAFTS_DIR)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => {
      try {
        const draft = JSON.parse(readFileSync(join(DRAFTS_DIR, f), 'utf8'))
        return { file: `drafts/${f}`, draft, problems: checkDraft(draft) }
      } catch (e) {
        return { file: `drafts/${f}`, draft: null, problems: [`not valid JSON: ${e.message}`] }
      }
    })
}

/** Saves a draft: over `file` when given, else as a new drafts/<name>.json. Returns its path. */
export function saveDraft(draft, file) {
  mkdirSync(DRAFTS_DIR, { recursive: true })
  const path = file ? draftPath(file) : freeDraftFile(draft.id ?? draft.vein ?? draft.prompt ?? 'draft')
  write(path, draft)
  return relative(path)
}

export function deleteDraft(file) {
  const path = draftPath(file)
  if (existsSync(path)) unlinkSync(path)
}

/** Where a draft lives on disk (for queueDraft's move to drafts/queued/). */
export const draftFile = (file) => draftPath(file)

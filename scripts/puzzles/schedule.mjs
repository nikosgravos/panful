// Changes to the schedule and the drafts, shared by `npm run puzzle:add` and the admin page.
// Puzzles live in src/content/puzzles/YYYY-MM-DD.json; drafts in drafts/*.json (not committed).

import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { DRAFTS_DIR, PUZZLES_DIR, checkDraft, coinFlipProblems, scheduled } from './common.mjs'
import { previewDraft } from './preview.mjs'

/** Shape problems, then coin-flip problems (lopsided splits, catch-all sides): any of them blocks scheduling. */
function scheduleProblems(draft) {
  const shape = checkDraft(draft)
  return shape.length ? shape : coinFlipProblems(previewDraft(draft))
}

const DATE = /^\d{4}-\d{2}-\d{2}$/
const fileOf = (date) => join(PUZZLES_DIR, `${date}.json`)
const write = (file, data) => writeFileSync(file, JSON.stringify(data, null, 2) + '\n')

/** "songs-women" → itself if free, else "songs-women-2", "songs-women-3" … */
export function uniqueId(raw, taken) {
  const base = String(raw).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'pan'
  let id = base
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`
  return id
}

/** A puzzle file's fields, in a stable order. */
function puzzleFields(id, draft) {
  const { prompt, poolId, difficulty, vein, filters, picks, popPower } = draft
  return { id, prompt, poolId, difficulty, vein, filters, ...(picks ? { picks } : {}), ...(popPower ? { popPower } : {}) }
}

/**
 * Puts a draft on `date` (which must be free). The puzzle keeps the draft's "id" if it has one,
 * else gets one from `name` (made unique). A draft file in drafts/ moves to drafts/queued/.
 */
export function queueDraft(draft, date, { file, name } = {}) {
  if (!DATE.test(date)) throw new Error('date must be YYYY-MM-DD')
  const problems = scheduleProblems(draft)
  if (problems.length) throw new Error(`Not queued:\n- ${problems.join('\n- ')}`)
  if (existsSync(fileOf(date))) throw new Error(`${date} already has a puzzle`)
  const taken = new Set(scheduled().map((p) => p.puzzle.id))
  const id = draft.id && !taken.has(draft.id) ? draft.id : uniqueId(draft.id ?? name ?? (file ? basename(file, '.json') : draft.prompt), taken)
  mkdirSync(PUZZLES_DIR, { recursive: true })
  write(fileOf(date), puzzleFields(id, draft))
  if (file && resolve(file).startsWith(resolve(DRAFTS_DIR)) && existsSync(file)) {
    const done = join(DRAFTS_DIR, 'queued')
    mkdirSync(done, { recursive: true })
    renameSync(file, join(done, `${date}-${basename(file)}`))
  }
  return { date, id }
}

/** Moves the puzzle on `from` to `to`; if `to` has a puzzle, the two swap days. */
export function movePuzzle(from, to) {
  if (!DATE.test(from) || !DATE.test(to)) throw new Error('dates must be YYYY-MM-DD')
  if (from === to) return { swapped: false }
  if (!existsSync(fileOf(from))) throw new Error(`${from} has no puzzle`)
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

/** Takes the puzzle off `date` and back into drafts/ (it keeps its id, so scores stay with it). */
export function unschedulePuzzle(date) {
  if (!existsSync(fileOf(date))) throw new Error(`${date} has no puzzle`)
  const puzzle = JSON.parse(readFileSync(fileOf(date), 'utf8'))
  const file = freeDraftFile(puzzle.id)
  mkdirSync(DRAFTS_DIR, { recursive: true })
  write(file, puzzle)
  unlinkSync(fileOf(date))
  return { file: relative(file) }
}

/** Replaces the puzzle on `date` (keeping its permanent id). */
export function updatePuzzle(date, draft) {
  if (!existsSync(fileOf(date))) throw new Error(`${date} has no puzzle`)
  const problems = scheduleProblems(draft)
  if (problems.length) throw new Error(`Not saved:\n- ${problems.join('\n- ')}`)
  const { id } = JSON.parse(readFileSync(fileOf(date), 'utf8'))
  write(fileOf(date), puzzleFields(id, draft))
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

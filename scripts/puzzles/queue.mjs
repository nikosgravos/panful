// The puzzle queue. Puzzles live in src/content/puzzles/YYYY-MM-DD.json and unlock on that day
// (New York's date: pans change at midnight New York time for everyone); future ones stay hidden.
//
//   npm run puzzle:list                       the schedule: live, unlocked, queued
//   npm run puzzle:add drafts/a.json [b.json…] queue drafts on the next free days, in order
//   npm run puzzle:add drafts/a.json -- --date 2026-12-25   queue on a specific future day
//
// A puzzle added today unlocks tomorrow at the earliest. Adding several queues one per day after
// the last scheduled puzzle. Commit and push afterwards; the site unlocks each day on its own.

import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { DRAFTS_DIR, PUZZLES_DIR, addDays, checkDraft, localDate, scheduled, trapOf, goldOf } from './common.mjs'
import { FRESH, formatFreshness, freshness } from './freshness.mjs'

const [cmd, ...args] = process.argv.slice(2)
const today = localDate()

function list() {
  const all = scheduled()
  if (!all.length) return console.log('No puzzles scheduled.')
  for (const { date, number, puzzle } of all) {
    const days = Math.round((new Date(date) - new Date(today)) / 86400000)
    const status = date === today ? 'LIVE TODAY' : date < today ? 'unlocked' : `queued · unlocks in ${days} day${days === 1 ? '' : 's'}`
    console.log(`${date}  #${String(number).padEnd(3)} ${puzzle.prompt.padEnd(28)} ${`[${puzzle.poolId}]`.padEnd(12)} ${(puzzle.difficulty ?? 'medium').padEnd(7)} ${status}`)
  }
  const last = all[all.length - 1].date
  const ahead = Math.round((new Date(last) - new Date(today)) / 86400000)
  const gaps = []
  for (let d = today; d <= last; d = addDays(d, 1)) if (!all.some((p) => p.date === d)) gaps.push(d)
  console.log(`\nQueued through ${last} (${Math.max(0, ahead)} day${ahead === 1 ? '' : 's'} ahead).${gaps.length ? ` Days with no puzzle (the previous one stays up): ${gaps.join(', ')}` : ''}`)
}

/** "songs-women" → itself if free, else "songs-women-2", "songs-women-3" … */
function uniqueId(raw, taken) {
  const base = raw.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'pan'
  let id = base
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`
  return id
}

function add() {
  const dateFlag = args.indexOf('--date')
  let fixed = dateFlag >= 0 ? args[dateFlag + 1] : null
  const files = args.filter((a, i) => dateFlag < 0 || (i !== dateFlag && i !== dateFlag + 1))
  if (!files.length) throw new Error('usage: npm run puzzle:add <draft.json> [more drafts…] [-- --date YYYY-MM-DD]')
  if (fixed && !/^\d{4}-\d{2}-\d{2}$/.test(fixed)) throw new Error('--date must be YYYY-MM-DD')
  // Today is allowed while it has no puzzle of its own and nothing is scheduled after it, so
  // no released puzzle changes number.
  const latest = scheduled().at(-1)?.date ?? ''
  if (fixed && (fixed < today || (fixed === today && latest > today))) throw new Error('--date must be in the future, or today when today has no puzzle yet (released puzzles keep their numbers)')
  if (fixed && files.length > 1) throw new Error('--date works with one draft at a time')

  // Check every draft before queuing any.
  const drafts = files.map((f) => ({ file: f, draft: JSON.parse(readFileSync(f, 'utf8')) }))
  const bad = drafts.flatMap(({ file, draft }) => checkDraft(draft).map((p) => `${file}: ${p}`))
  if (bad.length) throw new Error(`Not queued:\n- ${bad.join('\n- ')}`)

  mkdirSync(PUZZLES_DIR, { recursive: true })
  const taken = new Set(scheduled().map((p) => p.date))
  const takenIds = new Set(scheduled().map((p) => p.puzzle.id))
  let next = scheduled().reduce((d, p) => (p.date >= d ? addDays(p.date, 1) : d), addDays(today, 1))
  for (const { file, draft } of drafts) {
    let date = fixed
    if (!date) {
      while (taken.has(next)) next = addDays(next, 1)
      date = next
      next = addDays(next, 1)
    } else if (taken.has(date)) throw new Error(`${date} already has a puzzle`)
    taken.add(date)
    const { prompt, poolId, difficulty, vein, filters, picks, popPower } = draft
    // A permanent id (saved scores are kept under it, so the puzzle can later move to another
    // date): the draft's own "id", else its file name, made unique.
    const id = uniqueId(draft.id ?? basename(file, '.json'), takenIds)
    takenIds.add(id)
    writeFileSync(join(PUZZLES_DIR, `${date}.json`), JSON.stringify({ id, prompt, poolId, difficulty, vein, filters, ...(picks ? { picks } : {}), ...(popPower ? { popPower } : {}) }, null, 2) + '\n')
    // The draft is now in the queue; keep a copy out of the way.
    if (file.startsWith(DRAFTS_DIR) || file.replaceAll('\\', '/').startsWith('drafts/')) {
      const done = join(DRAFTS_DIR, 'queued')
      mkdirSync(done, { recursive: true })
      renameSync(file, join(done, `${date}-${basename(file)}`))
    }
    console.log(`Queued "${prompt}" (${difficulty}) for ${date}`)
    const r = freshness(draft, scheduled().filter((p) => p.date < date), trapOf, goldOf)
    if (!r.ok) console.log(formatFreshness(r).split('\n').map((l) => '  ' + l).join('\n'))
  }
  console.log('\nNext: npm run check-puzzles (full fairness audit), then commit and push.')
}

/** Freshness of every scheduled puzzle against the ones before it. */
function fresh() {
  const all = scheduled()
  all.forEach((p, i) => {
    const r = freshness(p.puzzle, all.slice(0, i), trapOf, goldOf)
    const flags = [...r.filters.filter((f) => f.verdict !== 'fresh').map((f) => `${f.label} ${f.verdict.toLowerCase()}`), ...r.notes]
    console.log(`${p.date}  #${String(p.number).padEnd(3)} ${p.puzzle.prompt.padEnd(22)} ${String(r.fresh)}/5 fresh ${r.ok ? '' : ' ← ' + flags.join('; ')}`)
  })
  console.log(`\nFresh = neither the same filter as in the last ${FRESH.repeatWindow} puzzles nor the same fact as in the last ${FRESH.staleWindow} on that list. Details: npm run puzzle:try <file>.`)
}

try {
  if (cmd === 'list') list()
  else if (cmd === 'fresh') fresh()
  else if (cmd === 'add') add()
  else console.log('usage: node scripts/puzzles/queue.mjs list | fresh | add <draft.json…> [--date YYYY-MM-DD]')
} catch (e) {
  console.error(e.message)
  process.exit(1)
}

if (!existsSync(DRAFTS_DIR)) mkdirSync(DRAFTS_DIR, { recursive: true })

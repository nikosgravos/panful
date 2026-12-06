// The puzzle queue. A day is five rounds from five different areas; round N of a day lives in
// src/content/puzzles/YYYY-MM-DD-N.json and unlocks on that day (New York's date: pans change at
// midnight New York time for everyone); future days stay hidden.
//
//   npm run puzzle:list                        the schedule: live, unlocked, queued
//   npm run puzzle:add drafts/a.json [b.json…] queue drafts in the next free rounds, in order
//   npm run puzzle:add drafts/a.json -- --date 2026-12-25   queue in that day's first free round
//
// A round added today goes on tomorrow at the earliest. Drafts fill days in order, skipping a day
// that already has a round from the draft's area. Commit and push afterwards; the site unlocks
// each day on its own.

import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { DRAFTS_DIR, ROUND_COUNT, addDays, checkDraft, favouriteOf, goldOf, localDate, scheduled } from './common.mjs'
import { blockingProblems, previewDraft } from './preview.mjs'
import { FRESH, formatFreshness, freshness } from './freshness.mjs'
import { queueDraft } from './schedule.mjs'

const [cmd, ...args] = process.argv.slice(2)
const today = localDate()
const NL = String.fromCharCode(10)

function list() {
  const all = scheduled()
  if (!all.length) return console.log('No rounds scheduled.')
  const dates = [...new Set(all.map((p) => p.date))]
  for (const date of dates) {
    const rounds = all.filter((p) => p.date === date)
    const days = Math.round((new Date(date) - new Date(today)) / 86400000)
    const status = date === today ? 'LIVE TODAY' : date < today ? 'unlocked' : `queued · unlocks in ${days} day${days === 1 ? '' : 's'}`
    console.log(`${date}  #${String(rounds[0].number).padEnd(3)} ${status}${rounds.length < ROUND_COUNT ? `  (only ${rounds.length} of ${ROUND_COUNT} rounds)` : ''}`)
    for (const { round, puzzle } of rounds) console.log(`   ${round}. ${(puzzle.area ?? '?').padEnd(8)} ${puzzle.prompt.padEnd(30)} ${`[${puzzle.poolId}]`.padEnd(18)} ${puzzle.difficulty ?? 'medium'}`)
  }
  const last = dates.at(-1)
  const ahead = Math.round((new Date(last) - new Date(today)) / 86400000)
  const gaps = []
  for (let d = today; d <= last; d = addDays(d, 1)) if (!dates.includes(d)) gaps.push(d)
  console.log(`${NL}Queued through ${last} (${Math.max(0, ahead)} day${ahead === 1 ? '' : 's'} ahead).${gaps.length ? ` Days with no rounds (the previous day stays up): ${gaps.join(', ')}` : ''}`)
}

function add() {
  const dateFlag = args.indexOf('--date')
  const fixed = dateFlag >= 0 ? args[dateFlag + 1] : null
  const files = args.filter((a, i) => dateFlag < 0 || (i !== dateFlag && i !== dateFlag + 1))
  if (!files.length) throw new Error('usage: npm run puzzle:add <draft.json> [more drafts…] [-- --date YYYY-MM-DD]')
  if (fixed && !/^\d{4}-\d{2}-\d{2}$/.test(fixed)) throw new Error('--date must be YYYY-MM-DD')
  // Today is allowed while nothing is scheduled after it, so no released day changes number.
  const latest = scheduled().at(-1)?.date ?? ''
  if (fixed && (fixed < today || (fixed === today && latest > today))) throw new Error('--date must be in the future, or today when nothing is scheduled after it (released days keep their numbers)')

  // Check every draft before queuing any.
  const drafts = files.map((f) => ({ file: f, draft: JSON.parse(readFileSync(f, 'utf8')) }))
  // Shape first, then five different questions and a vein big enough to find: these block queueing.
  const bad = drafts.flatMap(({ file, draft }) => {
    const shape = checkDraft(draft)
    return (shape.length ? shape : blockingProblems(previewDraft(draft))).map((p) => `${file}: ${p}`)
  })
  if (bad.length) throw new Error(['Not queued:', ...bad.map((b) => `- ${b}`)].join(NL))

  const roomOn = (date, area) => {
    const on = scheduled().filter((p) => p.date === date)
    return on.length < ROUND_COUNT && !on.some((p) => p.puzzle.area === area)
  }
  for (const { file, draft } of drafts) {
    let date = fixed
    if (!date) {
      // The first day from tomorrow with room for this area.
      date = addDays(today, 1)
      while (!roomOn(date, draft.area)) date = addDays(date, 1)
    } else if (!roomOn(date, draft.area)) throw new Error(`${date} is full, or already has a "${draft.area}" round`)
    const { key } = queueDraft(draft, date, { file })
    console.log(`Queued "${draft.prompt}" (${draft.area}, ${draft.difficulty}) as ${key}`)
    const r = freshness(draft, scheduled().filter((p) => p.key < key), favouriteOf, goldOf)
    if (!r.ok) console.log(formatFreshness(r).split(NL).map((l) => '  ' + l).join(NL))
  }
  console.log(`${NL}Next: npm run check-puzzles (the full audit), then commit and push.`)
}

/** Freshness of every scheduled round against the ones before it. */
function fresh() {
  const all = scheduled()
  all.forEach((p, i) => {
    const r = freshness(p.puzzle, all.slice(0, i), favouriteOf, goldOf)
    const flags = [...r.filters.filter((f) => f.verdict !== 'fresh').map((f) => `${f.rule} ${f.verdict.toLowerCase()}`), ...r.notes]
    console.log(`${p.key}  #${String(p.number).padEnd(3)} ${p.puzzle.prompt.padEnd(30)} ${String(r.fresh)}/5 fresh ${r.ok ? '' : ' ← ' + flags.join('; ')}`)
  })
  console.log(`${NL}Fresh = neither the same sieve as in the last ${FRESH.repeatWindow} rounds nor the same fact as in the last ${FRESH.staleWindow} on that list. Details: npm run puzzle:try <file>.`)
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

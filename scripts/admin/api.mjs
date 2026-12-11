// The admin page's API (npm run admin). A Vite plugin, so it only exists in the local admin
// server: never in the built site. It reads the same files as the puzzle scripts,
// src/content/puzzles/YYYY-MM-DD-N.json (round N of a day; its key is the name without .json), and
// only ever writes them to move rounds between days.
//
//   GET  /api/state                   the schedule, each round with a summary and warnings
//   GET  /api/round/<key>             how a round plays out: sieves, picks, the whole vein
//   GET  /api/round/<key>/find?q=…    answers matching q, with the sieve that catches each
//   POST /api/move  { from, to }      move a round (from: a key; to: a key, swapping, or a date)

import { statSync } from 'node:fs'
import { join } from 'node:path'
import { POOLS_DIR, ROUND_COUNT, fits, loadPool, localDate, scheduled } from '../puzzles/common.mjs'
import { previewDraft } from '../puzzles/preview.mjs'
import { movePuzzle } from '../puzzles/schedule.mjs'
import { normalize as norm } from '../util.mjs'

// Previews are cached by the puzzle, the puzzles before it and the pool's build time.
const previews = new Map()
function cachedPreview(puzzle, history) {
  let built = 0
  try {
    built = statSync(join(POOLS_DIR, `${puzzle.poolId}.json`)).mtimeMs
  } catch {
    // No pool: previewDraft reports it.
  }
  const key = JSON.stringify([puzzle, history.map((h) => [h.date, h.puzzle]), built])
  if (!previews.has(key)) {
    if (previews.size > 500) previews.clear()
    previews.set(key, previewDraft(puzzle, history))
  }
  return previews.get(key)
}

/** Rhythm warnings: a day's rounds sharing an area, the same list on consecutive days, a day without five rounds. */
function rhythm(all, i) {
  const out = []
  const { date, key, puzzle: p } = all[i]
  const sameDay = all.filter((q) => q.date === date)
  if (sameDay.some((q) => q.key !== key && q.puzzle.area === p.area)) out.push(`another round that day is also "${p.area}"`)
  if (sameDay.length < ROUND_COUNT) out.push(`the day has only ${sameDay.length} of ${ROUND_COUNT} rounds`)
  const yesterday = new Date(Date.parse(`${date}T12:00:00Z`) - 86400000).toISOString().slice(0, 10)
  if (all.some((q) => q.date === yesterday && q.puzzle.poolId === p.poolId)) out.push(`the "${p.poolId}" list was also used the day before`)
  return out
}

function warningsFor(all, i, pv) {
  const warnings = rhythm(all, i)
  if (pv.problems.length) return [...warnings, ...pv.problems]
  const level = all[i].puzzle.difficulty
  for (const [k, m] of Object.entries(pv.difficulty)) if (m.verdict && m.verdict !== 'on target') warnings.push(`off target for ${level}: ${k} ${m.verdict.toLowerCase()}`)
  pv.steps.forEach((s, k) => {
    if (!s.inBand) warnings.push(`sieve ${k + 1} lets through ${Math.round(s.keep * 100)}% of what reaches it`)
  })
  if (!pv.shape.broadFirst) warnings.push('a broad sieve sits under a sharp one')
  if (!pv.shape.shortRules) warnings.push('a rule is too long to read in a glance')
  warnings.push(...pv.repeats)
  if (!pv.freshness.ok) warnings.push(...pv.freshness.filters.filter((f) => f.verdict !== 'fresh').map((f) => `${f.rule}: ${f.verdict.toLowerCase()} (${f.where.join(', ')})`), ...pv.freshness.notes)
  return warnings
}

function round(all, i, today) {
  const p = all[i]
  const pv = cachedPreview(p.puzzle, all.slice(0, i))
  return {
    key: p.key,
    date: p.date,
    round: p.round,
    number: p.number,
    status: p.date < today ? 'past' : p.date === today ? 'live' : 'queued',
    puzzle: p.puzzle,
    summary: pv.problems.length ? null : { vein: pv.difficulty.vein.value, verdict: pv.difficulty.vein.verdict, favourite: pv.favourite?.name ?? null, veinCount: pv.vein.count },
    warnings: warningsFor(all, i, pv),
    pv,
  }
}

function state() {
  const today = localDate()
  const all = scheduled()
  return { today, puzzles: all.map((_, i) => ({ ...round(all, i, today), pv: undefined })) }
}

/** The sieve that catches an answer (0–4), or null when it strikes the vein. */
const caughtBy = (puzzle, a) => {
  const k = puzzle.filters.findIndex((f) => !fits(a, f.test))
  return k < 0 ? null : k
}

/** Picks as the engine models them: pop ^ popPower, or the puzzle's own `picks`. */
function weigh(puzzle, answers) {
  const power = puzzle.popPower ?? 3
  const w = (a) => (puzzle.picks ? (puzzle.picks[a.id] ?? 0) : (a.pop ?? 0) ** power)
  const total = answers.reduce((s, a) => s + w(a), 0) || 1
  return (a) => w(a) / total
}

/** A round in detail: its preview, the 30 most-picked answers with where each is caught, and the whole vein. */
function detail(key) {
  const all = scheduled()
  const i = all.findIndex((p) => p.key === key)
  if (i < 0) throw new Error(`No round ${key}`)
  const { pv, ...r } = round(all, i, localDate())
  const pool = loadPool(r.puzzle.poolId)
  const share = weigh(r.puzzle, pool.answers)
  const ranked = [...pool.answers].sort((x, y) => share(y) - share(x))
  const row = (a) => ({ name: a.name, share: share(a), caught: caughtBy(r.puzzle, a) })
  return {
    ...r,
    preview: pv,
    pool: { title: pool.title, rules: pool.rules ?? '', size: pool.answers.length },
    picks: ranked.slice(0, 30).map(row),
    vein: ranked.filter((a) => caughtBy(r.puzzle, a) === null).map(row),
  }
}

/** Answers matching q (by name or alias), with where each is caught and the values the sieves test. */
function find(key, q) {
  const needle = norm(q)
  if (!needle) return []
  const p = scheduled().find((x) => x.key === key)
  if (!p) throw new Error(`No round ${key}`)
  const answers = loadPool(p.puzzle.poolId).answers
  const share = weigh(p.puzzle, answers)
  const hits = []
  for (const a of answers) {
    const names = [a.name, ...(a.aliases ?? [])].map(norm)
    const score = names.some((n) => n === needle) ? 0 : names.some((n) => n.startsWith(needle)) ? 1 : names.some((n) => n.includes(needle)) ? 2 : -1
    if (score >= 0) hits.push({ score, a })
  }
  return hits
    .sort((x, y) => x.score - y.score || share(y.a) - share(x.a))
    .slice(0, 8)
    .map(({ a }) => ({ name: a.name, share: share(a), caught: caughtBy(p.puzzle, a), passes: p.puzzle.filters.map((f) => fits(a, f.test)), values: p.puzzle.filters.map((f) => a.tags[f.test.tag] ?? null) }))
}

async function body(req) {
  let raw = ''
  for await (const chunk of req) raw += chunk
  return raw ? JSON.parse(raw) : {}
}

export function adminApi() {
  return {
    name: 'panful-admin-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url ?? '/', 'http://localhost')
        if (!url.pathname.startsWith('/api/')) return next()
        const send = (status, data) => {
          res.statusCode = status
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify(data))
        }
        try {
          const get = req.method === 'GET'
          const m = /^\/api\/round\/(\d{4}-\d{2}-\d{2}-\d)(\/find)?$/.exec(url.pathname)
          if (get && url.pathname === '/api/state') return send(200, state())
          if (get && m) return send(200, m[2] ? find(m[1], url.searchParams.get('q') ?? '') : detail(m[1]))
          if (req.method === 'POST' && url.pathname === '/api/move') {
            const { from, to } = await body(req)
            return send(200, movePuzzle(from, to))
          }
          send(404, { error: `No route ${req.method} ${url.pathname}` })
        } catch (e) {
          send(400, { error: e.message })
        }
      })
    },
  }
}

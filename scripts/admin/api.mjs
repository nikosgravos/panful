// The admin page's API (npm run admin). A Vite plugin, so it only exists in the local admin
// server: never in the built site. It reads and writes the same files as the puzzle scripts:
// src/content/puzzles/YYYY-MM-DD.json (the schedule) and drafts/*.json (drafts, not committed).
//
//   GET  /api/state                     schedule (with previews and warnings), drafts, jobs
//   GET  /api/pools                     every pool with a summary of its tags
//   GET  /api/pool/<id>/find?q=…        answers matching q, with their tags
//   POST /api/preview     { draft, date? }        funnel, verdict and freshness for a draft
//   POST /api/move        { from, to }            move a puzzle (swaps when `to` is taken)
//   POST /api/schedule    { file? | draft, date } put a draft on a day
//   POST /api/unschedule  { date }                take a puzzle back to the drafts
//   POST /api/puzzle      { date, draft }         save changes to a scheduled puzzle
//   POST /api/draft       { file?, draft }        save a draft
//   POST /api/draft/delete { file }
//   POST /api/claude      { request, target?, forDate? }  Claude Code designs a new draft, or revises
//                                                 a draft ({ file }) or scheduled pan ({ date }) (background job)
//   GET  /api/git                               uncommitted content changes
//   POST /api/publish     { message }             lint, test, build, commit and push (background job)

import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { POOLS_DIR, ROOT, localDate, loadPool, poolIds, scheduled } from '../puzzles/common.mjs'
import { previewDraft } from '../puzzles/preview.mjs'
import { deleteDraft, draftFile, listDrafts, movePuzzle, queueDraft, saveDraft, unschedulePuzzle, updatePuzzle } from '../puzzles/schedule.mjs'

// ---------------------------------------------------------------------------------------------
// Schedule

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

/** Rhythm warnings across days: the same list too often, too many hard pans in a row. */
function rhythm(all, i) {
  const out = []
  const p = all[i].puzzle
  const run = (pred) => {
    let n = 1
    for (let j = i - 1; j >= 0 && pred(all[j].puzzle); j--) n++
    return n
  }
  const samePool = run((q) => q.poolId === p.poolId)
  if (samePool > 2) out.push(`${samePool} days running on the "${p.poolId}" list`)
  const hard = (q) => q.difficulty === 'hard' || q.difficulty === 'expert'
  if (hard(p)) {
    const n = run(hard)
    if (n > 2) out.push(`${n} hard or expert pans in a row`)
  }
  return out
}

function state() {
  const today = localDate()
  const all = scheduled()
  const puzzles = all.map((p, i) => {
    const pv = cachedPreview(p.puzzle, all.slice(0, i))
    const warnings = [...rhythm(all, i)]
    if (pv.problems.length) warnings.push(...pv.problems)
    else {
      if (pv.difficulty.strike.verdict !== 'on target') warnings.push(`off target for ${p.puzzle.difficulty}: ${pv.difficulty.strike.verdict.toLowerCase()} (${(pv.difficulty.strike.value * 100).toFixed(1)}% strike gold)`)
      pv.steps.forEach((s, k) => {
        if (!s.balanced) warnings.push(`filter ${k + 1} splits ${Math.round(s.keep * 100)}/${Math.round((1 - s.keep) * 100)}: one side looks like the safe bet`)
        for (const wd of s.wording) warnings.push(`filter ${k + 1}: ${wd}`)
      })
      if (!pv.balance.mixed) warnings.push(`the bigger side stays in at ${pv.balance.bigger} of 5 filters: predictable`)
      if (!pv.freshness.ok) warnings.push(...pv.freshness.filters.filter((f) => f.verdict !== 'fresh').map((f) => `${f.label}: ${f.verdict.toLowerCase()} (${f.where.join(', ')})`), ...pv.freshness.notes)
    }
    return {
      date: p.date,
      number: p.number,
      status: p.date < today ? 'past' : p.date === today ? 'live' : 'queued',
      puzzle: p.puzzle,
      summary: pv.problems.length ? null : { strike: pv.difficulty.strike.value, verdict: pv.difficulty.strike.verdict, trap: pv.trap?.name ?? null, goldCount: pv.gold.count, fresh: pv.freshness.fresh, freshOk: pv.freshness.ok },
      warnings,
    }
  })
  return { today, puzzles, drafts: listDrafts(), jobs: jobList() }
}

/** History for previewing a draft: the puzzles before `date`, or all of them (leaving out `id`). */
function historyFor(date, id) {
  return scheduled().filter((p) => (date ? p.date < date : true) && (!id || p.puzzle.id !== id))
}

// ---------------------------------------------------------------------------------------------
// Pools

const described = new Map()
function describePool(id) {
  const mtime = statSync(join(POOLS_DIR, `${id}.json`)).mtimeMs
  const hit = described.get(id)
  if (hit?.mtime === mtime) return hit.data
  const pool = loadPool(id)
  const top = pool.answers.slice(0, 500)
  const byTag = new Map()
  for (const a of pool.answers) for (const [t, v] of Object.entries(a.tags)) (byTag.get(t) ?? byTag.set(t, []).get(t)).push(v)
  const tags = [...byTag].map(([tag, values]) => {
    const kind = values.every((v) => typeof v === 'boolean') ? 'boolean' : values.every((v) => typeof v === 'number') ? 'number' : values.some(Array.isArray) ? 'list' : 'string'
    const coverage = top.filter((a) => a.tags[tag] !== undefined).length / (top.length || 1)
    const info = { tag, kind, coverage }
    if (kind === 'number') {
      const sorted = [...values].sort((x, y) => x - y)
      const q = (f) => sorted[Math.min(sorted.length - 1, Math.floor(f * sorted.length))]
      Object.assign(info, { min: sorted[0], max: sorted.at(-1), p10: q(0.1), median: q(0.5), p90: q(0.9) })
    } else {
      const counts = new Map()
      for (const v of values) for (const x of Array.isArray(v) ? v : [v]) counts.set(x, (counts.get(x) ?? 0) + 1)
      info.values = [...counts].sort((x, y) => y[1] - x[1]).slice(0, 40).map(([value, count]) => ({ value, count }))
    }
    return info
  })
  tags.sort((x, y) => y.coverage - x.coverage || x.tag.localeCompare(y.tag))
  const data = { id, title: pool.title, rules: pool.rules ?? '', built: pool.built ?? '', size: pool.answers.length, top: pool.answers.slice(0, 12).map((a) => a.name), tags }
  described.set(id, { mtime, data })
  return data
}

const norm = (t) => t.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
function findAnswers(id, q) {
  const needle = norm(q)
  if (!needle) return []
  const pool = loadPool(id).answers
  const hits = []
  for (const a of pool) {
    const names = [a.name, ...(a.aliases ?? [])].map(norm)
    const score = names.some((n) => n === needle) ? 0 : names.some((n) => n.startsWith(needle)) ? 1 : names.some((n) => n.includes(needle)) ? 2 : -1
    if (score >= 0) hits.push({ score, a })
    if (hits.length > 400) break
  }
  return hits
    .sort((x, y) => x.score - y.score || (y.a.pop ?? 0) - (x.a.pop ?? 0))
    .slice(0, 8)
    .map(({ a }) => ({ id: a.id, name: a.name, pop: a.pop, tags: a.tags }))
}

// ---------------------------------------------------------------------------------------------
// Background jobs: Claude Code designing a draft, and publishing.

const jobs = []
const jobList = () => jobs.map(({ proc: _proc, ...j }) => j)

function newJob(kind, title) {
  const job = { id: `${kind}-${Date.now()}`, kind, title, status: 'running', log: [], started: Date.now(), ended: null, result: null }
  jobs.unshift(job)
  if (jobs.length > 20) jobs.pop()
  return job
}
const say = (job, line) => {
  job.log.push(line)
  if (job.log.length > 400) job.log.splice(0, job.log.length - 400)
}

/** Runs a command, logging its output to the job. Resolves with the exit code. */
function run(job, cmd, args, { shell = false, input } = {}) {
  say(job, `$ ${[cmd, ...args].join(' ')}`)
  return new Promise((done) => {
    const proc = spawn(cmd, args, { cwd: ROOT, shell, env: { ...process.env, FORCE_COLOR: '0' } })
    job.proc = proc
    let buf = ''
    const onData = (chunk) => {
      buf += chunk.toString()
      const lines = buf.split(/\r?\n/)
      buf = lines.pop()
      for (const l of lines) if (l.trim()) job.onLine ? job.onLine(l) : say(job, l)
    }
    proc.stdout.on('data', onData)
    proc.stderr.on('data', onData)
    proc.on('error', (e) => say(job, `error: ${e.message}`))
    proc.on('close', (code) => {
      if (buf.trim()) job.onLine ? job.onLine(buf) : say(job, buf)
      job.proc = null
      done(code ?? 1)
    })
    if (input !== undefined) proc.stdin.end(input)
  })
}
const finish = (job, ok, result) => Object.assign(job, { status: ok ? 'done' : 'failed', ended: Date.now(), result, onLine: undefined })

const CLAUDE_TOOLS = ['Read', 'Write', 'Edit', 'Glob', 'Grep', 'WebSearch', 'WebFetch', 'Bash(npm run:*)', 'Bash(node:*)']

const HEADLESS = 'You are running headless from the SIEVE admin page, so you cannot ask questions: choose sensible defaults and say what you chose.'
const NO_PUBLISH = 'Do not run puzzle:add, do not move puzzles between dates, and do not commit or push: the admin schedules and publishes.'
const CARD = 'End with a short design card: prompt, difficulty and verdict, vein, the five filters, trap, gold answers, and the file you wrote.'

/**
 * Claude Code designs a new draft, or revises one: `target` is { file } for a draft or { date }
 * for a scheduled pan. `forDate` is the day a new pan is meant for (for calendar tie-ins).
 */
function startClaude(request, { target, forDate } = {}) {
  let title = request
  let lines
  if (target?.date) {
    const file = `src/content/puzzles/${target.date}.json`
    title = `Revise ${target.date}: ${request}`
    lines = [
      `/sieve-puzzle Revise the scheduled pan in ${file}: ${request}`,
      '',
      HEADLESS,
      `Edit ${file} in place and keep its "id" exactly (saved scores are keyed by it). Extend the answer pool if needed. Check it with npm run puzzle:try ${file} until it is on target and fresh, and touch no other puzzle.`,
      NO_PUBLISH,
      CARD,
    ]
  } else if (target?.file) {
    title = `Revise ${target.file.replace('drafts/', '')}: ${request}`
    lines = [
      `/sieve-puzzle Revise the draft ${target.file}: ${request}`,
      '',
      HEADLESS,
      `Save the result over ${target.file} (keep its "id" if it has one). Extend the answer pool if needed. Check it with npm run puzzle:try ${target.file} until it is on target and fresh.`,
      NO_PUBLISH,
      CARD,
    ]
  } else {
    lines = [
      `/sieve-puzzle ${request}`,
      '',
      `${HEADLESS} Use medium if no difficulty is given.`,
      ...(forDate ? [`The pan is meant for ${forDate} (${new Date(`${forDate}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' })}): consider calendar tie-ins, and the pans around that date for rhythm and freshness (npm run puzzle:list).`] : []),
      'Build or extend an answer pool if needed. Finish by writing the draft to drafts/<slug>.json and checking it with npm run puzzle:try until it is on target and fresh. Do not edit src/content/puzzles.',
      NO_PUBLISH,
      CARD,
    ]
  }
  const job = newJob('claude', title)
  const prompt = lines.join('\n')
  // The prompt goes in on stdin, so no argument needs shell quoting (claude is a .cmd on Windows).
  const args = ['-p', '--output-format', 'stream-json', '--verbose', '--permission-mode', 'acceptEdits', '--allowedTools', `"${CLAUDE_TOOLS.join(',')}"`]
  job.onLine = (line) => {
    let msg
    try {
      msg = JSON.parse(line)
    } catch {
      return say(job, line)
    }
    if (msg.type === 'assistant') {
      for (const c of msg.message?.content ?? []) {
        if (c.type === 'text' && c.text.trim()) say(job, c.text.trim())
        if (c.type === 'tool_use') say(job, `→ ${c.name}${c.input?.command ? `: ${c.input.command}` : c.input?.file_path ? `: ${c.input.file_path.replace(ROOT, '').replace(/^[\\/]/, '')}` : c.input?.query ? `: ${c.input.query}` : ''}`)
      }
    } else if (msg.type === 'result') {
      job.result = msg.result ?? null
      if (msg.total_cost_usd) say(job, `(cost $${msg.total_cost_usd.toFixed(2)}, ${Math.round((msg.duration_ms ?? 0) / 1000)} s)`)
      job.failed = !!msg.is_error
    }
  }
  run(job, process.platform === 'win32' ? 'claude.cmd' : 'claude', args, { shell: process.platform === 'win32', input: prompt }).then((code) => finish(job, code === 0 && !job.failed, job.result))
  return job
}

async function gitStatus() {
  const job = { log: [] }
  await run(job, 'git', ['status', '--short', '--', 'src/content', 'scripts/pools'])
  return job.log.slice(1)
}

function startPublish(message) {
  const job = newJob('publish', message)
  ;(async () => {
    const steps = [
      ['npm run lint', [], true],
      ['npx vitest run', [], true],
      ['npm run build', [], true],
    ]
    for (const [cmd, args, shell] of steps) {
      if ((await run(job, cmd, args, { shell })) !== 0) return finish(job, false, `Stopped: "${cmd}" failed, nothing was committed.`)
    }
    if ((await run(job, 'git', ['add', '-A', '--', 'src/content', 'scripts/pools'])) !== 0) return finish(job, false, 'git add failed.')
    const msgFile = join(mkdtempSync(join(tmpdir(), 'sieve-')), 'message.txt')
    writeFileSync(msgFile, message)
    if ((await run(job, 'git', ['commit', '-F', msgFile])) !== 0) return finish(job, false, 'Nothing to commit, or the commit failed.')
    if ((await run(job, 'git', ['push'])) !== 0) return finish(job, false, 'Committed, but the push failed.')
    finish(job, true, 'Published: the site redeploys in a minute or two.')
  })()
  return job
}

// ---------------------------------------------------------------------------------------------
// HTTP

async function body(req) {
  let raw = ''
  for await (const chunk of req) raw += chunk
  return raw ? JSON.parse(raw) : {}
}

const routes = {
  'GET /api/state': () => state(),
  'GET /api/pools': () => poolIds().map(describePool),
  'GET /api/git': async () => ({ changes: await gitStatus() }),
  'POST /api/preview': ({ draft, date }) => previewDraft(draft, historyFor(date, draft.id)),
  'POST /api/move': ({ from, to }) => movePuzzle(from, to),
  'POST /api/schedule': ({ file, draft, date }) => (file ? queueDraft(JSON.parse(readFileSync(draftFile(file), 'utf8')), date, { file: draftFile(file) }) : queueDraft(draft, date, { name: draft.vein ?? draft.prompt })),
  'POST /api/unschedule': ({ date }) => unschedulePuzzle(date),
  'POST /api/puzzle': ({ date, draft }) => (updatePuzzle(date, draft), { ok: true }),
  'POST /api/draft': ({ file, draft }) => ({ file: saveDraft(draft, file) }),
  'POST /api/draft/delete': ({ file }) => (deleteDraft(file), { ok: true }),
  'POST /api/claude': ({ request, target, forDate }) => {
    if (!request?.trim()) throw new Error('Say what to make, e.g. "a medium puzzle about volcanoes".')
    return { id: startClaude(request.trim(), { target, forDate }).id }
  },
  'POST /api/publish': ({ message }) => {
    if (jobs.some((j) => j.kind === 'publish' && j.status === 'running')) throw new Error('Already publishing.')
    return { id: startPublish(message?.trim() || 'Update the puzzle schedule') }
  },
}

export function adminApi() {
  return {
    name: 'sieve-admin-api',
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
          const find = /^\/api\/pool\/([\w-]+)\/find$/.exec(url.pathname)
          if (req.method === 'GET' && find) return send(200, findAnswers(find[1], url.searchParams.get('q') ?? ''))
          const route = routes[`${req.method} ${url.pathname}`]
          if (!route) return send(404, { error: `No route ${req.method} ${url.pathname}` })
          send(200, (await route(req.method === 'POST' ? await body(req) : {})) ?? { ok: true })
        } catch (e) {
          send(400, { error: e.message })
        }
      })
    },
  }
}

// Find coin-flip filters in seconds:  npm run puzzle:splits <pool | draft.json> [k]
//
// For the answers still in the pan (the whole pool, or after the first k filters of a draft; all of
// its filters by default), lists every split the data allows that divides the panners roughly
// evenly: booleans, round cutoffs on numbers, and one category against the rest. For each: the
// split, the best-known answers on both sides, what "the rest" is made of (so both sides can be
// named, e.g. "North America" / "Europe" rather than "not North America"), famous answers sitting
// on a numeric cutoff (facts to verify), and whether the fact was used recently on this list.
//
//   npm run puzzle:splits element
//   npm run puzzle:splits drafts/bugs.json 2      splits for filter 3 of that draft
//   npm run puzzle:splits element -- --all        include lopsided ones too

import { readFileSync } from 'node:fs'
import { BALANCE, fits, loadPool, scheduled } from './common.mjs'
import { kindOf } from './freshness.mjs'
import { pct } from './preview.mjs'

const args = process.argv.slice(2)
const all = args.includes('--all')
const [target, kArg] = args.filter((a) => !a.startsWith('--'))
if (!target) throw new Error('usage: npm run puzzle:splits <pool | draft.json> [k]')

const draft = target.endsWith('.json') ? JSON.parse(readFileSync(target, 'utf8')) : null
const poolId = draft ? draft.poolId : target
const pool = loadPool(poolId).answers
const applied = draft ? (draft.filters ?? []).filter((f) => f.test?.tag).slice(0, kArg === undefined ? undefined : Number(kArg)) : []
const power = draft?.popPower ?? 3
const w = new Map(pool.map((a) => [a.id, (a.pop ?? 0) ** power]))
const still = pool.filter((a) => applied.every((f) => fits(a, f.test)))
const total = still.reduce((s, a) => s + w.get(a.id), 0) || 1
const share = (list) => list.reduce((s, a) => s + w.get(a.id), 0) / total
const byPick = (list) => [...list].sort((x, y) => w.get(y.id) - w.get(x.id))
const names = (list, n = 3) => byPick(list).slice(0, n).map((a) => a.name).join(', ')

// Facts used on this list in the last three puzzles (rest them, see the skill's rule 10).
const recent = new Set(
  scheduled()
    .filter((p) => p.puzzle.poolId === poolId)
    .slice(-3)
    .flatMap((p) => p.puzzle.filters.map((f) => f.test.tag)),
)
const used = new Set(applied.map((f) => f.test.tag))

/** Round cutoffs a person would choose: decades for years, 1-2-5 steps otherwise (whole numbers for whole-number facts). */
function niceCutoffs(lo, hi, isYear, isInt) {
  const out = new Set()
  const steps = isYear ? [100, 50, 25, 10, 5] : []
  if (!isYear) for (let e = isInt ? 0 : -2; e <= 9; e++) for (const m of [1, 2, 5]) steps.push(m * 10 ** e)
  for (const step of steps.sort((a, b) => b - a)) {
    for (let c = Math.ceil(lo / step) * step; c <= hi; c += step) out.add(+c.toFixed(6))
    if (out.size >= 6) break
  }
  return [...out]
}

const rows = []
const tags = new Set(still.flatMap((a) => Object.keys(a.tags)))
for (const tag of tags) {
  if (used.has(tag)) continue
  const have = still.filter((a) => a.tags[tag] !== undefined)
  const coverage = share(have)
  if (coverage < 0.6) continue
  const vals = have.map((a) => a.tags[tag])
  const add = (test, extra = {}) => {
    const pass = still.filter((a) => fits(a, test))
    const fail = still.filter((a) => !fits(a, test))
    const s = share(pass)
    if (!all && (Math.min(s, 1 - s) < BALANCE.min || pass.length < 3 || fail.length < 3)) return
    rows.push({ tag, test, s, pass, fail, coverage, kind: kindOf(tag), ...extra })
  }
  if (vals.every((v) => typeof v === 'boolean')) add({ tag, op: '==', value: true })
  else if (vals.every((v) => typeof v === 'number')) {
    // The cutoffs between the 30% and 70% points of the panners' weight.
    const sorted = byPick(have).map((a) => [a.tags[tag], w.get(a.id)]).sort((x, y) => x[0] - y[0])
    let acc = 0
    let lo = sorted[0][0], hi = sorted.at(-1)[0]
    const wHave = sorted.reduce((s, [, x]) => s + x, 0)
    for (const [v, x] of sorted) {
      acc += x
      if (acc / wHave < 0.3) lo = v
      if (acc / wHave <= 0.7) hi = v
    }
    const isInt = sorted.every(([v]) => Number.isInteger(v))
    const isYear = isInt && lo >= 1000 && hi <= 2100
    const cuts = niceCutoffs(lo, hi, isYear, isInt)
    // Closest to 50/50, with rounder numbers winning near-ties (55 over 56, 2000 over 1995).
    const roundness = (c) => [100, 50, 10, 5, 2, 1].findIndex((m) => c % m === 0)
    const scored = cuts
      .map((c) => ({ c, s: share(still.filter((a) => fits(a, { tag, op: '>=', value: c }))) }))
      .map((x) => ({ ...x, score: Math.abs(x.s - 0.5) + 0.02 * (roundness(x.c) < 0 ? 6 : roundness(x.c)) }))
      .sort((x, y) => x.score - y.score)
      .slice(0, 2)
    for (const { c } of scored) {
      const near = byPick(have)
        .slice(0, 100)
        .filter((a) => Math.abs(a.tags[tag] - c) <= (isYear ? 1 : Math.max(isInt ? 1 : 0, Math.abs(c) * 0.03)))
      add({ tag, op: '>=', value: c }, { near: ['letters', 'words'].includes(tag) ? [] : near })
    }
  } else {
    // One category against the rest, for single values and lists.
    const isList = vals.some(Array.isArray)
    const counts = new Map()
    for (const a of have) for (const v of [a.tags[tag]].flat()) counts.set(v, (counts.get(v) ?? 0) + w.get(a.id))
    const top = [...counts].sort((x, y) => y[1] - x[1]).slice(0, 12)
    for (const [v] of top) {
      const test = isList ? { tag, op: 'includes', value: v } : { tag, op: '==', value: v }
      const fail = still.filter((a) => !fits(a, test))
      // What the other side is made of, so it can be named.
      const rest = new Map()
      for (const a of fail) for (const x of a.tags[tag] === undefined ? ['(no data)'] : [a.tags[tag]].flat()) if (x !== v) rest.set(x, (rest.get(x) ?? 0) + w.get(a.id))
      const restTotal = [...rest.values()].reduce((s, x) => s + x, 0) || 1
      const restTop = [...rest].sort((x, y) => y[1] - x[1]).slice(0, 3).map(([x, n]) => ({ value: x, share: n / restTotal }))
      add(test, { rest: restTop })
    }
  }
}

rows.sort((x, y) => Math.abs(x.s - 0.5) - Math.abs(y.s - 0.5))
const where = applied.length ? `after ${applied.length} filter${applied.length === 1 ? '' : 's'} of ${target}` : `the whole "${poolId}" list`
console.log(`Coin-flip splits for ${where}: ${still.length} answers still in. Most picked: ${names(still, 6)}\n`)
if (!rows.length) console.log(`No split within ${pct(BALANCE.min)}–${pct(BALANCE.max)}. Add a fact to the pool (npm run pool:facts ${poolId}) or try --all.`)
for (const r of rows.slice(0, 30)) {
  const flags = [r.kind === 'time' || r.kind === 'place' ? r.kind : '', recent.has(r.tag) ? 'used recently' : '', r.coverage < 0.95 ? `${pct(1 - r.coverage)} have no data` : '', r.near?.length ? `on the cutoff: ${r.near.map((a) => `${a.name} ${a.tags[r.tag]}`).slice(0, 3).join(', ')}` : '']
    .filter(Boolean)
    .join(' · ')
  console.log(`${pct(r.s).padStart(4)} / ${pct(1 - r.s).padEnd(4)}  ${r.tag} ${r.test.op} ${JSON.stringify(r.test.value)}  [${r.kind}]${flags ? `  ! ${flags}` : ''}`)
  console.log(`      yes: ${names(r.pass)}   ·   no: ${names(r.fail)}`)
  if (r.rest) {
    const lead = r.rest[0]
    const nameable = lead && lead.share >= 0.8 ? `→ sides "${r.test.value}" / "${lead.value}"${lead.share < 0.97 ? ` (fold the other ${pct(1 - lead.share)} into a named side)` : ''}` : '→ the rest is mixed: name it as a group, or zoom in first'
    console.log(`      the rest: ${r.rest.map((x) => `${x.value} ${pct(x.share)}`).join(', ')}   ${nameable}`)
  }
}
console.log(`\nShares are of the panners still in (picks ∝ pop^${power}). Pick one, write both sides as named halves, then check the draft with npm run puzzle:try.`)

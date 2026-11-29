// Preview a draft puzzle in about a second:  npm run puzzle:try drafts/my-puzzle.json
// Prints the funnel, the share of panners still in, the decoys each filter knocks out, the
// Claim Jumper's trap and the gold answers. Picks are modelled as the engine does: pop ^ popPower.
// (npm run check-puzzles runs the full fairness audit once the puzzle is queued.)

import { readFileSync } from 'node:fs'
import { checkDraft, fits, loadPool } from './common.mjs'

const file = process.argv[2]
if (!file) throw new Error('usage: npm run puzzle:try <draft.json>')
const draft = JSON.parse(readFileSync(file, 'utf8'))
const problems = checkDraft(draft)
if (problems.length) {
  console.log(`Draft has problems:\n- ${problems.join('\n- ')}`)
  process.exit(1)
}

const pool = loadPool(draft.poolId).answers
const power = draft.popPower ?? 3
const w = new Map(pool.map((a) => [a.id, draft.picks ? (draft.picks[a.id] ?? 0) : (a.pop ?? 0) ** power]))
const total = [...w.values()].reduce((s, v) => s + v, 0)
const share = (list) => list.reduce((s, a) => s + w.get(a.id), 0) / total
const pct = (x) => (x >= 0.1 ? (x * 100).toFixed(0) : (x * 100).toFixed(x >= 0.01 ? 1 : 2)) + '%'
const names = (list, n) => list.slice(0, n).map((a) => a.name).join(', ')

console.log(`${draft.prompt} · pool "${draft.poolId}" · ${pool.length} answers`)
console.log(`Most picked: ${pool.slice(0, 8).map((a) => `${a.name} ${pct(share([a]))}`).join(', ')}\n`)
let still = pool
draft.filters.forEach((f, k) => {
  const kept = still.filter((a) => fits(a, f.test))
  const out = still.filter((a) => !fits(a, f.test)).sort((x, y) => w.get(y.id) - w.get(x.id))
  const missing = still.filter((a) => a.tags[f.test.tag] === undefined)
  const before = share(still)
  console.log(`${k + 1}. ${f.label.padEnd(12)} ${f.text}`)
  console.log(`   sides: "${f.sides?.pass}" (stays in)  vs  "${f.sides?.fail}"`)
  console.log(`   ${still.length} → ${kept.length} answers · cuts ${pct((before - share(kept)) / before)} of panners · ${pct(share(kept))} still in${missing.length ? ` · ${missing.length} lack "${f.test.tag}"` : ''}`)
  console.log(`   out: ${names(out, 6)}`)
  still = kept
})
const trap = still[0]
console.log(`\nClaim Jumper takes: ${trap ? `${trap.name} (${pct(share([trap]) / share(still))} of those left)` : 'nobody: no answer fits all five!'}`)
console.log(`Gold (${Math.max(0, still.length - 1)} answers, ${pct(share(still.slice(1)))} of panners): ${names(still.slice(1), 15)}`)

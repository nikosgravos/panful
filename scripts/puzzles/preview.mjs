// A draft's preview as data: the funnel, decoys, trap, gold answers and difficulty verdict, plus
// its freshness against the puzzles before it. Used by `npm run puzzle:try` (printed) and the admin
// page (as JSON). Picks are modelled as the engine does: pop ^ popPower.

import { DIFFICULTY, checkDraft, fits, goldOf, loadPool, trapOf } from './common.mjs'
import { formatFreshness, freshness } from './freshness.mjs'

export const pct = (x) => (x >= 0.1 ? (x * 100).toFixed(0) : (x * 100).toFixed(x >= 0.01 ? 1 : 2)) + '%'
const verdict = (x, lo, hi) => (x < lo ? 'TOO HARD' : x > hi ? 'TOO EASY' : 'on target')

/**
 * `history`: the scheduled puzzles before this one ({ date, number, puzzle }, oldest first).
 * Returns { problems } when the draft can't be previewed yet.
 */
export function previewDraft(draft, history = []) {
  const problems = checkDraft(draft)
  if (problems.length) return { problems }

  const pool = loadPool(draft.poolId).answers
  const power = draft.popPower ?? 3
  const w = new Map(pool.map((a) => [a.id, draft.picks ? (draft.picks[a.id] ?? 0) : (a.pop ?? 0) ** power]))
  const total = [...w.values()].reduce((s, v) => s + v, 0) || 1
  const share = (list) => list.reduce((s, a) => s + w.get(a.id), 0) / total
  const named = (list, n) => list.slice(0, n).map((a) => ({ name: a.name, share: share([a]) }))

  let still = pool
  const steps = draft.filters.map((f) => {
    const kept = still.filter((a) => fits(a, f.test))
    const out = still.filter((a) => !fits(a, f.test)).sort((x, y) => w.get(y.id) - w.get(x.id))
    const before = share(still)
    const step = {
      label: f.label,
      text: f.text,
      sides: f.sides,
      before: still.length,
      after: kept.length,
      cut: before ? (before - share(kept)) / before : 0,
      stillIn: share(kept),
      missing: still.filter((a) => a.tags[f.test.tag] === undefined).length,
      out: named(out, 8),
    }
    still = kept
    return step
  })

  const target = DIFFICULTY[draft.difficulty]
  const trap = still[0]
  const gold = share(still.slice(1))
  const firstKeeps = share(pool.filter((a) => fits(a, draft.filters[0].test)))
  const fresh = freshness(draft, history, trapOf, goldOf)
  return {
    problems: [],
    poolSize: pool.length,
    mostPicked: named(pool, 8),
    steps,
    trap: trap ? { name: trap.name, shareOfLeft: share([trap]) / share(still) } : null,
    gold: { count: Math.max(0, still.length - 1), share: gold, names: still.slice(1, 25).map((a) => a.name) },
    difficulty: {
      level: draft.difficulty,
      strike: { value: gold, min: target.min, max: target.max, verdict: verdict(gold, target.min, target.max) },
      firstKeeps: { value: firstKeeps, min: target.firstKeeps, verdict: firstKeeps < target.firstKeeps ? 'TOO HARD' : 'on target' },
    },
    onTarget: verdict(gold, target.min, target.max) === 'on target' && firstKeeps >= target.firstKeeps,
    freshness: fresh,
  }
}

/** The preview as terminal text (what `npm run puzzle:try` prints). */
export function formatPreview(draft, p) {
  if (p.problems.length) return `Draft has problems:\n- ${p.problems.join('\n- ')}`
  const list = (xs) => xs.map((a) => a.name).join(', ')
  const lines = [
    `${draft.prompt} · ${draft.difficulty} · pool "${draft.poolId}" · ${p.poolSize} answers`,
    `Vein: ${draft.vein}`,
    `Most picked: ${p.mostPicked.map((a) => `${a.name} ${pct(a.share)}`).join(', ')}`,
    '',
  ]
  p.steps.forEach((s, k) => {
    lines.push(`${k + 1}. ${s.label.padEnd(12)} ${s.text}`)
    lines.push(`   sides: "${s.sides?.pass}" (stays in)  vs  "${s.sides?.fail}"`)
    lines.push(`   ${s.before} → ${s.after} answers · cuts ${pct(s.cut)} of panners · ${pct(s.stillIn)} still in${s.missing ? ` · ${s.missing} lack "${draft.filters[k].test.tag}"` : ''}`)
    lines.push(`   out: ${list(s.out.slice(0, 6))}`)
  })
  lines.push('', `Claim Jumper takes: ${p.trap ? `${p.trap.name} (${pct(p.trap.shareOfLeft)} of those left)` : 'nobody: no answer fits all five!'}`)
  lines.push(`Gold (${p.gold.count} answers, ${pct(p.gold.share)} of panners): ${p.gold.names.slice(0, 15).join(', ')}`)
  const d = p.difficulty
  lines.push('', `Difficulty "${d.level}":`)
  lines.push(`  strike gold ${pct(d.strike.value)} (wants ${pct(d.strike.min)}–${pct(d.strike.max)}) → ${d.strike.verdict}`)
  lines.push(`  filter 1 keeps ${pct(d.firstKeeps.value)} (wants ${pct(d.firstKeeps.min)}+) → ${d.firstKeeps.verdict}`)
  lines.push('', formatFreshness(p.freshness))
  return lines.join('\n')
}

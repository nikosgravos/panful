// A draft's preview as data: the funnel, how evenly each filter splits, decoys, trap, gold answers,
// the difficulty verdict, the facts worth verifying, and freshness against the puzzles before it.
// Used by `npm run puzzle:try` (printed) and the admin page (as JSON). Picks are modelled as the
// engine does: pop ^ popPower.

import { BALANCE, DIFFICULTY, checkDraft, fits, goldOf, loadPool, sideWording, trapOf } from './common.mjs'
import { formatFreshness, freshness } from './freshness.mjs'

export const pct = (x) => (x >= 0.1 ? (x * 100).toFixed(0) : (x * 100).toFixed(x >= 0.01 ? 1 : 2)) + '%'
const verdict = (x, lo, hi) => (x < lo ? 'TOO HARD' : x > hi ? 'TOO EASY' : 'on target')
const NUMERIC = new Set(['<', '<=', '>', '>='])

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
  const byPick = (list) => [...list].sort((x, y) => w.get(y.id) - w.get(x.id))
  const named = (list, n) => byPick(list).slice(0, n).map((a) => ({ name: a.name, share: share([a]) }))

  let still = pool
  const verify = new Map() // name â†’ why
  const steps = draft.filters.map((f, k) => {
    const kept = still.filter((a) => fits(a, f.test))
    const out = still.filter((a) => !fits(a, f.test))
    const before = share(still)
    const keep = before ? share(kept) / before : 0
    // Famous answers sitting right on a numeric cutoff: the facts most worth checking.
    if (NUMERIC.has(f.test.op) && !['letters', 'words'].includes(f.test.tag)) {
      const c = Number(f.test.value)
      const near = byPick(still)
        .slice(0, 150)
        // Within a year of a year cutoff, otherwise within 3% (and under one step for small whole numbers).
        .filter((a) => typeof a.tags[f.test.tag] === 'number' && Math.abs(a.tags[f.test.tag] - c) <= (Math.abs(c) >= 1000 ? 1 : Math.max(0.5, Math.abs(c) * 0.03)))
        .slice(0, 4)
      for (const a of near) verify.set(a.name, `${f.test.tag} ${a.tags[f.test.tag]}, on the filter ${k + 1} cutoff (${f.test.op} ${c})`)
    }
    const decoy = byPick(out)[0]
    if (decoy && !verify.has(decoy.name)) verify.set(decoy.name, `filter ${k + 1}'s top decoy: ${f.test.tag} = ${JSON.stringify(decoy.tags[f.test.tag] ?? null)}`)
    const step = {
      label: f.label,
      text: f.text,
      sides: f.sides,
      before: still.length,
      after: kept.length,
      cut: 1 - keep,
      keep,
      balanced: keep >= BALANCE.min && keep <= BALANCE.max,
      wording: sideWording(f.sides),
      stillIn: share(kept),
      missing: still.filter((a) => a.tags[f.test.tag] === undefined).length,
      kept: named(kept, 4),
      out: named(out, 8),
    }
    still = kept
    return step
  })

  const target = DIFFICULTY[draft.difficulty]
  const finalists = byPick(still)
  const trap = finalists[0]
  const gold = share(finalists.slice(1))
  const atClaim = share(finalists)
  if (trap) verify.set(trap.name, `the Claim Jumper's target: check it fits all five`)
  for (const a of finalists.slice(1, 6)) if (!verify.has(a.name)) verify.set(a.name, 'a best-known gold answer: check it fits all five')

  const bigger = steps.filter((s) => s.keep >= 0.5).length
  const balance = {
    bigger,
    mixed: bigger >= BALANCE.minEachWay && steps.length - bigger >= BALANCE.minEachWay,
    allInBand: steps.every((s) => s.balanced),
    wordingOk: steps.every((s) => !s.wording.length),
  }
  balance.ok = balance.mixed && balance.allInBand && balance.wordingOk

  const firstKeeps = steps[0]?.keep ?? 0
  const difficulty = {
    level: draft.difficulty,
    strike: { value: gold, min: target.min, max: target.max, verdict: verdict(gold, target.min, target.max) },
    firstKeeps: { value: firstKeeps, min: target.firstKeeps, verdict: firstKeeps < target.firstKeeps ? 'TOO HARD' : 'on target' },
    atClaim: { value: atClaim, max: target.atClaim, verdict: atClaim > target.atClaim ? 'TOO EASY' : 'on target' },
  }
  return {
    problems: [],
    poolSize: pool.length,
    mostPicked: named(pool, 8),
    steps,
    balance,
    trap: trap ? { name: trap.name, shareOfLeft: atClaim ? share([trap]) / atClaim : 0 } : null,
    gold: { count: Math.max(0, finalists.length - 1), share: gold, names: finalists.slice(1, 25).map((a) => a.name) },
    difficulty,
    onTarget: difficulty.strike.verdict === 'on target' && difficulty.firstKeeps.verdict === 'on target' && difficulty.atClaim.verdict === 'on target' && balance.ok,
    verify: [...verify].map(([name, why]) => ({ name, why })),
    freshness: freshness(draft, history, trapOf, goldOf),
  }
}

/** The preview as terminal text (what `npm run puzzle:try` prints). */
export function formatPreview(draft, p) {
  if (p.problems.length) return `Draft has problems:\n- ${p.problems.join('\n- ')}`
  const lines = [
    `${draft.prompt} Â· ${draft.difficulty} Â· pool "${draft.poolId}" Â· ${p.poolSize} answers`,
    `Vein: ${draft.vein}`,
    `Most picked: ${p.mostPicked.map((a) => `${a.name} ${pct(a.share)}`).join(', ')}`,
    ...(p.poolSize > 5000 ? [`! The list has ${p.poolSize.toLocaleString('en-US')} answers: focus the prompt so it stays under 5,000 (npm run pool:new with a narrower theme).`] : []),
    '',
  ]
  p.steps.forEach((s, k) => {
    const side = s.keep >= 0.5 ? 'bigger side stays' : 'smaller side stays'
    lines.push(`${k + 1}. ${s.label.padEnd(12)} "${s.sides?.pass}" (stays)  vs  "${s.sides?.fail}"`)
    lines.push(`   split ${pct(s.keep)} / ${pct(1 - s.keep)} â†’ ${s.balanced ? 'balanced' : 'LOPSIDED'} Â· ${side} Â· ${s.before} â†’ ${s.after} answers Â· ${pct(s.stillIn)} of panners still in${s.missing ? ` Â· ${s.missing} lack "${draft.filters[k].test.tag}"` : ''}`)
    lines.push(`   stays: ${s.kept.map((a) => a.name).join(', ')}  Â·  out: ${s.out.slice(0, 5).map((a) => a.name).join(', ')}`)
    for (const wd of s.wording) lines.push(`   ! ${wd}`)
  })
  const b = p.balance
  lines.push('', `Balance: the bigger side stays at ${b.bigger} of ${p.steps.length} filters â†’ ${b.ok ? 'coin flips' : !b.allInBand ? 'SOME SPLITS ARE LOPSIDED' : !b.mixed ? 'PREDICTABLE (mix which side stays)' : 'FIX THE WORDING'}`)
  lines.push('', `Claim Jumper takes: ${p.trap ? `${p.trap.name} (${pct(p.trap.shareOfLeft)} of those left)` : 'nobody: no answer fits all five!'}`)
  lines.push(`Gold (${p.gold.count} answers, ${pct(p.gold.share)} of panners): ${p.gold.names.slice(0, 15).join(', ')}`)
  const d = p.difficulty
  lines.push('', `Difficulty "${d.level}":`)
  lines.push(`  strike gold ${pct(d.strike.value)} (wants ${pct(d.strike.min)}â€“${pct(d.strike.max)}) â†’ ${d.strike.verdict}`)
  lines.push(`  filter 1 keeps ${pct(d.firstKeeps.value)} (wants ${pct(d.firstKeeps.min)}+) â†’ ${d.firstKeeps.verdict}`)
  lines.push(`  reach the Claim Jumper ${pct(d.atClaim.value)} (wants ${pct(d.atClaim.max)} or less) â†’ ${d.atClaim.verdict}`)
  lines.push('', 'Verify online (the deciding facts):', ...p.verify.map((v) => `  - ${v.name}: ${v.why}`))
  lines.push('', formatFreshness(p.freshness))
  return lines.join('\n')
}

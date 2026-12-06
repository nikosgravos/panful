// A draft's preview as data: the sluice (what each sieve lets through, its decoys), the vein and
// its favourite, the difficulty verdict, the facts worth verifying, and freshness against the
// puzzles before it. Used by `npm run puzzle:try` (printed) and the admin page (as JSON). Picks are
// modelled as the engine does: pop ^ popPower.

import { DIFFICULTY, SHAPE, checkDraft, fits, goldOf, loadPool, favouriteOf } from './common.mjs'
import { formatFreshness, freshness, repeatedFacts } from './freshness.mjs'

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
  const top10 = new Set(byPick(pool).slice(0, 10).map((a) => a.id))
  const notable = new Set(byPick(pool).slice(0, Math.max(1, Math.round(pool.length * 0.2))).map((a) => a.id))

  let still = pool
  const verify = new Map() // name → why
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
      for (const a of near) verify.set(a.name, `${f.test.tag} ${a.tags[f.test.tag]}, on the sieve ${k + 1} cutoff (${f.test.op} ${c})`)
    }
    const decoy = byPick(out)[0]
    if (decoy && !verify.has(decoy.name)) verify.set(decoy.name, `sieve ${k + 1}'s top catch: ${f.test.tag} = ${JSON.stringify(decoy.tags[f.test.tag] ?? null)}`)
    const step = {
      rule: f.rule,
      before: still.length,
      after: kept.length,
      keep,
      inBand: keep >= SHAPE.min && keep <= SHAPE.max,
      stillIn: share(kept),
      missing: still.filter((a) => a.tags[f.test.tag] === undefined).length,
      kept: named(kept, 4),
      out: named(out, 8),
    }
    still = kept
    return step
  })

  const target = DIFFICULTY[draft.difficulty]
  const vein = byPick(still)
  const favourite = vein[0]
  const veinShare = share(vein)
  if (favourite) verify.set(favourite.name, `the vein favourite (the obvious strike): check it passes all five`)
  for (const a of vein.slice(1, 6)) if (!verify.has(a.name)) verify.set(a.name, 'a best-known vein answer: check it passes all five')

  const shape = {
    allInBand: steps.every((s) => s.inBand),
    broadFirst: steps.every((s, k) => k === 0 || s.keep <= steps[k - 1].keep + SHAPE.reorder),
    shortRules: draft.filters.every((f) => f.rule.length <= SHAPE.ruleLength),
  }
  shape.ok = shape.allInBand && shape.broadFirst && shape.shortRules

  const firstKeeps = steps[0]?.keep ?? 0
  const famous = vein.filter((a) => top10.has(a.id))
  const notableVein = vein.filter((a) => notable.has(a.id)).length
  const difficulty = {
    level: draft.difficulty,
    vein: { value: veinShare, min: target.min, max: target.max, verdict: verdict(veinShare, target.min, target.max) },
    firstKeeps: { value: firstKeeps, min: target.firstKeeps, verdict: firstKeeps < target.firstKeeps ? 'TOO HARD' : 'on target' },
    notable: { value: notableVein, min: target.notable, verdict: notableVein < target.notable ? 'TOO HARD' : 'on target' },
    size: { value: vein.length, min: target.size[0], max: target.size[1], verdict: vein.length < target.size[0] ? 'TOO HARD' : vein.length > target.size[1] ? 'TOO EASY' : 'on target' },
    famous: { value: famous.length, names: famous.map((a) => a.name), max: target.famous, verdict: famous.length > target.famous ? 'TOO EASY' : 'on target' },
  }
  const repeats = repeatedFacts(draft)
  return {
    problems: [],
    poolSize: pool.length,
    mostPicked: named(pool, 8),
    steps,
    shape,
    repeats,
    favourite: favourite ? { name: favourite.name, share: share([favourite]) } : null,
    vein: { count: vein.length, share: veinShare, names: vein.slice(0, 25).map((a) => a.name) },
    difficulty,
    onTarget: ['vein', 'size', 'firstKeeps', 'notable', 'famous'].every((k) => difficulty[k].verdict === 'on target') && shape.ok && !repeats.length && vein.length >= 3,
    verify: [...verify].map(([name, why]) => ({ name, why })),
    freshness: freshness(draft, history, favouriteOf, goldOf),
  }
}

/** The preview as terminal text (what `npm run puzzle:try` prints). */
export function formatPreview(draft, p) {
  if (p.problems.length) return `Draft has problems:\n- ${p.problems.join('\n- ')}`
  const lines = [
    `${draft.prompt} · ${draft.difficulty} · pool "${draft.poolId}" · ${p.poolSize} answers`,
    `Vein: ${draft.vein}`,
    `Most picked: ${p.mostPicked.map((a) => `${a.name} ${pct(a.share)}`).join(', ')}`,
    '',
  ]
  p.steps.forEach((s, k) => {
    lines.push(`${k + 1}. ${s.rule.padEnd(30)} lets through ${pct(s.keep).padStart(4)}${s.inBand ? '' : ' (OUT OF BAND)'} · ${s.before} → ${s.after} answers · ${pct(s.stillIn)} of first answers still in${s.missing ? ` · ${s.missing} lack "${draft.filters[k].test.tag}"` : ''}`)
    lines.push(`   through: ${s.kept.map((a) => a.name).join(', ')}  ·  caught: ${s.out.slice(0, 5).map((a) => a.name).join(', ')}`)
  })
  const sh = p.shape
  lines.push('', `Shape: ${sh.ok ? 'broad first, narrowing steadily' : [!sh.allInBand && `a sieve lets through under ${pct(SHAPE.min)} or over ${pct(SHAPE.max)}`, !sh.broadFirst && 'a broad sieve sits under a sharp one (put broad sieves first)', !sh.shortRules && `a rule is over ${SHAPE.ruleLength} characters`].filter(Boolean).join('; ')}`)
  for (const r of p.repeats) lines.push(`  ! ${r}`)
  lines.push('', `Vein (${p.vein.count} answers, ${pct(p.vein.share)} of first answers): ${p.vein.names.slice(0, 15).join(', ')}`)
  lines.push(`Vein favourite: ${p.favourite ? `${p.favourite.name} (${pct(p.favourite.share)})` : 'nobody: no answer passes all five!'}`)
  const d = p.difficulty
  lines.push('', `Difficulty "${d.level}":`)
  lines.push(`  first answers already in the vein ${pct(d.vein.value)} (wants ${pct(d.vein.min)}–${pct(d.vein.max)}) → ${d.vein.verdict}`)
  lines.push(`  answers in the vein ${d.size.value} (wants a handful: ${d.size.min}–${d.size.max}) → ${d.size.verdict}`)
  lines.push(`  sieve 1 lets through ${pct(d.firstKeeps.value)} (wants ${pct(d.firstKeeps.min)}+) → ${d.firstKeeps.verdict}`)
  lines.push(`  well-known vein answers ${d.notable.value} (wants ${d.notable.min}+) → ${d.notable.verdict}`)
  lines.push(`  top-10 answers in the vein ${d.famous.value}${d.famous.names.length ? ` (${d.famous.names.join(', ')})` : ''} (wants ${d.famous.max} or fewer) → ${d.famous.verdict}`)
  lines.push('', 'Verify online (the deciding facts):', ...p.verify.map((v) => `  - ${v.name}: ${v.why}`))
  lines.push('', formatFreshness(p.freshness))
  return lines.join('\n')
}

/** What blocks scheduling a draft: a question asked twice, or a vein too small to find. Empty = fine. */
export function blockingProblems(preview) {
  if (preview.problems?.length) return preview.problems
  return [...preview.repeats, ...(preview.vein.count < 3 ? [`the vein has only ${preview.vein.count} answer(s); it needs at least 3`] : [])]
}

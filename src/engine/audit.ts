import { pickShare, type PuzzleContext } from './puzzle'
import { percent } from './stats'

// The fairness audit: measures a puzzle against the SIEVE design formula (see
// .claude/skills/sieve-puzzle/SKILL.md). `problems` make a puzzle unfair and must be fixed;
// `warnings` mean it is off the intended difficulty curve.

/** The shape every puzzle should have. Shares are of all panners (from the mock picks). */
export const AUDIT_TARGETS = {
  /** Open themes need a broad pool so typed answers are rarely "not in today's pool". */
  minPool: 120,
  /** Filter 1 is the gentle opener: at least this share of panners survive it. */
  minStillInAfterFirst: 0.6,
  /** By the Claim Jumper, at most this share of panners is still in. */
  maxStillInAtClaim: 0.25,
  /**
   * Share of panners whose first pick strikes gold: hard but possible. Re-pans and salvages give
   * players several more chances, so real success rates run higher.
   */
  struckGold: { min: 0.003, max: 0.1 },
  /** Gold answers after the Claim Jumper strikes: at least this many in all, and this many well known. */
  finalists: { min: 2, notable: 3 },
  /** "Well known" = in this top slice of the pool by picks. */
  notableTop: 0.2,
  /** Missing data for a filter's tag among these most-picked answers is a problem; elsewhere a warning. */
  missingTagTop: 30,
  /** Every filter should knock out at least one popular pick: one of the pool's top N by picks (5% of the pool, between 10 and 100). */
  decoyTop: { share: 0.05, min: 10, max: 100 },
  /** A finalist in this top slice of the pool by picks is too obvious. */
  obviousTop: 0.1,
} as const

export interface FilterAudit {
  label: string
  /** Pool answers before and after this filter. */
  before: number
  after: number
  /** Of the panners still in before this filter, the share it knocks out. */
  cut: number
  /** Share of all panners still in after it. */
  stillIn: number
  /** The most-picked answers it knocks out (up to three). */
  decoys: { id: string; share: number }[]
  /** Answers still in before this filter that have no value for its tag (they can never pass it). */
  missing: number
}

export interface PuzzleAudit {
  pool: number
  filters: FilterAudit[]
  claimTarget: { id: string; share: number } | null
  /** Of the panners who reach the Claim Jumper, the share he takes. */
  claimCut: number
  /** Gold answers, most picked first. */
  finalists: string[]
  /** How many gold answers are well known (in the pool's top slice by picks). */
  notableFinalists: number
  struckGold: number
  problems: string[]
  warnings: string[]
}

export function auditPuzzle(ctx: PuzzleContext): PuzzleAudit {
  const T = AUDIT_TARGETS
  const share = (ids: readonly string[]) => ids.reduce((s, id) => s + pickShare(ctx, id), 0)
  const problems: string[] = []
  const warnings: string[] = []

  const ranked = [...ctx.pool].sort((x, y) => pickShare(ctx, y.id) - pickShare(ctx, x.id))
  const rank = new Map(ranked.map((a, i) => [a.id, i]))
  const topN = (n: number) => new Set(ranked.slice(0, Math.max(1, n)).map((a) => a.id))
  const name = (id: string) => ctx.byId.get(id)?.name ?? id

  const filters = ctx.puzzle.filters.map((f, k): FilterAudit => {
    const before = ctx.survivors[k]
    const after = ctx.survivors[k + 1]
    const kept = new Set(after)
    const out = before.filter((id) => !kept.has(id))
    const b = share(before)
    return {
      label: f.label,
      before: before.length,
      after: after.length,
      cut: b > 0 ? (b - share(after)) / b : 0,
      stillIn: share(after),
      decoys: out
        .map((id) => ({ id, share: pickShare(ctx, id) }))
        .sort((x, y) => y.share - x.share)
        .slice(0, 3),
      missing: before.filter((id) => ctx.byId.get(id)!.tags[f.test.tag] === undefined).length,
    }
  })

  const last = ctx.survivors[ctx.survivors.length - 1]
  const atClaim = share(last)
  const claimTarget = ctx.claimTarget ? { id: ctx.claimTarget, share: pickShare(ctx, ctx.claimTarget) } : null
  const struckGold = share(ctx.finalists)
  const finalists = [...ctx.finalists].sort((x, y) => rank.get(x)! - rank.get(y)!)
  const notable = topN(Math.round(ctx.pool.length * T.notableTop))
  const notableFinalists = finalists.filter((id) => notable.has(id)).length

  // Fairness: these break the game.
  filters.forEach((f, k) => {
    if (f.after === f.before) problems.push(`filter ${k + 1} (${f.label}) knocks nothing out`)
    if (f.after < 3) problems.push(`filter ${k + 1} (${f.label}) leaves ${f.after} answers; salvaging needs at least 3 to be fair`)
  })
  if (ctx.finalists.length < T.finalists.min) problems.push(`only ${ctx.finalists.length} gold answer(s); need at least ${T.finalists.min}`)
  const mostPicked = topN(T.missingTagTop)
  ctx.puzzle.filters.forEach((f, k) => {
    if (f.ifMissing === 'fails') return // missing data is meant to fail this filter
    const lacking = ctx.survivors[k].filter((id) => ctx.byId.get(id)!.tags[f.test.tag] === undefined)
    const popular = lacking.filter((id) => mostPicked.has(id))
    if (popular.length) problems.push(`filter ${k + 1} (${f.label}): popular answers have no "${f.test.tag}" data and can never pass: ${popular.map(name).join(', ')}`)
    else if (lacking.length) warnings.push(`filter ${k + 1} (${f.label}): ${lacking.length} answers have no "${f.test.tag}" data (e.g. ${lacking.slice(0, 4).map(name).join(', ')})`)
  })
  if (claimTarget && claimTarget.share === 0) problems.push('the Claim Jumper takes an answer nobody picks; give the late survivors real picks')

  // Difficulty curve: these make it too easy, too hard, or flat.
  if (ctx.pool.length < T.minPool) warnings.push(`pool has ${ctx.pool.length} answers; aim for ${T.minPool}+ so typed answers are rarely missing`)
  if (filters[0] && filters[0].stillIn < T.minStillInAfterFirst) warnings.push(`filter 1 leaves ${percent(filters[0].stillIn)}% of panners; the opener should keep ${percent(T.minStillInAfterFirst)}%+`)
  if (atClaim > T.maxStillInAtClaim) warnings.push(`${percent(atClaim)}% of panners reach the Claim Jumper; aim for ${percent(T.maxStillInAtClaim)}% or less`)
  if (struckGold > T.struckGold.max) warnings.push(`${percent(struckGold)}% strike gold; too easy (aim ${percent(T.struckGold.min)}–${percent(T.struckGold.max)}%)`)
  if (struckGold < T.struckGold.min) warnings.push(`${percent(struckGold)}% strike gold; too hard (aim ${percent(T.struckGold.min)}–${percent(T.struckGold.max)}%)`)
  if (notableFinalists < T.finalists.notable) warnings.push(`only ${notableFinalists} well-known gold answer(s); aim for ${T.finalists.notable}+ so a fair answer exists`)
  const popularPicks = topN(Math.max(T.decoyTop.min, Math.min(T.decoyTop.max, Math.round(ctx.pool.length * T.decoyTop.share))))
  filters.forEach((f, k) => {
    if (!f.decoys.some((d) => popularPicks.has(d.id))) warnings.push(`filter ${k + 1} (${f.label}) knocks out no popular pick; it adds no tension`)
  })
  for (let k = 2; k < filters.length; k++) {
    if (filters[k].cut < filters[0].cut) warnings.push(`filter ${k + 1} (${filters[k].label}) cuts fewer panners than filter 1; pressure should build`)
  }
  // "Obvious" = among the most-picked answers overall: the top 10%, capped at 25 for big pools.
  const obvious = topN(Math.max(5, Math.min(25, Math.round(ctx.pool.length * T.obviousTop))))
  const tooObvious = finalists.filter((id) => obvious.has(id))
  if (tooObvious.length) warnings.push(`gold answers among the most-picked overall: ${tooObvious.map(name).join(', ')}; the ending is too obvious`)

  return { pool: ctx.pool.length, filters, claimTarget, claimCut: atClaim > 0 && claimTarget ? claimTarget.share / atClaim : 0, finalists, notableFinalists, struckGold, problems, warnings }
}

/** Percent with enough precision for small shares: 0.42% rather than "<1%". */
const pct = (x: number) => (x >= 0.1 ? percent(x) : (x * 100).toFixed(x >= 0.01 ? 1 : 2))

/** A plain-text report of an audit, for the terminal. */
export function formatAudit(ctx: PuzzleContext, a: PuzzleAudit): string {
  const name = (id: string) => ctx.byId.get(id)?.name ?? id
  const lines = [`SIEVE #${ctx.puzzle.number} · ${ctx.puzzle.prompt} · pool ${a.pool}`, '']
  a.filters.forEach((x, k) => {
    const decoys = x.decoys.map((d) => `${name(d.id)} ${pct(d.share)}%`).join(', ')
    lines.push(`${k + 1}. ${x.label.padEnd(14)} ${String(x.before).padStart(5)} → ${String(x.after).padEnd(5)} cuts ${pct(x.cut).padStart(3)}% of panners · ${pct(x.stillIn).padStart(4)}% still in · out: ${decoys}`)
  })
  lines.push(`   Claim Jumper   takes ${a.claimTarget ? `${name(a.claimTarget.id)} (${pct(a.claimCut)}% of those left)` : 'nobody'}`)
  const shown = a.finalists.slice(0, 12).map(name).join(', ') + (a.finalists.length > 12 ? `, … (${a.finalists.length} in all, ${a.notableFinalists} well known)` : '')
  lines.push(`   Gold answers   ${shown} · ${pct(a.struckGold)}% strike gold`)
  if (a.problems.length) lines.push('', 'PROBLEMS (unfair, must fix):', ...a.problems.map((p) => `  - ${p}`))
  if (a.warnings.length) lines.push('', 'WARNINGS (off the difficulty curve):', ...a.warnings.map((w) => `  - ${w}`))
  if (!a.problems.length && !a.warnings.length) lines.push('', 'Passes every check.')
  return lines.join('\n')
}

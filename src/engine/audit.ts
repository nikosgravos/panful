import { pickShare, type PuzzleContext } from './puzzle'
import { percent } from './stats'
import type { Difficulty } from './types'

// The fairness audit: measures a puzzle against the PANFUL design formula (see
// .claude/skills/panful-puzzle/SKILL.md). `problems` make a puzzle unfair and must be fixed;
// `warnings` mean it is off the curve for its difficulty.

/**
 * What a difficulty level means, as audit targets. Shares are of all panners (from the mock picks).
 *
 * Every filter is a coin flip to the eye: its two sides split the panners still in roughly evenly
 * (BALANCE), and the side that stays in is sometimes the bigger half and sometimes the smaller, so
 * statistics alone never tell a player which way to go. Difficulty therefore comes mostly from how
 * well known the deciding facts are, not from lopsided cuts.
 */
export interface DifficultyTargets {
  /** Shown to players. */
  label: string
  /** For puzzle designers: what this level asks of players. */
  blurb: string
  /** Filter 1 is the opener: at least this share of panners survive it. */
  minStillInAfterFirst: number
  /** By the Claim Jumper, at most this share of panners is still in. */
  maxStillInAtClaim: number
  /**
   * Share of panners whose first pick strikes gold. Switches and rescues give players more
   * chances, so real success rates run higher.
   */
  struckGold: { min: number; max: number }
  /** At least this many gold answers should be well known. */
  notableFinalists: number
  /** Whether gold answers may be among the most-picked answers overall (fine when easy). */
  allowObviousGold: boolean
  /** Whether later filters must cut harder than the first (pressure builds). Easy can stay gentle. */
  rampUp: boolean
}

export const DIFFICULTY: Record<Difficulty, DifficultyTargets> = {
  easy: {
    label: 'Easy',
    blurb: 'Everyday facts anyone can answer; plenty of famous answers strike gold.',
    minStillInAfterFirst: 0.5,
    maxStillInAtClaim: 0.2,
    struckGold: { min: 0.04, max: 0.12 },
    notableFinalists: 6,
    allowObviousGold: true,
    rampUp: false,
  },
  medium: {
    label: 'Medium',
    blurb: 'Facts a casual fan knows; the gold answers are well known but not the first ones people think of.',
    minStillInAfterFirst: 0.4,
    maxStillInAtClaim: 0.12,
    struckGold: { min: 0.015, max: 0.06 },
    notableFinalists: 4,
    allowObviousGold: false,
    rampUp: false,
  },
  hard: {
    label: 'Hard',
    blurb: 'Facts a real fan knows; gold answers are second-thought answers.',
    minStillInAfterFirst: 0.35,
    maxStillInAtClaim: 0.07,
    struckGold: { min: 0.005, max: 0.03 },
    notableFinalists: 3,
    allowObviousGold: false,
    rampUp: false,
  },
  expert: {
    label: 'Expert',
    blurb: 'Deep cuts for enthusiasts; few players strike gold, but a fair answer always exists.',
    minStillInAfterFirst: 0.35,
    maxStillInAtClaim: 0.04,
    struckGold: { min: 0.0015, max: 0.012 },
    notableFinalists: 2,
    allowObviousGold: false,
    rampUp: false,
  },
}

/**
 * Coin-flip sides. Of the panners still in before a filter, the share on the side that stays in
 * should sit in this band, so neither side looks like the safe bet; and across the five filters the
 * side that stays in must be the bigger half at least once and the smaller half at least once.
 */
export const BALANCE = { min: 0.35, max: 0.65, minEachWay: 1 } as const

/**
 * Words that make a side a catch-all, which looks like the safe bet to any logical player: "not X",
 * "outside Europe", "another creator's", "something else". Both sides must name what they are
 * ("Born in North America" / "Born in Europe", "Founded in Ohio" / "Founded in California").
 */
export const NEGATION = /\b(not|non|no|never|none|neither|nor|without|other|others|another|else|elsewhere|anywhere|anything|everything|something|anyone|outside|rest)\b|n't\b/i

/** How many alternatives a side lists: "From Korea, China or India" → 3. */
const alternatives = (s: string) => s.split(/\s*(?:,|\bor\b|\/)\s*/).filter((x) => x.trim()).length

/**
 * The wording problems of one filter: a side that reads as the bigger, safer half. Empty = fine.
 * Each side must name one thing (or a few, as the other side does), never "everything else".
 */
export function sideWording(sides: { pass: string; fail: string }): string[] {
  const out: string[] = []
  for (const [k, s] of Object.entries(sides)) {
    const which = k === 'pass' ? 'stays-in' : 'knocked-out'
    if (NEGATION.test(s)) out.push(`the ${which} side "${s}" is a catch-all ("not X", "outside X", "another…"); name what it is instead`)
    else if (/…|\.\.\.|\betc\b/i.test(s)) out.push(`the ${which} side "${s}" trails off ("…"), so it reads as everything else; name what it is`)
  }
  const [p, f] = [alternatives(sides.pass), alternatives(sides.fail)]
  if (Math.max(p, f) >= 3 && Math.min(p, f) === 1) out.push(`one side lists ${Math.max(p, f)} groups against a single one ("${sides.pass}" / "${sides.fail}"); the longer list looks like the safe bet`)
  const words = (s: string) => s.trim().split(/\s+/).length
  if (Math.abs(words(sides.pass) - words(sides.fail)) > 3) out.push(`the sides differ a lot in length ("${sides.pass}" / "${sides.fail}"); a much longer side looks like the catch-all`)
  return out
}

/** Checks that apply at every difficulty. */
export const AUDIT_TARGETS = {
  /** A pool needs room for rescues and several gold answers. */
  minPool: 120,
  /** Gold answers after the Claim Jumper strikes: at least this many in all. */
  finalists: { min: 2 },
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
  /** Of the panners still in before this filter, the share on the side that stays in (1 - cut). */
  keep: number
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
  const D = DIFFICULTY[ctx.puzzle.difficulty ?? 'medium']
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
      keep: b > 0 ? share(after) / b : 0,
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
  const level = D.label.toLowerCase()
  if (filters[0] && filters[0].stillIn < D.minStillInAfterFirst) warnings.push(`filter 1 leaves ${percent(filters[0].stillIn)}% of panners; a ${level} opener should keep ${percent(D.minStillInAfterFirst)}%+`)
  if (atClaim > D.maxStillInAtClaim) warnings.push(`${percent(atClaim)}% of panners reach the Claim Jumper; aim for ${percent(D.maxStillInAtClaim)}% or less when ${level}`)
  if (struckGold > D.struckGold.max) warnings.push(`${pct(struckGold)}% strike gold; too easy for ${level} (aim ${pct(D.struckGold.min)}–${pct(D.struckGold.max)}%)`)
  if (struckGold < D.struckGold.min) warnings.push(`${pct(struckGold)}% strike gold; too hard for ${level} (aim ${pct(D.struckGold.min)}–${pct(D.struckGold.max)}%)`)
  if (notableFinalists < D.notableFinalists) warnings.push(`only ${notableFinalists} well-known gold answer(s); aim for ${D.notableFinalists}+ when ${level}`)
  const popularPicks = topN(Math.max(T.decoyTop.min, Math.min(T.decoyTop.max, Math.round(ctx.pool.length * T.decoyTop.share))))
  filters.forEach((f, k) => {
    if (!f.decoys.some((d) => popularPicks.has(d.id))) warnings.push(`filter ${k + 1} (${f.label}) knocks out no popular pick; it adds no tension`)
  })
  // Coin-flip sides: no side may look like the safe bet. A lopsided split or a catch-all side makes
  // the answer feel engineered when the smaller side stays in, so these are problems, not warnings.
  filters.forEach((f, k) => {
    if (f.keep < BALANCE.min || f.keep > BALANCE.max) problems.push(`filter ${k + 1} (${f.label}) splits ${percent(f.keep)}/${percent(1 - f.keep)}; the side that stays in must hold ${percent(BALANCE.min)}–${percent(BALANCE.max)}% of the panners still in, so neither side is the safe bet`)
    for (const w of sideWording(ctx.puzzle.filters[k].sides)) problems.push(`filter ${k + 1} (${f.label}): ${w}`)
  })
  // Five different questions: a fact tested twice ("Before 2000", then "Before 1980") is a repeat.
  // (scripts/puzzles/freshness.mjs repeatedFacts also catches tags that ask the same thing.)
  const tags = ctx.puzzle.filters.map((f) => f.test.tag)
  for (const tag of new Set(tags)) {
    const at = tags.flatMap((t, k) => (t === tag ? [k + 1] : []))
    if (at.length > 1) problems.push(`filters ${at.join(', ')} all test "${tag}"; every filter must ask a different question`)
  }
  const bigger = filters.filter((f) => f.keep >= 0.5).length
  if (filters.length && (bigger < BALANCE.minEachWay || filters.length - bigger < BALANCE.minEachWay)) warnings.push(`the bigger side stays in at ${bigger} of ${filters.length} filters; mix it (the smaller side should stay in at least ${BALANCE.minEachWay}×, the bigger at least ${BALANCE.minEachWay}×) so "pick the bigger side" isn't a strategy`)
  for (let k = 2; D.rampUp && k < filters.length; k++) {
    if (filters[k].cut < filters[0].cut) warnings.push(`filter ${k + 1} (${filters[k].label}) cuts fewer panners than filter 1; pressure should build`)
  }
  // "Obvious" = among the most-picked answers overall: the top 10%, capped at 25 for big pools.
  const obvious = topN(Math.max(5, Math.min(25, Math.round(ctx.pool.length * T.obviousTop))))
  const tooObvious = finalists.filter((id) => obvious.has(id))
  if (tooObvious.length && !D.allowObviousGold) warnings.push(`gold answers among the most-picked overall: ${tooObvious.map(name).join(', ')}; the ending is too obvious`)

  return { pool: ctx.pool.length, filters, claimTarget, claimCut: atClaim > 0 && claimTarget ? claimTarget.share / atClaim : 0, finalists, notableFinalists, struckGold, problems, warnings }
}

/** Percent with enough precision for small shares: 0.42% rather than "<1%". */
const pct = (x: number) => (x >= 0.1 ? percent(x) : (x * 100).toFixed(x >= 0.01 ? 1 : 2))

/** A plain-text report of an audit, for the terminal. */
export function formatAudit(ctx: PuzzleContext, a: PuzzleAudit): string {
  const name = (id: string) => ctx.byId.get(id)?.name ?? id
  const lines = [`PANFUL #${ctx.puzzle.number} · ${ctx.puzzle.prompt} · ${DIFFICULTY[ctx.puzzle.difficulty ?? 'medium'].label} · pool ${a.pool}`, '']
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

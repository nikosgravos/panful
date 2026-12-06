import { pickShare, type PuzzleContext } from './puzzle'
import { percent } from './stats'
import type { Difficulty } from './types'

// The design audit: measures a puzzle against the Muddy Sluice formula (see
// .claude/skills/panful-puzzle/SKILL.md). `problems` make a puzzle unfair or broken and must be
// fixed; `warnings` mean it is off the curve for its difficulty.
//
// The shape of a good sluice: broad, easy facts first and sharp ones last, narrowing steadily
// (roughly 50% → 25% → 10% → 4% → 1–2% of first answers), so every pan teaches something; a vein
// with several well-known answers, so it can be found in six pans; famous answers mostly caught in
// the top sieves, so nobody strikes by luck on pan one; and rules a player reads in a glance.

/** What a difficulty level means, as audit targets. Shares are of first answers (from the mock picks). */
export interface DifficultyTargets {
  /** Shown to players. */
  label: string
  /** For puzzle designers: what this level asks of players. */
  blurb: string
  /** Sieve 1 lets through at least this share of first answers. */
  minFirstKeep: number
  /** Share of first answers already in the vein. */
  veinShare: { min: number; max: number }
  /** How many answers pass all five: a handful, so the vein feels like a find. */
  veinSize: { min: number; max: number }
  /** At least this many vein answers are well known. */
  notableVein: number
  /** At most this many of the pool's 10 best-known answers are in the vein. */
  famousInVein: number
}

export const DIFFICULTY: Record<Difficulty, DifficultyTargets> = {
  easy: {
    label: 'Easy',
    blurb: 'Facts you can see or have known since school (colour, size, where it grows); a vein of familiar answers.',
    minFirstKeep: 0.5,
    veinShare: { min: 0.04, max: 0.2 },
    veinSize: { min: 4, max: 10 },
    notableVein: 3,
    famousInVein: 2,
  },
  medium: {
    label: 'Medium',
    blurb: 'Everyday knowledge with a little thought (where it comes from, how it is played); a vein of answers people know but rarely say first.',
    minFirstKeep: 0.4,
    veinShare: { min: 0.015, max: 0.1 },
    veinSize: { min: 3, max: 8 },
    notableVein: 2,
    famousInVein: 1,
  },
  hard: {
    label: 'Hard',
    blurb: 'A fact or two most people have to reason out, never look up; a small vein, still of answers anyone recognises.',
    minFirstKeep: 0.35,
    veinShare: { min: 0.005, max: 0.05 },
    veinSize: { min: 3, max: 6 },
    notableVein: 1,
    famousInVein: 1,
  },
}

/** Checks that apply at every difficulty. */
export const AUDIT_TARGETS = {
  /** A list needs room for six different answers and a real vein, and should hold what people type. */
  minPool: 80,
  /** The vein holds at least this many answers in all. */
  vein: { min: 3 },
  /** "Well known" = in this top slice of the pool by picks. */
  notableTop: 0.2,
  /** Missing data for a sieve's tag among these most-picked answers is a problem; elsewhere a warning. */
  missingTagTop: 30,
  /** Every sieve should catch at least one popular pick: one of the pool's top N by picks (5% of the pool, between 10 and 100). */
  decoyTop: { share: 0.05, min: 10, max: 100 },
  /** A sieve should let through between these shares of the first answers that reach it. */
  keep: { min: 0.15, max: 0.85 },
  /** A sieve letting through this much more than the one above it is out of order (broad first). */
  reorder: 0.2,
  /** A rule longer than this many characters is hard to read in a glance. */
  ruleLength: 30,
} as const

export interface FilterAudit {
  rule: string
  /** Pool answers before and after this sieve. */
  before: number
  after: number
  /** Of the first answers that reach this sieve, the share it lets through. */
  keep: number
  /** Share of all first answers still in after it. */
  stillIn: number
  /** The most-picked answers it catches (up to three). */
  decoys: { id: string; share: number }[]
  /** Answers reaching this sieve with no value for its tag (they can never pass it). */
  missing: number
}

export interface PuzzleAudit {
  pool: number
  filters: FilterAudit[]
  /** The vein, most picked first. */
  vein: string[]
  /** How many vein answers are well known (in the pool's top slice by picks). */
  notableVein: number
  /** Share of first answers in the vein. */
  veinShare: number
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
    const b = share(before)
    return {
      rule: f.rule,
      before: before.length,
      after: after.length,
      keep: b > 0 ? share(after) / b : 0,
      stillIn: share(after),
      decoys: before
        .filter((id) => !kept.has(id))
        .map((id) => ({ id, share: pickShare(ctx, id) }))
        .sort((x, y) => y.share - x.share)
        .slice(0, 3),
      missing: before.filter((id) => ctx.byId.get(id)!.tags[f.test.tag] === undefined).length,
    }
  })

  const vein = [...ctx.vein].sort((x, y) => rank.get(x)! - rank.get(y)!)
  const notable = topN(Math.round(ctx.pool.length * T.notableTop))
  const notableVein = vein.filter((id) => notable.has(id)).length
  const veinShare = share(vein)

  // Fairness: these break the game.
  filters.forEach((f, k) => {
    if (f.after === f.before) problems.push(`sieve ${k + 1} (${f.rule}) catches nothing`)
  })
  if (vein.length < T.vein.min) problems.push(`the vein has only ${vein.length} answer(s); it needs at least ${T.vein.min}`)
  const mostPicked = topN(T.missingTagTop)
  ctx.puzzle.filters.forEach((f, k) => {
    if (f.ifMissing === 'fails') return // missing data is meant to be caught here
    const lacking = ctx.survivors[k].filter((id) => ctx.byId.get(id)!.tags[f.test.tag] === undefined)
    const popular = lacking.filter((id) => mostPicked.has(id))
    if (popular.length) problems.push(`sieve ${k + 1} (${f.rule}): popular answers have no "${f.test.tag}" data and can never pass: ${popular.map(name).join(', ')}`)
    else if (lacking.length) warnings.push(`sieve ${k + 1} (${f.rule}): ${lacking.length} answers have no "${f.test.tag}" data (e.g. ${lacking.slice(0, 4).map(name).join(', ')})`)
  })
  if (vein.length && veinShare === 0) problems.push('nobody picks any vein answer; give the vein real picks')
  // Five different questions: a fact tested twice ("Before 2000", then "Before 1980") is a repeat.
  // (scripts/puzzles/freshness.mjs repeatedFacts also catches tags that ask the same thing.)
  const tags = ctx.puzzle.filters.map((f) => f.test.tag)
  for (const tag of new Set(tags)) {
    const at = tags.flatMap((t, k) => (t === tag ? [k + 1] : []))
    if (at.length > 1) problems.push(`sieves ${at.join(', ')} all test "${tag}"; every sieve must ask a different question`)
  }

  // The curve: these make it too easy, too hard, or badly shaped.
  const level = D.label.toLowerCase()
  if (ctx.pool.length < T.minPool) warnings.push(`pool has ${ctx.pool.length} answers; aim for ${T.minPool}+ so typed answers are rarely missing`)
  if (filters[0] && filters[0].keep < D.minFirstKeep) warnings.push(`sieve 1 lets through ${percent(filters[0].keep)}% of first answers; a ${level} opener should keep ${percent(D.minFirstKeep)}%+`)
  filters.forEach((f, k) => {
    if (f.keep < T.keep.min) warnings.push(`sieve ${k + 1} (${f.rule}) lets through only ${percent(f.keep)}% of what reaches it; too sharp`)
    if (f.keep > T.keep.max) warnings.push(`sieve ${k + 1} (${f.rule}) lets through ${percent(f.keep)}% of what reaches it; it barely sieves`)
    if (k > 0 && f.keep > filters[k - 1].keep + T.reorder) warnings.push(`sieve ${k + 1} (${f.rule}) is broader than sieve ${k}; put broad sieves first`)
  })
  if (veinShare > D.veinShare.max) warnings.push(`${pct(veinShare)}% of first answers are already in the vein; too easy for ${level} (aim ${pct(D.veinShare.min)}–${pct(D.veinShare.max)}%)`)
  if (veinShare < D.veinShare.min) warnings.push(`${pct(veinShare)}% of first answers are in the vein; too hard for ${level} (aim ${pct(D.veinShare.min)}–${pct(D.veinShare.max)}%)`)
  if (vein.length > D.veinSize.max) warnings.push(`the vein has ${vein.length} answers; a ${level} vein is a handful (${D.veinSize.min}–${D.veinSize.max})`)
  if (vein.length >= T.vein.min && vein.length < D.veinSize.min) warnings.push(`the vein has only ${vein.length} answers; a ${level} vein holds ${D.veinSize.min}–${D.veinSize.max}`)
  if (notableVein < D.notableVein) warnings.push(`only ${notableVein} well-known vein answer(s); aim for ${D.notableVein}+ when ${level}`)
  const famous = [...topN(10)].filter((id) => ctx.vein.includes(id))
  if (famous.length > D.famousInVein) warnings.push(`${famous.length} of the 10 best-known answers are in the vein (${famous.map(name).join(', ')}); famous answers should be caught early`)
  const popularPicks = topN(Math.max(T.decoyTop.min, Math.min(T.decoyTop.max, Math.round(ctx.pool.length * T.decoyTop.share))))
  filters.forEach((f, k) => {
    if (!f.decoys.some((d) => popularPicks.has(d.id))) warnings.push(`sieve ${k + 1} (${f.rule}) catches no popular pick; it adds no tension`)
  })
  ctx.puzzle.filters.forEach((f, k) => {
    if (f.rule.length > T.ruleLength) warnings.push(`sieve ${k + 1}: "${f.rule}" is ${f.rule.length} characters; keep rules under ${T.ruleLength} so they read in a glance`)
  })

  return { pool: ctx.pool.length, filters, vein, notableVein, veinShare, problems, warnings }
}

/** Percent with enough precision for small shares: 0.42% rather than "<1%". */
const pct = (x: number) => (x >= 0.1 ? percent(x) : (x * 100).toFixed(x >= 0.01 ? 1 : 2))

/** A plain-text report of an audit, for the terminal. */
export function formatAudit(ctx: PuzzleContext, a: PuzzleAudit): string {
  const name = (id: string) => ctx.byId.get(id)?.name ?? id
  const lines = [`PANFUL #${ctx.puzzle.number} · ${ctx.puzzle.prompt} · ${DIFFICULTY[ctx.puzzle.difficulty ?? 'medium'].label} · pool ${a.pool}`, '']
  a.filters.forEach((x, k) => {
    const decoys = x.decoys.map((d) => `${name(d.id)} ${pct(d.share)}%`).join(', ')
    lines.push(`${k + 1}. ${x.rule.padEnd(28)} ${String(x.before).padStart(5)} → ${String(x.after).padEnd(5)} keeps ${pct(x.keep).padStart(3)}% · ${pct(x.stillIn).padStart(4)}% still in · caught: ${decoys}`)
  })
  const shown = a.vein.slice(0, 12).map(name).join(', ') + (a.vein.length > 12 ? `, … (${a.vein.length} in all, ${a.notableVein} well known)` : '')
  lines.push(`   Vein           ${shown} · ${pct(a.veinShare)}% of first answers`)
  if (a.problems.length) lines.push('', 'PROBLEMS (must fix):', ...a.problems.map((p) => `  - ${p}`))
  if (a.warnings.length) lines.push('', 'WARNINGS (off the curve):', ...a.warnings.map((w) => `  - ${w}`))
  if (!a.problems.length && !a.warnings.length) lines.push('', 'Passes every check.')
  return lines.join('\n')
}

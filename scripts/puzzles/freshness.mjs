// Freshness: how much a puzzle repeats the ones before it. Every pan should feel new, so a draft
// is compared with the puzzles scheduled before it:
//
//   REPEAT  the exact filter (same fact, same cutoff) was used in one of the last 7 puzzles
//   STALE   the same fact on the same answer list was used in the last 3 puzzles on that list
//           (name facts, like word or letter counts, count across every list)
//   SHAPE   same opening fact or same final fact as the previous puzzle, the same Claim Jumper
//           target as an earlier puzzle on the list, or the same sequence of filter kinds
//           (time, place, category …) as one of the last 7 puzzles
//
// A filter is fresh when it's neither a repeat nor stale. Aim for at least 3 of 5 fresh filters,
// no repeats, and no shape notes; anything left should be a deliberate choice.

export const FRESH = { repeatWindow: 7, staleWindow: 3, shapeWindow: 7, minFresh: 3 }

/** Facts that mean the same thing on every answer list (so they count across lists). */
const GENERIC = new Set(['words', 'letters'])

/** The kind of fact a tag tests, for comparing the shape of puzzles. */
export function kindOf(tag) {
  if (GENERIC.has(tag)) return 'name'
  if (/year|founded|age|years|seasons|episodes|minutes|oscars|population|elevation|lat/i.test(tag)) return /year|founded/i.test(tag) ? 'time' : 'number'
  if (/countr|continent|born/i.test(tag)) return 'place'
  return 'category'
}

/** The fact a filter tests: the tag, scoped to its answer list unless it's a name fact. */
const fact = (poolId, f) => (GENERIC.has(f.test.tag) ? f.test.tag : `${poolId}:${f.test.tag}`)
/** The exact filter: fact plus operator and cutoff. */
const exact = (poolId, f) => `${fact(poolId, f)} ${f.test.op} ${JSON.stringify(f.test.value)}`
const shape = (p) => p.filters.map((f) => kindOf(f.test.tag)).join(' › ')

/**
 * Compares `draft` with `history` (earlier puzzles, oldest first: { date, number, puzzle }).
 * `trapOf(puzzle)` optionally names a puzzle's Claim Jumper target, for the same-ending check.
 * Returns per-filter verdicts, notes, and the fresh count.
 */
export function freshness(draft, history, trapOf = () => null) {
  const recent = history.slice(-FRESH.repeatWindow)
  const samePool = history.filter((h) => h.puzzle.poolId === draft.poolId).slice(-FRESH.staleWindow)
  const label = (h) => `#${h.number} ${h.puzzle.prompt}${h.puzzle.difficulty ? ` (${h.puzzle.difficulty})` : ''}`

  const filters = draft.filters.map((f, k) => {
    const id = exact(draft.poolId, f)
    const repeatOf = recent.filter((h) => h.puzzle.filters.some((g) => exact(h.puzzle.poolId, g) === id))
    const generic = GENERIC.has(f.test.tag)
    const staleIn = (generic ? history.slice(-FRESH.staleWindow) : samePool).filter((h) => h.puzzle.filters.some((g) => fact(h.puzzle.poolId, g) === fact(draft.poolId, f)))
    const verdict = repeatOf.length ? 'REPEAT' : staleIn.length ? 'STALE' : 'fresh'
    const where = (repeatOf.length ? repeatOf : staleIn).map(label)
    return { k, label: f.label, test: `${f.test.tag} ${f.test.op} ${JSON.stringify(f.test.value)}`, verdict, where }
  })

  const notes = []
  const prev = history.at(-1)?.puzzle
  if (prev) {
    if (fact(prev.poolId, prev.filters[0]) === fact(draft.poolId, draft.filters[0])) notes.push(`opens on the same fact as the previous puzzle (${prev.filters[0].label})`)
    const last = draft.filters.length - 1
    if (fact(prev.poolId, prev.filters.at(-1)) === fact(draft.poolId, draft.filters[last])) notes.push(`ends on the same fact as the previous puzzle (${prev.filters.at(-1).label})`)
  }
  const sameShape = history.slice(-FRESH.shapeWindow).filter((h) => shape(h.puzzle) === shape(draft))
  if (sameShape.length) notes.push(`same sequence of filter kinds (${shape(draft)}) as ${sameShape.map(label).join(', ')}`)
  const trap = trapOf(draft)
  if (trap) {
    const sameTrap = history.filter((h) => h.puzzle.poolId === draft.poolId && trapOf(h.puzzle) === trap)
    if (sameTrap.length) notes.push(`the Claim Jumper takes ${trap} again (as in ${sameTrap.map(label).join(', ')})`)
  }

  const fresh = filters.filter((f) => f.verdict === 'fresh').length
  const ok = fresh >= FRESH.minFresh && !filters.some((f) => f.verdict === 'REPEAT') && !notes.length
  return { filters, notes, fresh, ok }
}

/** Plain-text report for the terminal. */
export function formatFreshness(r) {
  const lines = [`Freshness: ${r.fresh} of ${r.filters.length} filters fresh (aim ${FRESH.minFresh}+, no repeats) → ${r.ok ? 'fresh' : 'NEEDS A REFRESH'}`]
  for (const f of r.filters) lines.push(`  ${f.k + 1}. ${f.label.padEnd(12)} ${f.verdict.padEnd(6)} ${f.test}${f.where.length ? `  (used in ${f.where.join(', ')})` : ''}`)
  for (const n of r.notes) lines.push(`  - ${n}`)
  return lines.join('\n')
}

// Freshness: how much a puzzle repeats the ones before it, and how varied its facts are. Every pan
// should feel new, so a draft is compared with the puzzles scheduled before it:
//
//   REPEAT  the exact filter (same fact, same cutoff) was used in one of the last 7 puzzles
//   STALE   the same fact on the same answer list was used in the last 3 puzzles on that list
//           (name facts, like word or letter counts, count across every list)
//   notes   - same opening or final fact as the previous puzzle, or the same sequence of filter
//             kinds as a recent puzzle
//           - too many time and place facts (more than 2 of 5), or fewer than 3 kinds of fact
//           - the same Claim Jumper target, the same vein, or gold answers that overlap an earlier
//             puzzle's on the same list by 30% or more
//
// A filter is fresh when it's neither a repeat nor stale. A draft is fresh when at least 3 of 5
// filters are, none repeats, and there are no notes; anything left should be a deliberate choice.

export const FRESH = { repeatWindow: 7, staleWindow: 3, shapeWindow: 7, minFresh: 3, maxTimePlace: 2, minKinds: 3, maxGoldOverlap: 0.3 }

/** Facts that mean the same thing on every answer list (so they count across lists). */
const GENERIC = new Set(['words', 'letters', 'lil'])

/**
 * The kind of fact a tag tests. Time and place are the easy defaults; good puzzles lean on the
 * others: traits (category), measures and counts (number), awards (achievement), links to other
 * things (relation) and the name itself.
 */
export function kindOf(tag) {
  if (GENERIC.has(tag) || /^(starts|ends)|symbol|name$/i.test(tag)) return 'name'
  if (/^(alive)$|year|founded|formed|decade|era|discovered|released|debut|^(born|died)$/i.test(tag)) return 'time'
  if (/countr|continent|born|^lat$|origin|region/i.test(tag)) return 'place'
  if (/oscar|grammy|award|nobel|won|wins|medal|chart|number1|official/i.test(tag)) return 'achievement'
  if (/^named|based|sequel|series|^cover|Cover|sample|member|spouse|parent|nintendo|publisher|label/.test(tag)) return 'relation'
  if (/^z$|age|seasons|episodes|minutes|population|elevation|height|weight|mass|length|count|size|rank|number$|cm$|kg$|duration/i.test(tag)) return 'number'
  return 'category'
}

/** The fact a filter tests: the tag, scoped to its answer list unless it's a name fact. */
const fact = (poolId, f) => (GENERIC.has(f.test.tag) ? f.test.tag : `${poolId}:${f.test.tag}`)
/** The exact filter: fact plus operator and cutoff. */
const exact = (poolId, f) => `${fact(poolId, f)} ${f.test.op} ${JSON.stringify(f.test.value)}`
const kinds = (p) => p.filters.map((f) => kindOf(f.test.tag))
const shape = (p) => kinds(p).join(' › ')

/**
 * Compares `draft` with `history` (earlier puzzles, oldest first: { date, number, puzzle }).
 * `trapOf(puzzle)` names a puzzle's Claim Jumper target and `goldOf(puzzle)` lists its gold
 * answer ids (both optional), for the same-ending checks.
 */
export function freshness(draft, history, trapOf = () => null, goldOf = () => null) {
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
    return { k, label: f.label, kind: kindOf(f.test.tag), test: `${f.test.tag} ${f.test.op} ${JSON.stringify(f.test.value)}`, verdict, where }
  })

  const notes = []
  // Shape.
  const prev = history.at(-1)?.puzzle
  if (prev) {
    if (fact(prev.poolId, prev.filters[0]) === fact(draft.poolId, draft.filters[0])) notes.push(`opens on the same fact as the previous puzzle (${prev.filters[0].label})`)
    if (fact(prev.poolId, prev.filters.at(-1)) === fact(draft.poolId, draft.filters.at(-1))) notes.push(`ends on the same fact as the previous puzzle (${prev.filters.at(-1).label})`)
  }
  const sameShape = history.slice(-FRESH.shapeWindow).filter((h) => shape(h.puzzle) === shape(draft))
  if (sameShape.length) notes.push(`same sequence of filter kinds (${shape(draft)}) as ${sameShape.map(label).join(', ')}`)

  // Variety of facts.
  const k = kinds(draft)
  const timePlace = k.filter((x) => x === 'time' || x === 'place').length
  if (timePlace > FRESH.maxTimePlace) notes.push(`${timePlace} of 5 filters are dates or places; use at most ${FRESH.maxTimePlace} and swap in a trait, measure, award, relation or name fact`)
  if (new Set(k).size < FRESH.minKinds) notes.push(`only ${new Set(k).size} kinds of fact (${[...new Set(k)].join(', ')}); use at least ${FRESH.minKinds}`)

  // Unique endings.
  const trap = trapOf(draft)
  const samePoolAll = history.filter((h) => h.puzzle.poolId === draft.poolId)
  if (trap) {
    const sameTrap = samePoolAll.filter((h) => trapOf(h.puzzle) === trap)
    if (sameTrap.length) notes.push(`the Claim Jumper takes ${trap} again (as in ${sameTrap.map(label).join(', ')})`)
  }
  if (draft.vein) {
    const sameVein = history.filter((h) => h.puzzle.vein && h.puzzle.vein.trim().toLowerCase() === draft.vein.trim().toLowerCase())
    if (sameVein.length) notes.push(`same vein as ${sameVein.map(label).join(', ')}`)
  }
  const gold = goldOf(draft)
  if (gold?.size) {
    for (const h of samePoolAll) {
      const other = goldOf(h.puzzle)
      if (!other?.size) continue
      let shared = 0
      for (const id of gold) if (other.has(id)) shared++
      const overlap = shared / Math.min(gold.size, other.size)
      if (overlap >= FRESH.maxGoldOverlap) notes.push(`${Math.round(overlap * 100)}% of its gold answers were also gold in ${label(h)}; aim for under ${Math.round(FRESH.maxGoldOverlap * 100)}%`)
    }
  }

  const fresh = filters.filter((f) => f.verdict === 'fresh').length
  const ok = fresh >= FRESH.minFresh && !filters.some((f) => f.verdict === 'REPEAT') && !notes.length
  return { filters, notes, fresh, timePlace, kinds: [...new Set(k)], ok }
}

/** Plain-text report for the terminal. */
export function formatFreshness(r) {
  const lines = [`Freshness: ${r.fresh} of ${r.filters.length} filters fresh, ${r.kinds.length} kinds of fact, ${r.timePlace} dates/places → ${r.ok ? 'fresh' : 'NEEDS A REFRESH'}`]
  for (const f of r.filters) lines.push(`  ${f.k + 1}. ${f.label.padEnd(12)} ${f.verdict.padEnd(6)} ${f.kind.padEnd(11)} ${f.test}${f.where.length ? `  (used in ${f.where.join(', ')})` : ''}`)
  for (const n of r.notes) lines.push(`  - ${n}`)
  return lines.join('\n')
}

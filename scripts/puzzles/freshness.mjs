// Freshness: how much a puzzle repeats the ones before it, and how varied its facts are. Every pan
// should feel new, so a draft is compared with the puzzles scheduled before it:
//
//   REPEAT  the exact filter (same fact, same cutoff) was used in one of the last 7 puzzles
//   STALE   the same fact on the same answer list was used in the last 3 puzzles on that list
//           (name facts, like word or letter counts, count across every list)
//   notes   - same opening or final fact as the previous puzzle, or the same sequence of filter
//             kinds as a recent puzzle
//           - too many time and place facts (more than 2 of 5), or fewer than 2 kinds of fact
//   repeats (a hard rule, see repeatedFacts): the same fact tested twice in one pan
//           - the same vein favourite, the same vein, or vein answers that overlap an earlier
//             puzzle's on the same list by 30% or more
//
// A filter is fresh when it's neither a repeat nor stale. A draft is fresh when at least 3 of 5
// filters are, none repeats, and there are no notes; anything left should be a deliberate choice.

export const FRESH = { repeatWindow: 7, staleWindow: 3, shapeWindow: 7, minFresh: 3, maxTimePlace: 2, minKinds: 2, maxGoldOverlap: 0.3 }

/** Facts that mean the same thing on every answer list (so they count across lists). */
const GENERIC = new Set(['words', 'letters'])

/**
 * The kind of fact a tag tests. Time and place are the easy defaults; good puzzles lean on the
 * others: traits (category), measures and counts (number), awards (achievement), links to other
 * things (relation) and the name itself.
 */
export function kindOf(tag) {
  if (GENERIC.has(tag) || /^(starts|ends)|symbol|name$/i.test(tag)) return 'name'
  if (/^(alive)$|year|founded|formed|invented|decade|era|discovered|released|debut|^(born|died)$/i.test(tag)) return 'time'
  if (/countr|continent|born|^lat$|origin|region|^from$|tropical|native|americas/i.test(tag)) return 'place'
  if (/oscar|grammy|award|nobel|won|wins|medal|chart|number1|official|olympic/i.test(tag)) return 'achievement'
  if (/^named|based|sequel|series|^duo$|^cover|Cover|sample|member|spouse|parent|nintendo|publisher|label/.test(tag)) return 'relation'
  if (/^z$|players|petals|legs|strings|^age$|seasons|episodes|minutes|population|elevation|height|weight|mass|length|count|size|rank|number$|cm$|kg$|km2$|area|volumes|locations|duration/i.test(tag)) return 'number'
  return 'category'
}

/**
 * Tags that ask the same question in different words. A pan tests each at most once: "A brass
 * instrument" after "A wind instrument" asks about the family again; "Uses the euro" after "In the
 * EU" asks about the EU again. Add a group whenever a list gains overlapping tags.
 */
export const SAME_FACT = [
  ['family', 'brass', 'blow'], // an instrument's family
  ['eu', 'currency'], // the EU and the euro
  ['continents', 'native', 'from'], // where it's from
]

/** At most one sieve of these kinds per pan: a second date, place or name-form question reads as a repeat. */
export const ONE_PER_PAN = ['time', 'place', 'name']

/**
 * Hard rule: five different questions. Returns a problem for every fact a puzzle tests twice: the
 * same tag (even zooming in, "Before 2000" then "1990s"), two tags from one SAME_FACT group, or a
 * second date, place or name-form filter.
 */
export function repeatedFacts(puzzle) {
  const out = []
  const filters = puzzle.filters ?? []
  const where = (pred) => filters.map((f, k) => (pred(f) ? `${k + 1} (${f.rule})` : null)).filter(Boolean)
  for (const tag of new Set(filters.map((f) => f.test.tag))) {
    const at = where((f) => f.test.tag === tag)
    if (at.length > 1) out.push(`sieves ${at.join(', ')} all test "${tag}"; every sieve must ask a different question`)
  }
  for (const group of SAME_FACT) {
    const used = new Set(filters.map((f) => f.test.tag).filter((t) => group.includes(t)))
    if (used.size > 1) out.push(`filters ${where((f) => used.has(f.test.tag)).join(', ')} ask the same question (${[...used].join(', ')}); keep one`)
  }
  for (const kind of ONE_PER_PAN) {
    const at = where((f) => kindOf(f.test.tag) === kind)
    const tags = new Set(filters.filter((f) => kindOf(f.test.tag) === kind).map((f) => f.test.tag))
    if (at.length > 1 && tags.size > 1) out.push(`sieves ${at.join(', ')} are all ${kind === 'time' ? 'date' : kind === 'name' ? 'name-form' : kind} questions; use at most one and swap in a trait, measure, award or relation`)
  }
  return out
}

/** The fact a filter tests: the tag, scoped to its answer list unless it's a name fact. */
const fact = (poolId, f) => (GENERIC.has(f.test.tag) ? f.test.tag : `${poolId}:${f.test.tag}`)
/** The exact filter: fact plus operator and cutoff. */
const exact = (poolId, f) => `${fact(poolId, f)} ${f.test.op} ${JSON.stringify(f.test.value)}`
const kinds = (p) => p.filters.map((f) => kindOf(f.test.tag))
const shape = (p) => kinds(p).join(' â€º ')

/**
 * Compares `draft` with `history` (earlier puzzles, oldest first: { date, number, puzzle }).
 * `favouriteOf(puzzle)` names a puzzle's vein favourite and `goldOf(puzzle)` lists its vein
 * answer ids (both optional), for the same-ending checks.
 */
export function freshness(draft, history, favouriteOf = () => null, goldOf = () => null) {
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
    return { k, rule: f.rule, kind: kindOf(f.test.tag), test: `${f.test.tag} ${f.test.op} ${JSON.stringify(f.test.value)}`, verdict, where }
  })

  const notes = []
  // Shape.
  const prev = history.at(-1)?.puzzle
  if (prev) {
    if (fact(prev.poolId, prev.filters[0]) === fact(draft.poolId, draft.filters[0])) notes.push(`opens on the same fact as the previous puzzle (${prev.filters[0].rule})`)
    if (fact(prev.poolId, prev.filters.at(-1)) === fact(draft.poolId, draft.filters.at(-1))) notes.push(`ends on the same fact as the previous puzzle (${prev.filters.at(-1).rule})`)
  }
  const sameShape = history.slice(-FRESH.shapeWindow).filter((h) => shape(h.puzzle) === shape(draft))
  if (sameShape.length) notes.push(`same sequence of filter kinds (${shape(draft)}) as ${sameShape.map(label).join(', ')}`)

  // Variety of facts.
  const k = kinds(draft)
  const timePlace = k.filter((x) => x === 'time' || x === 'place').length
  if (timePlace > FRESH.maxTimePlace) notes.push(`${timePlace} of 5 filters are dates or places; use at most ${FRESH.maxTimePlace} and swap in a trait, measure, award, relation or name fact`)
  if (new Set(k).size < FRESH.minKinds) notes.push(`only ${new Set(k).size} kinds of fact (${[...new Set(k)].join(', ')}); use at least ${FRESH.minKinds}`)

  // Unique endings.
  const trap = favouriteOf(draft)
  const samePoolAll = history.filter((h) => h.puzzle.poolId === draft.poolId)
  if (trap) {
    const sameTrap = samePoolAll.filter((h) => favouriteOf(h.puzzle) === trap)
    if (sameTrap.length) notes.push(`the vein favourite is ${trap} again (as in ${sameTrap.map(label).join(', ')})`)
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
      if (overlap >= FRESH.maxGoldOverlap) notes.push(`${Math.round(overlap * 100)}% of its vein answers were also in the vein of ${label(h)}; aim for under ${Math.round(FRESH.maxGoldOverlap * 100)}%`)
    }
  }

  const repeats = repeatedFacts(draft)
  const fresh = filters.filter((f) => f.verdict === 'fresh').length
  const ok = fresh >= FRESH.minFresh && !filters.some((f) => f.verdict === 'REPEAT') && !notes.length && !repeats.length
  return { filters, notes, repeats, fresh, timePlace, kinds: [...new Set(k)], ok }
}

/** Plain-text report for the terminal. */
export function formatFreshness(r) {
  const lines = [`Freshness: ${r.fresh} of ${r.filters.length} filters fresh, ${r.kinds.length} kinds of fact, ${r.timePlace} dates/places â†’ ${r.ok ? 'fresh' : 'NEEDS A REFRESH'}`]
  for (const f of r.filters) lines.push(`  ${f.k + 1}. ${f.rule.padEnd(28)} ${f.verdict.padEnd(6)} ${f.kind.padEnd(11)} ${f.test}${f.where.length ? `  (used in ${f.where.join(', ')})` : ''}`)
  for (const n of r.repeats ?? []) lines.push(`  ! SAME QUESTION TWICE: ${n}`)
  for (const n of r.notes) lines.push(`  - ${n}`)
  return lines.join('\n')
}

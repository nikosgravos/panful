// Joining source records to answers, and combining facts from several sources into one tag.
//
// A config's `combine` says, per tag, how each source yields a value and how they're reconciled:
//
//   combine: {
//     milk: { mode: 'union', from: { cheesecom: (r) => terms(r.milk, MILK), infobox: (b) => terms(b.source, MILK), wikidata: (t) => t.milk } },
//     countries: { conflict: 'disjoint', from: { wikidata: (t) => t.countries, cheesecom: (r) => countryCodes(r.country) } },   // 'first' by default
//     whey: { from: { wikidata: (t) => …, cheesecom: (r) => (/whey/.test(r.type) ? true : undefined) } },   // yes-only evidence
//   }
//
// Sources are tried in the order written. Modes:
//   first: the first source with a value wins; another source with a different value is a conflict
//   union: lists merged (sources complement each other); never a conflict
//   vote:  the value most sources give (ties: the earliest); any dissent is a conflict
// conflict: 'disjoint' reports lists only when they share nothing (one source naming more countries
// isn't a disagreement); tolerance: 0.05 lets numbers differ by 5%.
// A source that only records presence (a "whey" label) should return true or undefined, never false:
// its silence isn't evidence.
// `wikidata` is the answer's tags from the config's map; each other key is a source in `sources`.
// Conflicts are written to scripts/pools/.cache/reports/<pool>.conflicts.json and shown by
// pool:check, most familiar first: they're the only facts left to check by hand.

import { normalize } from '../util.mjs'

/** Free text → the canonical labels whose pattern it matches: terms('Sheep, goat', { sheep: /sheep|ewe/, goat: /goat/ }) → ['sheep', 'goat']. */
export const terms = (text, table) => (text == null ? undefined : Object.keys(table).filter((k) => table[k].test(String(text).toLowerCase())))

// Country names → ISO codes, from the runtime's own English region names (no download).
const REGION = new Intl.DisplayNames(['en'], { type: 'region' })
const ISO = new Map()
const RETIRED = new Set(['AN', 'BU', 'CS', 'DD', 'EU', 'EZ', 'FX', 'NT', 'QO', 'SU', 'TP', 'UK', 'UN', 'YU', 'ZR', 'ZZ'])
for (let a = 65; a <= 90; a++)
  for (let b = 65; b <= 90; b++) {
    const code = String.fromCharCode(a, b)
    const n = REGION.of(code)
    // Retired and reserved codes (East Germany, Metropolitan France, UK, the EU, …) never win.
    if (RETIRED.has(code)) continue
    if (n && n !== code && !ISO.has(normalize(n))) ISO.set(normalize(n), code.toLowerCase())
  }
for (const [n, c] of Object.entries({ england: 'gb', scotland: 'gb', wales: 'gb', 'northern ireland': 'gb', 'great britain': 'gb', 'united states of america': 'us', usa: 'us', holland: 'nl', 'czech republic': 'cz', macedonia: 'mk', 'ivory coast': 'ci', burma: 'mm', turkey: 'tr', 'republic of ireland': 'ie' })) ISO.set(n, c)
/** "Greece, Cyprus" or ["England"] → ['gr', 'cy'] / ['gb']; names it doesn't know are skipped. */
export const countryCodes = (text) => (text == null ? undefined : [...new Set([text].flat().flatMap((t) => String(t).split(/\s*(?:,|;|\band\b|\/)\s*/)).map((n) => ISO.get(normalize(n))).filter(Boolean))])

/** The default join key: "Urda (cheese)" and "Urdă" both → "urda". */
export const joinKey = (s) => normalize(String(s).replace(/\s*\([^()]*\)\s*$/, ''))

/**
 * Joins records to answers, each record to at most one answer and each answer to at most one record.
 * Keys, strongest first: a QID column (4); an English Wikipedia title (4); the record's name equal to
 * the answer's name or title (3); a name equal to an alias on the other side (2). Alias-to-alias is
 * too loose and never used. Stronger matches are taken first, then the more familiar answer.
 * `key` further normalizes join keys (e.g. drops the word "cheese"); `agree(record, answer)` can veto
 * a namesake (a different year or country).
 */
export function joinRecords(answers, records, { key = (k) => k, agree } = {}) {
  const k = (s) => key(joinKey(s))
  const byId = new Map(answers.map((a) => [a.id, a]))
  const byTitle = new Map(answers.filter((a) => a.title).map((a) => [a.title, a]))
  // Answers by a tag's value(s), for `on` joins (built once per tag).
  const tagIndex = new Map()
  const byTag = (tag) => {
    if (!tagIndex.has(tag)) {
      const m = new Map()
      for (const a of answers) for (const v of [a.tags?.[tag] ?? []].flat()) m.set(String(v), [...(m.get(String(v)) ?? []), a])
      tagIndex.set(tag, m)
    }
    return tagIndex.get(tag)
  }
  const strong = new Map(), weak = new Map()
  const index = (map, keyText, a) => {
    const kk = k(keyText)
    if (kk) map.set(kk, [...(map.get(kk) ?? []), a])
  }
  for (const a of answers) {
    index(strong, a.name, a)
    if (a.title) index(strong, a.title, a)
    for (const al of a.aliases ?? []) index(weak, al, a)
  }
  const pairs = []
  records.forEach((r, ri) => {
    const add = (a, s) => a && pairs.push({ a, ri, s })
    if (r.qid) add(byId.get(r.qid), 4)
    for (const [tag, v] of r.ids ?? []) for (const a of byTag(tag).get(v) ?? []) add(a, 4)
    if (r.title) add(byTitle.get(r.title), 4)
    for (const a of strong.get(k(r.name)) ?? []) add(a, 3)
    for (const a of weak.get(k(r.name)) ?? []) add(a, 2)
    for (const al of r.aliases) for (const a of strong.get(k(al)) ?? []) add(a, 2)
  })
  pairs.sort((x, y) => y.s - x.s || (y.a.links ?? 0) - (x.a.links ?? 0) || x.ri - y.ri)
  const byAnswer = new Map(), used = new Set()
  for (const { a, ri } of pairs) {
    if (byAnswer.has(a.id) || used.has(ri)) continue
    if (agree && !agree(records[ri].rec, a)) continue
    byAnswer.set(a.id, records[ri])
    used.add(ri)
  }
  return { byAnswer, unmatched: records.filter((_, ri) => !used.has(ri)) }
}

const clean = (v) => {
  if (v == null || (typeof v === 'number' && !Number.isFinite(v))) return undefined
  if (Array.isArray(v)) {
    const list = [...new Set(v.filter((x) => x != null && x !== ''))]
    return list.length ? list : undefined
  }
  return v
}
const same = (x, y, tolerance = 0) => {
  if (Array.isArray(x) && Array.isArray(y)) return x.length === y.length && x.every((v) => y.includes(v))
  if (typeof x === 'number' && typeof y === 'number') return Math.abs(x - y) <= tolerance * Math.max(Math.abs(x), Math.abs(y))
  return x === y
}

/**
 * Combines one answer's facts. `data` maps each source to the answer's record (wikidata: its tags).
 * Each source function gets (record, answer, ctx). Returns the new tags; pushes disagreements onto `conflicts`.
 */
export function combineTags(answer, data, combine, conflicts, ctx) {
  const tags = { ...data.wikidata }
  for (const [tag, rule] of Object.entries(combine)) {
    const from = rule.from ?? rule
    const mode = rule.mode ?? 'first'
    const got = []
    for (const [src, fn] of Object.entries(from)) {
      if (typeof fn !== 'function' || data[src] === undefined) continue
      const v = clean(fn(data[src], answer, ctx))
      if (v !== undefined) got.push([src, v])
    }
    let value
    if (!got.length) value = undefined
    else if (mode === 'union') value = Array.isArray(got[0][1]) ? [...new Set(got.flatMap(([, v]) => v))] : got[0][1]
    else if (mode === 'vote') {
      const tally = got.map(([, v]) => got.filter(([, w]) => same(v, w, rule.tolerance)).length)
      value = got[tally.indexOf(Math.max(...tally))][1]
    } else value = got[0][1]
    const differs = (v) => (rule.conflict === 'disjoint' && Array.isArray(v) && Array.isArray(value) ? !v.some((x) => value.includes(x)) : !same(v, value, rule.tolerance))
    if (mode !== 'union' && got.some(([, v]) => differs(v)))
      conflicts.push({ id: answer.id, name: answer.name, links: answer.links ?? 0, tag, chosen: value, values: Object.fromEntries(got) })
    if (value === undefined) delete tags[tag]
    else tags[tag] = value
  }
  return tags
}

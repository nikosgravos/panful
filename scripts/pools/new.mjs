// Create an answer list for any theme, from scratch:  npm run pool:new <id> "<theme>" [options]
//
//   npm run pool:new pastry "pastry" -- --difficulty easy
//   npm run pool:new car-maker "car manufacturer" -- --build
//   npm run pool:new rapper "rapper" -- --dry
//
// In about a minute (and seconds on a re-run, everything is cached):
//   1. Finds the category on Wikidata: searches the theme and tries the three ways Wikidata
//      models a category, members that ARE one (Toyota is a car manufacturer), KINDS of it
//      (a croissant is a kind of pastry) and people's OCCUPATION (rapper).
//   2. Sizes it for the difficulty: counts members by how many Wikipedias cover them and picks
//      the cutoff that lands the list in range (easy ~500–1,500 well-known answers; expert up
//      to ~5,000). Too small or too big categories are reported with what to do.
//   3. Finds the facts: profiles what the 300 best-known members actually have on Wikidata
//      and picks the facts that make good filters: years, measures, countries, small
//      categories (genre, cuisine, manufacturer) and properties about half of them have.
//   4. Writes scripts/pools/<id>.config.mjs as a declarative list of facts (see declarative.mjs),
//      with each fact's coverage and examples, ready to read and edit.
// --build then builds the list and runs the data check; --dry only prints the plan.
//
// Options: --difficulty easy|medium|hard|expert (default medium) · --size N (aim for N answers)
// · --class Q123 (use this category, skip the search) · --mode instances|kinds|occupation
// · --drop Q1,Q2 (cut off-theme branches the branch report shows, e.g. "meat pastry" bringing in
//   hot dogs) · --dry · --build · --force (replace an existing config)

import { spawnSync } from 'node:child_process'
import { existsSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { labels, qid, sparql, uniq } from './lib.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const UA = 'sieve-puzzle-builder/0.1 (daily trivia game; pool builder)'
const argv = process.argv.slice(2)
const opt = (n) => {
  const i = argv.indexOf(`--${n}`)
  return i >= 0 ? argv[i + 1] : undefined
}
const flag = (n) => argv.includes(`--${n}`)
const [id, theme] = argv.filter((a, i) => !a.startsWith('--') && !['--difficulty', '--size', '--class', '--mode', '--drop'].includes(argv[i - 1]))
if (!id || !theme) throw new Error('usage: npm run pool:new <id> "<theme>" [-- --difficulty easy --size 1500 --class Q123 --mode kinds --drop Q1,Q2 --dry --build]')
const configFile = join(HERE, `${id}.config.mjs`)
if (existsSync(configFile) && !flag('dry') && !flag('force')) throw new Error(`${id}.config.mjs exists; pick another id, or add --force to replace it`)
const t0 = Date.now()
const step = (s) => console.log(`\n${s}  (${((Date.now() - t0) / 1000).toFixed(1)} s)`)

// Size targets per difficulty: easier pans use smaller lists of better-known answers.
const SIZE = { easy: [500, 1500, 800], medium: [800, 2500, 1500], hard: [1500, 4000, 2500], expert: [2500, 5000, 3500] }
const level = opt('difficulty') ?? 'medium'
if (!SIZE[level]) throw new Error('--difficulty must be easy, medium, hard or expert')
const [lo, hi, aimDefault] = SIZE[level]
const aim = Number(opt('size')) || aimDefault
const band = opt('size') ? [Math.round(aim * 0.6), Math.round(aim * 1.6)] : [lo, hi]
const LINKS = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 50, 70, 100]

// ---- 1. the category ---------------------------------------------------------------------------
// ?via is the branch an item joins through (its own class, or the kind it's a kind of), so a bad
// branch can be dropped (--drop) without losing items that also belong through a good one.
const drops = (opt('drop') ?? '').split(',').map((s) => s.trim()).filter((s) => /^Q\d+$/.test(s))
const dropFilter = drops.length ? ` FILTER(?via NOT IN (${drops.map((d) => `wd:${d}`).join(', ')}) && ?item NOT IN (${drops.map((d) => `wd:${d}`).join(', ')}))` : ''
const MODES = {
  instances: (q) => `?item wdt:P31 ?via . ?via wdt:P279? wd:${q} .${dropFilter}`,
  kinds: (q) => `?item wdt:P279 ?via . ?via wdt:P279? wd:${q} .${dropFilter}`,
  occupation: (q) => `?item wdt:P106 wd:${q} ; wdt:P31 wd:Q5 .`,
}
const MODE_TEXT = { instances: 'items that are one (or one of its subtypes)', kinds: 'kinds of it (subclasses, two levels)', occupation: 'people with it as an occupation' }

async function search(text) {
  const url = `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(text)}&language=en&uselang=en&type=item&limit=8&format=json`
  const res = await fetch(url, { headers: { 'User-Agent': UA } })
  if (!res.ok) throw new Error(`Wikidata search failed: ${res.status}`)
  return (await res.json()).search.map((s) => ({ q: s.id, label: s.label, description: s.description ?? '' }))
}

/** Members by sitelinks: [[links, count], …], for one category and mode. */
async function distribution(q, mode) {
  const rows = await sparql(`SELECT ?l (COUNT(DISTINCT ?item) AS ?n) WHERE { ${MODES[mode](q)} ?item wikibase:sitelinks ?l . FILTER(?l >= 1) } GROUP BY ?l`)
  return rows.map((r) => [Number(r.l), Number(r.n)])
}
const sizeAt = (dist, m) => dist.reduce((s, [l, n]) => s + (l >= m ? n : 0), 0)
/** The coverage floor that lands closest to the aim inside the band. */
function fit(dist) {
  const options = LINKS.map((m) => ({ minLinks: m, size: sizeAt(dist, m) })).filter((o) => o.size > 0)
  const inBand = options.filter((o) => o.size >= band[0] && o.size <= band[1])
  const pool = inBand.length ? inBand : options
  return pool.sort((a, b) => Math.abs(Math.log(a.size / aim)) - Math.abs(Math.log(b.size / aim)))[0] ?? { minLinks: 1, size: 0 }
}

step(`1. Finding "${theme}" on Wikidata (${level}: aiming for ~${aim.toLocaleString()} answers, ${band[0].toLocaleString()}–${band[1].toLocaleString()})`)
const candidates = opt('class') ? [{ q: opt('class'), label: theme, description: '(given with --class)' }] : (await search(theme)).slice(0, 6)
if (!candidates.length) throw new Error(`Nothing on Wikidata matches "${theme}". Try another wording (singular: "pastry", "car manufacturer").`)
const tried = []
// Every candidate × mode, four queries at a time (Wikidata allows five in parallel).
const jobs = candidates.flatMap((c, rank) => (opt('mode') ? [opt('mode')] : Object.keys(MODES)).map((mode) => ({ c, rank, mode })))
let nextJob = 0
await Promise.all(Array.from({ length: 4 }, async () => {
  while (nextJob < jobs.length) {
    const { c, rank, mode } = jobs[nextJob++]
    const dist = await distribution(c.q, mode).catch(() => [])
    const total = sizeAt(dist, 1)
    if (total < 30) continue
    const best = fit(dist)
    const inBand = best.size >= band[0] && best.size <= band[1]
    // Prefer: in the band, the search's own ranking, then closeness to the aim.
    const score = (inBand ? 0 : 3 + Math.abs(Math.log(best.size / aim))) + rank * 0.6 + Math.abs(Math.log(best.size / aim)) * 0.3
    tried.push({ ...c, mode, total, ...best, inBand, score })
  }
}))
tried.sort((a, b) => a.score - b.score)
for (const t of tried.slice(0, 8)) console.log(`  ${t === tried[0] ? '→' : ' '} ${t.q.padEnd(10)} ${`${t.label} (${t.description})`.slice(0, 60).padEnd(60)} ${t.mode.padEnd(10)} ${t.total.toLocaleString().padStart(7)} in all · ${t.size.toLocaleString().padStart(6)} with ${t.minLinks}+ Wikipedias${t.inBand ? '' : '  (out of range)'}`)
const pick = tried[0]
if (!pick) throw new Error(`No category for "${theme}" has 30+ members. Try a broader wording, or --class with the right Wikidata item.`)
if (!pick.inBand) console.log(`  ! The best match gives ${pick.size.toLocaleString()} answers, outside ${band[0]}–${band[1]}: ${pick.size > band[1] ? 'narrow the theme (a sub-category)' : 'broaden the theme'} or accept it with --size ${pick.size}.`)
const where = MODES[pick.mode](pick.q)

// ---- 2. the best-known members -----------------------------------------------------------------
step(`2. The best-known members of "${pick.label}" (${MODE_TEXT[pick.mode]}, ${pick.minLinks}+ Wikipedias)`)
const topRows = await sparql(`SELECT DISTINCT ?item ?l WHERE { ${where} ?item wikibase:sitelinks ?l . FILTER(?l >= ${pick.minLinks}) } ORDER BY DESC(?l) LIMIT 300`)
const top = topRows.map((r) => qid(r.item))
const topLab = await labels(top)
console.log(`  ${top.slice(0, 30).map((q) => topLab.get(q)?.label ?? q).join(', ')}`)
console.log('  Do these look like what players would type? If not, pick another row above with --class/--mode.')

// ---- 3. the facts ------------------------------------------------------------------------------
// One query: every item, date and quantity statement of the 300 best-known members (identifiers,
// links and text skipped), then coverage and value counts are tallied here.
step('3. Profiling their facts')
const values = top.map((q) => `wd:${q}`).join(' ')
const statements = await sparql(`SELECT ?item ?prop ?v WHERE { VALUES ?item { ${values} } ?item ?p ?v . ?prop wikibase:directClaim ?p ; wikibase:propertyType ?t . FILTER(?t IN (wikibase:WikibaseItem, wikibase:Time, wikibase:Quantity)) }`)
const getOr = (map, key, make) => {
  if (!map.has(key)) map.set(key, make())
  return map.get(key)
}
const holders = new Map() // P → members that have it
const valueHolders = new Map() // P → value → members with that value
const valuesOf = new Map() // member → P → values
for (const r of statements) {
  const p = qid(r.prop)
  const item = qid(r.item)
  getOr(holders, p, () => new Set()).add(item)
  if (!/^http:\/\/www\.wikidata\.org\/entity\/Q\d+$/.test(r.v)) continue
  const v = qid(r.v)
  getOr(getOr(valueHolders, p, () => new Map()), v, () => new Set()).add(item)
  getOr(getOr(valuesOf, item, () => new Map()), p, () => []).push(v)
}
const cover = new Map([...holders].map(([p, s]) => [p, s.size / top.length]))
const byProp = new Map([...valueHolders].map(([p, m]) => [p, [...m].map(([v, s]) => [v, s.size]).sort((a, b) => b[1] - a[1])]))
const info = await sparql(`SELECT ?prop ?label ?type WHERE { VALUES ?prop { ${[...cover.keys()].map((p) => `wd:${p}`).join(' ')} } ?prop wikibase:propertyType ?type . OPTIONAL { ?prop rdfs:label ?label FILTER(LANG(?label) = "en") } }`)
const props = info.map((r) => ({ p: qid(r.prop), label: r.label ?? qid(r.prop), type: r.type.split('#').pop(), cover: cover.get(qid(r.prop)) ?? 0 }))
const typeProp = { instances: 'P31', kinds: 'P279' }[pick.mode]

// Integrity: which branches feed the list. Wikidata's class tree wanders (a "meat pastry" branch
// makes a hot dog a pastry), so every branch is shown with examples, to drop with --drop.
let branches = []
if (typeProp) {
  const rows = await sparql(`SELECT ?via (COUNT(DISTINCT ?item) AS ?n) WHERE { ${where} ?item wikibase:sitelinks ?l . FILTER(?l >= ${pick.minLinks}) } GROUP BY ?via ORDER BY DESC(?n)`)
  branches = rows.map((r) => ({ q: qid(r.via), n: Number(r.n) })).slice(0, 40)
}
// People lists: who is famous for something else (John Cena as a rapper). Only careers that are
// rare in the list count: most rappers act too, so "actor" says nothing.
const FAME = ['Q33999', 'Q10800557', 'Q10798782', 'Q82955', 'Q13474373', 'Q3665646', 'Q19204627', 'Q937857', 'Q17125263', 'Q245068', 'Q4610556', 'Q947873', 'Q11513337', 'Q10833314', 'Q10871364', 'Q13381376']
const OTHER_FAME = FAME.filter((v) => (valueHolders.get('P106')?.get(v)?.size ?? 0) / top.length < 0.15)
const famedElsewhere = pick.mode === 'occupation' ? top.slice(0, 100).filter((q) => (valuesOf.get(q)?.get('P106') ?? []).some((v) => OTHER_FAME.includes(v))) : []

const exampleIds = [...byProp.values()].flatMap((l) => l.slice(0, 6).map(([v]) => v))
const exLab = await labels(uniq([...exampleIds, ...branches.map((b) => b.q), ...OTHER_FAME]))
const name = (v) => exLab.get(v)?.label ?? topLab.get(v)?.label ?? v
const examples = (p) => (byProp.get(p) ?? []).slice(0, 4).map(([v, n]) => `${name(v)} ${n}`).join(', ')

if (branches.length) {
  console.log(`  Branches feeding the list (members with ${pick.minLinks}+ Wikipedias; cut off-theme ones with --drop Q1,Q2):`)
  for (const b of branches) {
    const ex = top.filter((q) => (valuesOf.get(q)?.get(typeProp) ?? []).includes(b.q)).slice(0, 4).map(name)
    console.log(`    ${b.q.padEnd(11)} ${(b.q === pick.q ? `(${pick.label} itself)` : name(b.q)).slice(0, 28).padEnd(28)} ${String(b.n).padStart(5)}  ${ex.join(', ')}`)
  }
}
if (famedElsewhere.length) {
  console.log('  Famous for something else too (players may not think of them here; damp with "popScale": 0.3 in the overrides if so):')
  console.log(`    ${famedElsewhere.map((q) => `${name(q)} (${(valuesOf.get(q).get('P106') ?? []).filter((v) => OTHER_FAME.includes(v)).map(name).slice(0, 2).join(', ')})`).join(' · ')}`)
}
console.log('  Facts chosen:')

// Facts that never make fair filters: ids, media, links, names, admin bookkeeping.
const SKIP = new Set(['P31', 'P279', 'P18', 'P154', 'P41', 'P94', 'P373', 'P910', 'P935', 'P1472', 'P8517', 'P1612', 'P1343', 'P1424', 'P5008', 'P6104', 'P8687', 'P7084', 'P1889', 'P460', 'P1813', 'P1449', 'P1705', 'P2888', 'P1151', 'P1687', 'P735', 'P734', 'P1477', 'P1559', 'P742', 'P856', 'P2002', 'P2003', 'P2013', 'P4264', 'P1448', 'P528', 'P2860', 'P1050', 'P103', 'P1412', 'P6886', 'P407', 'P364', 'P2061', 'P1080', 'P921', 'P180', 'P750', 'P437', 'P58', 'P162', 'P344', 'P1040', 'P86', 'P161', 'P725', 'P170', 'P50', 'P175', 'P57', 'P272', 'P112', 'P127', 'P749', 'P355', 'P1830', 'P1037', 'P488', 'P169', 'P3373', 'P22', 'P25', 'P40', 'P26', 'P451', 'P737', 'P802', 'P1066', 'P69', 'P108', 'P1344', 'P800', 'P1454', 'P358', 'P1971', 'P1576', 'P2348',
  // regional age ratings and assessments: not general knowledge
  'P2684', 'P2758', 'P1981', 'P5970', 'P2756', 'P3156', 'P3216', 'P3306', 'P3402', 'P3428', 'P3650', 'P2637', 'P3834', 'P5021', 'P462', 'P2130', 'P2142'])
// Friendly tag names.
const YEAR = { P577: 'released', P571: 'founded', P569: 'born', P570: 'died', P575: 'discovered', P580: 'started', P582: 'ended', P2031: 'debut', P2032: 'retired', P576: 'dissolved', P1619: 'opened', P729: 'introduced', P730: 'withdrawn', P585: 'year' }
const NUMBER = {
  P2047: { tag: 'minutes', si: true, scale: 1 / 60 },
  P2048: { tag: 'heightCm', si: true, scale: 100 },
  P2067: { tag: 'massKg', si: true, scale: 1, round: 1 },
  P2043: { tag: 'lengthM', si: true, scale: 1 },
  P2044: { tag: 'elevationM', si: true, scale: 1 },
  P2046: { tag: 'areaKm2', si: true, scale: 1e-6 },
  P2049: { tag: 'widthM', si: true, scale: 1 },
  P2052: { tag: 'speedKmh', si: true, scale: 3.6 },
  P2250: { tag: 'lifespanYears', si: true, scale: 1 / 31557600, round: 1 },
  P1082: { tag: 'population' },
  P1128: { tag: 'employees' },
  P2437: { tag: 'seasons' },
  P1113: { tag: 'episodes' },
  P1092: { tag: 'produced' },
  P1083: { tag: 'capacity' },
  P1086: { tag: 'atomicNumber' },
  P7725: { tag: 'litterSize' },
  P1971: { tag: 'children' },
  P1098: { tag: 'speakers' },
  P2045: { tag: 'orbitalPeriod', si: true, scale: 1 / 86400 },
}
const COUNTRY = { P495: { tag: 'countries' }, P17: { tag: 'countries' }, P27: { tag: 'citizenship', continents: 'citizenContinents' }, P19: { tag: 'bornIn', via: 'P17', continents: 'bornOn' }, P159: { tag: 'countries', via: 'P17' }, P740: { tag: 'countries', via: 'P17' }, P276: { tag: 'countries', via: 'P17' }, P131: { tag: 'countries', via: 'P17' } }
// Yes/no facts, only where a missing value on a well-known item really means "no" (a dissolved
// company has a dissolution date; a sequel links its predecessor). "Has a number of children"
// or "has a discography" would only measure how complete Wikidata is, so they're never offered.
const HAS = { P144: 'basedOn', P155: 'isSequel', P156: 'hasSequel', P8345: 'franchise', P179: 'inSeries', P166: 'wonAward', P1411: 'nominated', P463: 'member', P138: 'namedAfter', P576: 'defunct', P570: 'dead', P582: 'ended', P2032: 'retired', P1366: 'replacedBy' }
// Short tag names for common categories.
const CATEGORY = { P136: 'genre', P264: 'label', P21: 'gender', P1056: 'makes', P452: 'industry', P186: 'madeFrom', P106: 'occupation', P413: 'position', P641: 'sport', P118: 'league', P176: 'manufacturer', P400: 'platform', P404: 'gameMode', P123: 'publisher', P449: 'network', P171: 'parentTaxon', P141: 'conservation', P30: 'continent', P37: 'language', P122: 'government', P38: 'currency', P1303: 'instrument', P2283: 'uses', P279: 'type', P31: 'type', P127: 'owner', P749: 'parent', P1435: 'heritage', P206: 'waterBody', P1657: 'mpaRating', P2079: 'technique', P7937: 'form', P1552: 'characteristic' }
const camel = (s) => s.replace(/[^a-zA-Z0-9]+(.)/g, (_, c) => c.toUpperCase()).replace(/^./, (c) => c.toLowerCase()).replace(/[^a-zA-Z0-9]/g, '')
const pct = (x) => `${Math.round(x * 100)}%`

const facts = []
const used = new Set()
const taken = new Set()
const addFact = (fact, note) => {
  if (taken.has(fact.tag)) fact.tag = `${fact.tag}${fact.prop}`
  taken.add(fact.tag)
  used.add(fact.prop)
  facts.push({ fact, note })
}
// The kind of member it is (cookie, pie, fritter; sedan maker, truck maker): the branch property,
// when its branches are shared widely enough to split on.
const typeVals = typeProp ? (byProp.get(typeProp) ?? []).filter(([v]) => v !== pick.q) : []
if (typeVals.length >= 2 && typeVals[0][1] / top.length >= 0.05)
  addFact({ tag: 'type', prop: typeProp, kind: 'category' }, `${typeProp === 'P31' ? 'instance of' : 'subclass of'}: ${typeVals.slice(0, 5).map(([v, n]) => `${name(v)} ${n}`).join(', ')}`)
// One country fact: the best-covered country-like property.
const countryProp = props.filter((p) => COUNTRY[p.p] && p.cover >= 0.5).sort((a, b) => b.cover - a.cover)[0]
if (countryProp) addFact({ prop: countryProp.p, kind: 'country', ...COUNTRY[countryProp.p] }, `${countryProp.label}, ${pct(countryProp.cover)}: ${examples(countryProp.p)}`)
for (const p of props.filter((x) => x.type === 'Time' && !SKIP.has(x.p) && x.cover >= 0.6).sort((a, b) => b.cover - a.cover).slice(0, 3))
  addFact({ tag: YEAR[p.p] ?? camel(p.label), prop: p.p, kind: 'year' }, `${p.label}, ${pct(p.cover)}`)
for (const p of props.filter((x) => x.type === 'Quantity' && NUMBER[x.p] && x.cover >= 0.4).sort((a, b) => b.cover - a.cover).slice(0, 3))
  addFact({ prop: p.p, kind: 'number', ...NUMBER[p.p] }, `${p.label}, ${pct(p.cover)}`)
// Small categories: a handful of values shared by many members (genre, cuisine, body style).
for (const p of props
  .filter((x) => x.type === 'WikibaseItem' && !SKIP.has(x.p) && !COUNTRY[x.p] && !used.has(x.p) && x.cover >= 0.4)
  .filter((x) => {
    const vals = byProp.get(x.p) ?? []
    // Values shared widely enough to split on: two held by 8%+ each (male/female, comedy/fantasy),
    // not one value per member ("designer") or one value nearly all share ("color film").
    return vals.length >= 2 && vals[1][1] / top.length >= 0.08
  })
  .sort((a, b) => b.cover - a.cover)
  .slice(0, 4))
  addFact({ tag: CATEGORY[p.p] ?? camel(p.label), prop: p.p, kind: 'category' }, `${p.label}, ${pct(p.cover)}: ${examples(p.p)}`)
// Facts about half of them have: natural yes/no splits (has a sequel, is defunct, won an award).
for (const p of props
  .filter((x) => HAS[x.p] && !used.has(x.p) && x.cover >= 0.2 && x.cover <= 0.8)
  .sort((a, b) => Math.abs(a.cover - 0.5) - Math.abs(b.cover - 0.5))
  .slice(0, 4))
  addFact({ tag: HAS[p.p], prop: p.p, kind: 'has' }, `has a ${p.label}: ${pct(p.cover)} do${p.p === 'P166' || p.p === 'P1411' ? ' (awards are patchy on Wikidata: check the famous ones)' : ''}${examples(p.p) ? `, e.g. ${examples(p.p)}` : ''}`)

for (const { fact, note } of facts) console.log(`    ${fact.tag.padEnd(14)} ${fact.kind.padEnd(9)} ${fact.prop.padEnd(7)} ${note}`.slice(0, 180))
const left = props.filter((p) => !used.has(p.p) && !SKIP.has(p.p) && p.cover >= 0.3 && ['WikibaseItem', 'Time', 'Quantity'].includes(p.type))
if (left.length) console.log(`    Also available (add by hand if useful): ${left.sort((a, b) => b.cover - a.cover).slice(0, 12).map((p) => `${p.p} ${p.label} ${pct(p.cover)}`).join(' · ')}`)

// ---- 4. the config -----------------------------------------------------------------------------
const plural = (s) => (/[^aeiou]y$/.test(s) ? s.slice(0, -1) + 'ies' : /(s|x|z|ch|sh)$/.test(s) ? s + 'es' : s + 's')
const title = plural(theme.replace(/^./, (c) => c.toUpperCase()))
const rules = `A ${theme}: on Wikidata, ${MODE_TEXT[pick.mode]} of "${pick.label}" (${pick.q}${pick.description ? `, ${pick.description}` : ''}), covered by ${pick.minLinks}+ Wikipedias. ${facts.map(({ fact }) => `${fact.tag} = ${describe(fact)}.`).join(' ')} TODO: write the counting rules (what counts, edge cases) after reading the list.`
function describe(fact) {
  const p = props.find((x) => x.p === fact.prop)?.label ?? fact.prop
  if (fact.kind === 'year') return `year of ${p}`
  if (fact.kind === 'number') return `${p}${fact.scale && fact.scale !== 1 ? ' (converted)' : ''}`
  if (fact.kind === 'country') return `${p}${fact.via ? ' (its country)' : ''}, as ISO codes`
  if (fact.kind === 'category') return `${p}, as names`
  if (fact.kind === 'has') return `has a ${p} on Wikidata`
  return p
}
const lit = (o) => `{ ${Object.entries(o).map(([k, v]) => `${k}: ${typeof v === 'number' && v < 0.01 && v > 0 ? v.toExponential() : JSON.stringify(v)}`).join(', ')} }`
const text = `// ${title}: generated by \`npm run pool:new ${id} "${theme}"\` on ${new Date().toISOString().slice(0, 10)} (${level}).
// From Wikidata ${pick.q} "${pick.label}"${pick.description ? ` (${pick.description})` : ''}: ${MODE_TEXT[pick.mode]}, ${pick.minLinks}+ Wikipedias, about ${pick.size.toLocaleString()} answers.
// A declarative config (see declarative.mjs). Read the list (npm run pool:check ${id} -- --list 300),
// fix facts in ${id}.overrides.json, write the counting rules, then design pans with puzzle:search.

export default {
  id: '${id}',
  title: '${title.replace(/'/g, '’')}',
  rules: '${rules.replace(/'/g, '’')}',
  minLinks: ${pick.minLinks},
  where: \`${where}\`,
  facts: [
${facts.map(({ fact, note }) => `    ${lit(fact)}, // ${note.replace(/\n/g, ' ').slice(0, 140)}`).join('\n')}
  ],
}
`
step('4. Config')
if (flag('dry')) {
  console.log(text)
  console.log('(dry run: nothing written)')
} else {
  writeFileSync(configFile, text)
  if (!existsSync(join(HERE, `${id}.overrides.json`))) writeFileSync(join(HERE, `${id}.overrides.json`), '{ "answers": {} }\n')
  console.log(`  wrote scripts/pools/${id}.config.mjs and ${id}.overrides.json`)
  if (flag('build')) {
    step('5. Building and checking')
    for (const [script, args] of [['build.mjs', [id]], ['check.mjs', [id, '--list', '60']]]) {
      const r = spawnSync(process.execPath, [join(HERE, script), ...args], { stdio: 'inherit' })
      if (r.status) process.exit(r.status)
    }
  } else console.log(`  next: npm run pool:build ${id} && npm run pool:check ${id} -- --list 300`)
}
console.log(`\nDone in ${((Date.now() - t0) / 1000).toFixed(1)} s.`)

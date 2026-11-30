// Discover facts for a pool:  npm run pool:facts <pool> [top]
//
// Asks Wikidata which properties its best-known answers actually have (the top 300 by
// familiarity, or [top]), and prints each usable one with its coverage and example values, so a
// new signature fact can be picked from real data in seconds. External ids, images and links are
// left out. Add a chosen fact to sources/<pool>.config.mjs (props + a tag in map) and rebuild.

import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { membership, qid, sparql } from './lib.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const [name, topArg] = process.argv.slice(2)
if (!name) throw new Error('usage: npm run pool:facts <pool> [top]')
const top = Number(topArg) || 300
const config = (await import(`./sources/${name}.config.mjs`)).default

// The answers to look at: the pool's most familiar, or (before a first build) its members.
const poolFile = join(HERE, '..', '..', 'src', 'content', 'pools', `${config.id}.json`)
let ids
if (existsSync(poolFile)) ids = JSON.parse(readFileSync(poolFile, 'utf8')).answers.map((a) => a.id).filter((id) => /^Q\d+$/.test(id)).slice(0, top)
else ids = [...(await membership(config.where, config.minLinks)).entries()].sort((a, b) => b[1] - a[1]).slice(0, top).map(([id]) => id)
const values = ids.map((id) => `wd:${id}`).join(' ')

// Which direct properties they have, and how many of them have each.
const counts = await sparql(`SELECT ?p (COUNT(DISTINCT ?item) AS ?n) WHERE { VALUES ?item { ${values} } ?item ?p ?v . FILTER(STRSTARTS(STR(?p), "http://www.wikidata.org/prop/direct/")) } GROUP BY ?p`)
const byProp = new Map(counts.map((r) => [r.p.split('/').pop(), Number(r.n)]))
const props = [...byProp.keys()]
const info = await sparql(`SELECT ?prop ?label ?type WHERE { VALUES ?prop { ${props.map((p) => `wd:${p}`).join(' ')} } ?prop wikibase:propertyType ?type . OPTIONAL { ?prop rdfs:label ?label FILTER(LANG(?label) = "en") } }`)
const USEFUL = new Set(['WikibaseItem', 'Time', 'Quantity', 'String', 'Monolingualtext', 'GlobeCoordinate'])
const SKIP = new Set(['P31', 'P935', 'P1472', 'P8517', 'P1612', 'P279', 'P373', 'P910', 'P1343', 'P1424', 'P5008', 'P6104', 'P8687', 'P7084', 'P1889', 'P460', 'P1813', 'P1449', 'P1705', 'P2888', 'P1151', 'P1687'])
const rows = info
  .map((r) => ({ p: qid(r.prop).replace('http://www.wikidata.org/entity/', ''), label: r.label ?? '', type: r.type.split('#').pop() }))
  .map((r) => ({ ...r, p: r.p.split('/').pop(), n: byProp.get(r.p.split('/').pop()) ?? 0 }))
  .filter((r) => USEFUL.has(r.type) && !SKIP.has(r.p) && r.n >= Math.max(3, ids.length * 0.05))
  .sort((a, b) => b.n - a.n)

// Example values for the item-valued ones: the most common few.
async function examples(p) {
  const res = await sparql(`SELECT ?v ?vl (COUNT(DISTINCT ?item) AS ?n) WHERE { VALUES ?item { ${values} } ?item wdt:${p} ?v . OPTIONAL { ?v rdfs:label ?vl FILTER(LANG(?vl) = "en" || LANG(?vl) = "mul") } } GROUP BY ?v ?vl ORDER BY DESC(?n) LIMIT 6`)
  return res.map((r) => `${r.vl ?? (r.v.startsWith('http') ? qid(r.v) : r.v.slice(0, 20))} (${r.n})`).join(', ')
}

console.log(`Facts on Wikidata for the top ${ids.length} answers of "${config.id}" (already used: ${Object.keys(config.props).join(', ')})\n`)
const used = new Set(Object.keys(config.props))
for (const r of rows) {
  const ex = r.type === 'WikibaseItem' || r.type === 'String' ? await examples(r.p) : ''
  console.log(`${used.has(r.p) ? '·' : '+'} ${r.p.padEnd(7)} ${r.label.slice(0, 34).padEnd(34)} ${r.type.padEnd(13)} ${String(Math.round((100 * r.n) / ids.length)).padStart(3)}%  ${ex}`)
}
console.log(`\n+ = not in the pool yet. Add one with props: { ${rows.find((r) => !used.has(r.p))?.p ?? 'P…'}: 'item' } and a tag in map, then npm run pool:build ${name}.`)

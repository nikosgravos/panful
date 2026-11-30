// Builds an answer pool from Wikidata:  node scripts/pools/build.mjs <pool>
//
// sources/<pool>.config.mjs says which items belong, which facts to fetch and how to map them to tags.
// sources/<pool>.overrides.json (optional) fixes verified facts, adds missing answers or excludes items:
//   { "exclude": ["Q…"], "answers": { "Q…": { "name": "…", "aliases": […], "tags": { … } } }, "add": [ { "id", "name", "aliases", "pop", "tags" } ] }
// The result goes to src/content/pools/<pool>.json, most familiar answers first.

import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { compileDeclarative } from './declarative.mjs'
import { normalize } from '../util.mjs'
import { countries, labels, membership, property, qrank, uniq, wikipediaTitles } from './lib.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const OUT_DIR = join(HERE, '..', '..', 'src', 'content', 'pools')
const name = process.argv[2]
if (!name) throw new Error('usage: node scripts/pools/build.mjs <pool>')
// Configs are either code (a `map` function) or declarative (a list of `facts`, see declarative.mjs).
const config = compileDeclarative((await import(`./sources/${name}.config.mjs`)).default)
const overridesFile = join(HERE, `sources/${name}.overrides.json`)
const overrides = existsSync(overridesFile) ? JSON.parse(readFileSync(overridesFile, 'utf8')) : {}
const progress = (msg) => process.stdout.write(`\r  ${msg}          `)

console.log(`Building pool "${config.id}": ${config.title}`)
const links = await membership(config.where, config.minLinks)
// `except`: patterns whose items are removed (whole subtrees too deep to subtract in one query).
const excepted = new Set()
for (const w of config.except ?? []) for (const id of (await membership(w, 1)).keys()) excepted.add(id)
const ids = [...links.keys()].filter((id) => !excepted.has(id) && !(overrides.exclude ?? []).includes(id))
console.log(`  ${ids.length} items with ${config.minLinks}+ sitelinks`)

const lab = await labels(ids, progress)
// names: 'wikipedia' → answers are named by their English Wikipedia article title (the name most
// players know); the Wikidata label becomes an alias.
if (config.names === 'wikipedia') {
  const titles = await wikipediaTitles(ids, progress)
  for (const [id, title] of titles) {
    const e = lab.get(id)
    if (e.label && e.label !== title) e.aliases.unshift(e.label)
    e.label = title
  }
}
const facts = {}
for (const [P, kind] of Object.entries(config.props)) facts[P] = await property(ids, P, kind, progress)
const refFacts = {}
for (const [from, props] of Object.entries(config.refs ?? {})) {
  const refIds = uniq([...facts[from].values()].flat())
  refFacts[from] = {}
  for (const [P, kind] of Object.entries(props)) refFacts[from][P] = await property(refIds, P, kind, (m) => progress(`${from}→${m}`))
}
const ctx = { countries: await countries(), ...(await config.prepare?.({ facts, refFacts })) }
process.stdout.write('\n')

let answers = []
for (const id of ids) {
  const { label, aliases } = lab.get(id)
  if (!label || /^Q\d+$/.test(label)) continue
  const f = (P) => facts[P]?.get(id) ?? []
  const ref = (from, P, refId) => refFacts[from]?.[P]?.get(refId) ?? []
  const mapped = config.map({ id, label, aliases, links: links.get(id), f, ref, ctx })
  if (!mapped) continue
  answers.push({ id, name: mapped.name ?? label, aliases: mapped.aliases ?? aliases, pop: links.get(id), popScale: mapped.popScale ?? 1, tags: mapped.tags, disambig: mapped.disambig })
}

// Verified fixes and additions.
for (const [id, fix] of Object.entries(overrides.answers ?? {})) {
  const a = answers.find((x) => x.id === id)
  if (!a) {
    console.warn(`  override for ${id} matches no answer`)
    continue
  }
  if (fix.name) a.name = fix.name
  if (fix.aliases) a.aliases = uniq([...fix.aliases, ...a.aliases]) // ours first: the list is capped
  if (fix.tags) a.tags = { ...a.tags, ...fix.tags }
  // Drop tags (e.g. a wrong death year): "untag": ["deathYear"].
  for (const t of fix.untag ?? []) delete a.tags[t]
  // Damp (or boost) an answer's familiarity in the pick model, e.g. John Cena for "Name a rapper".
  if (fix.popScale) a.popScale = fix.popScale
}
answers.push(...(overrides.add ?? []).map((a) => ({ aliases: [], ...a })))

// Familiarity, Krillion-style: a lookup in a familiarity table, not live API calls. It blends
// - recent attention: QRank, each item's pageviews over the last year, summed over every
//   Wikipedia language (one downloaded table);
// - lasting fame: sitelinks (Wikipedia editions covering it), turned into a views estimate by
//   fitting log(views) against log(sitelinks).
// Either alone is biased (a year of views overrates whatever is new; sitelinks overrate
// children's shows dubbed into many languages), so familiarity is their geometric mean. Items
// QRank doesn't list use the estimate alone, halved. pop = cube root of familiarity, so the
// engine's default popPower of 3 makes picks proportional to it.
{
  const wikidata = answers.filter((a) => /^Q\d+$/.test(a.id))
  const views = await qrank(wikidata.map((a) => a.id), progress)
  process.stdout.write('\n')
  const known = wikidata.filter((a) => views.get(a.id) > 0)
  // Least squares on log(views) = c + k·log(sitelinks).
  const xs = known.map((a) => Math.log(a.pop)), ys = known.map((a) => Math.log(views.get(a.id)))
  const mx = xs.reduce((s, v) => s + v, 0) / xs.length, my = ys.reduce((s, v) => s + v, 0) / ys.length
  const k = xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0) / xs.reduce((s, x) => s + (x - mx) ** 2, 0)
  const c = my - k * mx
  for (const a of wikidata) {
    const v = views.get(a.id)
    const lasting = Math.exp(c + k * Math.log(a.pop))
    // popScale (from the pool config) damps answers whose pageviews overstate how often players
    // would type them, e.g. national anthems for "Name a song".
    a.pop = Math.round(Math.cbrt(v > 0 ? Math.sqrt(v * lasting) : lasting / 2) * (a.popScale ?? 1) * 10) / 10
  }
  console.log(`  familiarity: QRank yearly views (for ${known.length} of ${wikidata.length} answers) blended with sitelinks`)
}

// Clean aliases: drop long ones and ones equal to the name.
for (const a of answers) {
  // "Russo-Turkish War (1877–1878)" can also be typed without the brackets.
  const bare = a.name.replace(/\s*\([^()]*\)\s*$/, '').trim()
  if (bare && bare !== a.name) a.aliases = [bare, ...a.aliases]
  const own = normalize(a.name)
  a.aliases = uniq(a.aliases.filter((x) => x.length <= 40 && normalize(x) && normalize(x) !== own)).slice(0, 8)
}

// Most familiar first; a shared name stays bare on the most familiar answer and the others get
// a disambiguation, e.g. "The Office (2001)".
answers.sort((a, b) => b.pop - a.pop || a.name.localeCompare(b.name))
const seen = new Map()
for (const a of answers) {
  const key = normalize(a.name)
  if (seen.has(key)) {
    a.name = `${a.name} (${a.disambig ?? a.id})`
    if (seen.has(normalize(a.name))) a.name = `${a.name.slice(0, -1)}, ${a.id})`
  }
  seen.set(normalize(a.name), a.id)
}
answers = answers.map(({ id, name: n, aliases, pop, tags }) => ({ id, name: n, ...(aliases.length ? { aliases } : {}), pop, tags }))

mkdirSync(OUT_DIR, { recursive: true })
const out = join(OUT_DIR, `${config.id}.json`)
writeFileSync(out, JSON.stringify({ id: config.id, title: config.title, source: 'Wikidata (CC0), built by scripts/pools/build.mjs', rules: config.rules, built: new Date().toISOString().slice(0, 10), answers }) + '\n')

// Report: size, the most familiar answers, and how complete each tag is.
console.log(`  wrote ${answers.length} answers to src/content/pools/${config.id}.json (${Math.round(statSync(out).size / 1024)} KB)`)
console.log(`  most familiar: ${answers.slice(0, 15).map((a) => `${a.name} ${a.pop}`).join(', ')}`)
const top = answers.slice(0, 500)
const tagNames = uniq(answers.flatMap((a) => Object.keys(a.tags)))
for (const t of tagNames) {
  const all = answers.filter((a) => a.tags[t] !== undefined).length
  const known = top.filter((a) => a.tags[t] !== undefined).length
  console.log(`  ${t.padEnd(12)} known for ${Math.round((100 * all) / answers.length)}% of all, ${Math.round((100 * known) / top.length)}% of the top 500`)
}

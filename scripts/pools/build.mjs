// Builds an answer pool:  node scripts/pools/build.mjs <pool>
//
// sources/<pool>.config.mjs says which items belong (Wikidata), which facts to fetch and how to map
// them to tags, and optionally which external datasets to merge in (`sources` + `combine`, see
// sources.mjs and merge.mjs): a ready-made CSV/JSON dataset, a Wikipedia list or each answer's infobox.
// sources/<pool>.overrides.json (optional) fixes verified facts, adds missing answers or excludes items:
//   { "exclude": ["Q…"], "answers": { "Q…": { "name": "…", "aliases": […], "tags": { … } } }, "add": [ { "id", "name", "aliases", "pop", "tags" } ] }
// The result goes to src/content/pools/<pool>.json, most familiar answers first.

import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { compileDeclarative } from './declarative.mjs'
import { normalize } from '../util.mjs'
import { countries, labels, membership, property, qrank, uniq, wikipediaTitles } from './lib.mjs'
import { combineTags, joinRecords } from './merge.mjs'
import { loadRecords, pageviews, parseInfobox, recentPageviews, wikiCategories, wikitexts } from './sources.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const OUT_DIR = join(HERE, '..', '..', 'src', 'content', 'pools')
const name = process.argv[2]
if (!name) throw new Error('usage: node scripts/pools/build.mjs <pool>')
// Configs are either code (a `map` function) or declarative (a list of `facts`, see declarative.mjs).
const config = compileDeclarative((await import(`./sources/${name}.config.mjs`)).default)
const overridesFile = join(HERE, `sources/${name}.overrides.json`)
const overrides = existsSync(overridesFile) ? JSON.parse(readFileSync(overridesFile, 'utf8')) : {}
const REPORTS = join(HERE, '.cache', 'reports')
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
// Every list gets its answers' Wikipedia categories (cheap: 50 articles a request) unless the config
// says `categories: false`; `categoryTags: { santa: /^Santa Claus in film$/ }` turns them into yes/no facts.
const sourceSpecs = Object.entries({ ...(config.categories === false || Object.values(config.sources ?? {}).some((s) => s.categories) ? {} : { wp: { categories: true } }), ...(config.sources ?? {}) })
const categorySource = sourceSpecs.find(([, s]) => s.categories)?.[0]
const needTitles = config.names === 'wikipedia' || sourceSpecs.some(([, s]) => s.infobox || s.pageviews || s.categories || s.wikitable || s.wikipedia)
const titles = needTitles ? await wikipediaTitles(ids, progress) : new Map()
if (config.names === 'wikipedia') {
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
  answers.push({ id, name: mapped.name ?? label, aliases: mapped.aliases ?? aliases, title: titles.get(id), links: links.get(id), pop: links.get(id), popScale: mapped.popScale ?? 1, tags: mapped.tags, disambig: mapped.disambig })
}

// External sources: join each to the answers, then combine facts tag by tag (merge.mjs).
const signals = {} // source → answer id → popularity signal
const data = new Map() // answer id → { source: its record }, for combine and derive
const credits = []
if (sourceSpecs.length) {
  for (const a of answers) data.set(a.id, { wikidata: { ...a.tags } })
  const top = new Set(answers.slice().sort((x, y) => y.links - x.links).slice(0, 300).map((a) => a.id))
  const share = (ids) => `${Math.round((100 * [...ids].filter((id) => top.has(id)).length) / Math.max(1, Math.min(300, answers.length)))}% of the top 300`
  for (const [src, spec] of sourceSpecs) {
    if (spec.license || spec.homepage) credits.push(`${src}: ${[spec.homepage, spec.license].filter(Boolean).join(', ')}`)
    if (spec.infobox) {
      const texts = await wikitexts(answers.map((a) => a.title).filter(Boolean), progress)
      const found = new Set()
      for (const a of answers) {
        const box = a.title && parseInfobox(texts.get(a.title) ?? '', spec.infobox === true ? /./ : spec.infobox)
        if (box) data.get(a.id)[src] = box, found.add(a.id)
      }
      process.stdout.write('\n')
      console.log(`  ${src}: infoboxes for ${found.size} of ${answers.length} answers (${share(found)})`)
      continue
    }
    // Wikipedia categories per article: { categories: true } → the record is the list of category names.
    if (spec.categories) {
      const cats = await wikiCategories(answers.map((a) => a.title).filter(Boolean), progress)
      const found = new Set()
      for (const a of answers) {
        const list = a.title && cats.get(a.title)
        if (list?.length) data.get(a.id)[src] = list, found.add(a.id)
      }
      process.stdout.write('\n')
      console.log(`  ${src}: categories for ${found.size} of ${answers.length} answers (${share(found)})`)
      continue
    }
    // Pageviews per article, e.g. a seasonal signal: { pageviews: 'recent' (daily, last 60 days) or
    // ['202509', '202512'] (monthly; slow, rate-limited), pop: (views) => … }.
    if (spec.pageviews) {
      const titled = answers.map((a) => a.title).filter(Boolean)
      const views = spec.pageviews === 'recent' ? await recentPageviews(titled, progress) : await pageviews(titled, ...spec.pageviews, progress)
      signals[src] = new Map()
      for (const a of answers) {
        const months = a.title && views.get(a.title)
        if (!months) continue
        data.get(a.id)[src] = months
        const p = spec.pop?.(months)
        if (p > 0) signals[src].set(a.id, p)
      }
      process.stdout.write('\n')
      console.log(`  ${src}: pageviews for ${signals[src].size} of ${answers.length} answers`)
      continue
    }
    const records = await loadRecords(spec)
    const { byAnswer, unmatched } = joinRecords(answers, records, { key: config.matchKey, agree: spec.agree })
    signals[src] = new Map()
    for (const [id, r] of byAnswer) {
      data.get(id)[src] = r.rec
      if (r.pop > 0) signals[src].set(id, r.pop)
    }
    // Records that match no answer: new answers when the source says so, else listed for review.
    const added = []
    for (const r of unmatched.filter((x) => x.add)) {
      const id = `${src}:${normalize(r.name).replace(/ /g, '-')}`
      if (data.has(id) || (overrides.exclude ?? []).includes(id)) continue
      answers.push({ id, name: r.name, aliases: r.aliases, links: 0, pop: 0, popScale: 1, tags: {} })
      data.set(id, { [src]: r.rec })
      if (r.pop > 0) signals[src].set(id, r.pop)
      added.push(r.name)
    }
    const left = unmatched.filter((x) => !x.add)
    console.log(`  ${src}: ${records.length} records joined to ${byAnswer.size} answers (${share(byAnswer.keys())})${added.length ? `, ${added.length} added as new answers` : ''}${left.length ? `, ${left.length} unmatched (e.g. ${left.slice(0, 8).map((x) => x.name).join(', ')})` : ''}`)
  }
  const conflicts = []
  for (const a of answers) {
    const d = data.get(a.id)
    if (config.combine) a.tags = combineTags(a, d, config.combine, conflicts, ctx)
    // categoryTags: true when a category matches, false when the answer has categories but none match.
    const cats = d[categorySource]
    if (cats) for (const [tag, re] of Object.entries(config.categoryTags ?? {})) a.tags[tag] = cats.some((c) => re.test(c))
  }
  conflicts.sort((x, y) => y.links - x.links)
  mkdirSync(REPORTS, { recursive: true })
  writeFileSync(join(REPORTS, `${config.id}.conflicts.json`), JSON.stringify(conflicts, null, 1))
  console.log(`  sources disagree on ${conflicts.length} facts (${conflicts.filter((c) => top.has(c.id)).length} in the top 300; npm run pool:check ${config.id} lists them)`)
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
// derive: tags computed from the others (counts, yes/no flags, continents), after the verified
// fixes so a corrected fact carries through; every source's record is at hand.
if (config.derive) for (const a of answers) a.tags = config.derive(a.tags, data.get(a.id) ?? {}, a, ctx) ?? a.tags
// keep: (tags, answer) → boolean, for memberships Wikidata can't state alone (a character is a
// superhero when Wikipedia files them as one). Answers added in the overrides always stay.
if (config.keep) {
  const added = new Set((overrides.add ?? []).map((a) => a.id))
  const before = answers.length
  answers = answers.filter((a) => added.has(a.id) || config.keep(a.tags, a))
  console.log(`  keep: ${answers.length} of ${before} answers`)
}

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
  // A source's own popularity signal (votes, followers) is put on the same scale by the same fit
  // and joins the blend.
  // popFit: false takes a signal already on a yearly-views scale as is (a seasonal excess of
  // pageviews); popWeight (default 1) is its weight in the blend: 3 makes it dominate, e.g. what
  // people look up at Christmas rather than all year.
  const fits = {}
  const weight = (src) => config.sources?.[src]?.popWeight ?? 1
  for (const [src, sig] of Object.entries(signals)) {
    if (config.sources?.[src]?.popFit === false) {
      fits[src] = (v) => v
      continue
    }
    const both = known.filter((a) => sig.get(a.id) > 0)
    if (both.length < 20) continue
    const sx = both.map((a) => Math.log(sig.get(a.id))), sy = both.map((a) => Math.log(views.get(a.id)))
    const smx = sx.reduce((s, v) => s + v, 0) / sx.length, smy = sy.reduce((s, v) => s + v, 0) / sy.length
    const sk = sx.reduce((s, x, i) => s + (x - smx) * (sy[i] - smy), 0) / sx.reduce((s, x) => s + (x - smx) ** 2, 0)
    fits[src] = (v) => Math.exp(smy - sk * smx + sk * Math.log(v))
  }
  const fromSources = (a) => Object.keys(fits).filter((s) => signals[s].get(a.id) > 0).map((s) => [fits[s](signals[s].get(a.id)), weight(s)])
  // Weighted geometric mean of [value, weight] pairs (plain numbers weigh 1).
  const geo = (list) => {
    const pairs = list.map((x) => (Array.isArray(x) ? x : [x, 1]))
    return Math.exp(pairs.reduce((s, [v, w]) => s + w * Math.log(v), 0) / pairs.reduce((s, [, w]) => s + w, 0))
  }
  let floor = Infinity
  for (const a of wikidata) {
    const v = views.get(a.id)
    const lasting = Math.exp(c + k * Math.log(a.pop))
    const extra = fromSources(a)
    // popScale (from the pool config) damps answers whose pageviews overstate how often players
    // would type them, e.g. national anthems for "Name a song".
    const fam = extra.length ? geo([...(v > 0 ? [v] : []), lasting, ...extra]) / (v > 0 ? 1 : 2) : v > 0 ? Math.sqrt(v * lasting) : lasting / 2
    a.pop = Math.round(Math.cbrt(fam) * (a.popScale ?? 1) * 10) / 10
    floor = Math.min(floor, a.pop)
  }
  // Answers only a dataset has: its signal, else the least familiar Wikidata answer's score.
  for (const a of answers.filter((x) => !/^Q\d+$/.test(x.id) && !x.pop)) {
    const extra = fromSources(a)
    a.pop = Math.round((extra.length ? Math.cbrt(geo(extra)) : Number.isFinite(floor) ? floor : 1) * (a.popScale ?? 1) * 10) / 10
  }
  console.log(`  familiarity: QRank yearly views (for ${known.length} of ${wikidata.length} answers) blended with sitelinks${Object.keys(fits).length ? ` and ${Object.keys(fits).join(', ')}` : ''}`)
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
writeFileSync(out, JSON.stringify({ id: config.id, title: config.title, source: ['Wikidata (CC0)', ...credits].join('; ') + ', built by scripts/pools/build.mjs', rules: config.rules, built: new Date().toISOString().slice(0, 10), answers }) + '\n')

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

// Shared helpers for building answer pools from Wikidata (CC0).
//
// A pool is built in four steps:
//   1. membership: one SPARQL query lists every item in the category with its sitelink count
//      (how many Wikipedia language editions cover it);
//   2. facts: for those items, each needed property is fetched in big batches of item ids;
//   3. familiarity: each item's QRank (a year of Wikipedia pageviews, all languages), looked up
//      in the QRank table, downloaded once and cached (see qrank());
//   4. mapping: the pool's config turns the facts into an answer's name, aliases and tags.
// Query results are cached in scripts/pools/.cache so re-runs and tweaks are fast.

import { createHash } from 'node:crypto'
import { setDefaultResultOrder } from 'node:dns'
import { createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { createGunzip } from 'node:zlib'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// Prefer IPv4: on some networks Node's IPv6 attempts stall each request for seconds.
setDefaultResultOrder('ipv4first')

const HERE = dirname(fileURLToPath(import.meta.url))
const CACHE = join(HERE, '.cache')
const ENDPOINT = 'https://query.wikidata.org/sparql'
const USER_AGENT = 'sieve-puzzle-builder/0.1 (daily trivia game; pool builder)'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/** Runs a SPARQL query (cached by its text). Retries on timeouts and rate limits. */
export async function sparql(query, { cache = true } = {}) {
  mkdirSync(CACHE, { recursive: true })
  const file = join(CACHE, createHash('sha1').update(query).digest('hex') + '.json')
  if (cache && existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'))
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/sparql-results+json', 'User-Agent': USER_AGENT },
      body: new URLSearchParams({ query }),
      signal: AbortSignal.timeout(120000),
    }).catch((e) => ({ ok: false, status: 0, statusText: String(e) }))
    if (res.ok) {
      // A query that hits the server's time limit mid-stream ends in an error message instead of
      // valid JSON; treat that like any other failure and retry.
      const body = await res.json().catch(() => null)
      if (body) {
        const rows = body.results.bindings.map((b) => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.value])))
        writeFileSync(file, JSON.stringify(rows))
        return rows
      }
    }
    const status = res.ok ? 'truncated response' : res.status || 'network error'
    if (attempt >= 6) throw new Error(`SPARQL failed (${status} ${res.statusText ?? ''}):\n${query.slice(0, 400)}`)
    const wait = res.status === 429 ? 20000 : 2000 * attempt
    console.warn(`  SPARQL ${status}; retrying in ${wait / 1000}s`)
    await sleep(wait)
  }
}

export const qid = (uri) => uri.replace('http://www.wikidata.org/entity/', '')
const values = (ids) => ids.map((id) => `wd:${id}`).join(' ')

/** Runs `task` for each item, at most `limit` at a time (Wikidata allows 5 parallel queries). */
async function pooled(items, limit, task) {
  let next = 0
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++
      await task(items[i], i)
    }
  }))
}

function chunks(list, size) {
  const out = []
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size))
  return out
}

/**
 * Every item matching `where` (which binds ?item) with at least `minLinks` sitelinks. `where` can
 * be a list of patterns, run as separate queries and merged, for categories too big for one query
 * to finish within Wikidata's time limit.
 */
export async function membership(where, minLinks) {
  const best = new Map()
  await pooled([where].flat(), 4, async (w) => {
    const rows = await sparql(`SELECT DISTINCT ?item ?links WHERE { ${w} ?item wikibase:sitelinks ?links . FILTER(?links >= ${minLinks}) }`)
    for (const r of rows) best.set(qid(r.item), Math.max(best.get(qid(r.item)) ?? 0, Number(r.links)))
  })
  return best
}

/**
 * English labels and aliases. Many items (especially people, e.g. Marie Curie) keep their name
 * only as a "mul" (default for all languages) label, with no English one; those are used when
 * there's no English label.
 */
export async function labels(ids, onProgress) {
  const out = new Map(ids.map((id) => [id, { label: null, aliases: [] }]))
  const parts = chunks(ids, 1000)
  let done = 0
  await pooled(parts, 4, async (part) => {
    const rows = await sparql(`SELECT ?item ?label ?mul ?alias WHERE { VALUES ?item { ${values(part)} } OPTIONAL { ?item rdfs:label ?label FILTER(LANG(?label) = "en") } OPTIONAL { ?item rdfs:label ?mul FILTER(LANG(?mul) = "mul") } OPTIONAL { ?item skos:altLabel ?alias FILTER(LANG(?alias) = "en" || LANG(?alias) = "mul") } }`)
    for (const r of rows) {
      const e = out.get(qid(r.item))
      if (r.label) e.label = r.label
      else if (r.mul && !e.label) e.mul = r.mul
      if (r.alias && !e.aliases.includes(r.alias)) e.aliases.push(r.alias)
    }
    for (const id of part) {
      const e = out.get(id)
      if (!e.label && e.mul) e.label = e.mul
      delete e.mul
    }
    onProgress?.(`labels ${++done}/${parts.length}`)
  })
  return out
}

/**
 * English Wikipedia article titles (id → title), for pools whose answers players know by their
 * Wikipedia names ("Russo-Turkish War (1877–1878)", not Wikidata's "Tenth Russo-Turkish War").
 */
export async function wikipediaTitles(ids, onProgress) {
  const out = new Map()
  const parts = chunks(ids, 1000)
  let done = 0
  await pooled(parts, 4, async (part) => {
    const rows = await sparql(`SELECT ?item ?title WHERE { VALUES ?item { ${values(part)} } ?article schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> ; schema:name ?title . }`)
    for (const r of rows) out.set(qid(r.item), r.title)
    onProgress?.(`titles ${++done}/${parts.length}`)
  })
  return out
}

/**
 * Values of one property for many items, best rank only (preferred if any, else normal;
 * deprecated never). `kind` is 'item' | 'time' (year) | 'quantity' | 'dated' (a quantity with
 * its point-in-time qualifier P585, so the latest figure can be chosen, e.g. population) |
 * 'si' (a quantity in SI units, e.g. seconds) | 'string' | 'coord'.
 */
export async function property(ids, P, kind, onProgress) {
  const out = new Map()
  // Truthy triples (wdt:) already hold only best-rank values and are fast. Dated quantities use
  // full statements to keep their point-in-time qualifier, and SI-normalized values (psn:) only
  // exist on statements; those are slower, so they get smaller batches.
  const pattern =
    kind === 'dated'
      ? `?item p:${P} ?st . ?st ps:${P} ?v ; wikibase:rank ?rank . FILTER(?rank != wikibase:DeprecatedRank) OPTIONAL { ?st pq:P585 ?t }`
      : kind === 'si'
        ? `?item p:${P} ?st . ?st psn:${P} ?n ; wikibase:rank ?rank . ?n wikibase:quantityAmount ?v . FILTER(?rank != wikibase:DeprecatedRank)`
        : `?item wdt:${P} ?v .`
  const parts = chunks(ids, kind === 'dated' || kind === 'si' ? 500 : 1500)
  let done = 0
  await pooled(parts, 4, async (part) => {
    const rows = await sparql(`SELECT ?item ?v ?rank ?t WHERE { VALUES ?item { ${values(part)} } ${pattern} }`)
    const byItem = new Map()
    for (const r of rows) {
      const list = byItem.get(qid(r.item)) ?? []
      list.push(r)
      byItem.set(qid(r.item), list)
    }
    for (const [id, list] of byItem) {
      const preferred = list.filter((r) => r.rank?.endsWith('PreferredRank'))
      out.set(id, (preferred.length ? preferred : list).map((r) => parse(r, kind)).filter((v) => v !== null))
    }
    onProgress?.(`${P} ${++done}/${parts.length}`)
  })
  return out
}

function parse(r, kind) {
  switch (kind) {
    case 'item':
      return r.v.startsWith('http://www.wikidata.org/entity/Q') ? qid(r.v) : null
    case 'time': {
      const m = /^(-?\d+)-/.exec(r.v)
      return m ? Number(m[1]) : null
    }
    case 'quantity':
    case 'dated':
      return { amount: Number(r.v), year: r.t ? Number(r.t.slice(0, 4)) : null }
    case 'si':
      return Number(r.v)
    case 'coord': {
      const m = /Point\(([-\d.eE]+) ([-\d.eE]+)\)/.exec(r.v)
      return m ? { lon: Number(m[1]), lat: Number(m[2]) } : null
    }
    default:
      return r.v
  }
}

/** Countries with an ISO code: QID → { iso, continents }. Historical states have no ISO code. */
export async function countries() {
  const rows = await sparql(`SELECT ?c ?iso ?cont WHERE { ?c wdt:P297 ?iso . OPTIONAL { ?c wdt:P30 ?cont } }`)
  const CONTINENT = { Q15: 'africa', Q48: 'asia', Q46: 'europe', Q49: 'north-america', Q18: 'south-america', Q538: 'oceania', Q55643: 'oceania', Q3960: 'oceania', Q51: 'antarctica' }
  const out = new Map()
  for (const r of rows) {
    const id = qid(r.c)
    const e = out.get(id) ?? { iso: r.iso.toLowerCase(), continents: [] }
    const cont = r.cont && CONTINENT[qid(r.cont)]
    if (cont && !e.continents.includes(cont)) e.continents.push(cont)
    out.set(id, e)
  }
  // Countries whose ISO code sits on a parent item: places in the Netherlands point to Q55,
  // but the code belongs to the Kingdom of the Netherlands.
  if (!out.has('Q55')) out.set('Q55', { iso: 'nl', continents: ['europe'] })
  return out
}

/** All items that are instances of `classId` (e.g. every Academy Award category). */
export async function instancesOf(classId) {
  return new Set((await sparql(`SELECT ?x WHERE { ?x wdt:P31 wd:${classId} }`)).map((r) => qid(r.x)))
}

// Helpers for mapping facts to tags.
export const minOf = (list) => (list?.length ? Math.min(...list) : undefined)
export const maxOf = (list) => (list?.length ? Math.max(...list) : undefined)
/** The latest dated figure of a quantity, else the largest. */
export function latest(list) {
  if (!list?.length) return undefined
  const dated = list.filter((q) => q.year !== null).sort((a, b) => b.year - a.year)
  return (dated[0] ?? [...list].sort((a, b) => b.amount - a.amount)[0]).amount
}
export const uniq = (list) => [...new Set(list)]

const QRANK_URL = 'https://qrank.toolforge.org/download/qrank.csv.gz'
const QRANK_FILE = join(CACHE, 'qrank.csv.gz')
const QRANK_MAX_AGE_DAYS = 30

/**
 * Familiarity, the way Krillion does it: look every answer up in a familiarity table instead of
 * asking a live API one by one. QRank (CC0, https://qrank.toolforge.org) ranks every Wikidata item
 * by a year of pageviews summed over all Wikipedia languages, refreshed weekly. The 125 MB file is
 * downloaded once and re-used for 30 days; a lookup streams it (about half a minute).
 * Returns id → yearly views (missing = no views recorded).
 */
export async function qrank(ids, onProgress) {
  mkdirSync(CACHE, { recursive: true })
  const stale = !existsSync(QRANK_FILE) || (Date.now() - statSync(QRANK_FILE).mtimeMs) / 86400000 > QRANK_MAX_AGE_DAYS
  if (stale) {
    onProgress?.('downloading QRank (125 MB, once a month)')
    const res = await fetch(QRANK_URL, { headers: { 'User-Agent': USER_AGENT } })
    if (!res.ok) throw new Error(`QRank download failed: ${res.status}`)
    await pipeline(Readable.fromWeb(res.body), createWriteStream(QRANK_FILE + '.part'))
    const { renameSync } = await import('node:fs')
    renameSync(QRANK_FILE + '.part', QRANK_FILE)
  }
  const want = new Set(ids)
  const out = new Map()
  const lines = createInterface({ input: createReadStream(QRANK_FILE).pipe(createGunzip()), crlfDelay: Infinity })
  let n = 0
  for await (const line of lines) {
    const comma = line.indexOf(',')
    const id = line.slice(0, comma)
    if (want.has(id)) out.set(id, Number(line.slice(comma + 1)))
    if (++n % 5_000_000 === 0) onProgress?.(`QRank ${n / 1e6}M rows scanned`)
    if (out.size === want.size) break
  }
  return out
}

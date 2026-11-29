// Shared helpers for building answer pools from Wikidata (CC0).
//
// A pool is built in three steps:
//   1. membership: one SPARQL query lists every item in the category with its sitelink count
//      (how many Wikipedia language editions cover it: our familiarity score);
//   2. facts: for those items, each needed property is fetched in batches of item ids;
//   3. mapping: the pool's config turns the facts into an answer's name, aliases and tags.
// Query results are cached in scripts/pools/.cache so re-runs and tweaks are fast.

import { createHash } from 'node:crypto'
import { setDefaultResultOrder } from 'node:dns'
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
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
      const rows = (await res.json()).results.bindings.map((b) => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.value])))
      writeFileSync(file, JSON.stringify(rows))
      return rows
    }
    if (attempt >= 6) throw new Error(`SPARQL failed (${res.status} ${res.statusText}):\n${query.slice(0, 400)}`)
    const wait = res.status === 429 ? 20000 : 2000 * attempt
    console.warn(`  SPARQL ${res.status || 'network error'}; retrying in ${wait / 1000}s`)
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

/** Every item matching `where` (which binds ?item) with at least `minLinks` sitelinks. */
export async function membership(where, minLinks) {
  const rows = await sparql(`SELECT DISTINCT ?item ?links WHERE { ${where} ?item wikibase:sitelinks ?links . FILTER(?links >= ${minLinks}) }`)
  const best = new Map()
  for (const r of rows) best.set(qid(r.item), Math.max(best.get(qid(r.item)) ?? 0, Number(r.links)))
  return best
}

/** English labels and aliases. */
export async function labels(ids, onProgress) {
  const out = new Map(ids.map((id) => [id, { label: null, aliases: [] }]))
  const parts = chunks(ids, 400)
  let done = 0
  await pooled(parts, 4, async (part) => {
    const rows = await sparql(`SELECT ?item ?label ?alias WHERE { VALUES ?item { ${values(part)} } OPTIONAL { ?item rdfs:label ?label FILTER(LANG(?label) = "en") } OPTIONAL { ?item skos:altLabel ?alias FILTER(LANG(?alias) = "en") } }`)
    for (const r of rows) {
      const e = out.get(qid(r.item))
      if (r.label) e.label = r.label
      if (r.alias && !e.aliases.includes(r.alias)) e.aliases.push(r.alias)
    }
    onProgress?.(`labels ${++done}/${parts.length}`)
  })
  return out
}

/**
 * Values of one property for many items, best rank only (preferred if any, else normal;
 * deprecated never). `kind` is 'item' | 'time' | 'quantity' | 'si' (quantity in SI
 * units, e.g. seconds) | 'string' | 'coord'. Quantities keep their point-in-time qualifier
 * (P585) so the latest figure can be chosen.
 */
export async function property(ids, P, kind, onProgress) {
  const out = new Map()
  // Truthy triples (wdt:) already hold only best-rank values and are fast. Quantities use full
  // statements to keep their point-in-time qualifier, and SI-normalized values (psn:) only exist
  // on statements.
  const pattern =
    kind === 'quantity'
      ? `?item p:${P} ?st . ?st ps:${P} ?v ; wikibase:rank ?rank . FILTER(?rank != wikibase:DeprecatedRank) OPTIONAL { ?st pq:P585 ?t }`
      : kind === 'si'
        ? `?item p:${P} ?st . ?st psn:${P} ?n ; wikibase:rank ?rank . ?n wikibase:quantityAmount ?v . FILTER(?rank != wikibase:DeprecatedRank)`
        : `?item wdt:${P} ?v .`
  const parts = chunks(ids, 400)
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

/** English Wikipedia article titles for items (those that have one). */
export async function enwikiTitles(ids, onProgress) {
  const out = new Map()
  const parts = chunks(ids, 400)
  let done = 0
  await pooled(parts, 4, async (part) => {
    const rows = await sparql(`SELECT ?item ?t WHERE { VALUES ?item { ${values(part)} } ?a schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> ; schema:name ?t . }`)
    for (const r of rows) out.set(qid(r.item), r.t)
    onProgress?.(`enwiki titles ${++done}/${parts.length}`)
  })
  return out
}

/**
 * English Wikipedia pageviews (human readers) over the last 60 days, per article: how often people
 * read about something, our familiarity signal. Uses the MediaWiki API, 50 titles per request.
 * Cached per build day in scripts/pools/.cache.
 */
export async function pageviews(titles, onProgress) {
  mkdirSync(CACHE, { recursive: true })
  const file = join(CACHE, `pageviews60-${new Date().toISOString().slice(0, 10)}.json`)
  const cache = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}
  // Retry titles that failed before (null), as well as new ones.
  const todo = [...new Set(titles)].filter((t) => cache[t] === undefined || cache[t] === null)
  const parts = chunks(todo, 50)
  let done = 0
  // One request at a time with a short pause: the API throttles parallel clients hard.
  await pooled(parts, 1, async (part) => {
    let cont = {}
    for (let attempt = 1; ; ) {
      const params = new URLSearchParams({ action: 'query', prop: 'pageviews', redirects: '1', format: 'json', formatversion: '2', titles: part.join('|'), ...cont })
      const res = await fetch('https://en.wikipedia.org/w/api.php', { method: 'POST', body: params, headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(30000) }).catch(() => ({ ok: false, status: 0 }))
      const body = res.ok ? await res.json().catch(() => null) : null
      await sleep(400)
      if (!body?.query) {
        // Throttled (429, or a 200 with a "too many requests" text body): back off and retry.
        if (++attempt > 8) break
        await sleep(20000 * attempt)
        continue
      }
      // Map each requested title through normalization and redirects to the page it landed on.
      const to = new Map()
      for (const n of body.query.normalized ?? []) to.set(n.from, n.to)
      for (const r of body.query.redirects ?? []) to.set(r.from, r.to)
      const views = new Map(body.query.pages.map((pg) => [pg.title, pg.pageviews ? Object.values(pg.pageviews).reduce((s, v) => s + (v ?? 0), 0) : undefined]))
      for (const t of part) {
        let page = t
        for (let i = 0; i < 3 && to.has(page); i++) page = to.get(page)
        if (views.get(page) !== undefined) cache[t] = views.get(page)
      }
      if (!body.continue) break
      cont = body.continue
    }
    for (const t of part) if (cache[t] === undefined) cache[t] = null
    if (++done % 20 === 0 || done === parts.length) {
      writeFileSync(file, JSON.stringify(cache))
      onProgress?.(`pageviews ${done}/${parts.length}`)
    }
  })
  writeFileSync(file, JSON.stringify(cache))
  return new Map(titles.map((t) => [t, cache[t] ?? null]))
}

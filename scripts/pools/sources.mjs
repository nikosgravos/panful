// External sources merged into an answer list, beside Wikidata.
//
// Wikidata gives the complete membership and familiarity, but its facts are often thin. Most themes
// have a ready-made dataset (a CSV on GitHub or Kaggle, a JSON API, a Wikipedia list) or a uniform
// Wikipedia infobox that already holds the facts filters need. A pool config lists them under
// `sources`; build.mjs loads each, joins its records to the answers and combines their facts
// (see merge.mjs). Every download is cached in scripts/pools/.cache/files for 30 days.
//
//   sources: {
//     cheesecom: { csv: 'https://…/cheeses.csv', name: 'cheese', aliases: ['synonyms', 'alt_spellings'] },
//     api:       { json: 'https://…/breeds.json', path: 'data', name: (r) => r.attributes.name },
//     lines:     { jsonl: 'https://…/items.jsonl', name: 'title', wikidata: 'qid' },   // exact join on a QID column
//     infobox:   { infobox: /cheese|food/ },          // each answer's English Wikipedia infobox, by title
//     list:      { wikitable: 'List of cheeses', name: 'Name' },   // rows of a Wikipedia list, joined by link
//     custom:    { load: async ({ text, json }) => [...records] },
//   }
//
// Options for a dataset source:
//   name, aliases: column names or functions (record → string or strings); alias cells are split on commas
//   wikidata / wikipedia: a column holding a QID / an English Wikipedia title or URL, for an exact join
//   on: { column: tag }: an exact join on an id both sides hold, e.g. { tconst: 'imdb' } with an imdb tag (P345)
//   keep: (record) → boolean, to skip rows · na: cell values meaning "missing" (default '', 'NA', 'N/A', 'null')
//   add: true or (record) → boolean: records that match no answer become answers of their own
//   pop: (record) → number, a popularity signal (votes, followers) blended into familiarity
//   license, homepage: credited in the built list

import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const FILES = join(HERE, '.cache', 'files')
const USER_AGENT = 'panful-puzzle-builder/0.1 (daily trivia game; pool builder)'
const MAX_AGE_DAYS = 30
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/** Fetches a URL as text, cached on disk for 30 days. Retries rate limits and network errors. */
export async function fetchText(url, { maxAgeDays = MAX_AGE_DAYS } = {}) {
  mkdirSync(FILES, { recursive: true })
  const file = join(FILES, createHash('sha1').update(url).digest('hex'))
  if (existsSync(file) && (Date.now() - statSync(file).mtimeMs) / 86400000 < maxAgeDays) return readFileSync(file, 'utf8')
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(120000) }).catch((e) => ({ ok: false, status: 0, statusText: String(e) }))
    if (res.ok) {
      const text = await res.text()
      writeFileSync(file, text)
      return text
    }
    if (attempt >= 10 || (res.status >= 400 && res.status < 500 && res.status !== 429)) throw new Error(`fetch failed (${res.status} ${res.statusText ?? ''}): ${url}`)
    // Rate limited: wait as long as the server asks (Wikimedia's REST API says ~30 s).
    await sleep(res.status === 429 ? 1000 * (Number(res.headers?.get?.('retry-after')) || 15) : 2000 * attempt)
  }
}
export const fetchJson = async (url, opts) => JSON.parse(await fetchText(url, opts))

/** CSV or TSV text → records keyed by the header row. Handles quoted cells with commas and newlines. */
export function parseCsv(text, delimiter = text.slice(0, text.indexOf('\n')).includes('\t') ? '\t' : ',') {
  const rows = []
  let row = [], cell = '', quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') (cell += '"'), i++
      else if (c === '"') quoted = false
      else cell += c
    } else if (c === '"' && cell === '') quoted = true
    else if (c === delimiter) row.push(cell), (cell = '')
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(cell), rows.push(row), (row = []), (cell = '')
    } else cell += c
  }
  if (cell || row.length) row.push(cell), rows.push(row)
  const [head, ...body] = rows
  return body.filter((r) => r.length > 1 || r[0]).map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), r[i] ?? ''])))
}

const at = (obj, path) => (path ? path.split('.').reduce((o, k) => o?.[k], obj) : obj)
const NA = ['', 'NA', 'N/A', 'n/a', 'null', 'NULL', 'None', 'nan', 'NaN', '-', '—']

/** Wikitext → plain text: links, templates, refs, comments and markup removed; lists joined with ", ". */
export function plain(wikitext) {
  let t = String(wikitext ?? '')
    .replace(/<!--[^]*?-->/g, '')
    .replace(/<ref[^>/]*\/>/gi, '')
    .replace(/<ref[^>]*>[^]*?<\/ref>/gi, '')
    .replace(/<br\s*\/?>/gi, ', ')
    .replace(/\[\[(?:File|Image):[^\]]*\]\]/gi, '')
    .replace(/\[\[[^\]|]*\|([^\]]*)\]\]/g, '$1')
    .replace(/\[\[([^\]]*)\]\]/g, '$1')
  // Innermost templates first: {{lang|no|Brunost}} → Brunost, {{hlist|a|b}} → a, b; others dropped.
  for (let i = 0; i < 6 && /\{\{/.test(t); i++) {
    t = t.replace(/\{\{([^{}]*)\}\}/g, (_, body) => {
      const [name, ...args] = body.split('|').map((s) => s.trim())
      const n = name.toLowerCase()
      const pos = args.filter((a) => !/^[\w ]+=/.test(a))
      if (/^(lang|transl|nowrap|nobr|small|big|abbr|sic)\b/.test(n)) return pos[n.startsWith('lang') || n.startsWith('transl') ? 1 : 0] ?? ''
      if (/^(hlist|flatlist|plainlist|unbulleted list|ubl|bulleted list|ublist|enum)/.test(n)) return pos.join(', ')
      if (/^(convert|cvt)$/.test(n)) return `${pos[0] ?? ''} ${pos[1] ?? ''}`
      if (/^(flag|flagcountry|flagicon|country)/.test(n)) return pos[0] ?? ''
      return ''
    })
  }
  return t
    .replace(/\[https?:\S+\s([^\]]*)\]/g, '$1')
    .replace(/'{2,}/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/^\s*[*#]\s*/gm, ', ')
    .replace(/\s*\n\s*/g, ' ')
    .replace(/(,\s*)+/g, ', ')
    .replace(/^[,\s]+|[,\s]+$/g, '')
    .trim()
}

/** Splits a template body on top-level pipes (not those inside nested links or templates). */
function splitTop(body) {
  const parts = []
  let depth = 0, cur = ''
  for (let i = 0; i < body.length; i++) {
    const two = body.slice(i, i + 2)
    if (two === '{{' || two === '[[') (depth++, (cur += two), i++)
    else if ((two === '}}' || two === ']]') && depth > 0) (depth--, (cur += two), i++)
    else if (body[i] === '|' && depth === 0) parts.push(cur), (cur = '')
    else cur += body[i]
  }
  parts.push(cur)
  return parts
}

/** The first {{Infobox …}} in an article whose template name matches `template`: { _template, field: text }. */
export function parseInfobox(wikitext, template = /./) {
  wikitext = wikitext.replace(/<!--[^]*?-->/g, '')
  const re = /\{\{\s*Infobox[ _]([^|}\n]*)/gi
  for (let m; (m = re.exec(wikitext)); ) {
    const name = m[1].trim().toLowerCase()
    if (!template.test(name)) continue
    // Find the matching closing braces.
    let depth = 0, end = m.index
    for (let i = m.index; i < wikitext.length - 1; i++) {
      if (wikitext.slice(i, i + 2) === '{{') (depth++, i++)
      else if (wikitext.slice(i, i + 2) === '}}') {
        depth--, i++
        if (depth === 0) {
          end = i + 1
          break
        }
      }
    }
    const body = wikitext.slice(m.index + 2, end - 2)
    const out = { _template: name }
    for (const part of splitTop(body).slice(1)) {
      const eq = part.indexOf('=')
      if (eq < 0) continue
      const key = part.slice(0, eq).trim().toLowerCase().replace(/\s+/g, '_')
      const value = plain(part.slice(eq + 1))
      if (key && value) out[key] = value
    }
    return out
  }
  return undefined
}

/** English Wikipedia wikitext for many titles (title → text), 50 per request, redirects followed. */
export async function wikitexts(titles, onProgress) {
  const out = new Map()
  const list = [...new Set(titles)]
  for (let i = 0; i < list.length; i += 50) {
    const batch = list.slice(i, i + 50)
    const url = `https://en.wikipedia.org/w/api.php?action=query&prop=revisions&rvprop=content&rvslots=main&format=json&formatversion=2&redirects=1&titles=${batch.map(encodeURIComponent).join('|')}`
    const j = await fetchJson(url)
    const back = new Map(batch.map((t) => [t, t]))
    for (const r of [...(j.query?.normalized ?? []), ...(j.query?.redirects ?? [])]) back.set(r.to, back.get(r.from) ?? r.from)
    for (const p of j.query?.pages ?? []) {
      const text = p.revisions?.[0]?.slots?.main?.content
      if (text) out.set(back.get(p.title) ?? p.title, text)
    }
    onProgress?.(`wikitext ${Math.min(i + 50, list.length)}/${list.length}`)
  }
  return out
}

/**
 * Monthly English Wikipedia pageviews (title → { 'YYYYMM': views }) between two months, e.g.
 * ('202509', '202512'). One cached request per article (past months never change).
 */
export async function pageviews(titles, from, to, onProgress) {
  const out = new Map()
  const list = [...new Set(titles)]
  let next = 0, done = 0
  // One at a time: Wikimedia allows a burst of ~18, then asks for ~30 s; parallel requests only
  // collect more penalties (measured: 36 a minute sequential, 13 with 8 at once).
  await Promise.all(Array.from({ length: 1 }, async () => {
    while (next < list.length) {
      const t = list[next++]
      const url = `https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/${encodeURIComponent(t.replace(/ /g, '_'))}/monthly/${from}0100/${to}2800`
      const j = await fetchJson(url, { maxAgeDays: 3650 }).catch(() => null)
      if (j?.items) out.set(t, Object.fromEntries(j.items.map((i) => [i.timestamp.slice(0, 6), i.views])))
      if (++done % 50 === 0) onProgress?.(`pageviews ${done}/${list.length}`)
    }
  }))
  return out
}

/**
 * Daily English Wikipedia pageviews over the last 60 days (title → { 'YYYY-MM-DD': views }), 50
 * articles per request through the Action API: about 25 requests for a thousand articles, where the
 * per-article REST API is rate-limited to ~10 a minute. Cached for a day.
 */
export async function recentPageviews(titles, onProgress) {
  const out = new Map()
  const list = [...new Set(titles)]
  for (let i = 0; i < list.length; i += 50) {
    const batch = list.slice(i, i + 50)
    let cont = ''
    for (let page = 0; page < 20; page++) {
      const url = `https://en.wikipedia.org/w/api.php?action=query&prop=pageviews&pvipdays=60&format=json&formatversion=2&redirects=1${cont}&titles=${batch.map(encodeURIComponent).join('|')}`
      const j = await fetchJson(url, { maxAgeDays: 1 })
      const back = new Map(batch.map((t) => [t, t]))
      for (const r of [...(j.query?.normalized ?? []), ...(j.query?.redirects ?? [])]) back.set(r.to, back.get(r.from) ?? r.from)
      for (const p of j.query?.pages ?? []) {
        if (!p.pageviews) continue
        const t = back.get(p.title) ?? p.title
        out.set(t, { ...(out.get(t) ?? {}), ...Object.fromEntries(Object.entries(p.pageviews).filter(([, v]) => v !== null)) })
      }
      if (!j.continue) break
      cont = '&' + new URLSearchParams(j.continue).toString()
    }
    onProgress?.(`pageviews ${Math.min(i + 50, list.length)}/${list.length}`)
  }
  return out
}

/**
 * English Wikipedia categories of many articles (title → ['1990 films', 'Films about Santa Claus', …]),
 * hidden maintenance categories left out, 50 articles per request. Categories are curated per article,
 * so they make good yes-only facts ("Films about Santa Claus", "Christmas comedy films").
 */
export async function wikiCategories(titles, onProgress) {
  const out = new Map()
  const list = [...new Set(titles)]
  for (let i = 0; i < list.length; i += 50) {
    const batch = list.slice(i, i + 50)
    let cont = ''
    for (let page = 0; page < 50; page++) {
      const url = `https://en.wikipedia.org/w/api.php?action=query&prop=categories&clshow=!hidden&cllimit=max&format=json&formatversion=2&redirects=1${cont}&titles=${batch.map(encodeURIComponent).join('|')}`
      const j = await fetchJson(url, { maxAgeDays: 30 })
      const back = new Map(batch.map((t) => [t, t]))
      for (const r of [...(j.query?.normalized ?? []), ...(j.query?.redirects ?? [])]) back.set(r.to, back.get(r.from) ?? r.from)
      for (const p of j.query?.pages ?? []) {
        const t = back.get(p.title) ?? p.title
        out.set(t, [...(out.get(t) ?? []), ...(p.categories ?? []).map((c) => c.title.replace(/^Category:/, ''))])
      }
      if (!j.continue) break
      cont = '&' + new URLSearchParams(j.continue).toString()
    }
    onProgress?.(`categories ${Math.min(i + 50, list.length)}/${list.length}`)
  }
  return out
}

/** Rows of the wikitables on a Wikipedia page: { [header]: text, _links: { [header]: first link title } }. */
export function parseWikitables(wikitext) {
  const rows = []
  for (const table of wikitext.match(/\{\|[^]*?\n\|\}/g) ?? []) {
    let head = []
    for (const chunk of table.split(/\n\|-[^\n]*/)) {
      const lines = chunk.split('\n').filter((l) => /^[!|]/.test(l) && !/^\{\||^\|\}|^\|\+/.test(l))
      if (!lines.length) continue
      const isHead = lines.every((l) => l.startsWith('!'))
      const cells = lines.flatMap((l) => l.slice(1).split(l.startsWith('!') ? /!!|\|\|/ : /\|\|/))
        // "style=… | text": drop cell attributes.
        .map((c) => (/^[^[{|]*=[^[{|]*\|(?!\|)/.test(c) ? c.slice(c.indexOf('|') + 1) : c))
      if (isHead) {
        head = cells.map((c) => plain(c))
        continue
      }
      if (!head.length) continue
      const row = { _links: {} }
      cells.forEach((c, i) => {
        const h = head[i] ?? `col${i}`
        row[h] = plain(c)
        const link = /\[\[([^\]|#]+)/.exec(c)
        if (link && !/^(File|Image):/i.test(link[1])) row._links[h] = link[1].trim()
      })
      rows.push(row)
    }
  }
  return rows
}

const strings = (v) => (Array.isArray(v) ? v : [v]).flatMap((x) => (x == null ? [] : String(x).split(/\s*[,;]\s*/))).map((s) => s.trim()).filter(Boolean)
const titleOf = (v) => (v ? decodeURIComponent(String(v).replace(/^https?:\/\/en\.(m\.)?wikipedia\.org\/wiki\//, '')).replace(/_/g, ' ').trim() : undefined)

/**
 * Loads one dataset source into join-ready records: { name, aliases, qid?, title?, pop?, add, rec }.
 * `rec` is the cleaned row (missing cells removed) handed to the config's combine functions.
 * Infobox sources are per answer and loaded by build.mjs instead (see loadInfoboxes).
 */
export async function loadRecords(spec) {
  let rows
  if (spec.csv || spec.tsv) rows = parseCsv(await fetchText(spec.csv ?? spec.tsv), spec.delimiter)
  else if (spec.json) rows = at(await fetchJson(spec.json), spec.path)
  else if (spec.jsonl) rows = (await fetchText(spec.jsonl)).split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l))
  else if (spec.wikitable) rows = parseWikitables((await wikitexts([spec.wikitable])).get(spec.wikitable) ?? '')
  else if (spec.load) rows = await spec.load({ text: fetchText, json: fetchJson, csv: parseCsv, wikitexts, parseWikitables, plain })
  else throw new Error(`unknown source: ${JSON.stringify(spec).slice(0, 120)}`)
  if (!Array.isArray(rows)) throw new Error(`source has no list of records (set "path"): ${spec.json ?? ''}`)
  const na = new Set(spec.na ?? NA)
  const get = (rec, f) => (typeof f === 'function' ? f(rec) : rec[f])
  const out = []
  for (const raw of rows) {
    const rec = Object.fromEntries(Object.entries(raw).filter(([, v]) => !(typeof v === 'string' && na.has(v.trim()))))
    if (spec.keep && !spec.keep(rec)) continue
    const name = String(get(rec, spec.name ?? 'name') ?? '').trim()
    if (!name) continue
    const aliases = [spec.aliases ?? []].flat().flatMap((f) => strings(get(rec, f)))
    // In a wikitable the name column's link is the exact join key.
    const title = spec.wikitable ? rec._links?.[spec.name] : titleOf(spec.wikipedia && get(rec, spec.wikipedia))
    const qid = spec.wikidata ? /Q\d+/.exec(String(get(rec, spec.wikidata) ?? ''))?.[0] : undefined
    // on: { column: tag }: an exact join on an id both sides hold (an IMDb id in a column and in a tag).
    const ids = Object.entries(spec.on ?? {}).map(([col, tag]) => [tag, String(get(rec, col) ?? '')]).filter(([, v]) => v)
    out.push({ name, aliases, title, qid, ids, pop: spec.pop?.(rec), add: typeof spec.add === 'function' ? spec.add(rec) : Boolean(spec.add), rec })
  }
  return out
}

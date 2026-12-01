// Judge a candidate dataset in seconds, before wiring it into a pool:  npm run pool:probe -- <source> [options]
//
//   npm run pool:probe -- https://…/cheeses.csv --pool cheese --name cheese --aliases synonyms,alt_spellings
//   npm run pool:probe -- https://…/breeds.json --path data --name name
//   npm run pool:probe -- --wikitable "List of cheeses" --name Name --pool cheese
//   npm run pool:probe -- --infobox cheese --pool cheese       (infobox fields of the pool's answers)
//   npm run pool:probe -- --categories --pool xmas-film         (Wikipedia categories worth a yes/no fact)
//
// Prints the number of records, every field with how often it's filled and its commonest values,
// and (with --pool, an already-built list) how many of the list's best-known answers it joins, with
// the famous ones it misses. A good source fills the facts filters need for most of the top 300.

import { loadPool } from '../puzzles/common.mjs'
import { cli } from '../util.mjs'
import { joinRecords } from './merge.mjs'
import { loadRecords, parseInfobox, wikiCategories, wikitexts } from './sources.mjs'
import { wikipediaTitles } from './lib.mjs'

const { pos, opt, flag } = cli(['pool', 'name', 'aliases', 'path', 'wikitable', 'infobox', 'wikidata', 'wikipedia', 'top'])
const url = pos[0]
const pool = opt('pool') ? loadPool(opt('pool')) : undefined
const topN = Number(opt('top')) || 300
if (flag('categories')) {
  if (!pool) throw new Error('--categories needs --pool')
  const top = pool.answers.filter((a) => /^Q\d+$/.test(a.id)).slice(0, topN)
  const titles = await wikipediaTitles(top.map((a) => a.id))
  const cats = await wikiCategories([...titles.values()], (m) => process.stdout.write(`  ${m}   `))
  process.stdout.write('\n')
  // Group "1990s Christmas comedy films" / "American Christmas comedy films" as "Christmas comedy films".
  const DROP = /^(\d{3,4}s?|American|British|Canadian|English-language|French|German|Italian|Spanish|Japanese|Australian|Irish|Indian|Mexican|Swedish|Danish|Norwegian|Finnish|Dutch|Belgian|Russian|Chinese|Korean|Brazilian|Polish|Czech|Austrian|Swiss|Greek|Turkish)\s+/
  const counts = new Map()
  for (const a of top) {
    const keys = new Set((cats.get(titles.get(a.id)) ?? []).map((c) => { let k = c; while (DROP.test(k)) k = k.replace(DROP, ''); return k }))
    for (const k of keys) counts.set(k, [...(counts.get(k) ?? []), a.name])
  }
  console.log(`Categories shared by the ${top.length} best-known answers (grouped across years and countries). A good yes/no fact holds 25–75%:`)
  for (const [k, names] of [...counts].filter(([, n]) => n.length >= top.length * 0.04 && n.length <= top.length * 0.9).sort((x, y) => y[1].length - x[1].length).slice(0, 60))
    console.log(`  ${String(Math.round((100 * names.length) / top.length)).padStart(3)}%  ${k.padEnd(50)} ${names.slice(0, 4).join(', ')}`)
  console.log(`\nAdd one to the config:  categoryTags: { tag: /Christmas comedy films$/ }  (matches the full category names), then npm run pool:build ${pool.id}.`)
  process.exit(0)
}
if (!url && !opt('wikitable') && !opt('infobox')) throw new Error('usage: npm run pool:probe -- <url> | --wikitable "<page>" | --infobox <template> [--pool id --name col --aliases a,b --path data.items]')

let rows
if (opt('infobox')) {
  if (!pool) throw new Error('--infobox needs --pool (whose answers to read)')
  const top = pool.answers.filter((a) => /^Q\d+$/.test(a.id)).slice(0, topN)
  const titles = await wikipediaTitles(top.map((a) => a.id))
  const texts = await wikitexts([...titles.values()], (m) => process.stdout.write(`\r  ${m}   `))
  process.stdout.write('\n')
  const re = new RegExp(opt('infobox'), 'i')
  rows = top.map((a) => ({ _answer: a.name, ...(parseInfobox(texts.get(titles.get(a.id)) ?? '', re) ?? {}) }))
  const got = rows.filter((r) => r._template)
  console.log(`Infoboxes matching /${opt('infobox')}/ on ${got.length} of the ${top.length} best-known answers; missing on ${rows.filter((r) => !r._template).slice(0, 15).map((r) => r._answer).join(', ')}`)
  rows = got
} else {
  const kind = url?.match(/\.(csv|tsv|jsonl|json)(\?|$)/i)?.[1]?.toLowerCase() ?? 'json'
  const spec = opt('wikitable') ? { wikitable: opt('wikitable') } : { [kind]: url }
  Object.assign(spec, { name: opt('name') ?? 'name', aliases: opt('aliases')?.split(','), path: opt('path'), wikidata: opt('wikidata'), wikipedia: opt('wikipedia') })
  const records = await loadRecords(spec).catch(async (e) => {
    // Without --path, show where the lists are in a JSON document.
    console.error(String(e.message))
    process.exit(1)
  })
  rows = records.map((r) => r.rec)
  console.log(`${records.length} records`)
  if (pool) {
    const answers = pool.answers.map((a, i) => ({ ...a, links: pool.answers.length - i }))
    const { byAnswer, unmatched } = joinRecords(answers, records)
    for (const n of [30, 100, topN]) {
      const top = answers.slice(0, n)
      const hit = top.filter((a) => byAnswer.has(a.id))
      console.log(`  joins ${hit.length} of the top ${n} answers${n === 30 || n === 100 ? '' : `; missing: ${top.filter((a) => !byAnswer.has(a.id)).slice(0, 25).map((a) => a.name).join(', ')}`}`)
    }
    console.log(`  ${unmatched.length} records match no answer, e.g. ${unmatched.slice(0, 12).map((r) => r.name).join(', ')}`)
  }
}

// Fields: fill rate and commonest values (list cells split on commas).
const fields = [...new Set(rows.flatMap((r) => Object.keys(r)))].filter((f) => !f.startsWith('_'))
console.log(`\nField                     filled   commonest values`)
for (const f of fields) {
  const vals = rows.map((r) => r[f]).filter((v) => v !== undefined && v !== '')
  const counts = new Map()
  for (const v of vals) for (const x of typeof v === 'string' ? v.split(/\s*,\s*/) : [JSON.stringify(v)]) counts.set(x, (counts.get(x) ?? 0) + 1)
  const common = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([v, n]) => `${String(v).slice(0, 28)} (${n})`).join(' · ')
  console.log(`${f.slice(0, 24).padEnd(25)} ${`${Math.round((100 * vals.length) / rows.length)}%`.padStart(6)}   ${common}`)
}

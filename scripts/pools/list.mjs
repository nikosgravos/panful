// Builds a hand-made answer list:  npm run pool:list <id>   (or: npm run pool:list -- --all)
//
// Every answer list is hand-made: everyday prompts ("Name a fruit", "Name a sport") fit in a
// table you can write and check in a few minutes. The table lives in scripts/pools/lists/<id>.txt:
//
//   # title: Fruits
//   # rules: A fruit people eat, by its everyday name. Nuts and vegetables don't count.
//   # tag colour: its skin's colour when ripe (red, yellow, green, orange, purple, brown, blue)
//   # tag tropical: grown mainly in the tropics
//   name       | pop | aka               | colour | tropical | seasons[]
//   Apple      | 98  |                   | red    | no       | autumn
//   Watermelon | 85  | water melon       | green  | no       | summer; autumn
//
// - name: what players type; pop: 1–100, how readily people say it (100 = everyone's first answer).
// - aka: other names, separated by ";" (spellings, plurals people type, regional names).
// - Every other column is a tag. "yes"/"no" become true/false, numbers become numbers, a blank
//   means unknown, and a column whose header ends in [] holds a list ("summer; autumn").
//
// Writes src/content/pools/<id>.json (most familiar first) and prints what to fix: duplicate
// names, aliases that clash with other answers, blanks, and how each tag splits the picks.

import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { POOLS_DIR, ROOT } from '../puzzles/common.mjs'
import { cli, normalize } from '../util.mjs'

const LISTS_DIR = join(ROOT, 'scripts', 'pools', 'lists')
const { pos, flag } = cli([])
const ids = flag('all') ? readdirSync(LISTS_DIR).filter((f) => f.endsWith('.txt')).map((f) => f.slice(0, -4)) : pos
if (!ids.length) throw new Error('usage: npm run pool:list <id>   (the table is scripts/pools/lists/<id>.txt)')

const slug = (s) => normalize(s).replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'x'
const pct = (x) => `${Math.round(x * 100)}%`

function parseValue(raw, isList) {
  const v = raw.trim()
  if (v === '') return undefined
  if (isList) return v.split(';').map((x) => x.trim().toLowerCase()).filter(Boolean)
  if (/^(yes|no)$/i.test(v)) return /^yes$/i.test(v)
  if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v)
  return v.toLowerCase()
}

for (const id of ids) {
  const file = join(LISTS_DIR, `${id}.txt`)
  if (!existsSync(file)) throw new Error(`No list ${file}`)
  const meta = {}
  const tagNotes = {}
  let header = null
  const rows = []
  const warn = []
  readFileSync(file, 'utf8').split(/\r?\n/).forEach((line, n) => {
    if (!line.trim()) return
    if (line.startsWith('#')) {
      const m = /^#\s*(tag\s+)?([\w-]+)\s*:\s*(.*)$/.exec(line)
      if (m) (m[1] ? tagNotes : meta)[m[2]] = m[3].trim()
      return
    }
    const cells = line.split('|').map((c) => c.trim())
    if (!header) return void (header = cells)
    if (cells.length !== header.length) warn.push(`line ${n + 1}: ${cells.length} cells, the header has ${header.length}`)
    rows.push({ cells, line: n + 1 })
  })
  if (!header || header[0] !== 'name' || header[1] !== 'pop') throw new Error(`${id}: the first row must be the header, starting "name | pop | aka | …"`)
  const cols = header.slice(3).map((h) => ({ tag: h.replace(/\[\]$/, ''), isList: h.endsWith('[]') }))

  const answers = rows.map(({ cells, line }) => {
    const name = cells[0]
    const pop = Number(cells[1])
    if (!name) warn.push(`line ${line}: no name`)
    if (!(pop >= 1 && pop <= 100)) warn.push(`line ${line}: ${name}: pop must be 1–100 (got "${cells[1]}")`)
    const aliases = (cells[2] ?? '').split(';').map((x) => x.trim()).filter(Boolean)
    const tags = {}
    cols.forEach((c, i) => {
      const v = parseValue(cells[3 + i] ?? '', c.isList)
      if (v !== undefined) tags[c.tag] = v
    })
    return { name, pop, aliases, tags, line }
  })
  answers.sort((a, b) => b.pop - a.pop)

  // Names and aliases: every answer typeable, nothing typed meaning two answers.
  const byName = new Map()
  for (const a of answers) {
    const k = normalize(a.name)
    if (byName.has(k)) warn.push(`"${a.name}" (line ${a.line}) reads the same as "${byName.get(k).name}" (line ${byName.get(k).line})`)
    else byName.set(k, a)
  }
  const byAlias = new Map()
  for (const a of answers)
    for (const al of a.aliases) {
      const k = normalize(al)
      const owner = byName.get(k)
      if (owner && owner !== a) warn.push(`alias "${al}" of ${a.name} is another answer's name (${owner.name}); drop it`)
      else if (byAlias.has(k) && byAlias.get(k) !== a) warn.push(`alias "${al}" belongs to both ${byAlias.get(k).name} and ${a.name}`)
      else byAlias.set(k, a)
    }
  const ids = new Map()
  const out = answers.map((a) => {
    let aid = slug(a.name)
    while (ids.has(aid)) aid += '-2'
    ids.set(aid, a)
    return { id: aid, name: a.name, ...(a.aliases.length ? { aliases: a.aliases } : {}), pop: a.pop, tags: a.tags }
  })

  // How each tag splits the picks (players pick roughly by pop³), so you can see what a sieve would do.
  const W = answers.map((a) => a.pop ** 3)
  const total = W.reduce((s, x) => s + x, 0)
  const report = cols.map(({ tag, isList }) => {
    const blank = answers.filter((a) => a.tags[tag] === undefined)
    const counts = new Map()
    answers.forEach((a, i) => {
      for (const v of [a.tags[tag]].flat()) if (v !== undefined) counts.set(String(v), (counts.get(String(v)) ?? 0) + W[i])
    })
    const split = [...counts].sort((x, y) => y[1] - x[1]).slice(0, 8).map(([v, w]) => `${v} ${pct(w / total)}`).join(', ')
    if (blank.length) warn.push(`${tag}: blank for ${blank.length} (${blank.slice(0, 6).map((a) => a.name).join(', ')}${blank.length > 6 ? ', …' : ''})`)
    return `  ${(tag + (isList ? '[]' : '')).padEnd(14)} ${split}${tagNotes[tag] ? `\n  ${''.padEnd(14)} ${tagNotes[tag]}` : ''}`
  })
  const missingNotes = cols.filter((c) => !tagNotes[c.tag]).map((c) => c.tag)
  if (missingNotes.length) warn.push(`no "# tag <name>: …" note for ${missingNotes.join(', ')} (say exactly what each tag means, so it can be checked)`)
  if (answers.length < 80) warn.push(`only ${answers.length} answers; aim for 80+ so what players type is almost always there`)

  const rules = [meta.rules ?? '', ...cols.map((c) => (tagNotes[c.tag] ? `${c.tag} = ${tagNotes[c.tag]}.` : ''))].filter(Boolean).join(' ')
  const pool = { id, title: meta.title ?? id, rules, source: `Hand-made list: scripts/pools/lists/${id}.txt (npm run pool:list ${id})`, built: new Date().toISOString().slice(0, 10), answers: out }
  writeFileSync(join(POOLS_DIR, `${id}.json`), JSON.stringify(pool, null, 1) + '\n')
  console.log(`${id}: ${out.length} answers → src/content/pools/${id}.json`)
  console.log(`  most familiar: ${out.slice(0, 12).map((a) => a.name).join(', ')}`)
  console.log('  how each tag splits first answers:')
  console.log(report.join('\n'))
  console.log(warn.length ? `\n  To fix:\n${warn.map((w) => `  - ${w}`).join('\n')}\n` : '\n  Clean.\n')
}

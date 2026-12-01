// Check an answer list in seconds:  npm run pool:check <pool> [--list]
//
// Replaces most manual data inspection after `npm run pool:build`. It flags what usually goes wrong
// with built lists (and, for multi-source lists, the facts the sources disagree on), most familiar answers first, so only real problems need a web search:
//   - famous answers missing a fact (they can never pass a filter on it)
//   - impossible or outlying values (future years, negative sizes, a value far from the rest)
//   - duplicate names, and aliases that are another answer's name (typing them is ambiguous)
//   - famous answers with no facts at all (usually not a real member of the category)
// --list [N] prints the N most familiar answers (default 40) with every fact. On a focused list of a
// few hundred, read them all: they're the answers players will actually type.
// Fix findings in scripts/pools/sources/<pool>.overrides.json and rebuild from the cache.

import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadPool } from '../puzzles/common.mjs'
import { normalize as norm } from '../util.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const [id, ...flags] = process.argv.slice(2)
if (!id) throw new Error('usage: npm run pool:check <pool> [--list [N]]')
const listAt = flags.indexOf('--list')
const listN = listAt < 0 ? 0 : Number(flags[listAt + 1]) || 40
const pool = loadPool(id)
const answers = pool.answers
const top = answers.slice(0, 300)
const issues = []
const say = (kind, msg) => issues.push({ kind, msg })
const thisYear = new Date().getFullYear()
/** null when the middle half of the values is a single value (no spread to measure outliers against). */
const q50 = (vals) => {
  const s = [...vals].sort((x, y) => x - y)
  return s[Math.floor(0.25 * (s.length - 1))] === s[Math.floor(0.75 * (s.length - 1))] ? null : s[Math.floor(s.length / 2)]
}

console.log(`${pool.title}: ${answers.length.toLocaleString()} answers, built ${pool.built}`)
console.log(`Most familiar: ${answers.slice(0, 10).map((a) => a.name).join(', ')}\n`)

// Facts: coverage among the famous, and famous answers missing them.
const tags = [...new Set(answers.flatMap((a) => Object.keys(a.tags)))].filter((t) => !['letters', 'words'].includes(t))
console.log('Fact             top 30   top 300   all     missing among the 30 most familiar')
for (const t of tags) {
  const cov = (list) => list.filter((a) => a.tags[t] !== undefined).length / (list.length || 1)
  const missing = answers.slice(0, 30).filter((a) => a.tags[t] === undefined)
  console.log(`${t.padEnd(16)} ${`${Math.round(cov(answers.slice(0, 30)) * 100)}%`.padStart(6)} ${`${Math.round(cov(top) * 100)}%`.padStart(8)} ${`${Math.round(cov(answers) * 100)}%`.padStart(6)}   ${missing.slice(0, 6).map((a) => a.name).join(', ')}${missing.length > 6 ? ` +${missing.length - 6}` : ''}`)
  // A fact most famous answers have but a few lack is a gap to fill; one few have is just sparse.
  if (cov(answers.slice(0, 30)) >= 0.6 && missing.length) say('gap', `${t}: no value for ${missing.map((a) => a.name).join(', ')} (in the top 30)`)

  const nums = answers.filter((a) => typeof a.tags[t] === 'number')
  // (Skipped when most answers share one value, e.g. six legs: then everything else looks "far".)
  if (nums.length > 20 && q50(nums.map((a) => a.tags[t])) !== null) {
    const sorted = nums.map((a) => a.tags[t]).sort((x, y) => x - y)
    const q = (f) => sorted[Math.floor(f * (sorted.length - 1))]
    const [p1, p25, p75, p99] = [q(0.01), q(0.25), q(0.75), q(0.99)]
    const span = Math.max(p75 - p25, 1e-9)
    const yearish = /year|born|died|founded|formed|discovered|released/i.test(t) || (p25 > 1000 && p75 < 2100)
    for (const a of top) {
      const v = a.tags[t]
      if (typeof v !== 'number') continue
      if (yearish && v > thisYear) say('value', `${a.name}: ${t} ${v} is in the future`)
      else if (v < 0 && p1 >= 0) say('value', `${a.name}: ${t} ${v} is negative (no other answer is)`)
      else if (v < p25 - 6 * span || v > p75 + 6 * span) say('outlier', `${a.name}: ${t} ${v} is far from the rest (most are ${p25}–${p75}; 1–99%: ${p1}–${p99})`)
    }
  }
}

// Names: duplicates and ambiguous aliases.
const byName = new Map()
for (const a of answers) byName.set(norm(a.name), [...(byName.get(norm(a.name)) ?? []), a])
for (const [n, list] of byName) if (list.length > 1) say('name', `"${n}" names ${list.length} answers: ${list.map((a) => a.id).join(', ')}`)
for (const a of top) {
  for (const al of a.aliases ?? []) {
    const other = byName.get(norm(al))?.find((b) => b.id !== a.id)
    if (other) say('alias', `typing "${al}" could mean ${a.name} or ${other.name}`)
  }
}

// Famous answers with no facts at all.
for (const a of answers.slice(0, 100)) if (!tags.some((t) => a.tags[t] !== undefined)) say('member', `${a.name} (${a.id}) has no facts at all: is it really a ${pool.title.toLowerCase().replace(/s$/, '')}?`)

// Facts the merged sources disagree on (written by pool:build), unless an override settles them.
const conflictsFile = join(HERE, '.cache', 'reports', `${id}.conflicts.json`)
const overridesFile = join(HERE, 'sources', `${id}.overrides.json`)
if (existsSync(conflictsFile)) {
  const fixed = existsSync(overridesFile) ? JSON.parse(readFileSync(overridesFile, 'utf8')).answers ?? {} : {}
  const rank = new Map(top.map((a, i) => [a.id, i]))
  const show = (v) => (Array.isArray(v) ? v.join('/') : String(v))
  for (const c of JSON.parse(readFileSync(conflictsFile, 'utf8')).filter((x) => rank.has(x.id) && fixed[x.id]?.tags?.[x.tag] === undefined).sort((x, y) => rank.get(x.id) - rank.get(y.id)))
    say('conflict', `${c.name}: ${c.tag} = ${show(c.chosen)} (${Object.entries(c.values).map(([s, v]) => `${s} ${show(v)}`).join(', ')})`)
}

console.log('')
if (!issues.length) console.log('No issues found.')
else {
  const groups = { conflict: 'Sources disagree (chosen value first; settle in overrides "answers" → "tags")', gap: 'Gaps to fill (overrides "answers" → "tags")', value: 'Impossible values', outlier: 'Outliers to check', name: 'Duplicate names', alias: 'Ambiguous aliases', member: 'Doubtful members (overrides "exclude")' }
  for (const [kind, title] of Object.entries(groups)) {
    const list = issues.filter((i) => i.kind === kind)
    if (!list.length) continue
    console.log(`${title}: ${list.length}`)
    for (const i of list.slice(0, 15)) console.log(`  - ${i.msg}`)
    if (list.length > 15) console.log(`  … and ${list.length - 15} more`)
  }
}

if (listN) {
  console.log(`\nThe ${Math.min(listN, answers.length)} most familiar answers:`)
  for (const a of answers.slice(0, listN)) console.log(`  ${a.name.padEnd(30)} ${Object.entries(a.tags).filter(([t]) => !['letters', 'words'].includes(t)).map(([t, v]) => `${t}=${Array.isArray(v) ? v.join('/') : v}`).join('  ')}`)
}
console.log(`\nFix findings in scripts/pools/sources/${id}.overrides.json, then npm run pool:build ${id} (seconds from the cache).`)

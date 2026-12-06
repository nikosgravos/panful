// Design a pan's sieves in seconds:  npm run puzzle:search <pool> <difficulty> [options]
//
// Searches sequences of five sieves over an answer list and prints the best complete designs: a
// sluice that narrows steadily (broad sieves first, each letting through 15–85% of the first
// answers that reach it, never much more than the one above), on target for the difficulty (first
// answers already in the vein, sieve 1, well-known vein answers, famous answers caught early), a
// vein with several well-known answers, at most one date, one place and one name-form fact,
// every sieve a different question (never the same fact twice, see SAME_FACT), at least two
// kinds of fact, and at least three facts the list hasn't used in its last three pans. You still
// write each sieve's rule and the vein, and verify the deciding facts.
//
//   npm run puzzle:search bug easy
//   npm run puzzle:search rapper medium -- --gold "Lil Uzi Vert" --replace rappers-lil
//
// Options:
//   --gold "A,B"      these answers must be in the vein (and not its favourite)
//   --trap "A"        the vein's favourite (its best-known answer) must be this answer
//   --avoid tag,tag   never test these facts
//   --replace id      the pan being redesigned: left out of the freshness history
//   --top N           designs to print (default 6)
//   --min-first 0.4      the share sieve 1 must let through (default: the difficulty's opener target)
//   --min-kinds 1        kinds of fact a design needs (default 2)

import { DIFFICULTY, SHAPE, fits, loadPool, scheduled } from './common.mjs'
import { ONE_PER_PAN, SAME_FACT, kindOf } from './freshness.mjs'
import { pct } from './preview.mjs'
import { cli } from '../util.mjs'

const { pos, opt } = cli(['gold', 'trap', 'avoid', 'replace', 'top', 'min-first', 'min-kinds'])
const [poolId, level = 'medium'] = pos
if (!poolId || !DIFFICULTY[level]) throw new Error('usage: npm run puzzle:search <pool> <easy|medium|hard> [-- --gold "A,B" --trap A --avoid tag --replace id --top N]')
const target = DIFFICULTY[level]
const list = (s) => (s ? s.split(',').map((x) => x.trim()).filter(Boolean) : [])
const wantGold = list(opt('gold'))
const wantTrap = opt('trap')
const avoid = new Set(list(opt('avoid')))
const top = Number(opt('top') ?? 6)

const all = loadPool(poolId).answers
const power = 3
// Every answer: on big lists the long tail of lesser-known answers carries real weight (picks ∝
// pop^3), so leaving it out makes splits look more even than they are.
const ranked = [...all].sort((a, b) => (b.pop ?? 0) - (a.pop ?? 0))
const pool = ranked
const W = pool.map((a) => (a.pop ?? 0) ** power)
const total = W.reduce((s, x) => s + x, 0)
const byName = new Map(pool.map((a, i) => [a.name.toLowerCase(), i]))
const need = (names) =>
  names.map((n) => {
    const i = byName.get(n.toLowerCase())
    if (i === undefined) throw new Error(`"${n}" is not in the "${poolId}" list ()`)
    return i
  })
const goldIdx = need(wantGold)
const trapIdx = wantTrap ? need([wantTrap])[0] : undefined
const notable = new Set(ranked.slice(0, Math.round(all.length * 0.2)).map((a) => a.id))
const famous = new Set(ranked.slice(0, 10).map((a) => a.id))

// Freshness: rest the facts used on this list in its last three pans.
const history = scheduled().filter((p) => p.puzzle.id !== opt('replace'))
const recent = new Set(history.filter((p) => p.puzzle.poolId === poolId).slice(-3).flatMap((p) => p.puzzle.filters.map((f) => f.test.tag)))
// And never repeat an exact filter from the last seven pans (name facts count across every list).
const GENERIC = new Set(['words', 'letters'])
const exactKey = (pool, t) => `${GENERIC.has(t.tag) ? '' : pool}:${t.tag}:${t.op}:${JSON.stringify(t.value)}`
const repeats = new Set(history.slice(-7).flatMap((p) => p.puzzle.filters.map((f) => exactKey(p.puzzle.poolId, f.test))))

// Candidate tests (and their opposites), as bitmaps over the pool.
const cands = []
const addCand = (test, extra = {}) => {
  if (repeats.has(exactKey(poolId, test))) return
  const bits = pool.map((a) => fits(a, test))
  const s = W.reduce((acc, w, i) => acc + (bits[i] ? w : 0), 0) / total
  if (s < 0.02 || s > 0.98) return
  cands.push({ test, bits, tag: test.tag, kind: kindOf(test.tag), stale: recent.has(test.tag), ...extra })
}
const nice = (lo, hi, isYear, isInt) => {
  const steps = isYear ? [50, 25, 10, 5] : [1, 2, 5].flatMap((m) => [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((e) => m * 10 ** e)).concat(isInt ? [] : [0.1, 0.2, 0.5])
  const out = new Set()
  // Steps too fine for the range (1-person steps across populations in the millions) are skipped.
  for (const st of steps.sort((a, b) => b - a)) if ((hi - lo) / st <= 200) for (let c = Math.ceil(lo / st) * st; c <= hi; c += st) out.add(+c.toFixed(4))
  return [...out].sort((a, b) => a - b)
}
const tags = new Set(pool.flatMap((a) => Object.keys(a.tags)))
for (const tag of tags) {
  if (avoid.has(tag) || tag === 'letters') continue
  const vals = pool.map((a) => a.tags[tag]).filter((v) => v !== undefined)
  // Enough of the list has the fact: 30% of answers, or the answers holding 60% of the picks (a
  // dataset that covers the famous answers well, like AKC breed traits, counts).
  const pickCover = pool.reduce((s, a, i) => s + (a.tags[tag] !== undefined ? W[i] : 0), 0) / total
  if (vals.length < pool.length * 0.3 && pickCover < 0.6) continue
  // An answer without the fact fails every test on it, so "not X" would also catch the unknowns
  // and the rule would lie: on facts with blanks, only "X" is offered.
  const blanks = vals.length < pool.length
  if (vals.every((v) => typeof v === 'boolean')) {
    addCand({ tag, op: '==', value: true })
    if (!blanks) addCand({ tag, op: '==', value: false })
  } else if (vals.every((v) => typeof v === 'number')) {
    const s = [...vals].sort((a, b) => a - b)
    const isInt = s.every(Number.isInteger)
    const isYear = isInt && s[Math.floor(s.length * 0.1)] >= 1000 && s[Math.floor(s.length * 0.9)] <= 2100
    if (tag === 'words') {
      addCand({ tag, op: '==', value: 1 })
      addCand({ tag, op: '>=', value: 2 })
      continue
    }
    const cuts = nice(s[Math.floor(s.length * 0.1)], s[Math.floor(s.length * 0.9)], isYear, isInt)
    // Keep about a dozen cutoffs, preferring round ones.
    const step = Math.max(1, Math.ceil(cuts.length / 12))
    for (const c of cuts.filter((_, i) => i % step === 0)) {
      addCand({ tag, op: '>=', value: c })
      addCand({ tag, op: '<', value: c })
    }
  } else {
    // Categories: "X", or "not X". Where answers often have several values at once (a flower's
    // colours), only "comes in X" reads clearly; "never comes in X" is muddy, so it's skipped.
    const isList = vals.some(Array.isArray)
    const many = isList && vals.reduce((s, v) => s + [v].flat().length, 0) / vals.length > 1.3
    const counts = new Map()
    pool.forEach((a, i) => {
      const v = a.tags[tag]
      if (v !== undefined) for (const x of [v].flat()) counts.set(x, (counts.get(x) ?? 0) + W[i])
    })
    for (const [v] of [...counts].sort((x, y) => y[1] - x[1]).slice(0, 10)) {
      addCand(isList ? { tag, op: 'includes', value: v } : { tag, op: '==', value: v })
      if (!many && !blanks) addCand(isList ? { tag, op: 'excludes', value: v } : { tag, op: '!=', value: v })
    }
  }
}

// Depth-first search over sequences, keeping only sluices that narrow steadily, broad sieves first.
// The ideal: about half through each of the first two sieves, then 40% through each.
const IDEAL = [0.5, 0.5, 0.4, 0.4, 0.4]
const designs = []
let BRANCH = 12
// The question each tag asks: tags in one SAME_FACT group ask the same one. A pan asks five different
// questions, with at most one date, one place and one name-form filter (a hard rule).
const groupOf = new Map(SAME_FACT.flatMap((g, i) => g.map((t) => [t, 'group' + i])))
const question = (tag) => groupOf.get(tag) ?? tag
// How much the opener must keep (default: the difficulty's), and how many kinds of fact a design needs (default 2).
const MIN_FIRST = Number(opt('min-first') ?? target.firstKeeps)
const MIN_KINDS = Number(opt('min-kinds') ?? 2)
let visited = 0
function search(surv, wSurv, seq, prevKeep = 1) {
  if (seq.length === 5) return evaluate(surv, seq)
  const asked = new Set(seq.map((s) => question(s.c.tag)))
  const kindsUsed = new Set(seq.map((s) => s.c.kind))
  const stale = seq.filter((s) => s.c.stale).length
  const options = []
  for (const c of cands) {
    if (asked.has(question(c.tag))) continue
    if (ONE_PER_PAN.includes(c.kind) && kindsUsed.has(c.kind)) continue
    // At least three of the five facts must be fresh for this list (rule 10).
    if (c.stale && stale >= 2) continue
    // Required vein answers (and the favourite) must stay in.
    if (goldIdx.some((i) => !c.bits[i]) || (trapIdx !== undefined && !c.bits[trapIdx])) continue
    let wk = 0
    let n = 0
    for (const i of surv)
      if (c.bits[i]) {
        wk += W[i]
        n++
      }
    const keep = wk / wSurv
    if (keep < SHAPE.min || keep > SHAPE.max || n < 3 || keep > prevKeep + SHAPE.reorder) continue
    if (seq.length === 0 && keep < MIN_FIRST) continue
    options.push({ c, keep, wk })
  }
  const ideal = IDEAL[seq.length]
  options.sort((a, b) => Math.abs(a.keep - ideal) - Math.abs(b.keep - ideal) + (Math.random() - 0.5) * 0.04)
  for (const o of options.slice(0, BRANCH)) {
    visited++
    search(
      surv.filter((i) => o.c.bits[i]),
      o.wk,
      [...seq, o],
      o.keep,
    )
  }
}

const rejected = { 'too few kinds of fact': 0, 'a different vein favourite': 0, 'a --gold answer is the favourite': 0, 'a vein under 3 answers': 0 }
let complete = 0
function evaluate(surv, seq) {
  complete++
  if (new Set(seq.map((s) => s.c.kind)).size < MIN_KINDS) return rejected['too few kinds of fact']++
  const vein = [...surv].sort((a, b) => W[b] - W[a])
  if (vein.length < 3) return rejected['a vein under 3 answers']++
  const trap = vein[0]
  if (trapIdx !== undefined && trap !== trapIdx) return rejected['a different vein favourite']++
  if (goldIdx.includes(trap)) return rejected['a --gold answer is the favourite']++
  const share = vein.reduce((s, i) => s + W[i], 0) / total
  const notableVein = vein.filter((i) => notable.has(pool[i].id)).length
  const famousVein = vein.filter((i) => famous.has(pool[i].id)).length
  // Score: distance from the middle of the difficulty's vein band (log scale), plus misses.
  const mid = Math.sqrt(target.min * target.max)
  let score = Math.abs(Math.log(Math.max(share, 1e-6) / mid))
  if (share < target.min || share > target.max) score += 2
  if (notableVein < target.notable) score += 1 + (target.notable - notableVein) * 0.3
  if (famousVein > target.famous) score += 1.5 * (famousVein - target.famous)
  // A handful of answers in the vein: more feels like a giveaway, fewer like a needle.
  if (vein.length > target.size[1]) score += 1 + (vein.length - target.size[1]) * 0.25
  if (vein.length < target.size[0]) score += 1 + (target.size[0] - vein.length) * 0.5
  score += seq.reduce((s, x, k) => s + Math.abs(x.keep - IDEAL[k]), 0) * 0.5
  designs.push({ seq, trap, vein, share, notableVein, famousVein, score })
}

const start = Date.now()
const everyone = pool.map((_, i) => i)
const onTarget = (d) => d.share >= target.min && d.share <= target.max && d.notableVein >= target.notable && d.famousVein <= target.famous && d.vein.length >= target.size[0] && d.vein.length <= target.size[1]
for (let run = 0; run < 4; run++) search(everyone, total, [])
if (!designs.some(onTarget)) {
  BRANCH = 20
  console.log('Nothing on target in the first pass; searching wider.')
  for (let run = 0; run < 3; run++) search(everyone, total, [])
}
designs.sort((a, b) => (onTarget(b) - onTarget(a)) || a.score - b.score)

// Print the best designs, skipping near-duplicates (same trap and same first filter).
const seen = new Set()
const shown = []
for (const d of designs) {
  const key = `${d.trap}|${JSON.stringify(d.seq[0].c.test)}`
  if (seen.has(key)) continue
  seen.add(key)
  shown.push(d)
  if (shown.length >= top) break
}
const desc = (t) => `${t.tag} ${t.op} ${JSON.stringify(t.value)}`
const names = (idx, n) => idx.slice(0, n).map((i) => pool[i].name).join(', ')
console.log(`Searched ${visited.toLocaleString()} filter sequences in ${((Date.now() - start) / 1000).toFixed(1)} s for a ${level} "${poolId}" pan${recent.size ? ` (at most two of the recently used ${[...recent].join(', ')})` : ''}.\n`)
if (!shown.length) {
  console.log(`No design meets every rule. ${complete} sequences of five sieves were found${complete ? `; rejected: ${Object.entries(rejected).filter(([, n]) => n).map(([why, n]) => `${n} because ${why}`).join(', ')}` : ' (the list has too few facts that narrow it steadily)'}.`)
  console.log('Try another difficulty, drop --gold/--trap, or add a column to the list (scripts/pools/lists/<id>.txt).')
}
shown.forEach((d, n) => {
  const ok = onTarget(d)
  console.log(`#${n + 1}  ${ok ? 'on target' : 'close'} · ${pct(d.share)} of first answers in the vein · ${d.vein.length} vein answers (${d.notableVein} well known, ${d.famousVein} of the top 10)`)
  let surv = pool.map((_, i) => i).sort((a, b) => W[b] - W[a])
  d.seq.forEach((s, k) => {
    const yes = surv.filter((i) => s.c.bits[i])
    const no = surv.filter((i) => !s.c.bits[i])
    console.log(`   ${k + 1}. ${desc(s.c.test).padEnd(34)} ${pct(s.keep).padStart(4)} through [${s.c.kind}]   through: ${names(yes, 3)}  ·  caught: ${names(no, 3)}`)
    surv = yes
  })
  console.log(`   Vein: ${names(d.vein, 11)}${d.vein.length > 11 ? ', …' : ''}\n`)
})
console.log('Next: write the best one as a draft (a plain rule per sieve, and the vein), then npm run puzzle:try.')

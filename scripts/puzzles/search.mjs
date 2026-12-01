// Design a pan's filters in seconds:  npm run puzzle:search <pool> <difficulty> [options]
//
// Searches sequences of five coin-flip filters over an answer list and prints the best complete
// designs: every split 35–65%, the side that stays in mixing bigger and smaller halves, on target
// for the difficulty (strike gold, filter 1, reach the Claim Jumper, well-known gold answers), at
// most two time/place facts, at most one name fact, at least three kinds of fact, and facts the
// at least three facts the list hasn't used in its last three pans. You still write the two sides' wording, the vein and the
// receipts, and verify the deciding facts.
//
//   npm run puzzle:search bug easy
//   npm run puzzle:search rapper medium -- --gold "Lil Uzi Vert" --replace rappers-lil
//
// Options:
//   --gold "A,B"      these answers must strike gold (fit all five, and not be the trap)
//   --trap "A"        the Claim Jumper must take this answer
//   --avoid tag,tag   never test these facts
//   --replace id      the pan being redesigned: left out of the freshness history
//   --top N           designs to print (default 6)
//   --max-time-place N   allow N date/place filters (default 2, the skill's limit)
//   --min-first 0.4      the share filter 1 must keep (default: the difficulty's opener target)
//   --min-kinds 2        kinds of fact a design needs (default 3)

import { BALANCE, DIFFICULTY, fits, loadPool, scheduled } from './common.mjs'
import { kindOf } from './freshness.mjs'
import { pct } from './preview.mjs'
import { cli } from '../util.mjs'

const { pos, opt } = cli(['gold', 'trap', 'avoid', 'replace', 'top', 'max-time-place', 'min-first', 'min-kinds'])
const [poolId, level = 'medium'] = pos
if (!poolId || !DIFFICULTY[level]) throw new Error('usage: npm run puzzle:search <pool> <easy|medium|hard|expert> [-- --gold "A,B" --trap A --avoid tag --replace id --top N]')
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
const obvious = new Set(ranked.slice(0, Math.max(5, Math.min(25, Math.round(all.length * 0.1)))).map((a) => a.id))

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
  if (vals.every((v) => typeof v === 'boolean')) {
    addCand({ tag, op: '==', value: true })
    addCand({ tag, op: '==', value: false })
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
    // Categories: "X" against the rest, only when the rest can be named as one thing at that
    // step (checked during the search). Multi-valued facts where answers often have several
    // values at once (a bug's colours) can't split into two named halves, so they're skipped.
    const isList = vals.some(Array.isArray)
    if (isList && vals.reduce((s, v) => s + [v].flat().length, 0) / vals.length > 1.3) continue
    const counts = new Map()
    pool.forEach((a, i) => {
      const v = a.tags[tag]
      if (v !== undefined) for (const x of [v].flat()) counts.set(x, (counts.get(x) ?? 0) + W[i])
    })
    for (const [v] of [...counts].sort((x, y) => y[1] - x[1]).slice(0, 10)) {
      addCand(isList ? { tag, op: 'includes', value: v } : { tag, op: '==', value: v }, { category: true })
      addCand(isList ? { tag, op: 'excludes', value: v } : { tag, op: '!=', value: v }, { category: true })
    }
  }
}

// Depth-first search over sequences, keeping only coin-flip splits.
const designs = []
let BRANCH = 12
// Second pass (when the first finds nothing on target): one numeric fact may be used twice, zooming in
// with the same direction and a tighter cutoff ("Before 2010", then "Before 2000").
let ZOOM = false
const FORM = new Set(['letters', 'words'])
const MAX_TP = Number(opt('max-time-place') ?? 2)
// How much the opener must keep (default: the difficulty's), and how many kinds of fact a design needs (default 3).
const MIN_FIRST = Number(opt('min-first') ?? target.firstKeeps)
const MIN_KINDS = Number(opt('min-kinds') ?? 3)
let visited = 0
function search(surv, wSurv, seq) {
  if (seq.length === 5) return evaluate(surv, seq)
  const usedTags = new Set(seq.map((s) => s.c.tag))
  const zoomed = seq.some((s, i) => seq.findIndex((t) => t.c.tag === s.c.tag) !== i)
  const timePlace = seq.filter((s) => s.c.kind === 'time' || s.c.kind === 'place').length
  // At most one name-form cut (letters, words): they can look engineered. Name traits (a real name, Lil) are fine.
  const names = seq.filter((s) => FORM.has(s.c.tag)).length
  const stale = seq.filter((s) => s.c.stale).length
  const options = []
  for (const c of cands) {
    if (usedTags.has(c.tag)) {
      const prev = seq.find((s) => s.c.tag === c.tag)?.c.test
      const tighter = prev && prev.op === c.test.op && typeof c.test.value === 'number' && (c.test.op === '<' ? c.test.value < prev.value : c.test.value > prev.value)
      if (!ZOOM || zoomed || !tighter) continue
    }
    if ((c.kind === 'time' || c.kind === 'place') && timePlace >= MAX_TP) continue
    if (FORM.has(c.tag) && names >= 1) continue
    // At least three of the five facts must be fresh for this list (rule 10).
    if (c.stale && stale >= 2) continue
    // Required gold (and trap) answers must stay in.
    if (goldIdx.some((i) => !c.bits[i]) || (trapIdx !== undefined && !c.bits[trapIdx])) continue
    let wk = 0
    let n = 0
    for (const i of surv)
      if (c.bits[i]) {
        wk += W[i]
        n++
      }
    const keep = wk / wSurv
    if (keep < BALANCE.min || keep > BALANCE.max || n < 4) continue
    if (seq.length === 0 && keep < MIN_FIRST) continue
    // A category split needs both halves nameable: of the answers on the "rest" side, one value
    // covers 80%+ (then the sides read "North America" / "Europe").
    let halves = null
    if (c.category) {
      const named = (inside) => {
        const counts = new Map()
        let sum = 0
        for (const i of surv) {
          if (c.bits[i] !== inside) continue
          const v = pool[i].tags[c.tag]
          for (const x of v === undefined ? ['(no data)'] : [v].flat()) counts.set(x, (counts.get(x) ?? 0) + W[i])
          sum += W[i]
        }
        const [best] = [...counts].sort((x, y) => y[1] - x[1])
        return best && best[1] / sum >= 0.8 ? best[0] : null
      }
      halves = [named(true), named(false)]
      if (halves.includes(null) || halves.includes('(no data)')) continue
    }
    options.push({ c, keep, wk, halves })
  }
  options.sort((a, b) => Math.abs(a.keep - 0.5) - Math.abs(b.keep - 0.5) + (Math.random() - 0.5) * 0.04)
  for (const o of options.slice(0, BRANCH)) {
    visited++
    search(
      surv.filter((i) => o.c.bits[i]),
      o.wk,
      [...seq, o],
    )
  }
}

const rejected = { 'every filter kept the same side': 0, 'fewer than three kinds of fact': 0, 'wrong Claim Jumper': 0, 'a --gold answer is the trap': 0 }
let complete = 0
function evaluate(surv, seq) {
  complete++
  const bigger = seq.filter((s) => s.keep >= 0.5).length
  if (bigger < BALANCE.minEachWay || 5 - bigger < BALANCE.minEachWay) return rejected['every filter kept the same side']++
  if (new Set(seq.map((s) => s.c.kind)).size < MIN_KINDS) return rejected['fewer than three kinds of fact']++
  const fin = [...surv].sort((a, b) => W[b] - W[a])
  const trap = fin[0]
  if (trapIdx !== undefined && trap !== trapIdx) return rejected['wrong Claim Jumper']++
  if (goldIdx.includes(trap)) return rejected['a --gold answer is the trap']++
  const gold = fin.slice(1)
  const strike = gold.reduce((s, i) => s + W[i], 0) / total
  const atClaim = (W[trap] + strike * total) / total
  const notableGold = gold.filter((i) => notable.has(pool[i].id)).length
  const obviousGold = gold.filter((i) => obvious.has(pool[i].id)).length
  // Score: distance from the middle of the difficulty's strike-gold band (log scale), plus misses.
  const mid = Math.sqrt(target.min * target.max)
  let score = Math.abs(Math.log(Math.max(strike, 1e-6) / mid))
  if (strike < target.min || strike > target.max) score += 2
  if (atClaim > target.atClaim) score += 2
  if (notableGold < DIFF_NOTABLE[level]) score += 1 + (DIFF_NOTABLE[level] - notableGold) * 0.3
  if (level !== 'easy' && obviousGold) score += 1.5
  if (gold.length < 3) score += 3
  score += seq.reduce((s, x) => s + Math.abs(x.keep - 0.5), 0) * 0.5
  designs.push({ seq, trap, gold, strike, atClaim, notableGold, bigger, score })
}
const DIFF_NOTABLE = { easy: 6, medium: 4, hard: 3, expert: 2 }

const start = Date.now()
const everyone = pool.map((_, i) => i)
const onTarget = (d) => d.strike >= target.min && d.strike <= target.max && d.atClaim <= target.atClaim && d.notableGold >= DIFF_NOTABLE[level]
for (let run = 0; run < 4; run++) search(everyone, total, [])
if (!designs.some(onTarget)) {
  ZOOM = true
  BRANCH = 20
  console.log('Nothing on target in the first pass; searching wider, with one fact allowed to zoom in.')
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
  console.log(`No design meets every rule. ${complete} sequences of five coin flips were found${complete ? `; rejected: ${Object.entries(rejected).filter(([, n]) => n).map(([why, n]) => `${n} because ${why}`).join(', ')}` : ' (the list has too few facts that split evenly at each step)'}.`)
  console.log('Try another difficulty, drop --gold/--trap, or add facts to the list (npm run pool:facts).')
}
shown.forEach((d, n) => {
  const ok = onTarget(d)
  console.log(`#${n + 1}  ${ok ? 'on target' : 'close'} · strike gold ${pct(d.strike)} · reach the Jumper ${pct(d.atClaim)} · bigger side stays ${d.bigger}/5 · ${d.gold.length} gold (${d.notableGold} well known)`)
  let surv = pool.map((_, i) => i).sort((a, b) => W[b] - W[a])
  d.seq.forEach((s, k) => {
    const yes = surv.filter((i) => s.c.bits[i])
    const no = surv.filter((i) => !s.c.bits[i])
    console.log(`   ${k + 1}. ${desc(s.c.test).padEnd(34)} ${pct(s.keep).padStart(4)} stays [${s.c.kind}]${s.halves ? `  "${s.halves[0]}" vs "${s.halves[1]}"` : ''}   stays: ${names(yes, 3)}  ·  out: ${names(no, 3)}`)
    surv = yes
  })
  console.log(`   Claim Jumper: ${pool[d.trap].name}   Gold: ${names(d.gold, 10)}${d.gold.length > 10 ? ', …' : ''}\n`)
})
console.log('Next: write the best one as a draft (two named sides per filter, label, text, receipt, vein), then npm run puzzle:try.')

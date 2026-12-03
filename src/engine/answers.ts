import type { Answer, Tags } from './types'

/**
 * A name without a trailing bracketed disambiguation: "The Office (2001)" → "The Office". Letter
 * and word counts use this, so a year added to tell two answers apart never changes them.
 */
export function bareName(name: string): string {
  return name.replace(/\s*\([^()]*\)\s*$/, '').trim() || name
}

/** Number of letters in a name, in any script ("Łódź" → 4, "寿司" → 2), ignoring spaces, hyphens, punctuation and a trailing (…). */
export function countLetters(name: string): number {
  return [...normalize(bareName(name)).replace(/[^\p{L}]/gu, '')].length
}

/**
 * Lowercase with accents stripped (any script, any combining mark, decomposed or not: "Ame\u0301lie"
 * = "Amélie"), and anything that isn't a letter or digit collapsed to single spaces. A name made only
 * of symbols ("$", "÷", "🎄") keeps them, so it can still be typed.
 * Mirrored in scripts/util.mjs (src/content/sync.test.ts fails if they drift).
 */
export function normalize(text: string): string {
  const folded = caseFold(text)
  return folded.replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ').trim() || symbolsOnly(folded)
}

/** The visible symbols of a name with no letters or digits ("$", "÷", "🎄"): spaces, controls and invisible joiners dropped. */
const symbolsOnly = (text: string) => text.replace(/[\s\p{Cf}\p{Cc}\p{Cs}]+/gu, '')

/**
 * Accents players leave out: the combining diacritics of Latin, Greek and Cyrillic (é, ü, ç, й,
 * ά), and Hebrew and Arabic vowel points. Marks that are part of a letter elsewhere (Japanese ゛,
 * Hindi vowel signs, Thai) are kept.
 */
// The class is meant to match lone combining marks (after NFKD), which this rule exists to warn about.
// eslint-disable-next-line no-misleading-character-class
const DIACRITICS = /[\u0300-\u036f\u0483-\u0489\u0591-\u05c7\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u1ab0-\u1aff\u1dc0-\u1dff\u20d0-\u20ff\ufe20-\ufe2f]/g

const ASCII = /^[ -~]*$/

/**
 * Lowercase, compatibility forms unfolded (ﬁ, Ⅻ, full-width letters), optional accents removed
 * (decomposed or not), the rest recomposed (が, 한), final sigma as sigma.
 */
function caseFold(text: string): string {
  // Plain ASCII (most names) has nothing to take apart.
  if (ASCII.test(text)) return text.toLowerCase()
  return text.toLowerCase().normalize('NFKD').replace(DIACRITICS, '').normalize('NFC').toLowerCase().replace(/ς/g, 'σ')
}

/** Number of words in a name ("The Big Bang Theory" → 4, "Bande à part" → 3). Hyphenated words count as one; a trailing (…) doesn't count. */
export function countWords(name: string): number {
  return bareName(name).split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length
}

/** Builds a pool answer and derives its `letters` and `words` tags from the name. */
export function makeAnswer(spec: { id: string; name: string; aliases?: readonly string[]; pop?: number; tags: Tags }): Answer {
  return {
    id: spec.id,
    name: spec.name,
    aliases: spec.aliases ?? [],
    ...(spec.pop !== undefined ? { pop: spec.pop } : {}),
    tags: { ...spec.tags, letters: countLetters(spec.name), words: countWords(spec.name) },
  }
}

// ---------------------------------------------------------------------------------------------
// Matching what the player typed (autocorrect).
//
// Generous, Krillion-style: whatever the player plausibly meant counts, checked against every
// answer's name and aliases, and the closest answer is taken without asking. In order:
//   1. exact: the name or an alias, ignoring case, accents, punctuation, apostrophes and "&";
//   2. loose: the same once spelling noise is folded away on both sides: "the"/"a" at the start,
//      spaces and hyphens (pacman = Pac-Man), apostrophes (schindlers = Schindler's), & = and,
//      number words and Roman numerals (Final Fantasy 7 = VII, oceans eleven = 11), simple plurals,
//      "St" = "Saint", special letters (ø, æ, ß); a subtitle alone also counts (Breath of the Wild);
//   3. typo: within a few letters of a name or alias (1 for short words, up to 3 for long ones);
//   4. prefix: the start of a name, at least half of it ("belgian mal" → Belgian Malinois).
// Ties go to the answer's own name over an alias, then (when given) answers that fit the filters
// so far, then the more familiar answer (pools are sorted most familiar first).

/** How a typed answer was matched. `exact` and `loose` read as typed; `typo` and `prefix` are corrections. */
export type MatchKind = 'exact' | 'loose' | 'typo' | 'prefix'

/** Letters NFKD doesn't take apart. */
const FOLD: Record<string, string> = { ß: 'ss', æ: 'ae', œ: 'oe', ø: 'o', đ: 'd', ð: 'd', ł: 'l', þ: 'th', ı: 'i', ŀ: 'l' }
const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty']
const ROMAN = ['', '', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi', 'xii', 'xiii', 'xiv', 'xv', 'xvi', 'xvii', 'xviii', 'xix', 'xx']
const WORD_FOLD = new Map<string, string>([
  ...NUMBER_WORDS.map((w, i) => [w, String(i)] as [string, string]),
  ...ROMAN.flatMap((r, i) => (r ? [[r, String(i)] as [string, string]] : [])),
  ['saint', 'st'], ['mount', 'mt'], ['doctor', 'dr'], ['mister', 'mr'], ['junior', 'jr'], ['versus', 'vs'], ['and', ''], ['part', ''],
])
const ARTICLES = new Set(['the', 'a', 'an'])

/** Folds a simple English plural to its singular: bees → bee, flies → fly, foxes → fox. Other scripts pass through. */
function singular(w: string): string {
  if (w.length <= 3 || /[^a-z]/.test(w)) return w
  if (w.endsWith('ies')) return w.slice(0, -3) + 'y'
  if (/(x|ch|sh|ss|z)es$/.test(w)) return w.slice(0, -2)
  if (w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1)
  return w
}

/**
 * A name as written, minus what nobody types: case, accents, special letters, apostrophes
 * ("schindlers" = "Schindler's"), "&" for "and", other punctuation. "Ocean's 11" → "oceans 11".
 */
function tightKey(text: string): string {
  if (ASCII.test(text)) {
    const low = text.toLowerCase()
    return low.replace(/&/g, ' and ').replace(/['`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim() || symbolsOnly(low)
  }
  const folded = caseFold(text.toLowerCase().replace(/[ßæœøđðłþıŀ]/g, (c) => FOLD[c] ?? c))
  return (
    folded
      .replace(/&/g, ' and ')
      .replace(/['’‘`´ʼ]/g, '')
      .replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ')
      .trim() || symbolsOnly(folded)
  )
}

/** Length in characters (code points), so an emoji or a rare CJK character counts as one. */
const charLength = (s: string) => (/[\uD800-\uDBFF]/.test(s) ? [...s].length : s.length)

/**
 * The spelling-insensitive form of a name, compared on both sides (so every fold is safe): no
 * spaces or punctuation, no leading article, numbers as digits, plurals singular.
 * "The Legend of Zelda: Breath of the Wild" → "legendofzeldabreathofthewild"; "Pac-Man" → "pacman".
 */
export function looseKey(text: string): string {
  return looseForms(text)[0] ?? ''
}

/**
 * Every loose form of a name: first `looseKey`, then the same with the leading article and the
 * numbers left as written, so a typo inside them still lands ("thesims 4", "fiev nights at freddys",
 * "diablo iii" typed for Diablo II). Unique and non-empty.
 */
function looseForms(text: string, tight = tightKey(text)): string[] {
  const words = tight.split(' ').filter(Boolean)
  const article = words.length > 1 && ARTICLES.has(words[0])
  const join = (list: string[], fold: boolean) => list.map((w) => singular(fold ? (WORD_FOLD.get(w) ?? w) : w === 'and' || w === 'part' ? '' : w)).join('')
  const rest = article ? words.slice(1) : words
  return [...new Set([join(rest, true), join(rest, false), join(words, true), join(words, false), words.join('')])].filter(Boolean)
}

/** The name exactly as written, minus spaces, case and punctuation: breaks ties between answers that fold alike (Alien, Aliens). */
const literalKey = (text: string) => tightKey(text).replace(/ /g, '')

/**
 * Character counts of a key in 64 buckets (by code point), for a quick lower bound on the typo
 * distance (see bagGap). Characters sharing a bucket only make the bound lower, never wrong.
 */
const BUCKETS = 64
function letterCounts(s: string): Uint16Array {
  const c = new Uint16Array(BUCKETS)
  for (const ch of s) c[ch.codePointAt(0)! % BUCKETS]++
  return c
}

const countsOf = (key: Key) => (key.counts ??= letterCounts(key.loose))

/** A lower bound on the edit distance: characters one side has more of than the other (swaps cost nothing here). */
function bagGap(a: Uint16Array, b: Uint16Array): number {
  let more = 0
  let fewer = 0
  for (let i = 0; i < BUCKETS; i++) {
    const d = a[i] - b[i]
    if (d > 0) more += d
    else fewer -= d
  }
  return Math.max(more, fewer)
}

/** Subtitles players type on their own: "Zelda: Breath of the Wild" → "Breath of the Wild". */
function subtitles(name: string): string[] {
  const parts = bareName(name).split(/:\s+|\s+[–—-]\s+/)
  return parts.length > 1 ? parts.slice(1).map((_, i) => parts.slice(i + 1).join(' ')) : []
}

/** Edit distance with adjacent swaps ("giarffe" → "giraffe" is 1). */
export function typoDistance(a: string, b: string): number {
  return boundedDistance(a, b, Infinity)
}

/**
 * Damerau–Levenshtein distance over characters (code points: an emoji is one), or `limit + 1` as
 * soon as it's certain to exceed `limit`.
 */
function boundedDistance(s: string, t: string, limit: number): number {
  const a: ArrayLike<string> = /[\uD800-\uDBFF]/.test(s) ? [...s] : s
  const b: ArrayLike<string> = /[\uD800-\uDBFF]/.test(t) ? [...t] : t
  if (Math.abs(a.length - b.length) > limit) return limit + 1
  let prev2: number[] = []
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    let rowMin = i
    for (let j = 1; j <= b.length; j++) {
      let d = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, prev2[j - 2] + 1)
      cur.push(d)
      if (d < rowMin) rowMin = d
    }
    if (rowMin > limit) return limit + 1
    prev2 = prev
    prev = cur
  }
  return prev[b.length]
}

/** Typed text beyond this many characters is ignored (the longest name in any list today is 210). */
const MAX_TYPED = 1000

/** How many typos a typed answer of this many letters may contain and still be corrected. */
const allowedTypos = (len: number) => (len < 3 ? 0 : len <= 4 ? 1 : len <= 8 ? 2 : 3)

/** One way to type an answer. `rank`: 0 its name, 1 an alias, 2 a subtitle of either. */
interface Key {
  answer: Answer
  loose: string
  /** The name or alias this key comes from, as written (see literalKey). */
  literal: string
  /** Filled in the first time it's compared (see countsOf): most names never are. */
  counts?: Uint16Array
  rank: 0 | 1 | 2
  /** Position in the pool: lower = more familiar. */
  order: number
}

interface PoolIndex {
  /** Normalized name → answer, then normalized alias → answer (a name always beats another answer's alias). */
  exact: Map<string, Answer>
  /** The same by tight key (apostrophes, "&" and special letters read past). */
  tight: Map<string, Answer>
  /** Loose key → every key with it. */
  loose: Map<string, Key[]>
  /** Names and aliases (not subtitles) by loose-key length, for typo and prefix search. */
  byLength: Map<number, Key[]>
}
const indexes = new WeakMap<readonly Answer[], PoolIndex>()

/** Adds to a map's list in place (copying it each time makes a big list quadratic). */
function push<K, V>(map: Map<K, V[]>, key: K, value: V) {
  const list = map.get(key)
  if (list) list.push(value)
  else map.set(key, [value])
}

/** Builds the index a few hundred answers at a time, so it can be spread over several frames. */
function* building(pool: readonly Answer[]): Generator<undefined, PoolIndex> {
  const idx: PoolIndex = { exact: new Map(), tight: new Map(), loose: new Map(), byLength: new Map() }
  const first = (map: Map<string, Answer>, key: string, a: Answer) => key && !map.has(key) && map.set(key, a)
  let n = 0
  for (const a of pool) {
    first(idx.exact, normalize(a.name), a)
    first(idx.tight, tightKey(a.name), a)
    if (++n % 400 === 0) yield
  }
  for (let order = 0; order < pool.length; order++) {
    const a = pool[order]
    if (order % 200 === 199) yield
    for (const al of a.aliases) {
      first(idx.exact, normalize(al), a)
      first(idx.tight, tightKey(al), a)
    }
    const seen = new Set<string>()
    const add = (text: string, rank: Key['rank']) => {
      const tight = tightKey(text), literal = tight.replace(/ /g, '')
      for (const loose of looseForms(text, tight)) {
        // Subtitles count only when they're distinctive on their own ("Part 1" isn't).
        const len = charLength(loose)
        if (seen.has(loose) || (rank === 2 && len < 6)) continue
        seen.add(loose)
        const key: Key = { answer: a, loose, literal, rank, order }
        push(idx.loose, loose, key)
        if (rank < 2) push(idx.byLength, len, key)
      }
    }
    add(a.name, 0)
    for (const al of a.aliases) add(al, 1)
    for (const text of [a.name, ...a.aliases]) for (const s of subtitles(text)) add(s, 2)
  }
  indexes.set(pool, idx)
  return idx
}

function indexOf(pool: readonly Answer[]): PoolIndex {
  const done = indexes.get(pool)
  if (done) return done
  const steps = building(pool)
  for (;;) {
    const s = steps.next()
    if (s.done) return s.value
  }
}

/** Builds a pool's matching index ahead of time, so the first keystroke doesn't pay for it. */
export function prepareMatching(pool: readonly Answer[]): void {
  indexOf(pool)
}

/** The same, pausing whenever it has held the page for `budget` ms, so animation never stutters. */
export async function prepareMatchingGently(pool: readonly Answer[], pause: () => Promise<void>, budget = 8): Promise<void> {
  if (indexes.has(pool)) return
  const steps = building(pool)
  let since = performance.now()
  while (!steps.next().done) {
    if (performance.now() - since < budget) continue
    await pause()
    since = performance.now()
  }
}

/**
 * The best of several keys: closest; then closest to the name as literally written (`typed` is the
 * literal input); then the answer's own name over an alias; then preferred; then most familiar.
 */
function best(cands: { key: Key; d: number }[], typed: string, prefer?: (a: Answer) => boolean): Key | null {
  const scored = cands.map((c) => [c.d, boundedDistance(typed, c.key.literal, 9), c.key.rank, prefer && !prefer(c.key.answer) ? 1 : 0, c.key.order] as const)
  let top = -1
  for (let i = 0; i < scored.length; i++) {
    if (top < 0) top = i
    else for (let j = 0; j < 5; j++) {
      if (scored[i][j] !== scored[top][j]) {
        if (scored[i][j] < scored[top][j]) top = i
        break
      }
    }
  }
  return top < 0 ? null : cands[top].key
}

/**
 * Finds the pool answer the player typed exactly: its name or an alias, ignoring case, accents,
 * punctuation and spelling noise (see looseKey: "pacman", "schindlers list", "final fantasy 7",
 * "zebras"). Returns `null` for anything that would need a correction.
 */
export function resolveAnswer(pool: readonly Answer[], text: string): Answer | null {
  const m = matchTyped(pool, text)
  return m && m.exact ? m.answer : null
}

export interface TypedMatch {
  answer: Answer
  /** `false` when the input was corrected (a typo, or the start of a name). */
  exact: boolean
  kind: MatchKind
}

/**
 * Matches what the player typed to a pool answer: exactly, else loosely, else by the closest
 * spelling within a few typos, else as the start of a name (see the notes above). `prefer` breaks
 * ties between equally good answers (e.g. ones that fit the filters so far).
 */
export function matchTyped(pool: readonly Answer[], typed: string, prefer?: (a: Answer) => boolean): TypedMatch | null {
  // No answer is anywhere near this long; a pasted essay shouldn't cost a long search.
  const text = typed.length > MAX_TYPED ? typed.slice(0, MAX_TYPED) : typed
  const q = normalize(text)
  if (!q) return null
  const idx = indexOf(pool)
  const exact = idx.exact.get(q) ?? idx.tight.get(tightKey(text))
  if (exact) return { answer: exact, exact: true, kind: 'exact' }

  // The main loose form first: a match there beats one found through a form left as written.
  const forms = looseForms(text)
  const literal = literalKey(text)
  if (!forms.length) return null
  for (const lq of forms) {
    const same = idx.loose.get(lq)
    if (same) return { answer: best(same.map((key) => ({ key, d: 0 })), literal, prefer)!.answer, exact: true, kind: 'loose' }
  }

  // Typos: the limit comes from the main form's length, so every form gets the same allowance.
  const limit = allowedTypos(charLength(forms[0]))
  const near: { key: Key; d: number }[] = []
  for (const lq of forms) {
    const counts = letterCounts(lq)
    const n = charLength(lq)
    for (let len = n - limit; len <= n + limit; len++) {
      for (const key of idx.byLength.get(len) ?? []) {
        if (bagGap(counts, countsOf(key)) > limit) continue
        const d = boundedDistance(lq, key.loose, limit)
        if (d <= limit) near.push({ key, d })
      }
    }
  }
  const typo = best(near, literal, prefer)
  if (typo) return { answer: typo.answer, exact: false, kind: 'typo' }

  if (charLength(forms[0]) < 4) return null
  const starts: { key: Key; d: number }[] = []
  for (const lq of forms) {
    const n = charLength(lq)
    for (let len = n + 1; len <= n * 2; len++) {
      for (const key of idx.byLength.get(len) ?? []) if (key.loose.startsWith(lq)) starts.push({ key, d: 0 })
    }
  }
  const prefix = best(starts, literal, prefer)
  return prefix ? { answer: prefix.answer, exact: false, kind: 'prefix' } : null
}

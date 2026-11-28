import type { Answer, Tags } from './types'

/** Number of letters in a name, ignoring spaces, hyphens and punctuation. */
export function countLetters(name: string): number {
  return normalize(name).replace(/[^a-z]/g, '').length
}

/** Lowercase, strip accents, collapse anything that isn't a letter or digit to single spaces. */
export function normalize(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/** Builds a pool answer and derives its `letters` tag from the name. */
export function makeAnswer(spec: { id: string; name: string; aliases?: readonly string[]; tags: Tags }): Answer {
  return {
    id: spec.id,
    name: spec.name,
    aliases: spec.aliases ?? [],
    tags: { ...spec.tags, letters: countLetters(spec.name) },
  }
}

function keysOf(answer: Answer): string[] {
  return [answer.name, ...answer.aliases].map(normalize)
}

/**
 * Finds the pool answer the player typed: name or alias, case- and accent-insensitive.
 * Also accepts a simple plural ("zebras", "foxes"). Returns `null` for anything not in the pool.
 */
export function resolveAnswer(pool: readonly Answer[], text: string): Answer | null {
  const q = normalize(text)
  if (!q) return null
  const candidates = [q]
  if (q.endsWith('es')) candidates.push(q.slice(0, -2))
  if (q.endsWith('s')) candidates.push(q.slice(0, -1))
  for (const c of candidates) {
    const hit = pool.find((a) => keysOf(a).includes(c))
    if (hit) return hit
  }
  return null
}

/** Edit distance with adjacent swaps ("giarffe" → "giraffe" is 1). */
export function typoDistance(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
    }
  }
  return d[a.length][b.length]
}

/** How many typos a word of this length may contain and still be autocorrected. */
const allowedTypos = (len: number) => (len <= 4 ? 1 : len <= 8 ? 2 : 3)

export interface TypedMatch {
  answer: Answer
  /** `false` when the input was autocorrected (a typo, or the start of a single name). */
  exact: boolean
}

/**
 * Matches what the player typed to a pool answer: exactly, else by a unique prefix
 * ("eleph" → Elephant), else by the closest spelling within a few typos ("girafe" → Giraffe).
 * `prefer` breaks ties between equally close answers (e.g. ones that fit the filters so far).
 */
export function matchTyped(pool: readonly Answer[], text: string, prefer?: (a: Answer) => boolean): TypedMatch | null {
  const exact = resolveAnswer(pool, text)
  if (exact) return { answer: exact, exact: true }
  const q = normalize(text)
  if (q.length < 3) return null

  const prefixed = pool.filter((a) => keysOf(a).some((k) => k.startsWith(q)))
  if (prefixed.length === 1) return { answer: prefixed[0], exact: false }

  let best: Answer | null = null
  let bestScore = Infinity
  for (const a of pool) {
    const d = Math.min(...keysOf(a).map((k) => typoDistance(q, k)))
    if (d > allowedTypos(q.length)) continue
    const score = d * 2 + (prefer && !prefer(a) ? 1 : 0)
    if (score < bestScore) {
      best = a
      bestScore = score
    }
  }
  return best ? { answer: best, exact: false } : null
}

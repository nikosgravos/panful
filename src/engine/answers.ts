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

/**
 * Autocomplete chips: answers whose name (or, after those, an alias) starts with the input.
 * Empty when the input is blank or already names a pool answer, as in the design.
 */
export function suggestAnswers(pool: readonly Answer[], text: string, limit = 4): Answer[] {
  const q = normalize(text)
  if (!q || resolveAnswer(pool, text)) return []
  const byName = pool.filter((a) => normalize(a.name).startsWith(q))
  const byAlias = pool.filter((a) => !byName.includes(a) && a.aliases.some((al) => normalize(al).startsWith(q)))
  return [...byName, ...byAlias].slice(0, limit)
}

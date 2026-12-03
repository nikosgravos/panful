// Answer lists, packed small for the browser. The repo's lists carry every fact (for designing
// puzzles); a player only needs names, aliases, familiarity and the few facts its puzzles test. At
// build time (vite.config.ts) each list is packed to just that, column by column, which also
// compresses far better; loadPool unpacks it.
import type { TagValue, Tags } from '../engine/types.ts'

/** A column of facts: its distinct values, one character per answer pointing at them; or the values as they are. */
type Column = { d: TagValue[]; c: string } | { v: (TagValue | null)[] }

export interface SlimPool {
  id: string
  /** Names, a line each, most familiar first. */
  n: string
  /** Aliases, a line per answer, tab-separated. */
  a: string
  /** Familiarity × 10. */
  p: number[]
  t: Record<string, Column>
}

export interface PoolAnswer {
  id: string
  name: string
  aliases?: string[]
  pop?: number
  tags: Tags
}

/** One character per dictionary entry; '!' means no value. Skips the quote and backslash, which JSON escapes. */
const CODES = [...Array(93).keys()].map((i) => String.fromCharCode(34 + i)).filter((c) => c !== '"' && c.charCodeAt(0) !== 92)
const NONE = '!'

/** Packs a list, keeping only these facts. Answers are known by their place in the list. */
export function packPool(id: string, answers: readonly PoolAnswer[], keep: ReadonlySet<string>): SlimPool {
  const t: SlimPool['t'] = {}
  for (const tag of keep) {
    const seen = new Map<string, number>()
    for (const a of answers) {
      const v = a.tags[tag]
      if (v === undefined) continue
      const key = JSON.stringify(v)
      if (!seen.has(key)) seen.set(key, seen.size)
    }
    if (!seen.size) continue
    t[tag] =
      seen.size <= CODES.length
        ? { d: [...seen.keys()].map((k) => JSON.parse(k) as TagValue), c: answers.map((a) => (a.tags[tag] === undefined ? NONE : CODES[seen.get(JSON.stringify(a.tags[tag]))!])).join('') }
        : { v: answers.map((a) => a.tags[tag] ?? null) }
  }
  const flat = (s: string) => s.replace(/[\n\t]/g, ' ')
  return { id, n: answers.map((a) => flat(a.name)).join('\n'), a: answers.map((a) => (a.aliases ?? []).map(flat).join('\t')).join('\n'), p: answers.map((a) => Math.round((a.pop ?? 0) * 10)), t }
}

export function unpackPool(s: SlimPool): PoolAnswer[] {
  const names = s.n.split('\n'), aliases = s.a.split('\n')
  const at = new Map(CODES.map((c, i) => [c, i]))
  const out: PoolAnswer[] = names.map((name, i) => ({ id: `a${i}`, name, ...(aliases[i] ? { aliases: aliases[i].split('\t') } : {}), pop: s.p[i] / 10, tags: {} }))
  for (const [tag, col] of Object.entries(s.t)) {
    for (let i = 0; i < out.length; i++) {
      if ('v' in col) {
        if (col.v[i] !== null) (out[i].tags as Record<string, TagValue>)[tag] = col.v[i]!
      } else {
        const k = at.get(col.c[i])
        if (k !== undefined) (out[i].tags as Record<string, TagValue>)[tag] = col.d[k]
      }
    }
  }
  return out
}

interface PuzzleLike {
  poolId: string
  picks?: Readonly<Record<string, number>>
  filters: readonly { test: { tag: string }; text?: string; receipt?: string; missingReceipt?: string }[]
}

/** The facts a set of puzzles needs from each list: the ones they test, and any {tag} their texts show. */
export function tagsInUse(puzzles: readonly PuzzleLike[]): Map<string, Set<string>> {
  const use = new Map<string, Set<string>>()
  for (const p of puzzles) {
    const tags = use.get(p.poolId) ?? new Set<string>()
    use.set(p.poolId, tags)
    for (const f of p.filters) {
      tags.add(f.test.tag)
      for (const m of `${f.text ?? ''} ${f.receipt ?? ''} ${f.missingReceipt ?? ''}`.matchAll(/\{(\w+)\}/g)) tags.add(m[1])
    }
    // Derived from the name when loaded.
    for (const t of ['answer', 'letters', 'words']) tags.delete(t)
  }
  return use
}

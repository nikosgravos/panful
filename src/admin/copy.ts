// Starting copy for a sieve from its test, so a new sieve is playable at once. Always worth a
// rewrite in plain words (a few words: "Female", "Released before 2000").
import type { CompareOp, Filter, TagScalar } from '../engine'
import type { TagInfo } from './api'

/** "symbolFromName" → "symbol from name" */
export const words = (tag: string) =>
  tag
    .replace(/([a-z])([A-Z0-9])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .toLowerCase()
    .trim()
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Which operators make sense for a kind of tag. */
export function opsFor(kind: TagInfo['kind'] | undefined): CompareOp[] {
  switch (kind) {
    case 'boolean':
      return ['==', '!=']
    case 'number':
      return ['>=', '>', '<', '<=', '==', '!=']
    case 'list':
      return ['includes', 'excludes']
    default:
      return ['==', '!=']
  }
}

/** What a test lets through, in plain words (the rule's starting copy). */
function ruleFor(tag: string, op: CompareOp, value: TagScalar): string {
  const t = words(tag)
  if (typeof value === 'boolean') return (op === '==') === value ? cap(t) : `Not ${t}`
  const v = String(value)
  switch (op) {
    case '>=':
      return `${cap(t)} ${v} or more`
    case '>':
      return `${cap(t)} over ${v}`
    case '<':
      return `${cap(t)} under ${v}`
    case '<=':
      return `${cap(t)} ${v} or less`
    case '==':
      return `${cap(t)}: ${v}`
    case '!=':
      return `${cap(t)}: not ${v}`
    case 'includes':
      return `${cap(t)} include ${v}`
    case 'excludes':
      return `${cap(t)} don't include ${v}`
  }
}

/** Fills an empty rule from the test; a rule already written is kept. */
export function fillCopy(f: Filter): Filter {
  if (!f.test.tag || f.rule.trim()) return f
  return { ...f, rule: ruleFor(f.test.tag, f.test.op, f.test.value) }
}

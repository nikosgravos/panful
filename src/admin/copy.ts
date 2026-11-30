// Starting copy for a filter from its test, so a new filter is playable at once. Always worth a
// rewrite in plain words (see the skill's rule E6: short labels, sides of six words or fewer).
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

/** The pass and fail sides for a test, in plain words. */
function sidesFor(tag: string, op: CompareOp, value: TagScalar): [string, string] {
  const t = words(tag)
  if (typeof value === 'boolean') {
    const yes = cap(t)
    const no = `Not ${t}`
    return (op === '==') === value ? [yes, no] : [no, yes]
  }
  const v = String(value)
  switch (op) {
    case '>=':
      return [`${cap(t)} ${v} or more`, `${cap(t)} under ${v}`]
    case '>':
      return [`${cap(t)} over ${v}`, `${cap(t)} ${v} or less`]
    case '<':
      return [`${cap(t)} under ${v}`, `${cap(t)} ${v} or more`]
    case '<=':
      return [`${cap(t)} ${v} or less`, `${cap(t)} over ${v}`]
    case '==':
      return [`${cap(t)}: ${v}`, `${cap(t)}: not ${v}`]
    case '!=':
      return [`${cap(t)}: not ${v}`, `${cap(t)}: ${v}`]
    case 'includes':
      return [`${cap(t)} include ${v}`, `${cap(t)} don't include ${v}`]
    case 'excludes':
      return [`${cap(t)} don't include ${v}`, `${cap(t)} include ${v}`]
  }
}

/** Fills the filter's empty copy fields; fields already written are kept. */
export function fillCopy(f: Filter): Filter {
  if (!f.test.tag) return f
  const [pass, fail] = sidesFor(f.test.tag, f.test.op, f.test.value)
  return {
    ...f,
    label: f.label || cap(words(f.test.tag)).slice(0, 14),
    sides: { pass: f.sides.pass || pass, fail: f.sides.fail || fail },
    text: f.text || `…${pass.charAt(0).toLowerCase()}${pass.slice(1)}`,
    receipt: f.receipt || (typeof f.test.value === 'boolean' ? `{answer}: ${fail.toLowerCase()}.` : `{answer}: ${words(f.test.tag)} is {${f.test.tag}}.`),
  }
}

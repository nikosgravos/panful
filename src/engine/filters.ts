import type { Answer, TagTest, TagValue } from './types'

/** Evaluates a tag predicate. A missing tag, or a type mismatch, never fits. */
export function evaluateTagTest(answer: Answer, test: TagTest): boolean {
  const actual: TagValue | undefined = answer.tags[test.tag]
  if (actual === undefined) return false
  const want = test.value

  if (test.op === 'includes') {
    return Array.isArray(actual) && actual.includes(String(want))
  }
  if (test.op === 'excludes') {
    return Array.isArray(actual) && !actual.includes(String(want))
  }
  if (Array.isArray(actual)) return false

  switch (test.op) {
    case '==':
      return actual === want
    case '!=':
      return actual !== want
    case '<':
    case '<=':
    case '>':
    case '>=': {
      if (typeof actual !== 'number' || typeof want !== 'number') return false
      if (test.op === '<') return actual < want
      if (test.op === '<=') return actual <= want
      if (test.op === '>') return actual > want
      return actual >= want
    }
    default:
      return false
  }
}

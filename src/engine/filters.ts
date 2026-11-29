import type { Answer, Filter, TagTest, TagValue } from './types'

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

/**
 * Fills a receipt template: `{answer}` → the answer's name, `{tag}` → that tag's value.
 * Numbers of 10,000 or more get thousands separators (years stay as they are).
 */
export function fillReceipt(template: string, answer: Answer): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) => {
    if (key === 'answer') return answer.name
    const v = answer.tags[key]
    if (v === undefined) return whole
    if (Array.isArray(v)) return v.join(', ')
    return typeof v === 'number' && Math.abs(v) >= 10000 ? v.toLocaleString('en-US') : String(v)
  })
}

/** Why an answer missed a filter: its receipt, or `missingReceipt` when the answer has no value for the tag. */
export function receiptFor(filter: Filter, answer: Answer): string {
  const missing = answer.tags[filter.test.tag] === undefined
  return fillReceipt(missing && filter.missingReceipt ? filter.missingReceipt : filter.receipt, answer)
}

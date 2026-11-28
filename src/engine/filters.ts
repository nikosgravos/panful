import type { Answer, ClaimTest, Filter, FilterTest, TagTest, TagValue } from './types'

export function isClaimTest(test: FilterTest): test is ClaimTest {
  return test.op === 'notMostPicked'
}

export function isClaimFilter(filter: Filter): boolean {
  return isClaimTest(filter.test)
}

/** Evaluates a tag predicate. A missing tag, or a type mismatch, never fits. */
export function evaluateTagTest(answer: Answer, test: TagTest): boolean {
  const actual: TagValue | undefined = answer.tags[test.tag]
  if (actual === undefined) return false
  const want = test.value

  if (test.op === 'includes') {
    return Array.isArray(actual) && actual.includes(String(want))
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
  }
}

/** Fills a receipt template: `{answer}` → the answer's name, `{tag}` → that tag's value. */
export function fillReceipt(template: string, answer: Answer): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) => {
    if (key === 'answer') return answer.name
    const v = answer.tags[key]
    if (v === undefined) return whole
    return Array.isArray(v) ? v.join(', ') : String(v)
  })
}

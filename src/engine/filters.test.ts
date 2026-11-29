import { describe, expect, it } from 'vitest'
import { countLetters, makeAnswer, matchTyped, resolveAnswer } from './answers'
import { evaluateTagTest, fillReceipt, receiptFor } from './filters'
import { ZOO } from './testFixture'

const okapi = makeAnswer({ id: 'okapi', name: 'Okapi', tags: { legs: 4, regions: ['africa'], diet: 'herbivore', massKg: 250, wild: true } })

describe('evaluateTagTest', () => {
  it('compares scalars', () => {
    expect(evaluateTagTest(okapi, { tag: 'legs', op: '==', value: 4 })).toBe(true)
    expect(evaluateTagTest(okapi, { tag: 'legs', op: '==', value: 2 })).toBe(false)
    expect(evaluateTagTest(okapi, { tag: 'diet', op: '!=', value: 'carnivore' })).toBe(true)
    expect(evaluateTagTest(okapi, { tag: 'wild', op: '==', value: true })).toBe(true)
  })

  it('compares numbers, with strict and inclusive bounds', () => {
    expect(evaluateTagTest(okapi, { tag: 'massKg', op: '>', value: 250 })).toBe(false)
    expect(evaluateTagTest(okapi, { tag: 'massKg', op: '>=', value: 250 })).toBe(true)
    expect(evaluateTagTest(okapi, { tag: 'massKg', op: '<', value: 500 })).toBe(true)
    expect(evaluateTagTest(okapi, { tag: 'massKg', op: '<=', value: 249 })).toBe(false)
  })

  it('checks membership in list tags', () => {
    expect(evaluateTagTest(okapi, { tag: 'regions', op: 'includes', value: 'africa' })).toBe(true)
    expect(evaluateTagTest(okapi, { tag: 'regions', op: 'includes', value: 'asia' })).toBe(false)
    expect(evaluateTagTest(okapi, { tag: 'regions', op: 'excludes', value: 'asia' })).toBe(true)
    expect(evaluateTagTest(okapi, { tag: 'regions', op: 'excludes', value: 'africa' })).toBe(false)
  })

  it('never fits on a missing tag or a type mismatch', () => {
    expect(evaluateTagTest(okapi, { tag: 'wings', op: '==', value: 2 })).toBe(false)
    expect(evaluateTagTest(okapi, { tag: 'diet', op: '>', value: 3 })).toBe(false)
    expect(evaluateTagTest(okapi, { tag: 'legs', op: 'includes', value: '4' })).toBe(false)
    expect(evaluateTagTest(okapi, { tag: 'regions', op: '==', value: 'africa' })).toBe(false)
  })

  it('uses the derived letters tag', () => {
    expect(okapi.tags.letters).toBe(5)
    expect(evaluateTagTest(okapi, { tag: 'letters', op: '>=', value: 7 })).toBe(false)
  })
})

describe('answers', () => {
  it('counts letters only', () => {
    expect(countLetters('Hippopotamus')).toBe(12)
    expect(countLetters('Gila monster')).toBe(11)
    expect(countLetters('Taken (2002)')).toBe(5)
    expect(countLetters('Orang-utan')).toBe(9)
  })

  it('resolves names, aliases, case, spacing and simple plurals', () => {
    expect(resolveAnswer(ZOO, 'giraffe')?.id).toBe('giraffe')
    expect(resolveAnswer(ZOO, '  GIRAFFE ')?.id).toBe('giraffe')
    expect(resolveAnswer(ZOO, 'hippo')?.id).toBe('hippopotamus')
    expect(resolveAnswer(ZOO, 'Gnu')?.id).toBe('wildebeest')
    expect(resolveAnswer(ZOO, 'zebras')?.id).toBe('zebra')
    expect(resolveAnswer(ZOO, 'unicorn')).toBeNull()
    expect(resolveAnswer(ZOO, '   ')).toBeNull()
  })
})

describe('fillReceipt', () => {
  it('fills the answer name and tag values', () => {
    expect(fillReceipt('“{answer}” has only {letters} letters.', okapi)).toBe('“Okapi” has only 5 letters.')
    expect(fillReceipt('{answer} lives in {regions}.', okapi)).toBe('Okapi lives in africa.')
    expect(fillReceipt('Keeps {unknown} as is.', okapi)).toBe('Keeps {unknown} as is.')
  })

  it('formats big numbers and uses the missing-data receipt when there is one', () => {
    const city = makeAnswer({ id: 'c', name: 'Denver', tags: { population: 715522 } })
    expect(fillReceipt('{answer} has {population} people.', city)).toBe('Denver has 715,522 people.')
    const filter = { label: 'Era', text: '', sides: { pass: 'Died before 1900', fail: 'Died in 1900 or later' }, test: { tag: 'deathYear', op: '<' as const, value: 1900 }, receipt: '{answer} died in {deathYear}.', missingReceipt: '{answer} is still alive.' }
    expect(receiptFor(filter, okapi)).toBe('Okapi is still alive.')
    expect(receiptFor({ ...filter, missingReceipt: undefined }, okapi)).toBe('Okapi died in {deathYear}.')
  })
})

describe('matchTyped (autocorrect)', () => {
  it('matches exact names and aliases as exact', () => {
    expect(matchTyped(ZOO, 'Giraffe')).toEqual({ answer: ZOO[2], exact: true })
    expect(matchTyped(ZOO, 'hippo')?.exact).toBe(true)
  })

  it('corrects typos and swapped letters', () => {
    expect(matchTyped(ZOO, 'girafe')?.answer.id).toBe('giraffe')
    expect(matchTyped(ZOO, 'giarffe')?.answer.id).toBe('giraffe')
    expect(matchTyped(ZOO, 'elefant')?.answer.id).toBe('elephant')
    expect(matchTyped(ZOO, 'hipopotamus')).toMatchObject({ exact: false, answer: { id: 'hippopotamus' } })
  })

  it('completes the start of a single name', () => {
    expect(matchTyped(ZOO, 'eleph')?.answer.id).toBe('elephant')
    expect(matchTyped(ZOO, 'wilde')?.answer.id).toBe('wildebeest')
  })

  it('gives up on anything not close to the pool', () => {
    expect(matchTyped(ZOO, 'unicorn')).toBeNull()
    expect(matchTyped(ZOO, 'xq')).toBeNull()
    expect(matchTyped(ZOO, 'cat')).toBeNull()
  })

  it('breaks ties with the preference', () => {
    // "tigon" is 2 typos from both Tiger and Lion.
    expect(matchTyped(ZOO, 'tigon', (a) => a.id === 'tiger')?.answer.id).toBe('tiger')
    expect(matchTyped(ZOO, 'tigon', (a) => a.id === 'lion')?.answer.id).toBe('lion')
  })
})

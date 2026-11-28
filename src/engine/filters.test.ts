import { describe, expect, it } from 'vitest'
import { countLetters, makeAnswer, resolveAnswer, suggestAnswers } from './answers'
import { evaluateTagTest, fillReceipt } from './filters'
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

  it('suggests prefix matches, and nothing once the input is exact', () => {
    expect(suggestAnswers(ZOO, 'gi').map((a) => a.name)).toEqual(['Giraffe'])
    expect(suggestAnswers(ZOO, 'giraffe')).toEqual([])
    expect(suggestAnswers(ZOO, '')).toEqual([])
    expect(suggestAnswers(ZOO, 'hip').map((a) => a.name)).toEqual(['Hippopotamus'])
    expect(suggestAnswers(ZOO, 'gn').map((a) => a.name)).toEqual(['Wildebeest'])
    expect(suggestAnswers(ZOO, 'o', 1)).toHaveLength(1)
  })
})

describe('fillReceipt', () => {
  it('fills the answer name and tag values', () => {
    expect(fillReceipt('“{answer}” has only {letters} letters.', okapi)).toBe('“Okapi” has only 5 letters.')
    expect(fillReceipt('{answer} lives in {regions}.', okapi)).toBe('Okapi lives in africa.')
    expect(fillReceipt('Keeps {unknown} as is.', okapi)).toBe('Keeps {unknown} as is.')
  })
})

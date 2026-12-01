import { describe, expect, it } from 'vitest'
import { countLetters, looseKey, makeAnswer, matchTyped, resolveAnswer } from './answers'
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
    expect(matchTyped(ZOO, 'Giraffe')).toEqual({ answer: ZOO[2], exact: true, kind: 'exact' })
    expect(matchTyped(ZOO, 'hippo')?.exact).toBe(true)
  })

  it('ignores case however the name is written or typed', () => {
    const pool = [makeAnswer({ id: 'a', name: 'bullet ant', tags: {} }), makeAnswer({ id: 'b', name: 'iPhone', tags: {} }), makeAnswer({ id: 'c', name: 'Mojito', tags: {} })]
    for (const typed of ['Bullet Ant', 'BULLET ANT', 'bullet ant', 'bULLET aNT']) expect(matchTyped(pool, typed)?.answer.id, typed).toBe('a')
    for (const typed of ['iphone', 'IPHONE', 'Iphone']) expect(matchTyped(pool, typed)?.answer.id, typed).toBe('b')
    // Corrections too, whatever the case: a typo in a lowercase word, or a capital typed by a phone.
    for (const typed of ['mojto', 'Mojto', 'MOJTO', 'bulet ant', 'Bulet Ant', 'iphnoe']) expect(matchTyped(pool, typed)?.exact, typed).toBe(false)
    expect(matchTyped(pool, 'bulet ant')?.answer.id).toBe('a')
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

describe('matchTyped (spelling noise, Krillion-style)', () => {
  const a = (id: string, name: string, aliases: string[] = []) => makeAnswer({ id, name, aliases, tags: {} })
  // Most familiar first, as pools are.
  const FILMS = [
    a('godfather', 'The Godfather'),
    a('godfather2', 'The Godfather Part II'),
    a('schindler', "Schindler's List"),
    a('pacman', 'Pac-Man'),
    a('walle', 'WALL-E'),
    a('deadpool', 'Deadpool & Wolverine'),
    a('ff7', 'Final Fantasy VII'),
    a('oceans2001', "Ocean's Eleven"),
    a('oceans1960', "Ocean's 11"),
    a('zelda', 'The Legend of Zelda: Breath of the Wild'),
    a('bernard', 'St. Bernard'),
    a('orsted', 'Ørsted'),
    a('amelie', 'Amélie'),
    a('fireflies', 'Fireflies'),
    a('shepherd', 'Belgian Shepherd', ['Belgian Malinois', 'Malinois']),
    a('malinois', 'Belgian Malinois'),
    a('witcher', 'The Witcher 3: Wild Hunt'),
  ]
  const id = (typed: string) => matchTyped(FILMS, typed)?.answer.id

  it('reads past articles, spaces, hyphens, apostrophes and "&"', () => {
    expect(id('godfather')).toBe('godfather')
    expect(id('schindlers list')).toBe('schindler')
    expect(id('pacman')).toBe('pacman')
    expect(id('pac man')).toBe('pacman')
    expect(id('walle')).toBe('walle')
    expect(id('deadpool and wolverine')).toBe('deadpool')
    expect(id('witcher 3 wild hunt')).toBe('witcher')
    for (const t of ['godfather', 'pacman', 'deadpool and wolverine']) expect(matchTyped(FILMS, t)?.exact, t).toBe(true)
  })

  it('reads numbers as words, digits or Roman numerals', () => {
    expect(id('final fantasy 7')).toBe('ff7')
    expect(id('final fantasy seven')).toBe('ff7')
    expect(id('godfather part 2')).toBe('godfather2')
    expect(id('the godfather 2')).toBe('godfather2')
    // Both spellings exist as different films: the exact name wins.
    expect(id("ocean's eleven")).toBe('oceans2001')
    expect(id('oceans 11')).toBe('oceans1960')
  })

  it('reads plurals, abbreviations and letters without an accent', () => {
    expect(id('firefly')).toBe('fireflies')
    expect(id('saint bernard')).toBe('bernard')
    expect(id('st bernard')).toBe('bernard')
    expect(id('orsted')).toBe('orsted')
    expect(id('amelie')).toBe('amelie')
  })

  it('takes a subtitle on its own', () => {
    expect(id('breath of the wild')).toBe('zelda')
    expect(id('wild hunt')).toBe('witcher')
  })

  it("prefers an answer's own name to another answer's alias, even with a typo", () => {
    expect(id('belgian malinois')).toBe('malinois')
    expect(id('belgain malinois')).toBe('malinois')
    expect(id('malinois')).toBe('shepherd')
  })

  it('corrects typos within a few letters, and completes a name from its first half', () => {
    expect(matchTyped(FILMS, 'shindlers lsit')).toMatchObject({ exact: false, kind: 'typo', answer: { id: 'schindler' } })
    expect(matchTyped(FILMS, 'belgian shep')).toMatchObject({ exact: false, kind: 'prefix', answer: { id: 'shepherd' } })
    expect(id('godfathre')).toBe('godfather')
    expect(id('the godfather part')).toBe('godfather')
  })

  it('settles answers that fold alike by how the name is written', () => {
    const pool = [a('alien', 'Alien'), a('aliens', 'Aliens'), a('dune', 'Dune'), a('dune2', 'Dune: Part Two'), a('mw2009', 'Call of Duty: Modern Warfare 2'), a('mw2022', 'Call of Duty: Modern Warfare II'), a('lady', 'Lady and the Tramp'), a('fnaf', "Five Nights at Freddy's"), a('sims', 'The Sims 4')]
    const pick = (typed: string) => matchTyped(pool, typed)?.answer.id
    expect(pick('aleins')).toBe('aliens')
    expect(pick('alein')).toBe('alien')
    expect(pick('dun: part two')).toBe('dune2')
    expect(pick('cal of duty modern warfare ii')).toBe('mw2022')
    expect(pick('cal of duty modern warfare 2')).toBe('mw2009')
    expect(pick('ladyx and the tramp')).toBe('lady')
    expect(pick('fiev nights at freddys')).toBe('fnaf') // a typo inside a number word
    expect(pick('thesims 4')).toBe('sims') // "the" run into the next word
  })

  it('never stretches too far', () => {
    expect(matchTyped(FILMS, 'bel')).toBeNull() // too short to complete
    expect(matchTyped(FILMS, 'the gofdathre prat')).toBeNull()
    expect(matchTyped(FILMS, 'wild')).toBeNull() // under half of any name
  })
})

describe('looseKey', () => {
  it('folds spelling noise the same way on both sides', () => {
    expect(looseKey('The Legend of Zelda: Breath of the Wild')).toBe('legendofzeldabreathofthewild')
    expect(looseKey('Pac-Man')).toBe(looseKey('pacman'))
    expect(looseKey('Rocky II')).toBe(looseKey('rocky 2'))
    expect(looseKey('Straße')).toBe('strasse')
    expect(looseKey('The')).toBe('the') // a lone article stays
  })
})

import { describe, expect, it } from 'vitest'
import { countLetters, countWords, makeAnswer, matchTyped, normalize } from './answers'
import type { Answer } from './types'

// Autocorrect must hold for any text a future list can contain, not just today's: every script,
// symbols and emoji, decomposed accents (macOS and iOS type "é" as e + ´), odd casing rules.

const a = (id: string, name: string, aliases: string[] = []) => makeAnswer({ id, name, aliases, tags: {} })

const WORLD: Answer[] = [
  a('moussaka', 'Μουσακάς', ['Moussaka']),
  a('borscht', 'Борщ', ['Borscht']),
  a('sushi', '寿司', ['Sushi']),
  a('kimchi', '김치', ['Kimchi']),
  a('falafel', 'فلافل', ['Falafel']),
  a('shakshuka', 'שקשוקה'),
  a('gaga', 'がが'),
  a('kaka', 'かか'),
  a('hindi', 'ह\u093fन\u094dद\u0940'),
  a('tomyum', 'ต\u0e49มยำ'),
  a('istanbul', 'İstanbul'),
  a('strasse', 'Straße'),
  a('orsted', 'Ørsted'),
  a('lodz', 'Łódź'),
  a('amelie', 'Amélie'),
  a('dollar', '$'),
  a('divide', '÷'),
  a('ampersand', '&'),
  a('tree', '🎄'),
  a('party', '🎄🎅 Party'),
  a('emoji', '🎄🎅🦌'),
  a('fullwidth', 'ＡＢＣ Ｄｅｆ'),
  a('roman', 'Ⅻ Monkeys'),
  a('finance', 'Ofﬁce Space'),
  a('odysseus', 'ΟΔΥΣΣΕΥΣ'),
]
const id = (typed: string) => matchTyped(WORLD, typed)?.answer.id

describe('autocorrect for any text', () => {
  it('reaches every answer by its own name, in any case and either Unicode form', () => {
    for (const ans of WORLD) {
      for (const typed of [ans.name, ans.name.toLowerCase(), ans.name.toUpperCase(), ans.name.normalize('NFD'), ans.name.normalize('NFC'), ` ${ans.name} `]) {
        expect(matchTyped(WORLD, typed), `${ans.id}: "${typed}"`).toMatchObject({ exact: true, answer: { id: ans.id } })
      }
    }
  })

  it('reads every script without merging different words', () => {
    expect(id('μουσακασ')).toBe('moussaka') // final sigma typed as σ
    expect(id('μουσακάς')).toBe('moussaka')
    expect(id('οδυσσευς')).toBe('odysseus') // capitals with a final Σ
    expect(id('борщ')).toBe('borscht')
    expect(id('Moussaka')).toBe('moussaka')
    expect(id('がが')).toBe('gaga') // ゛ is part of the letter: が isn't か
    expect(id('かか')).toBe('kaka')
    expect(id('istanbul')).toBe('istanbul') // Turkish İ
    expect(id('strasse')).toBe('strasse')
    expect(id('STRASSE')).toBe('strasse')
    expect(id('lodz')).toBe('lodz')
    expect(id('Ame\u0301lie')).toBe('amelie') // decomposed accent
    expect(id('abc def')).toBe('fullwidth')
    expect(id('xii monkeys')).toBe('roman')
    expect(id('12 monkeys')).toBe('roman')
    expect(id('office space')).toBe('finance') // the ﬁ ligature
  })

  it('corrects typos in other scripts and counts an emoji as one character', () => {
    expect(matchTyped(WORLD, 'Борш')).toMatchObject({ exact: false, answer: { id: 'borscht' } })
    expect(matchTyped(WORLD, 'μουσακες')).toMatchObject({ exact: false, answer: { id: 'moussaka' } })
    // An emoji is one character: one wrong is one typo (allowed), two wrong is too far for three.
    expect(matchTyped(WORLD, '🎄🎁🦌')).toMatchObject({ exact: false, answer: { id: 'emoji' } })
    expect(matchTyped(WORLD, '🎁🎁🦌')).toBeNull()
    // Emoji around words are decoration.
    expect(id('🎄🎁 party')).toBe('party')
  })

  it('types symbol-only names, and never matches empty input', () => {
    expect(id('$')).toBe('dollar')
    expect(id('÷')).toBe('divide')
    expect(id('&')).toBe('ampersand')
    expect(id('🎄')).toBe('tree')
    for (const blank of ['', '   ', '\n\t', '\u200b']) expect(matchTyped(WORLD, blank), JSON.stringify(blank)).toBeNull()
  })

  it('counts letters and words in any script', () => {
    expect([countLetters('Łódź'), countLetters('寿司'), countLetters('Ørsted'), countLetters('Taken (2002)'), countLetters('$')]).toEqual([4, 2, 6, 5, 0])
    expect([countWords('Bande à part'), countWords('Đà Lạt'), countWords('김치 찌개'), countWords('🎄 Party')]).toEqual([3, 2, 2, 1])
  })

  it('normalizes the same text the same way however it is encoded', () => {
    expect(normalize('Ame\u0301lie')).toBe(normalize('Amélie'))
    expect(normalize('ＡＢＣ')).toBe('abc')
    expect(normalize('İSTANBUL')).toBe('istanbul')
  })
})

describe('autocorrect never breaks on strange input', () => {
  // Seeded, so a failure always reproduces.
  let seed = 12345
  const rand = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 2 ** 32)
  const PIECES = ['a', 'Z', 'é', 'e\u0301', 'ß', 'ø', 'İ', 'ς', 'Σ', 'ж', 'ω', '寿', '김', 'ف', 'ש', '\u093f', 'が', 'か\u3099', '🎄', '👍🏽', '\u200d', '\u200b', '\ud83c', '\udf84', ' ', '  ', '-', "'", '’', '&', ':', '(', ')', '0', '7', 'XII', 'the ', 'and', 's', '.', '$', '÷', '\t', 'ﬁ', 'Ａ']
  const randomText = (max: number) => Array.from({ length: 1 + Math.floor(rand() * max) }, () => PIECES[Math.floor(rand() * PIECES.length)]).join('')

  it('never throws, and only ever returns an answer from the pool', () => {
    const pool = Array.from({ length: 300 }, (_, i) => a(`r${i}`, randomText(12), rand() < 0.3 ? [randomText(8)] : []))
    const ids = new Set(pool.map((x) => x.id))
    for (let i = 0; i < 3000; i++) {
      const typed = randomText(16)
      const m = matchTyped(pool, typed)
      if (m) expect(ids.has(m.answer.id)).toBe(true)
      expect(matchTyped(pool, typed)?.answer.id).toBe(m?.answer.id) // deterministic
    }
    expect(() => matchTyped(pool, 'x'.repeat(100_000))).not.toThrow()
  })

  it('reaches every random name typed exactly, unless another name reads the same', () => {
    const pool = Array.from({ length: 400 }, (_, i) => a(`r${i}`, randomText(10)))
    const firstWith = new Map<string, string>()
    for (const x of pool) if (!firstWith.has(normalize(x.name))) firstWith.set(normalize(x.name), x.id)
    for (const x of pool) {
      if (!normalize(x.name)) continue // nothing typeable at all (only invisible characters)
      expect(matchTyped(pool, x.name)?.answer.id, JSON.stringify(x.name)).toBe(firstWith.get(normalize(x.name)))
    }
  })
})

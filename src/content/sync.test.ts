import { describe, expect, it } from 'vitest'
import { BALANCE, DIFFICULTY, NEGATION, countLetters, countWords, normalize, sideWording } from '../engine'
import * as scripts from '../../scripts/puzzles/common.mjs'
import * as util from '../../scripts/util.mjs'
import { POOL_IDS, loadPool } from './index'

// The pool builder names, dedupes and joins answers with util.normalize, and the puzzle scripts
// derive the letters and words tags with util's counts. If they drifted from the engine, two names
// the build kept apart could read as one in the game (one of them untypeable), and puzzle:try would
// disagree with the game about who passes a letters or words filter.
describe('scripts compare and count names exactly as the engine does', () => {
  const TRICKY = ['The Office (2001)', 'Łódź', 'Ørsted', 'Straße', 'İstanbul', 'Ame\u0301lie', 'Amélie', 'Bande à part', 'Μουσακάς', 'ΟΔΥΣΣΕΥΣ', 'Борщ', '寿司', '김치 찌개', 'がが', 'か\u3099', 'ह\u093fन\u094dद\u0940', 'ต\u0e49มยำ', 'فلافل', 'שקשוקה', '$', '÷', '&', '🎄', '🎄🎅 Party', '\u200b', ' ', '', 'ＡＢＣ', 'Ⅻ Monkeys', 'Ofﬁce', "Schindler's List", 'Pac-Man', 'Kingdom Hearts χ (2015)', 'Ma chérie 〜愛しい君へ〜', '\ud83c lone', 'a\u200db']

  it('on tricky text in every script', () => {
    for (const t of TRICKY) {
      expect(util.normalize(t), JSON.stringify(t)).toBe(normalize(t))
      expect(util.countLetters(t), JSON.stringify(t)).toBe(countLetters(t))
      expect(util.countWords(t), JSON.stringify(t)).toBe(countWords(t))
    }
  })

  it.each(POOL_IDS)('on every name in the %s list', async (id) => {
    for (const a of await loadPool(id)) {
      if (util.normalize(a.name) !== normalize(a.name)) expect(util.normalize(a.name), a.name).toBe(normalize(a.name))
      if (util.countLetters(a.name) !== a.tags.letters) expect(util.countLetters(a.name), a.name).toBe(a.tags.letters)
      if (util.countWords(a.name) !== a.tags.words) expect(util.countWords(a.name), a.name).toBe(a.tags.words)
    }
  }, 60_000)
})

// The puzzle scripts (puzzle:try, the admin preview) mirror the engine's targets in plain JS so they
// run without a build. This keeps the two copies identical.
describe('puzzle scripts mirror the engine audit', () => {
  it('has the same difficulty targets', () => {
    for (const [level, d] of Object.entries(DIFFICULTY)) {
      expect(scripts.DIFFICULTY[level], level).toEqual({ min: d.struckGold.min, max: d.struckGold.max, firstKeeps: d.minStillInAfterFirst, atClaim: d.maxStillInAtClaim })
    }
  })

  it('has the same balance rule and side wording check', () => {
    expect(scripts.BALANCE).toEqual(BALANCE)
    expect(String(scripts.NEGATION)).toBe(String(NEGATION))
    const sides = [
      { pass: 'Born in Europe', fail: 'Not born in Europe' },
      { pass: 'A gas', fail: 'A solid or liquid' },
      { pass: 'One word', fail: 'Two words or more, including a subtitle or a number' },
      { pass: 'In Europe', fail: 'Outside Europe' },
      { pass: 'A Stan Lee co-creation', fail: "Another creator's hero" },
      { pass: 'From Japan', fail: 'From Korea, China or India' },
      { pass: 'Pizza, chicken, subs…', fail: 'A burger chain' },
      { pass: 'Before 2000', fail: '2000 or later' },
    ]
    for (const s of sides) expect(scripts.sideWording(s)).toEqual(sideWording(s))
  })
})

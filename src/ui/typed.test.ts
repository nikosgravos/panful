import { describe, expect, it } from 'vitest'
import { PUZZLES, loadPuzzle } from '../content'
import { answerNoun, notInPool, readTyped } from './typed'

describe('answerNoun', () => {
  it('reads what the prompt asks for', () => {
    expect(answerNoun('Name a TV show')).toEqual({ a: 'a TV show', bare: 'TV show' })
    expect(answerNoun('Name an animal')).toEqual({ a: 'an animal', bare: 'animal' })
    expect(answerNoun('Name a war')).toEqual({ a: 'a war', bare: 'war' })
  })
})

describe('typing the hint instead of an answer', async () => {
  const tv = PUZZLES.find((p) => p.poolId === 'tv')!
  const ctx = await loadPuzzle(tv)

  it('explains the hint when a number or a hint word is typed', () => {
    for (const typed of ['4', 'animated', 'live action', 'Live action']) {
      expect(readTyped(ctx, typed).kind, typed).toBe('unknown')
      expect(notInPool(ctx, typed, 0), typed).toMatch(/The hint isn't a question/)
    }
  })

  it('says plainly when a real-looking answer is missing', () => {
    expect(notInPool(ctx, 'Zzyzx Rd Show', 0)).toBe("“Zzyzx Rd Show” isn't a TV show in today's pool. Try another.")
  })
})

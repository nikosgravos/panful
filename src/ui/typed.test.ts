import { describe, expect, it } from 'vitest'
import { panAnswer, startGame } from '../engine'
import { zooContext } from '../engine/testFixture'
import { answerNoun, readTyped } from './typed'

describe('answerNoun', () => {
  it('reads what the prompt asks for', () => {
    expect(answerNoun('Name a TV show')).toEqual({ a: 'a TV show', bare: 'TV show' })
    expect(answerNoun('Name an animal')).toEqual({ a: 'an animal', bare: 'animal' })
    expect(answerNoun('Name a war')).toEqual({ a: 'a war', bare: 'war' })
  })
})

describe('readTyped', () => {
  const ctx = zooContext()

  it('takes names, aliases and typos', () => {
    expect(readTyped(ctx, '')).toEqual({ kind: 'empty' })
    expect(readTyped(ctx, 'zzzzqx')).toEqual({ kind: 'unknown' })
    expect(readTyped(ctx, 'giraffe')).toMatchObject({ kind: 'match', corrected: false, answer: { id: 'giraffe' } })
    expect(readTyped(ctx, 'hippo')).toMatchObject({ kind: 'match', corrected: true, answer: { id: 'hippopotamus' } })
    expect(readTyped(ctx, 'girafe')).toMatchObject({ kind: 'match', corrected: true, answer: { id: 'giraffe' } })
  })

  it('still reads an answer already panned (the game then says so)', () => {
    const game = panAnswer(startGame(ctx), ctx, 'lion')
    expect(readTyped(ctx, 'lion', game)).toMatchObject({ kind: 'match', answer: { id: 'lion' } })
  })
})

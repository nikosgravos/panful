import { describe, expect, it } from 'vitest'
import type { GameEvent } from '../engine'
import { aroundFor, cuesFor, moodFor, type Moment, type Screen } from './cues'
import { campfire, crickets, midiHz, pluck, rain, river, seamless } from './dsp'
import { BANJO, Composer, GUITAR, type Mood } from './music'
import { mulberry } from './rand'
import { DEFAULT_SOUND, loudness, readSettings } from './settings'
import { gust } from './weather'

const at = (screen: Screen, log: GameEvent[] = [], more: Partial<Moment['game']> = {}): Moment => ({ screen, game: { puzzleId: 'p', log, status: 'panning', end: null, ...more } })
const reveal = (filterIndex: number, survived: boolean, pace = 1): GameEvent => ({ type: 'reveal', filterIndex, answerId: 'a', survived, pace, gold: survived ? 100 : 0 })
const names = (a: Moment, b: Moment, tier: Parameters<typeof cuesFor>[2] = null) => cuesFor(a, b, tier).map((c) => c.cue)

describe('cues', () => {
  it('drops the answer in, shakes, then tells pass from miss', () => {
    expect(cuesFor(at('pan'), at('shake', [reveal(0, true, 0.5)]), null)).toEqual([{ cue: 'drop' }, { cue: 'shake' }, { cue: 'pass', n: 1, pay: 0.5 }])
    expect(names(at('shake', [reveal(0, true)]), at('shake', [reveal(0, true), reveal(1, false)]))).toEqual(['shake', 'miss'])
    const swap: GameEvent = { type: 'repan', from: 'a', to: 'b', afterReveal: 1, gold: 0 }
    expect(names(at('shake', [reveal(0, true)]), at('shake', [reveal(0, true), swap, reveal(1, true)]))).toEqual(['drop', 'shake', 'pass'])
  })

  it('tells a rescue from a bust from leaving', () => {
    const miss = [reveal(0, false)]
    const salvage = (to: string | null, ok: boolean): GameEvent => ({ type: 'salvage', filterIndex: 0, from: 'a', to, ok, pace: 1, gold: 0 })
    expect(names(at('shake', miss), at('shake', [...miss, salvage('b', true)]))).toEqual(['rescue'])
    expect(names(at('shake', miss), at('shake', [...miss, salvage('b', false)]))).toEqual(['bust'])
    expect(names(at('shake', miss), at('shake', [...miss, salvage(null, false)]))).toEqual(['leave'])
  })

  it('covers the Claim Jumper and the result', () => {
    expect(names(at('shake'), at('claim'))).toEqual(['jumper'])
    const claim = (jumped: boolean): GameEvent => ({ type: 'claim', from: 'a', answerId: 'a', target: 'b', jumped, gold: 0 })
    expect(names(at('claim'), at('claim', [claim(true)]))).toEqual(['jumped'])
    expect(names(at('claim'), at('claim', [claim(false)]))).toEqual(['dodged'])
    expect(names(at('claim'), at('claim', [{ type: 'walk', answerId: 'a', target: 'b', gold: 0 }]))).toEqual(['walk'])
    expect(cuesFor(at('claim'), at('result'), 'diamond')).toEqual([{ cue: 'tier', tier: 'diamond' }])
  })

  it('says nothing when nothing happened, or when another pan is opened', () => {
    expect(names(at('shake', [reveal(0, true)]), at('shake', [reveal(0, true)]))).toEqual([])
    expect(names(at('result', [reveal(0, true)]), at('title', [], { puzzleId: 'q' }))).toEqual(['camp'])
  })

  it('sets the mood and the weather', () => {
    expect(moodFor(at('title'), null)).toBe('camp')
    expect(moodFor(at('claim'), null)).toBe('jumper')
    expect(moodFor(at('claim', [], { status: 'done', end: 'held' }), 'golden')).toBe('gold')
    expect(moodFor(at('result'), 'fool')).toBe('dusk')
    expect(aroundFor(at('result'), 'fool')).toEqual({ place: 'river', rain: true, tense: false })
    expect(aroundFor(at('claim'), null).tense).toBe(true)
    expect(aroundFor(at('archive'), null).place).toBe('mine')
  })
})

describe('music', () => {
  // G major, plus the Claim Jumper's D sharp and C sharp neighbours (B7).
  const KEY = new Set([7, 9, 11, 0, 2, 4, 6])
  it.each(['camp', 'work', 'jumper', 'gold', 'dusk'] as Mood[])('%s stays in key, in the bar and in range', (mood) => {
    const c = new Composer(mulberry(7))
    let sounded = 0
    for (let b = 0; b < 200; b++) {
      for (const n of c.next(mood, b % 6)) {
        sounded++
        expect(n.at).toBeGreaterThanOrEqual(0)
        expect(n.at).toBeLessThan(8.1)
        expect(n.len).toBeGreaterThan(0)
        expect(n.vel).toBeGreaterThan(0)
        expect(n.vel).toBeLessThanOrEqual(1)
        expect(n.midi).toBeGreaterThanOrEqual(28)
        expect(n.midi).toBeLessThanOrEqual(86)
        if (n.inst !== 'stomp') expect(KEY.has(n.midi % 12) || (mood === 'jumper' && n.midi % 12 === 3), `${n.inst} ${n.midi}`).toBe(true)
      }
    }
    expect(sounded).toBeGreaterThan(300)
  })

  it('leaves room: the title and the panning rest now and then', () => {
    const c = new Composer(mulberry(3))
    let quiet = 0
    for (let b = 0; b < 400; b++) if (!c.next('work').some((n) => n.inst === 'guitar')) quiet++
    expect(quiet).toBeGreaterThan(40)
    expect(quiet).toBeLessThan(240)
  })

  it('never plays the same eight bars twice running', () => {
    const c = new Composer(mulberry(11))
    const cycle = () => JSON.stringify(Array.from({ length: 8 }, () => c.next('camp')))
    expect(cycle()).not.toBe(cycle())
  })
})

describe('instruments', () => {
  /** Pitch by autocorrelation, to a fraction of a sample. */
  function pitch(x: Float32Array, sr: number, guess: number): number {
    const from = Math.floor(sr * 0.1), n = Math.floor(sr * 0.25), lag = sr / guess
    const score = (k: number) => {
      let s = 0
      for (let i = from; i < from + n; i++) s += x[i] * x[i + k]
      return s
    }
    let best = Math.round(lag)
    for (let k = Math.floor(lag * 0.94); k <= lag * 1.06; k++) if (score(k) > score(best)) best = k
    const [a, b, c] = [score(best - 1), score(best), score(best + 1)]
    return sr / (best + (a - c) / (2 * (a - 2 * b + c)))
  }
  it.each([40, 43, 50, 55, 59, 62, 67, 71, 79, 83])('plucked note %i is in tune', (midi) => {
    const sr = 48000, hz = midiHz(midi)
    const cents = 1200 * Math.log2(pitch(pluck(sr, hz, midi < 70 ? GUITAR : BANJO, mulberry(midi)), sr, hz) / hz)
    expect(Math.abs(cents)).toBeLessThan(9)
  })

  it('plucks start from silence, peak at 1 and die away', () => {
    const x = pluck(48000, 196, GUITAR, mulberry(1))
    expect(x[0]).toBe(0)
    expect(x.reduce((m, v) => Math.max(m, Math.abs(v)), 0)).toBeCloseTo(1, 1)
    expect(Math.abs(x[x.length - 1])).toBeLessThan(0.01)
  })
})

describe('nature', () => {
  const sr = 12000
  const beds: [string, Float32Array[]][] = [['river', river(sr, 4, mulberry(1))], ['fire', [campfire(sr, 4, mulberry(2))]], ['rain', rain(sr, 3, mulberry(3))], ['crickets', crickets(sr, 6, mulberry(4))]]
  it.each(beds)('%s is finite, unclipped and loops without a jump', (_, chs) => {
    for (const c of chs) {
      let peak = 0, step = 0
      for (let i = 0; i < c.length; i++) {
        expect(Number.isFinite(c[i])).toBe(true)
        peak = Math.max(peak, Math.abs(c[i]))
        if (i) step = Math.max(step, Math.abs(c[i] - c[i - 1]))
      }
      expect(peak).toBeGreaterThan(0.1)
      expect(peak).toBeLessThanOrEqual(0.81)
      expect(Math.abs(c[0] - c[c.length - 1])).toBeLessThanOrEqual(step)
    }
  })
  it('seamless loops join up', () => {
    const x = Float32Array.from({ length: 1000 }, (_, i) => Math.sin(i / 37))
    const y = seamless(x, 100)
    expect(y.length).toBe(900)
    expect(Math.abs(y[0] - x[900])).toBeLessThan(1e-6)
  })
  it('the wind is mostly a breeze, with real gusts', () => {
    const w = Array.from({ length: 4000 }, (_, i) => gust(i * 0.25))
    expect(Math.min(...w)).toBeGreaterThanOrEqual(0)
    expect(Math.max(...w)).toBeLessThanOrEqual(1)
    expect(Math.max(...w)).toBeGreaterThan(0.6)
    expect(w.reduce((a, b) => a + b) / w.length).toBeLessThan(0.5)
  })
})

describe('settings', () => {
  it('falls back for missing or odd values', () => {
    expect(readSettings(null)).toEqual(DEFAULT_SOUND)
    expect(readSettings('not json')).toEqual(DEFAULT_SOUND)
    expect(readSettings('null')).toEqual(DEFAULT_SOUND)
    expect(readSettings('{"on":false,"music":0,"nature":9,"sfx":"loud"}')).toEqual({ ...DEFAULT_SOUND, on: false, music: 0 })
  })
  it('zero is silent', () => {
    expect(loudness(0)).toBe(0)
    expect(loudness(0.8)).toBeGreaterThan(loudness(0.4))
  })
})

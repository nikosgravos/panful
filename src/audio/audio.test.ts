import { describe, expect, it } from 'vitest'
import type { Pan } from '../engine'
import { aroundFor, cuesFor, moodFor, type Moment, type Screen } from './cues'
import { campfire, midiHz, pluck, rain, river, seamless } from './dsp'
import { BASS, Player, TUNES, readBar, type Mood } from './music'
import { windLevel } from './nature'
import { mulberry } from './rand'
import { DEFAULT_SOUND, loudness, readSettings } from './settings'
import { gust } from './weather'

const at = (screen: Screen, pans: Pan[] = [], more: Partial<Moment['game']> = {}): Moment => ({ screen, game: { puzzleId: 'p', pans, status: 'panning', end: null, ...more } })
const pan = (passed: number, answerId = `a${passed}`): Pan => ({ answerId, passed })
const names = (a: Moment, b: Moment, tier: Parameters<typeof cuesFor>[2] = null) => cuesFor(a, b, tier).map((c) => c.cue)

describe('cues', () => {
  it('drops each answer in, shakes, and washes it down the sieves', () => {
    expect(cuesFor(at('play'), at('play', [pan(2)]), null)).toEqual([{ cue: 'drop' }, { cue: 'shake' }, { cue: 'wash', passed: 2, caught: true }])
    expect(cuesFor(at('play', [pan(2)]), at('play', [pan(2), pan(0)]), null).at(-1)).toEqual({ cue: 'wash', passed: 0, caught: true })
  })

  it('strikes the vein, and ends dry', () => {
    expect(cuesFor(at('play', [pan(1)]), at('play', [pan(1), pan(5)], { status: 'done', end: 'struck' }), null).slice(2)).toEqual([{ cue: 'wash', passed: 5, caught: false }, { cue: 'strike' }])
    const five = [1, 2, 3, 2, 4].map((n, i) => pan(n, `x${i}`))
    expect(cuesFor(at('play', five), at('play', [...five, pan(3)], { status: 'done', end: 'dry' }), null).at(-1)).toEqual({ cue: 'dry', after: 3 })
  })

  it('moves between screens', () => {
    expect(names(at('title'), at('play'))).toEqual(['start'])
    expect(names(at('title'), at('archive'))).toEqual(['page'])
    expect(cuesFor(at('play'), at('result'), 'diamond')).toEqual([{ cue: 'tier', tier: 'diamond' }])
  })

  it('says nothing when nothing happened, or when another pan is opened', () => {
    expect(names(at('play', [pan(1)]), at('play', [pan(1)]))).toEqual([])
    expect(names(at('result', [pan(1)]), at('title', [], { puzzleId: 'q' }))).toEqual(['camp'])
  })

  it('sets the mood and the weather', () => {
    expect(moodFor(at('title'), null)).toBe('camp')
    expect(moodFor(at('play'), null)).toBe('work')
    expect(moodFor(at('play', [1, 2, 3, 4, 0].map((n, i) => pan(n, `x${i}`))), null)).toBe('tense')
    expect(moodFor(at('play', [pan(5)], { status: 'done', end: 'struck' }), null)).toBe('gold')
    expect(moodFor(at('result'), 'fool')).toBe('dusk')
    expect(aroundFor(at('result'), 'fool')).toEqual({ place: 'river', rain: true, tense: false })
    expect(aroundFor(at('play', [1, 2, 3, 4, 0].map((n, i) => pan(n, `x${i}`))), null).tense).toBe(true)
    expect(aroundFor(at('archive'), null).place).toBe('mine')
  })
})

describe('music', () => {
  const MOODS: Mood[] = ['camp', 'work', 'tense', 'gold', 'dusk']
  const pc = (m: number) => ((m % 12) + 12) % 12

  it('writes whole bars', () => {
    for (const t of Object.values(TUNES)) {
      expect(t.melody.length).toBe(t.chords.length)
      for (const bar of t.melody) expect(bar.split(' ').reduce((n, w) => n + Number(w.split(':')[1]), 0), bar).toBe(8)
    }
  })

  it('every melody sits on its chords: long notes are chord notes or a soft ninth, and nothing rubs a semitone', () => {
    for (const [name, t] of Object.entries(TUNES)) {
      t.chords.forEach((c, b) => {
        const chord = new Set([...c.arp, ...c.pad, c.bass].map(pc))
        for (const [, len, midi] of readBar(t.melody[b])) {
          if (len >= 4) expect(chord.has(pc(midi)) || chord.has(pc(midi - 2)), `${name} bar ${b + 1}: ${midi}`).toBe(true)
          if (len >= 3) for (const x of chord) expect([1, 11], `${name} bar ${b + 1}: ${midi} against ${x}`).not.toContain(pc(midi - x))
        }
      })
    }
  })

  it.each(MOODS)('%s: the whole band only ever plays chord notes', (mood) => {
    const p = new Player(mulberry(2))
    for (let b = 0; b < 120; b++) {
      for (const n of p.next(mood, b % 6)) {
        expect(n.at).toBeGreaterThanOrEqual(0)
        expect(n.at + n.len).toBeLessThanOrEqual(9)
        expect(n.vel).toBeGreaterThan(0)
        expect(n.vel).toBeLessThanOrEqual(1)
        if (['keys', 'bass', 'strings', 'kalimba'].includes(n.inst)) expect([...p.chord.arp, ...p.chord.pad, p.chord.bass].map(pc), n.inst).toContain(pc(n.midi))
      }
    }
  })

  it('nothing is improvised: chance only leaves written notes out', () => {
    const bars = (rnd: () => number) => {
      const p = new Player(rnd)
      return Array.from({ length: 60 }, () => p.next('camp').map((n) => `${n.at} ${n.midi} ${n.inst}`))
    }
    // With every chance taken, the whole written part plays.
    const written = bars(() => 0)
    for (const seed of [1, 99]) {
      const played = bars(mulberry(seed))
      played.forEach((bar, i) => expect(written[i]).toEqual(expect.arrayContaining(bar)))
      expect(played.flat().length).toBeLessThan(written.flat().length)
    }
  })

  it('rests: some bars have only the strings and the drone', () => {
    const p = new Player(mulberry(1))
    expect(Array.from({ length: 44 }, () => p.next('camp')).some((b) => b.every((n) => n.inst === 'strings' || n.inst === 'drone'))).toBe(true)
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
  // The upright bass, the one plucked string left (its roots, played an octave up).
  it.each([40, 43, 45, 47, 48, 50])('plucked note %i is in tune', (midi) => {
    const sr = 48000, hz = midiHz(midi)
    const cents = 1200 * Math.log2(pitch(pluck(sr, hz, BASS, mulberry(midi)), sr, hz) / hz)
    expect(Math.abs(cents)).toBeLessThan(9)
  })

  it('plucks start from silence, peak at 1 and die away', () => {
    const x = pluck(48000, 98, BASS, mulberry(1))
    expect(Math.abs(x[0])).toBe(0)
    expect(x.reduce((m, v) => Math.max(m, Math.abs(v)), 0)).toBeCloseTo(1, 1)
    expect(Math.abs(x[x.length - 1])).toBeLessThan(0.01)
  })
})

describe('nature', () => {
  const sr = 12000
  const beds: [string, Float32Array[]][] = [['river', river(sr, 4, mulberry(1))], ['fire', [campfire(sr, 4, mulberry(2))]], ['rain', rain(sr, 3, mulberry(3))]]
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
  it.each(beds.filter(([name]) => name !== 'rain'))('%s is mostly silence between sounds, never a constant hiss', (_, chs) => {
    const c = chs[0], win = Math.floor(sr * 0.05)
    let quiet = 0, all = 0
    for (let i = 0; i + win <= c.length; i += win, all++) {
      let s = 0
      for (let j = i; j < i + win; j++) s += c[j] * c[j]
      if (Math.sqrt(s / win) < 0.005) quiet++
    }
    expect(quiet / all).toBeGreaterThan(0.3)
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
  it('the wind is heard only in its gusts, not as a constant hiss', () => {
    const heard = Array.from({ length: 4000 }, (_, i) => windLevel(gust(i * 0.25)) > 0)
    const share = heard.filter(Boolean).length / heard.length
    expect(share).toBeGreaterThan(0.05)
    expect(share).toBeLessThan(0.4)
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

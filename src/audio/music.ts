// The music: a slow, sparse folk tune that never repeats exactly. Finger-picked guitar, a little
// banjo, a fiddle drone and a harmonica, improvised bar by bar over simple chords in G, with long
// rests where only the river is left. The game sets the mood; a change lands on the next bar.
import { midiHz, type PluckStyle } from './dsp'
import type { Mixer } from './mixer'
import { between, pick, type Rnd } from './rand'

/** camp: the title. work: panning. jumper: the Claim Jumper. gold: a good result. dusk: a pan that ended badly. */
export type Mood = 'camp' | 'work' | 'jumper' | 'gold' | 'dusk'
export type Instrument = 'guitar' | 'banjo' | 'bass' | 'drone' | 'harmonica' | 'stomp'

export interface Note {
  /** In eighth notes from the start of the bar (0–8). */
  at: number
  /** In eighth notes. */
  len: number
  midi: number
  vel: number
  inst: Instrument
}

/** Seconds per eighth note: 64 beats a minute. */
export const EIGHTH = 60 / 64 / 2
export const BAR = EIGHTH * 8
const CYCLE = 8

interface Chord { bass: number; alt: number; tones: readonly [number, number, number, number] }
const G: Chord = { bass: 43, alt: 50, tones: [55, 59, 62, 67] }
const C: Chord = { bass: 48, alt: 43, tones: [55, 60, 64, 67] }
const D: Chord = { bass: 50, alt: 45, tones: [57, 62, 66, 69] }
const Em: Chord = { bass: 40, alt: 47, tones: [55, 59, 64, 67] }
const Am: Chord = { bass: 45, alt: 52, tones: [57, 60, 64, 69] }
const GB: Chord = { bass: 47, alt: 43, tones: [55, 59, 62, 67] }
const B7: Chord = { bass: 47, alt: 42, tones: [57, 59, 63, 66] }

const PROGRESSIONS: Record<Mood, readonly (readonly Chord[])[]> = {
  camp: [[G, G, C, G, Em, C, D, G], [G, C, G, D, Em, C, G, G]],
  work: [[G, G, C, C, Em, Em, D, G], [Em, C, G, D, Em, C, GB, C]],
  jumper: [[Em, Em, Am, Em, C, Am, B7, B7], [Em, Am, Em, B7, C, Am, B7, Em]],
  gold: [[G, D, Em, C, G, C, D, G], [C, G, Am, G, C, G, D, G]],
  dusk: [[Em, C, Am, Em, C, G, Am, Em]],
}

// Picking patterns over the bar's eight eighths: B bass, b the other bass, 0–3 a chord tone, . rest.
const PICKING: Record<Mood, readonly string[]> = {
  camp: ['B.1.3.2.', 'B.21b.32', 'B..2.1.3'],
  work: ['B...2...', 'B..1..3.', 'B.2...1.'],
  jumper: ['B.......', 'B...b...', 'B.....1.'],
  gold: ['B123b212', 'B.21b.32', 'B132b123'],
  dusk: ['B.......', 'B...1...', 'B..2....'],
}

// The tune's scale: G major pentatonic, or E minor pentatonic when things look bad. Same five notes.
const SCALE = [62, 64, 67, 69, 71, 74, 76, 79]
// Phrases as [start, length] in eighths over two bars.
const PHRASES: readonly (readonly [number, number][])[] = [
  [[0, 3], [3, 1], [4, 4], [10, 2], [12, 4]],
  [[0, 4], [4, 2], [6, 2], [8, 6]],
  [[2, 2], [4, 2], [6, 4], [12, 4]],
  [[0, 2], [2, 2], [4, 8]],
]

/** How present each voice is, per mood. */
const FEEL: Record<Mood, { rest: number; melody: number; banjo: number; drone: number; vel: number }> = {
  camp: { rest: 0.2, melody: 0.55, banjo: 0.3, drone: 0.7, vel: 0.85 },
  work: { rest: 0.35, melody: 0.2, banjo: 0.18, drone: 0.4, vel: 0.65 },
  jumper: { rest: 0, melody: 0, banjo: 0.3, drone: 1, vel: 0.7 },
  gold: { rest: 0, melody: 0.8, banjo: 0.7, drone: 0.8, vel: 0.95 },
  dusk: { rest: 0.2, melody: 0.5, banjo: 0, drone: 0.8, vel: 0.6 },
}

/** Improvises the music one bar at a time. Pure: the same seed and moods give the same tune. */
export class Composer {
  private readonly rnd: Rnd
  private bar = 0
  private mood: Mood | null = null
  private chords: readonly Chord[] = PROGRESSIONS.camp[0]
  private resting = false
  private singing = false
  private pattern = ''
  private phrase: Note[] = []
  private degree = 3

  constructor(rnd: Rnd) {
    this.rnd = rnd
  }

  /** The next bar in `mood`. `stage` (0–5, filters cleared) slowly fills the arrangement. */
  next(mood: Mood, stage = 0): Note[] {
    const { rnd } = this
    const feel = FEEL[mood]
    if (mood !== this.mood || this.bar >= CYCLE) {
      const first = mood !== this.mood
      this.mood = mood
      this.bar = 0
      this.chords = pick(rnd, PROGRESSIONS[mood])
      // Never two rests running, and never open a mood with one.
      this.resting = !first && !this.resting && rnd() < feel.rest
      this.singing = !this.resting && rnd() < feel.melody + (mood === 'work' ? stage * 0.06 : 0)
      this.phrase = []
    }
    const b = this.bar++, chord = this.chords[b], last = b === CYCLE - 1
    const notes: Note[] = []
    const full = mood === 'work' ? stage / 5 : 1

    // The drone: a long bowed fifth under the bar (alone while the rest of the band rests).
    if (this.resting ? b % 2 === 0 : rnd() < feel.drone * (0.5 + 0.5 * full)) {
      const root = chord.bass < 45 ? chord.bass + 12 : chord.bass
      notes.push({ at: 0, len: this.resting ? 15 : 8.5, midi: root, vel: 0.5 * feel.vel, inst: 'drone' }, { at: 0.4, len: this.resting ? 14 : 8, midi: root + 7, vel: 0.35 * feel.vel, inst: 'drone' })
    }
    if (this.resting) return notes

    // Picking, humanised a hair off the grid.
    if (b % 2 === 0 || rnd() < 0.3) this.pattern = pick(rnd, PICKING[mood])
    const pattern = last && mood !== 'jumper' ? 'B..1..3.' : this.pattern
    const banjo = rnd() < feel.banjo * (0.4 + 0.6 * full)
    for (let i = 0; i < 8; i++) {
      const s = pattern[i]
      if (s === '.') continue
      const late = between(rnd, 0, 0.035)
      if (s === 'B' || s === 'b') notes.push({ at: i + late, len: 6, midi: s === 'B' ? chord.bass : chord.alt, vel: feel.vel * between(rnd, 0.75, 0.95), inst: 'guitar' })
      else notes.push({ at: i + late, len: 5, midi: chord.tones[Number(s)], vel: feel.vel * between(rnd, 0.45, 0.7), inst: 'guitar' })
    }
    // Banjo: a few high chord tones rolling between the guitar's.
    if (banjo) {
      const roll = pick(rnd, mood === 'jumper' ? ['......3.', '....3.2.'] : ['.1.3.2..', '..3.21..', '.....132', '3.2.1...'])
      for (let i = 0; i < 8; i++) if (roll[i] !== '.') notes.push({ at: i + between(rnd, 0, 0.04), len: 3, midi: chord.tones[Number(roll[i])] + 12, vel: feel.vel * between(rnd, 0.3, 0.5), inst: 'banjo' })
    }
    // Bass warms up the later filters and the good endings.
    if ((mood === 'work' && stage >= 3) || mood === 'gold') notes.push({ at: 0, len: 6, midi: chord.bass - (chord.bass > 45 ? 12 : 0), vel: 0.5 * feel.vel, inst: 'bass' })
    // The Claim Jumper's boots.
    if (mood === 'jumper') {
      notes.push({ at: 0, len: 1, midi: 36, vel: 0.55, inst: 'stomp' }, { at: 4, len: 1, midi: 36, vel: 0.4, inst: 'stomp' })
      for (let i = 0; i < 8; i++) if (rnd() < 0.55) notes.push({ at: i, len: 1, midi: chord.bass, vel: 0.16 + (i % 2 ? 0 : 0.08), inst: 'bass' })
    }
    if (this.singing) notes.push(...this.sing(b, chord, mood, last))
    return notes
  }

  /** The tune: two-bar phrases that wander stepwise and come home at the end of the cycle. */
  private sing(b: number, chord: Chord, mood: Mood, last: boolean): Note[] {
    const { rnd } = this
    if (b % 2 === 0) {
      // Breathe: some phrases are skipped, never the cadence.
      const skip = b !== CYCLE - 2 && rnd() < 0.3
      this.phrase = skip ? [] : pick(rnd, PHRASES).map(([at, len]) => {
        this.degree = Math.max(0, Math.min(SCALE.length - 1, this.degree + pick(rnd, [-2, -1, -1, 0, 1, 1, 2])))
        // Long notes rest on the chord.
        if (len >= 4) {
          const pcs = [chord.bass, ...chord.tones].map((m) => m % 12)
          const near = SCALE.map((m, i) => ({ i, ok: pcs.includes(m % 12), d: Math.abs(i - this.degree) })).filter((x) => x.ok).sort((x, y) => x.d - y.d)[0]
          if (near) this.degree = near.i
        }
        return { at: at + between(rnd, 0, 0.06), len, midi: SCALE[this.degree], vel: (mood === 'dusk' ? 0.4 : 0.5) * between(rnd, 0.85, 1.1), inst: 'harmonica' as const }
      })
    }
    const bar = b % 2
    let out = this.phrase.filter((n) => Math.floor(n.at / 8) === bar).map((n) => ({ ...n, at: n.at - bar * 8 }))
    if (last) {
      const home = mood === 'dusk' ? 64 : 67
      out = [...out.filter((n) => n.at < 3).map((n) => ({ ...n, len: Math.min(n.len, 3.5 - n.at) })), { at: 4, len: 4, midi: home, vel: 0.45, inst: 'harmonica' }]
      this.degree = SCALE.indexOf(home)
    }
    return out
  }
}

export const GUITAR: PluckStyle = { seconds: 3.2, ring: 3.4, bright: 0.3, at: 0.22 }
export const BANJO: PluckStyle = { seconds: 1.5, ring: 0.95, bright: 0.85, at: 0.1 }
export const BASS: PluckStyle = { seconds: 2.4, ring: 2.2, bright: 0.06, at: 0.3 }

/** Plays a Composer through the mixer. Call `schedule` often; it plays everything up to a moment ahead. */
export class Band {
  private readonly m: Mixer
  private readonly composer: Composer
  private readonly reed: PeriodicWave
  private nextBar: number | null = null
  mood: Mood = 'camp'
  stage = 0

  constructor(m: Mixer) {
    this.m = m
    this.composer = new Composer(m.rnd)
    // A harmonica reed: strong odd partials, buzzing gently at the top.
    const re = new Float32Array(12), im = new Float32Array([0, 1, 0.42, 0.5, 0.2, 0.24, 0.1, 0.12, 0.05, 0.05, 0.02, 0.02])
    this.reed = m.ctx.createPeriodicWave(re, im)
  }

  /** Forget the time (after a pause); the next bar starts shortly. */
  restart() {
    this.nextBar = null
  }

  schedule(until: number) {
    this.nextBar ??= this.m.now + 1.2
    // A long sleep (a background tab): don't try to catch up.
    if (this.nextBar < this.m.now - BAR) this.nextBar = this.m.now + 0.3
    while (this.nextBar < until) {
      for (const n of this.composer.next(this.mood, this.stage)) this.note(n, this.nextBar + n.at * EIGHTH)
      this.nextBar += BAR
    }
  }

  private note(n: Note, when: number) {
    const { m } = this
    const secs = n.len * EIGHTH
    switch (n.inst) {
      case 'guitar':
        return m.string('guitar', GUITAR, n.midi, { bus: 'music', when, gain: 0.4 * n.vel, pan: -0.18 + (n.midi - 55) * 0.008, echo: 0.1, lowpass: 2600 })
      case 'banjo':
        return m.string('banjo', BANJO, n.midi, { bus: 'music', when, gain: 0.26 * n.vel, pan: 0.32, echo: 0.16, lowpass: 4200 })
      case 'bass':
        return m.string('bass', BASS, n.midi, { bus: 'music', when, gain: 0.5 * n.vel, echo: 0.03, lowpass: 420 })
      case 'stomp':
        m.tone({ bus: 'music', when, hz: 82, to: 38, dur: 0.28, gain: 0.34 * n.vel, echo: 0.22 })
        return m.noise({ bus: 'music', when, hz: 240, dur: 0.09, q: 0.8, gain: 0.12 * n.vel, echo: 0.15 })
      case 'drone':
        return this.bow(n.midi, when, secs, 0.055 * n.vel)
      case 'harmonica':
        return this.blow(n.midi, when, secs, 0.085 * n.vel)
    }
  }

  /** A fiddle drone: two slightly detuned saws, heavily softened, swelling in and out. */
  private bow(midi: number, when: number, secs: number, gain: number) {
    const { ctx } = this.m
    const g = this.m.out({ bus: 'music', pan: 0.12, echo: 0.35 })
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.setValueAtTime(260, when)
    f.frequency.linearRampToValueAtTime(760, when + secs * 0.5)
    f.frequency.linearRampToValueAtTime(260, when + secs + 0.8)
    g.gain.setValueAtTime(0, when)
    g.gain.linearRampToValueAtTime(gain, when + Math.min(1.5, secs * 0.4))
    g.gain.setValueAtTime(gain, when + secs * 0.7)
    g.gain.linearRampToValueAtTime(0, when + secs + 0.8)
    for (const cents of [-5, 6]) {
      const o = ctx.createOscillator()
      o.type = 'sawtooth'
      o.frequency.value = midiHz(midi)
      o.detune.value = cents
      o.connect(f)
      o.start(when)
      o.stop(when + secs + 0.9)
    }
    f.connect(g)
  }

  /** A harmonica note: a reed with a breathy start and a hand-cupped wah of vibrato. */
  private blow(midi: number, when: number, secs: number, gain: number) {
    const { ctx } = this.m
    const g = this.m.out({ bus: 'music', pan: 0.08, echo: 0.3 })
    const end = when + secs * 0.95
    g.gain.setValueAtTime(0, when)
    g.gain.linearRampToValueAtTime(gain, when + 0.1)
    g.gain.setValueAtTime(gain, Math.max(when + 0.1, end - 0.18))
    g.gain.linearRampToValueAtTime(0, end + 0.06)
    const f = ctx.createBiquadFilter()
    f.type = 'bandpass'
    f.frequency.value = 1250
    f.Q.value = 0.6
    const o = ctx.createOscillator()
    o.setPeriodicWave(this.reed)
    // Scoop up into the note.
    o.frequency.setValueAtTime(midiHz(midi) * 0.982, when)
    o.frequency.exponentialRampToValueAtTime(midiHz(midi), when + 0.12)
    const trem = ctx.createOscillator(), depth = ctx.createGain(), cup = ctx.createGain()
    trem.frequency.value = 5.1
    depth.gain.setValueAtTime(0, when)
    depth.gain.linearRampToValueAtTime(0.22, when + Math.min(0.8, secs * 0.6))
    cup.gain.value = 0.9
    trem.connect(depth).connect(cup.gain)
    o.connect(f).connect(cup).connect(g)
    for (const x of [o, trem]) { x.start(when); x.stop(end + 0.1) }
  }
}

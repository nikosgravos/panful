// The music: a few short written tunes in G, all at one slow tempo. Nothing is improvised: every
// melody is composed over its chords, every accompaniment note is a chord note, and the arrangement
// (which instruments play) is what changes with the game. Soft instruments only: nylon guitar, felt
// piano, upright bass, strings, a wooden flute and a kalimba. A new mood starts on the next bar.
import { midiHz, type PluckStyle } from './dsp'
import type { Mixer } from './mixer'
import { between, type Rnd } from './rand'

/** camp: the title. work: panning. jumper: the Claim Jumper. gold: a good result. dusk: a pan that ended badly. */
export type Mood = 'camp' | 'work' | 'jumper' | 'gold' | 'dusk'
export type Instrument = 'guitar' | 'piano' | 'bass' | 'strings' | 'flute' | 'kalimba' | 'boots'

export interface Note {
  /** In eighth notes from the start of the bar (0–8). */
  at: number
  /** In eighth notes. */
  len: number
  midi: number
  vel: number
  inst: Instrument
}

/** Seconds per eighth note: 60 beats a minute. */
export const EIGHTH = 0.5
export const BAR = EIGHTH * 8

export interface Chord {
  /** The bass player's root. */
  bass: number
  /** The guitar's notes, low to high. */
  arp: readonly [number, number, number, number, number]
  /** The strings' voicing, kept close so one chord melts into the next. */
  pad: readonly [number, number, number]
}
const G: Chord = { bass: 31, arp: [43, 50, 55, 59, 62], pad: [55, 59, 62] }
const GB: Chord = { bass: 35, arp: [47, 50, 55, 59, 62], pad: [55, 59, 62] }
const C: Chord = { bass: 36, arp: [48, 52, 55, 60, 62], pad: [55, 60, 64] }
const D: Chord = { bass: 38, arp: [50, 57, 62, 66, 69], pad: [57, 62, 66] }
const Em: Chord = { bass: 28, arp: [40, 47, 52, 55, 59], pad: [55, 59, 64] }
const Am: Chord = { bass: 33, arp: [45, 52, 55, 60, 64], pad: [57, 60, 64] }
const Bm: Chord = { bass: 35, arp: [47, 54, 57, 62, 66], pad: [57, 62, 66] }

export interface Tune {
  chords: readonly Chord[]
  /** One string per bar, notes as "B4:3" (length in eighths), r for a rest. */
  melody: readonly string[]
}

export const TUNES = {
  // The main theme.
  river: {
    chords: [G, Em, C, D, G, Em, C, G],
    melody: ['B4:3 A4:1 G4:4', 'G4:2 A4:2 B4:4', 'E5:3 D5:1 C5:4', 'A4:6 r:2', 'B4:3 A4:1 D5:4', 'E5:3 D5:1 B4:4', 'G4:2 A4:2 C5:4', 'B4:8'],
  },
  // Its answer, a little higher.
  hills: {
    chords: [C, GB, Am, D, C, GB, Am, D],
    melody: ['E5:4 D5:4', 'B4:6 r:2', 'C5:4 A4:4', 'A4:6 r:2', 'E5:4 G5:4', 'D5:6 r:2', 'C5:4 E5:4', 'D5:8'],
  },
  // Panning: the same country, hardly a tune at all.
  pan: {
    chords: [G, G, C, C, Em, Em, C, D],
    melody: ['r:4 D5:4', 'r:8', 'r:4 E5:4', 'r:8', 'r:4 B4:4', 'r:8', 'r:4 G4:4', 'r:4 A4:4'],
  },
  // The Claim Jumper: low and waiting.
  jumper: {
    chords: [Em, Em, C, C, Am, Am, Bm, Bm],
    melody: ['r:4 E4:4', 'r:8', 'r:4 G4:4', 'r:8', 'r:4 A4:4', 'r:8', 'r:4 F#4:4', 'r:8'],
  },
  // The end of a bad day.
  dusk: {
    chords: [Em, C, G, D, Em, C, Am, Em],
    melody: ['B4:6 r:2', 'G4:6 r:2', 'D5:4 B4:4', 'A4:6 r:2', 'B4:4 G4:4', 'E4:6 r:2', 'C5:4 A4:4', 'B4:8'],
  },
} satisfies Record<string, Tune>

/** Who plays: the guitar's pattern (digits are its notes, low to high), and the rest of the band. */
interface Section {
  tune: keyof typeof TUNES
  /** Null: the guitar sits out. */
  guitar: string | null
  lead?: 'piano' | 'flute'
  /** How loud the strings are. */
  strings: number
  bass?: boolean
  kalimba?: boolean
  boots?: boolean
  /** Bars played (default: the whole tune). */
  bars?: number
}

const FLOW = '0.2.3.4.', ROLL = '01234321', DRIP = '0...3...'

/** Each mood's sections, played in order, around and around. */
export const ARRANGEMENT: Record<Mood, readonly Section[]> = {
  camp: [
    { tune: 'river', guitar: FLOW, strings: 0.5 },
    { tune: 'river', guitar: FLOW, lead: 'piano', strings: 0.6, bass: true },
    { tune: 'hills', guitar: ROLL, strings: 0.6, bass: true },
    { tune: 'hills', guitar: FLOW, lead: 'flute', strings: 0.7, bass: true },
    { tune: 'river', guitar: FLOW, lead: 'piano', strings: 0.7, bass: true, kalimba: true },
    // Only the strings and the river, for a breath.
    { tune: 'river', guitar: null, strings: 0.6, bars: 4 },
  ],
  work: [
    { tune: 'pan', guitar: DRIP, strings: 0.45 },
    { tune: 'pan', guitar: DRIP, lead: 'piano', strings: 0.5 },
    { tune: 'river', guitar: FLOW, strings: 0.55 },
    { tune: 'pan', guitar: null, strings: 0.5, bars: 4 },
  ],
  jumper: [{ tune: 'jumper', guitar: null, lead: 'piano', strings: 0.9, bass: true, boots: true }],
  gold: [
    { tune: 'river', guitar: ROLL, lead: 'flute', strings: 0.8, bass: true, kalimba: true },
    { tune: 'hills', guitar: ROLL, lead: 'piano', strings: 0.8, bass: true, kalimba: true },
  ],
  dusk: [
    { tune: 'dusk', guitar: DRIP, lead: 'piano', strings: 0.7 },
    { tune: 'dusk', guitar: DRIP, strings: 0.6 },
  ],
}

const STEPS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }

/** "B4:3 r:1 F#4:4" → notes: [start, length, midi]. */
export function readBar(text: string): [number, number, number][] {
  const out: [number, number, number][] = []
  let at = 0
  for (const word of text.split(' ')) {
    const m = /^(?:r|([A-G])(#?)(\d)):(\d)$/.exec(word)
    if (!m) throw new Error(`Not a note: "${word}"`)
    const len = Number(m[4])
    if (m[1]) out.push([at, len, 12 * (Number(m[3]) + 1) + STEPS[m[1]] + (m[2] ? 1 : 0)])
    at += len
  }
  return out
}

/** Walks through the arrangement, one bar at a time. */
export class Player {
  private readonly rnd: Rnd
  private mood: Mood | null = null
  private section = 0
  private bar = 0
  /** The chord of the bar just given (for tests). */
  chord: Chord = G

  constructor(rnd: Rnd) {
    this.rnd = rnd
  }

  /** The next bar. `stage` (0–5, filters cleared) brings the bass, then the kalimba, into the panning. */
  next(mood: Mood, stage = 0): Note[] {
    if (mood !== this.mood) {
      this.mood = mood
      this.section = 0
      this.bar = 0
    }
    const all = ARRANGEMENT[mood], s = all[this.section], tune = TUNES[s.tune], bars = s.bars ?? tune.chords.length
    const b = this.bar, chord = (this.chord = tune.chords[b]), last = b === bars - 1
    if (++this.bar >= bars) {
      this.bar = 0
      this.section = (this.section + 1) % all.length
    }
    // A player's touch: a hair louder or softer, never a different note.
    const touch = (v: number) => v * between(this.rnd, 0.92, 1.05)
    const notes: Note[] = []
    for (const midi of chord.pad) notes.push({ at: 0, len: 8, midi, vel: s.strings, inst: 'strings' })
    if (s.guitar) {
      // The section's last bar lets its chord ring.
      const pattern = last ? '0.2.4...' : s.guitar
      for (let i = 0; i < 8; i++) if (pattern[i] !== '.') notes.push({ at: i, len: 8 - i, midi: chord.arp[Number(pattern[i])], vel: touch(pattern[i] === '0' ? 0.8 : 0.55), inst: 'guitar' })
    }
    if (s.lead) for (const [at, len, midi] of readBar(tune.melody[b])) notes.push({ at, len, midi, vel: touch(0.7), inst: s.lead })
    const working = mood === 'work'
    if (s.bass || (working && stage >= 2)) notes.push({ at: 0, len: 6, midi: chord.bass, vel: touch(0.7), inst: 'bass' })
    // Kalimba: two high chord notes, off the beat, every other bar.
    if ((s.kalimba || (working && stage >= 4)) && b % 2 === 1) notes.push({ at: 3, len: 4, midi: chord.pad[2] + 12, vel: touch(0.5), inst: 'kalimba' }, { at: 5, len: 4, midi: chord.pad[1] + 12, vel: touch(0.4), inst: 'kalimba' })
    if (s.boots) notes.push({ at: 0, len: 1, midi: 36, vel: 0.5, inst: 'boots' }, { at: 4, len: 1, midi: 36, vel: 0.35, inst: 'boots' })
    return notes
  }
}

export const GUITAR: PluckStyle = { seconds: 4, ring: 4.2, bright: 0.1, at: 0.28 }
export const BASS: PluckStyle = { seconds: 3, ring: 2.6, bright: 0.05, at: 0.32 }

/** Plays the tunes through the mixer. Call `schedule` often; it plays everything up to a moment ahead. */
export class Band {
  private readonly m: Mixer
  private readonly player: Player
  private nextBar: number | null = null
  mood: Mood = 'camp'
  stage = 0

  constructor(m: Mixer) {
    this.m = m
    this.player = new Player(m.rnd)
  }

  /** Forget the time (after a pause); the next bar starts shortly. */
  restart() {
    this.nextBar = null
  }

  schedule(until: number) {
    this.nextBar ??= this.m.now + 1
    // A long sleep (a background tab): don't try to catch up.
    if (this.nextBar < this.m.now - BAR) this.nextBar = this.m.now + 0.3
    while (this.nextBar < until) {
      for (const n of this.player.next(this.mood, this.stage)) this.note(n, this.nextBar + n.at * EIGHTH)
      this.nextBar += BAR
    }
  }

  private note(n: Note, when: number) {
    const { m } = this, secs = n.len * EIGHTH
    switch (n.inst) {
      case 'guitar':
        return m.string('guitar', GUITAR, n.midi, { bus: 'music', when, gain: 0.27 * n.vel, pan: -0.2 + (n.midi - 55) * 0.006, echo: 0.12, lowpass: 2000 })
      case 'bass':
        return m.string('bass', BASS, n.midi + 12, { bus: 'music', when, gain: 0.32 * n.vel, echo: 0.02, lowpass: 380 })
      case 'piano':
        return m.felt(n.midi, { bus: 'music', when, gain: 0.19 * n.vel, pan: 0.14, echo: 0.3 })
      case 'kalimba':
        return m.kalimba(n.midi, { bus: 'music', when, gain: 0.06 * n.vel, pan: 0.36, echo: 0.35 })
      case 'boots':
        m.tone({ bus: 'music', when, hz: 78, to: 40, dur: 0.3, gain: 0.3 * n.vel, echo: 0.15 })
        return m.noise({ bus: 'music', when, hz: 220, dur: 0.1, q: 0.8, gain: 0.1 * n.vel, echo: 0.1 })
      case 'strings':
        return this.bow(n.midi, when, secs, 0.014 * n.vel)
      case 'flute':
        return this.blow(n.midi, when, secs, 0.06 * n.vel)
    }
  }

  /** Strings: three soft saws a shade apart, swelling in and fading under the next chord. */
  private bow(midi: number, when: number, secs: number, gain: number) {
    const { ctx } = this.m
    const g = this.m.out({ bus: 'music', pan: (midi - 60) * 0.03, echo: 0.4 })
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.Q.value = 0.2
    f.frequency.setValueAtTime(420, when)
    f.frequency.linearRampToValueAtTime(820, when + secs * 0.5)
    f.frequency.linearRampToValueAtTime(420, when + secs + 1.4)
    g.gain.setValueAtTime(0, when)
    g.gain.linearRampToValueAtTime(gain, when + 1.4)
    g.gain.setValueAtTime(gain, when + secs - 0.1)
    g.gain.linearRampToValueAtTime(0, when + secs + 1.4)
    for (const cents of [-2.5, 0, 2.5]) {
      const o = ctx.createOscillator()
      o.type = 'sawtooth'
      o.frequency.value = midiHz(midi)
      o.detune.value = cents
      o.connect(f)
      o.start(when)
      o.stop(when + secs + 1.5)
    }
    f.connect(g)
  }

  /** A wooden flute: nearly a pure tone, a breath of air, and a vibrato that only arrives on long notes. */
  private blow(midi: number, when: number, secs: number, gain: number) {
    const { ctx } = this.m, hz = midiHz(midi), end = when + secs * 0.96
    const g = this.m.out({ bus: 'music', pan: 0.1, echo: 0.45 })
    g.gain.setValueAtTime(0, when)
    g.gain.linearRampToValueAtTime(gain, when + 0.16)
    g.gain.setValueAtTime(gain * 0.92, Math.max(when + 0.16, end - 0.3))
    g.gain.linearRampToValueAtTime(0, end + 0.16)
    const sway = ctx.createOscillator(), depth = ctx.createGain()
    sway.frequency.value = 4.6
    depth.gain.setValueAtTime(0, when)
    depth.gain.setValueAtTime(0, when + Math.min(0.6, secs * 0.4))
    depth.gain.linearRampToValueAtTime(hz * 0.004, when + Math.min(1.4, secs))
    sway.connect(depth)
    sway.start(when)
    sway.stop(end + 0.2)
    for (const [k, level] of [[1, 1], [2, 0.16], [3, 0.05]]) {
      const o = ctx.createOscillator(), og = ctx.createGain()
      o.frequency.value = hz * k
      og.gain.value = level
      depth.connect(o.frequency)
      o.connect(og).connect(g)
      o.start(when)
      o.stop(end + 0.2)
    }
    this.m.noise({ bus: 'music', when, hz: hz * 2, dur: Math.min(0.5, secs), q: 4, attack: 0.05, gain: gain * 0.12, pan: 0.1, echo: 0.3 })
  }
}

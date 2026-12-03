// Every sound effect, built on the spot. Each means one thing: clean rising chimes are good news, a
// falling horn is a miss, a dry buzz is "not accepted", a rattle is danger, a fanfare is a win. Happy
// ones are in G, the key of the music, and the music ducks under anything that matters.
import type { Tier } from '../engine'
import type { Cue } from './cues'
import { midiHz } from './dsp'
import type { Mixer } from './mixer'
import { between } from './rand'
import { soundstage, type Thing } from './soundstage'

/** How long the pan shakes after a reveal, and how fast it rocks: as drawn (SHAKE_S, sw in drawScene.ts). */
const SHAKE_S = 1.5
const ROCK = 8
/** When the verdict lands after a reveal: as the assay stamp comes down. */
const VERDICT = 0.42

export class Sfx {
  private readonly m: Mixer
  private lastType = -1

  constructor(m: Mixer) {
    this.m = m
  }

  /** Plays a cue now, or at `at` (the audio clock). */
  play(c: Cue, at = this.m.now) {
    const t = at + 0.01
    switch (c.cue) {
      case 'start': return this.start(t)
      case 'page': return this.page(t)
      case 'camp': return this.camp(t)
      case 'drop': return this.plop(t, soundstage.pan, 1)
      case 'shake': return this.shake(t + 0.05)
      case 'pass': return this.pass(t + VERDICT, c.n, c.pay)
      case 'miss': return this.miss(t + VERDICT)
      case 'rescue': return this.rescue(t, c.pay)
      case 'bust': return this.bust(t)
      case 'leave': return this.leave(t)
      case 'jumper': return this.jumper(t)
      case 'dodged': return this.dodged(t)
      case 'jumped': return this.jumped(t)
      case 'walk': return this.walk(t)
      case 'tier': return this.tier(t, c.tier)
      case 'tap': return this.tap(t)
      case 'type': return this.key(t, true)
      case 'erase': return this.key(t, false)
      case 'wrong': return this.wrong(t)
      case 'swap': return this.swap(t)
      case 'late': return this.late(t)
      case 'share': return this.share(t)
      case 'poke': return this.poke(t, c.thing, c.pan)
    }
  }

  // ---- materials -----------------------------------------------------------------------------

  /** Something small dropped in water. */
  private plop(when: number, pan: number, size: number, gain = 1) {
    const { m } = this, r = m.rnd
    m.tone({ bus: 'sfx', when, hz: 330 / size, to: 950 / size, dur: 0.16, attack: 0.006, gain: 0.42 * gain, pan, echo: 0.08 })
    m.tone({ bus: 'sfx', when: when + 0.07, hz: 480 / size, to: 1350 / size, dur: 0.1, gain: 0.2 * gain, pan })
    m.noise({ bus: 'sfx', when, hz: 1500, to: 500, dur: 0.4, q: 0.6, gain: 0.34 * gain, pan, echo: 0.1 })
    for (let i = 0; i < 4; i++) m.tone({ bus: 'sfx', when: when + 0.14 + r() * 0.3, hz: between(r, 900, 1900), to: between(r, 1900, 2800), dur: 0.035, gain: 0.03 * gain, pan: pan + between(r, -0.2, 0.2) })
  }

  /** Water washing over: a swell of filtered noise with a few drops after. */
  private wash(when: number, dur: number, gain: number, pan = 0) {
    const { m } = this, r = m.rnd
    m.noise({ bus: 'sfx', when, hz: 520, to: 1250, dur: dur * 0.8, attack: dur * 0.35, q: 0.5, gain: gain * 2, pan, color: 'pink', echo: 0.06 })
    m.noise({ bus: 'sfx', when: when + dur * 0.3, hz: 1250, to: 420, dur: dur * 1.1, attack: dur * 0.2, q: 0.5, gain: gain * 1.6, pan, color: 'pink' })
    for (let i = 0; i < 5; i++) m.tone({ bus: 'sfx', when: when + dur * (0.4 + r() * 0.7), hz: between(r, 700, 1500), to: between(r, 1500, 2500), dur: 0.04, gain: gain * 0.2, pan: pan + between(r, -0.3, 0.3) })
  }

  /** A pebble on tin. */
  private pebble(when: number, gain: number, pan: number) {
    const { m } = this, r = m.rnd
    m.noise({ bus: 'sfx', when, hz: between(r, 1800, 4200), dur: between(r, 0.03, 0.07), q: between(r, 2, 4.5), attack: 0.001, gain: gain * 4, pan })
    if (r() < 0.25) m.tone({ bus: 'sfx', when, hz: between(r, 1500, 2600), dur: 0.1, type: 'triangle', gain: gain * 0.1, pan })
  }

  /** A gold coin: bright, slightly off-key partials. */
  private coin(when: number, gain: number, pan = 0, hz = 2093) {
    const { m } = this
    for (const [k, g, d] of [[1, 1, 0.34], [1.505, 0.6, 0.26], [2.76, 0.4, 0.17], [4.07, 0.22, 0.1]]) m.tone({ bus: 'sfx', when, hz: hz * k, dur: d, attack: 0.001, gain: gain * g, pan, echo: 0.12 })
    m.noise({ bus: 'sfx', when, hz: 6500, dur: 0.015, q: 1, attack: 0.001, gain: gain * 0.8, pan })
  }

  /** A knock on wood. */
  private wood(when: number, hz: number, gain: number, pan = 0) {
    const { m } = this
    m.tone({ bus: 'sfx', when, hz, to: hz * 0.82, dur: 0.1, attack: 0.001, gain, pan })
    m.noise({ bus: 'sfx', when, hz: hz * 3.2, dur: 0.03, q: 1.4, attack: 0.001, gain: gain * 0.6, pan })
  }

  /** The tin pan struck. */
  private tin(when: number, gain: number, pan = 0, low = 1) {
    const { m } = this
    for (const [hz, g, d] of [[412, 1, 0.5], [688, 0.7, 0.42], [1103, 0.45, 0.3], [1571, 0.35, 0.22], [2310, 0.2, 0.14]]) m.tone({ bus: 'sfx', when, hz: hz * low, dur: d, attack: 0.001, type: 'triangle', gain: gain * g * 0.4, pan, echo: 0.2 })
    m.noise({ bus: 'sfx', when, hz: 2600, dur: 0.03, q: 0.8, attack: 0.001, gain: gain * 0.6, pan })
  }

  /** A clean bell: only ever used for good news. */
  private chime(when: number, midi: number, gain: number, pan = 0) {
    this.m.chime(midi, { bus: 'sfx', when, gain, pan, echo: 0.22 })
  }

  /** A mellow horn: fanfares when it rises, trouble when it falls. `to` bends it to another note. */
  private horn(when: number, midi: number, secs: number, gain: number, to = midi) {
    this.brass(when, midi, to, secs, gain, 1500)
  }

  /** A slide trombone, wobbling as it sinks: something has gone comically wrong. */
  private slide(when: number, midi: number, to: number, secs: number, gain: number) {
    this.brass(when, midi, to, secs, gain, 1100, 5.5)
  }

  private brass(when: number, midi: number, to: number, secs: number, gain: number, bright: number, wobble = 0) {
    const { ctx } = this.m, end = when + secs, level = gain * 0.62
    const g = this.m.out({ bus: 'sfx', echo: 0.18 })
    g.gain.setValueAtTime(0, when)
    g.gain.linearRampToValueAtTime(level, when + 0.03)
    g.gain.setValueAtTime(level * 0.85, Math.max(when + 0.04, end - secs * 0.35))
    g.gain.linearRampToValueAtTime(0, end + 0.1)
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.Q.value = 0.6
    f.frequency.setValueAtTime(bright * 0.4, when)
    f.frequency.linearRampToValueAtTime(bright, when + 0.06)
    f.frequency.linearRampToValueAtTime(bright * 0.5, end + 0.1)
    f.connect(g)
    for (const cents of [-5, 5]) {
      const o = ctx.createOscillator()
      o.type = 'sawtooth'
      o.detune.value = cents
      o.frequency.setValueAtTime(midiHz(midi), when)
      if (to !== midi) {
        o.frequency.setValueAtTime(midiHz(midi), when + secs * 0.2)
        o.frequency.exponentialRampToValueAtTime(midiHz(to), end)
      }
      if (wobble) {
        const lfo = ctx.createOscillator(), depth = ctx.createGain()
        lfo.frequency.value = wobble
        depth.gain.setValueAtTime(0, when)
        depth.gain.linearRampToValueAtTime(28, end)
        lfo.connect(depth).connect(o.detune)
        lfo.start(when)
        lfo.stop(end + 0.12)
      }
      o.connect(f)
      o.start(when)
      o.stop(end + 0.12)
    }
  }

  /** A dry buzz. */
  private reed(when: number, hz: number, secs: number, gain: number) {
    const { ctx } = this.m, g = this.m.out({ bus: 'sfx' }), f = ctx.createBiquadFilter(), o = ctx.createOscillator()
    g.gain.setValueAtTime(0, when)
    g.gain.linearRampToValueAtTime(gain, when + 0.004)
    g.gain.setValueAtTime(gain, when + secs - 0.015)
    g.gain.linearRampToValueAtTime(0, when + secs)
    f.type = 'lowpass'
    f.frequency.value = 1900
    o.type = 'square'
    o.frequency.value = hz
    o.connect(f).connect(g)
    o.start(when)
    o.stop(when + secs + 0.02)
  }

  /** Boots on gravel. */
  private steps(when: number, n: number, every: number, gain: number, away = false) {
    const { m } = this
    for (let i = 0; i < n; i++) {
      const at = when + i * every, k = away ? 1 - (i / n) * 0.75 : 1, pan = away ? (i / n) * 0.7 : i % 2 ? 0.1 : -0.1
      m.tone({ bus: 'sfx', when: at, hz: 95, to: 55, dur: 0.1, gain: gain * 0.7 * k, pan })
      for (let j = 0; j < 5; j++) m.noise({ bus: 'sfx', when: at + m.rnd() * 0.07, hz: between(m.rnd, 1200, 3000), dur: 0.05, q: 1.5, gain: gain * 0.28 * k, pan })
    }
  }

  // ---- getting around ------------------------------------------------------------------------

  /** Off we go: the pan dips in, and three notes climb. */
  private start(t: number) {
    this.wash(t, 0.9, 0.22)
    this.plop(t + 0.1, 0, 1.3, 0.6)
    ;[67, 71, 74].forEach((n, i) => this.chime(t + 0.2 + i * 0.13, n, 0.13, -0.1 + i * 0.1))
  }

  private page(t: number) {
    this.m.noise({ bus: 'sfx', when: t, hz: 2400, to: 4800, dur: 0.2, attack: 0.06, q: 0.7, gain: 0.3, pan: -0.15 })
    this.m.noise({ bus: 'sfx', when: t + 0.13, hz: 3400, to: 1500, dur: 0.16, attack: 0.01, q: 0.8, gain: 0.34, pan: 0.15 })
  }

  /** Home again: the three notes of `start`, going down. */
  private camp(t: number) {
    this.steps(t, 3, 0.2, 0.12)
    ;[74, 71, 67].forEach((n, i) => this.chime(t + 0.1 + i * 0.15, n, 0.08, 0.1 - i * 0.1))
  }

  // ---- panning -------------------------------------------------------------------------------

  /** Gravel swirling in the pan, rocking in time with the drawing; it drops back as the verdict lands. */
  private shake(t: number) {
    const { m } = this, r = m.rnd
    for (let i = 0; i < 80; i++) {
      const x = r(), at = x * SHAKE_S, left = (1 - x) ** 2 * (at < VERDICT - 0.08 ? 1 : 0.3)
      // Louder at the ends of each rock, where the stones hit the rim.
      const swing = Math.sin(at * ROCK)
      if (r() > left * 0.9 + 0.1) continue
      this.pebble(t + at, (0.03 + 0.12 * Math.abs(swing)) * left * between(r, 0.4, 1), soundstage.pan + swing * 0.45)
    }
    for (let k = 0; k < 4; k++) {
      const at = (k * Math.PI) / ROCK, left = Math.max(0, 1 - at / SHAKE_S) ** 2
      this.wash(t + at, 0.42, (0.17 * left + 0.02) * (k ? 0.5 : 1), soundstage.pan + (k % 2 ? -0.4 : 0.4))
    }
    for (let i = 0; i < 3; i++) this.plop(t + 0.8 + r() * 0.6, soundstage.pan + (i % 2 ? 0.5 : -0.5) * between(r, 0.6, 1), between(r, 0.8, 1.3), 0.12)
  }

  /** Stayed in: "ding-DING", two clean notes rising, a step higher each filter (three at the fifth). */
  private pass(t: number, n: number, pay: number) {
    const step = [[74, 79], [76, 81], [79, 83], [81, 86], [83, 86, 91]][Math.max(0, Math.min(4, n - 1))]
    this.m.duck(t, 0.7, 0.55)
    step.forEach((midi, i) => this.chime(t + i * 0.12, midi, i === step.length - 1 ? 0.2 : 0.15, -0.08 + i * 0.14))
    // Full pay drops a coin per filter; a slow answer gets only one.
    const coins = pay < 1 ? 1 : n
    for (let i = 0; i < coins; i++) this.coin(t + 0.3 + i * 0.075, 0.02, between(this.m.rnd, -0.2, 0.3))
  }

  /** Missed: "dun-DUNN", a thud and two low horn notes falling. */
  private miss(t: number) {
    this.m.duck(t, 0.9, 0.5)
    this.m.tone({ bus: 'sfx', when: t, hz: 120, to: 45, dur: 0.35, gain: 0.28 })
    this.horn(t, 57, 0.16, 0.17)
    this.horn(t + 0.2, 51, 0.5, 0.2, 49.6)
  }

  /** Rescued: hauled up out of the water, a slide up into a bright chord. */
  private rescue(t: number, pay: number) {
    this.m.duck(t, 1, 0.55)
    this.wash(t, 0.5, 0.26)
    this.m.tone({ bus: 'sfx', when: t, hz: 190, to: 590, dur: 0.42, attack: 0.05, type: 'triangle', hold: true, gain: 0.12, echo: 0.1 })
    ;[67, 71, 74, 79].forEach((n, i) => this.chime(t + 0.4 + i * 0.06, n, 0.14, -0.15 + i * 0.1))
    if (pay === 1) this.coin(t + 0.75, 0.02)
  }

  /** The pan is lost: four heavy steps down, and it sinks. */
  private bust(t: number) {
    const { m } = this
    m.duck(t, 2.4, 0.35)
    this.plop(t, 0, 1.9, 0.8)
    ;[59, 57, 55].forEach((n, i) => this.horn(t + 0.12 + i * 0.24, n, 0.2, 0.15))
    this.horn(t + 0.84, 51, 1.1, 0.19, 49.4)
    m.tone({ bus: 'sfx', when: t + 0.84, hz: 90, to: 36, dur: 0.9, gain: 0.22 })
    for (let i = 0; i < 6; i++) m.tone({ bus: 'sfx', when: t + 1 + i * 0.15, hz: 420 - i * 45, to: 640 - i * 60, dur: 0.07, gain: 0.05 * (1 - i * 0.12), pan: between(m.rnd, -0.15, 0.15) })
  }

  /** Leaving with the gold: boots on gravel going away, and a last quiet chord. */
  private leave(t: number) {
    this.steps(t, 5, 0.27, 0.18, true)
    ;[55, 62, 67].forEach((n, i) => this.m.felt(n, { bus: 'sfx', when: t + 0.5 + i * 0.05, gain: 0.08, echo: 0.25 }))
  }

  // ---- the Claim Jumper ----------------------------------------------------------------------

  /** Danger: a rattlesnake, a low sting, and slow boots coming closer. */
  private jumper(t: number) {
    const { m } = this
    m.duck(t, 2.6, 0.35)
    for (let i = 0; i < 46; i++) {
      const at = i * 0.024, swell = Math.sin((i / 46) * Math.PI)
      m.noise({ bus: 'sfx', when: t + at, hz: 5600, dur: 0.02, q: 1.6, attack: 0.001, gain: 0.26 * swell, pan: 0.5 })
    }
    for (const [n, g] of [[40, 0.2], [46, 0.13], [52, 0.1]]) this.horn(t + 0.75, n, 1.3, g)
    for (let i = 0; i < 3; i++) m.tone({ bus: 'sfx', when: t + 1.1 + i * 0.5, hz: 88, to: 46, dur: 0.18, gain: 0.2 + i * 0.07, pan: 0.5 - i * 0.22, echo: 0.2 })
  }

  /** He grabbed the wrong claim: a held breath, then a clean, open fanfare. */
  private dodged(t: number) {
    const { m } = this, hit = t + 0.62
    m.duck(t, 2.8, 0.25)
    this.drum(t)
    // "Da-da-da-DAAA", in open thirds.
    ;[[0, 0.11], [0.15, 0.11], [0.3, 0.11], [0.45, 0.95]].forEach(([d, len], i) => {
      for (const n of i < 3 ? [62, 67, 71] : [67, 71, 74]) this.horn(hit + d, n, len, 0.085)
    })
    ;[79, 83, 86, 91].forEach((n, i) => this.chime(hit + 0.47 + i * 0.09, n, 0.13, -0.25 + i * 0.16))
    for (let i = 0; i < 10; i++) this.coin(hit + 0.75 + i * 0.08, 0.02, between(m.rnd, -0.6, 0.6))
  }

  /** He took yours: a whip-crack, a sinking "wah-waaah", and the coins running out. */
  private jumped(t: number) {
    const { m } = this, hit = t + 0.62
    m.duck(t, 2.6, 0.3)
    this.drum(t)
    m.noise({ bus: 'sfx', when: hit - 0.06, hz: 900, to: 5200, dur: 0.08, attack: 0.04, q: 0.8, gain: 0.3, pan: 0.2 })
    m.noise({ bus: 'sfx', when: hit, hz: 3400, dur: 0.05, q: 0.6, attack: 0.001, gain: 0.5, pan: 0.2, echo: 0.3 })
    this.slide(hit + 0.12, 59, 58, 0.34, 0.15)
    this.slide(hit + 0.52, 57, 52, 0.95, 0.17)
    for (let i = 0; i < 9; i++) this.coin(hit + 0.2 + i * (0.07 + i * 0.01), 0.026 * (1 - i / 12), -0.1 + i * 0.1, 2000 * 0.93 ** i)
  }

  /** A soft roll before the claim is settled. */
  private drum(t: number) {
    const { m } = this
    for (let i = 0; i < 11; i++) {
      const at = t + i * 0.052
      m.tone({ bus: 'sfx', when: at, hz: 150, to: 105, dur: 0.08, gain: 0.05 + i * 0.013, pan: i % 2 ? 0.08 : -0.08 })
      m.noise({ bus: 'sfx', when: at, hz: 900, dur: 0.04, q: 0.6, gain: 0.05 + i * 0.012 })
    }
  }

  /** Walked away: steady boots, gold safe in the bag, a settled chord. */
  private walk(t: number) {
    this.steps(t, 6, 0.3, 0.18, true)
    for (let i = 0; i < 3; i++) this.coin(t + 0.3 + i * 0.6, 0.014, 0.15 + i * 0.2, 1500)
    ;[55, 59, 62, 67].forEach((n, i) => this.m.felt(n, { bus: 'sfx', when: t + 0.7 + i * 0.05, gain: 0.08, echo: 0.25 }))
  }

  // ---- the result ----------------------------------------------------------------------------

  /** How the pan ranked. One idea, told bigger each time: the better the pan, the more notes climb. */
  private tier(t: number, tier: Tier) {
    const { m } = this, r = m.rnd, s = t + 0.25
    const climb = (notes: number[], every: number, g: number) => notes.forEach((n, i) => this.chime(s + i * every, n, g, -0.25 + (i / notes.length) * 0.5))
    const chord = (at: number, notes: number[], len: number, g: number) => { for (const n of notes) this.horn(at, n, len, g) }
    const coins = (at: number, n: number, over: number) => { for (let i = 0; i < n; i++) this.coin(at + r() * over, 0.018 * between(r, 0.5, 1), between(r, -0.8, 0.8), 2093 * [1, 1.122, 1.26, 1.498][Math.floor(r() * 4)]) }
    /** A run up the strings of a harp. */
    const harp = (at: number, notes: number[]) => notes.forEach((n, i) => this.m.kalimba(n, { bus: 'sfx', when: at + i * 0.045, gain: 0.11, pan: -0.6 + (i / notes.length) * 1.2, echo: 0.3 }))
    switch (tier) {
      case 'fool':
        // The sad trombone.
        m.duck(t, 2.8, 0.35)
        this.slide(s, 59, 58.6, 0.3, 0.15)
        this.slide(s + 0.38, 58, 57.6, 0.3, 0.15)
        this.slide(s + 0.76, 57, 56.6, 0.3, 0.15)
        this.slide(s + 1.14, 56, 53, 1.2, 0.17)
        return
      case 'copper':
        m.duck(t, 1.2, 0.55)
        return climb([67, 71], 0.16, 0.14)
      case 'bronze':
        m.duck(t, 1.4, 0.5)
        climb([67, 71, 74], 0.14, 0.14)
        return coins(s + 0.5, 2, 0.3)
      case 'silver':
        m.duck(t, 1.8, 0.45)
        climb([67, 71, 74, 79], 0.13, 0.15)
        chord(s + 0.39, [55, 62, 67], 0.7, 0.055)
        return coins(s + 0.6, 5, 0.7)
      case 'golden':
        m.duck(t, 3, 0.35)
        chord(s, [60, 64, 67], 0.3, 0.07)
        chord(s + 0.36, [62, 66, 69], 0.3, 0.07)
        chord(s + 0.72, [62, 67, 71], 1.3, 0.085)
        ;[79, 83, 86, 91].forEach((n, i) => this.chime(s + 0.74 + i * 0.1, n, 0.15, -0.25 + i * 0.16))
        return coins(s + 1.1, 20, 3.6)
      case 'platinum':
        m.duck(t, 3.4, 0.3)
        harp(s, [67, 69, 71, 74, 76, 79, 81, 83])
        chord(s + 0.36, [60, 64, 67], 0.3, 0.075)
        chord(s + 0.72, [62, 66, 69], 0.3, 0.075)
        chord(s + 1.08, [62, 67, 71, 74], 1.5, 0.08)
        ;[79, 83, 86, 91].forEach((n, i) => this.chime(s + 1.1 + i * 0.1, n, 0.16, -0.3 + i * 0.2))
        return coins(s + 1.4, 24, 4)
      case 'diamond':
        m.duck(t, 4.4, 0.22)
        harp(s, [55, 59, 62, 67, 69, 71, 74, 76, 79, 81, 83, 86])
        chord(s + 0.55, [60, 64, 67], 0.34, 0.075)
        chord(s + 0.95, [62, 66, 69], 0.34, 0.075)
        chord(s + 1.35, [64, 67, 71], 0.34, 0.075)
        chord(s + 1.75, [62, 67, 71, 74, 79], 2.2, 0.08)
        harp(s + 1.8, [79, 81, 83, 86, 88, 91, 93, 95])
        ;[79, 83, 86, 91, 95].forEach((n, i) => this.chime(s + 1.78 + i * 0.1, n, 0.16, -0.4 + i * 0.2))
        // Glittering gems, falling as drawn.
        for (let i = 0; i < 26; i++) this.m.kalimba([91, 95, 98, 86][Math.floor(r() * 4)], { bus: 'sfx', when: s + 2.6 + r() * 4, gain: 0.03, pan: between(r, -0.9, 0.9), echo: 0.5 })
        return
    }
  }

  // ---- controls ------------------------------------------------------------------------------

  /** A button: one neat wooden click. */
  private tap(t: number) {
    this.wood(t, 560, 0.16)
  }

  /** Typing: a grain of gravel per letter (a softer brush when erasing). */
  private key(t: number, down: boolean) {
    if (t - this.lastType < 0.03) return
    this.lastType = t
    const r = this.m.rnd
    if (down) this.m.noise({ bus: 'sfx', when: t, hz: between(r, 1900, 2600), dur: 0.045, q: 1.2, attack: 0.001, gain: between(r, 0.18, 0.24), pan: between(r, -0.1, 0.1) })
    else this.m.noise({ bus: 'sfx', when: t, hz: 1500, to: 800, dur: 0.08, q: 0.9, gain: 0.16 })
  }

  /** Not accepted: a short, sharp "nuh-uh", two clipped buzzes a rub apart. */
  private wrong(t: number) {
    for (const [d, len] of [[0, 0.085], [0.13, 0.15]]) {
      for (const hz of [207, 220]) this.reed(t + d, hz, len, 0.1)
      this.m.noise({ bus: 'sfx', when: t + d, hz: 2600, dur: 0.025, q: 0.8, attack: 0.001, gain: 0.2 })
    }
  }

  /** A free swap before the Claim Jumper: one out, one in. */
  private swap(t: number) {
    this.chime(t, 79, 0.09, 0.15)
    this.chime(t + 0.11, 74, 0.09, -0.15)
    this.plop(t + 0.14, 0, 1, 0.5)
  }

  /** The pay clock ran down to half: "tick-tock", and a note steps down. */
  private late(t: number) {
    this.wood(t, 1150, 0.09)
    this.wood(t + 0.22, 860, 0.09)
    this.chime(t + 0.46, 67, 0.06)
    this.chime(t + 0.6, 64, 0.06)
  }

  /** Off it goes: a swish away, and a bright "sent". */
  private share(t: number) {
    this.m.noise({ bus: 'sfx', when: t, hz: 700, to: 4200, dur: 0.34, attack: 0.14, q: 0.8, gain: 0.3, pan: 0.2 })
    this.chime(t + 0.26, 86, 0.12, 0.25)
  }

  // ---- the scenery ---------------------------------------------------------------------------

  private poke(t: number, thing: Thing, pan: number) {
    const { m } = this, r = m.rnd
    switch (thing) {
      case 'water':
        this.plop(t, pan, between(r, 0.8, 1.4), 0.8)
        return this.wash(t + 0.05, 0.5, 0.14, pan)
      case 'rock':
        this.pebble(t, 0.2, pan)
        this.pebble(t + 0.09, 0.12, pan)
        return this.plop(t + 0.28, pan, 1.1, 0.3)
      case 'pan':
        this.tin(t, 0.3, pan, between(r, 0.94, 1.06))
        return this.wash(t + 0.05, 0.4, 0.08, pan)
      case 'nugs': {
        // Nugs: a happy little two-note chirrup.
        const up = between(r, 0.95, 1.1)
        m.tone({ bus: 'sfx', when: t, hz: 520 * up, to: 780 * up, dur: 0.13, attack: 0.012, type: 'triangle', gain: 0.12, pan })
        m.tone({ bus: 'sfx', when: t + 0.13, hz: 780 * up, to: 1040 * up, dur: 0.16, attack: 0.012, type: 'triangle', gain: 0.12, pan })
        return this.coin(t + 0.24, 0.03, pan)
      }
      case 'fire':
        m.noise({ bus: 'sfx', when: t, hz: 400, to: 1100, dur: 0.7, attack: 0.08, q: 0.5, gain: 0.5, pan, color: 'pink' })
        for (let i = 0; i < 16; i++) m.noise({ bus: 'sfx', when: t + r() * 0.8, hz: between(r, 1500, 5000), dur: between(r, 0.01, 0.03), q: 0.9, attack: 0.001, gain: between(r, 0.12, 0.5), pan })
        return
      case 'tent':
        m.noise({ bus: 'sfx', when: t, hz: 260, to: 700, dur: 0.22, attack: 0.02, q: 0.7, gain: 0.8, pan, color: 'pink' })
        return m.noise({ bus: 'sfx', when: t + 0.14, hz: 600, to: 240, dur: 0.3, attack: 0.02, q: 0.7, gain: 0.7, pan, color: 'pink' })
      case 'cactus':
        for (const [d, hz] of [[0, 900], [0.04, 1250], [0.08, 1600]]) m.tone({ bus: 'sfx', when: t + d, hz, to: hz * 0.9, dur: 0.12, attack: 0.001, type: 'triangle', gain: 0.14, pan })
        return
      case 'bird':
        for (let i = 0; i < 7; i++) m.noise({ bus: 'sfx', when: t + i * 0.07, hz: 700, to: 1500, dur: 0.08, attack: 0.02, q: 0.8, gain: 0.3 * (1 - i / 9), pan })
        for (let i = 0; i < 4; i++) m.tone({ bus: 'sfx', when: t + i * 0.1, hz: between(r, 3400, 4300), to: between(r, 2700, 3600), dur: 0.08, attack: 0.01, gain: 0.05, pan, echo: 0.3 })
        return
      case 'mine':
        // A tap on the timber, and the dark answers.
        this.wood(t, 260, 0.2, pan)
        for (let i = 1; i < 5; i++) m.tone({ bus: 'sfx', when: t + i * 0.23, hz: 260, to: 210, dur: 0.1, gain: 0.07 / i, pan, echo: 0.9 })
        m.tone({ bus: 'sfx', when: t + 1.1, hz: 1150, to: 2100, dur: 0.06, gain: 0.04, pan, echo: 1 })
        return
      case 'cart':
        for (let i = 0; i < 6; i++) this.coin(t + i * 0.05 + r() * 0.02, 0.04, pan + between(r, -0.1, 0.1), 1760 * between(r, 0.85, 1.3))
        return
      case 'tools':
        m.tone({ bus: 'sfx', when: t, hz: 2350, dur: 0.6, attack: 0.001, type: 'triangle', gain: 0.07, pan, echo: 0.6 })
        m.tone({ bus: 'sfx', when: t, hz: 3870, dur: 0.4, attack: 0.001, gain: 0.05, pan, echo: 0.6 })
        return m.noise({ bus: 'sfx', when: t, hz: 5200, dur: 0.02, q: 1, attack: 0.001, gain: 0.1, pan })
      case 'sand':
        return m.noise({ bus: 'sfx', when: t, hz: 2600, to: 1400, dur: 0.28, attack: 0.02, q: 0.6, gain: 0.4, pan })
      case 'cliff':
        for (let i = 0; i < 6; i++) this.pebble(t + i * (0.07 + i * 0.02), 0.11 * 0.8 ** i, pan * (1 - i * 0.05))
        return
      case 'sky':
        m.noise({ bus: 'sfx', when: t, hz: 300, to: 750, dur: 0.6, attack: 0.25, q: 0.5, gain: 0.14, pan, color: 'pink' })
        return m.noise({ bus: 'sfx', when: t + 0.5, hz: 700, to: 260, dur: 0.8, attack: 0.15, q: 0.5, gain: 0.1, pan, color: 'pink' })
    }
  }
}

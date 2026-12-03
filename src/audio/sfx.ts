// Every sound effect, built on the spot from water, stone, wood, coin and string. Musical ones are in
// G, the key of the music, so they always sit with whatever is playing.
import type { Tier } from '../engine'
import type { Cue } from './cues'
import { midiHz } from './dsp'
import type { Mixer } from './mixer'
import { BANJO, GUITAR } from './music'
import { between } from './rand'
import { soundstage, type Thing } from './soundstage'

/** How long the pan shakes after a reveal, and how fast it rocks: as drawn (SHAKE_S, sw in drawScene.ts). */
const SHAKE_S = 1.5
const ROCK = 8
/** When the verdict lands after a reveal: as the assay stamp comes down. */
const VERDICT = 0.42

const G4 = 67, A4 = 69, B4 = 71, D5 = 74, E5 = 76, G5 = 79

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

  /** A soft bell: the sound of gold being found. */
  private bell(when: number, midi: number, gain: number, pan = 0) {
    const { m } = this, hz = midiHz(midi)
    m.tone({ bus: 'sfx', when, hz, dur: 1.5, attack: 0.003, gain: gain * 0.85, pan, echo: 0.3 })
    m.tone({ bus: 'sfx', when, hz: hz * 2.005, dur: 0.9, attack: 0.002, gain: gain * 0.4, pan, echo: 0.3 })
    m.tone({ bus: 'sfx', when, hz: hz * 4.02, dur: 0.35, attack: 0.001, gain: gain * 0.16, pan, echo: 0.2 })
  }

  private banjo(when: number, midi: number, gain: number, pan = 0.1) {
    this.m.string('banjo', BANJO, midi, { bus: 'sfx', when, gain, pan, echo: 0.2 })
  }

  private guitar(when: number, midi: number, gain: number, pan = -0.1) {
    this.m.string('guitar', GUITAR, midi, { bus: 'sfx', when, gain, pan, echo: 0.18, lowpass: 3200 })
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

  /** The pan dips into the river, and a hopeful strum. */
  private start(t: number) {
    this.tin(t, 0.16)
    this.wash(t + 0.12, 1.1, 0.3)
    this.plop(t + 0.18, 0, 1.3, 0.8)
    ;[55, 59, 62, 67, 71].forEach((n, i) => this.guitar(t + 0.28 + i * 0.045, n, 0.2))
  }

  private page(t: number) {
    this.m.noise({ bus: 'sfx', when: t, hz: 2400, to: 4800, dur: 0.2, attack: 0.06, q: 0.7, gain: 0.3, pan: -0.15 })
    this.m.noise({ bus: 'sfx', when: t + 0.13, hz: 3400, to: 1500, dur: 0.16, attack: 0.01, q: 0.8, gain: 0.34, pan: 0.15 })
  }

  private camp(t: number) {
    this.steps(t, 3, 0.2, 0.14)
    ;[67, 62, 55].forEach((n, i) => this.guitar(t + 0.15 + i * 0.16, n, 0.16))
  }

  // ---- panning -------------------------------------------------------------------------------

  /** Gravel swirling in the pan, rocking in time with the drawing and settling with it. */
  private shake(t: number) {
    const { m } = this, r = m.rnd
    for (let i = 0; i < 90; i++) {
      const x = r(), at = x * SHAKE_S, left = (1 - x) ** 2
      // Louder at the ends of each rock, where the stones hit the rim.
      const swing = Math.sin(at * ROCK)
      if (r() > left * 0.9 + 0.1) continue
      this.pebble(t + at, (0.03 + 0.13 * Math.abs(swing)) * left * between(r, 0.4, 1), soundstage.pan + swing * 0.45)
    }
    for (let k = 0; k < 4; k++) {
      const at = (k * Math.PI) / ROCK, left = Math.max(0, 1 - at / SHAKE_S) ** 2
      this.wash(t + at, 0.42, 0.2 * left + 0.02, soundstage.pan + (k % 2 ? -0.4 : 0.4))
    }
    // Stones tossed over the rim, into the river.
    for (let i = 0; i < 4; i++) this.plop(t + 0.65 + r() * 0.75, soundstage.pan + (i % 2 ? 0.5 : -0.5) * between(r, 0.6, 1), between(r, 0.8, 1.3), 0.16)
  }

  /** Stayed in: a rising pair of bells, one step higher each filter, and the gold dropping in. */
  private pass(t: number, n: number, pay: number) {
    const ladder = [[G4, B4], [A4, D5], [B4, D5], [D5, G5], [E5, G5]][Math.max(0, Math.min(4, n - 1))]
    this.bell(t, ladder[0], 0.1)
    this.bell(t + 0.11, ladder[1], 0.12, 0.12)
    if (n === 5) this.bell(t + 0.22, 83, 0.1, -0.1)
    const coins = Math.max(1, Math.round((1 + n) * pay))
    for (let i = 0; i < coins; i++) this.coin(t + 0.2 + i * 0.07 + this.m.rnd() * 0.02, 0.035, between(this.m.rnd, -0.2, 0.3), 1760 * between(this.m.rnd, 0.95, 1.2))
  }

  /** Missed: the nugget slips over the rim. Low and rueful, never harsh. */
  private miss(t: number) {
    this.tin(t, 0.22, 0, 0.62)
    this.m.tone({ bus: 'sfx', when: t, hz: 110, to: 62, dur: 0.4, gain: 0.26 })
    this.banjo(t + 0.06, 59, 0.24)
    this.banjo(t + 0.24, 58, 0.22)
    this.banjo(t + 0.44, 55, 0.26)
    this.plop(t + 0.5, 0.45, 1.5, 0.45)
  }

  /** Pulled back out of the water: a swell and three quick steps up. */
  private rescue(t: number, pay: number) {
    this.wash(t, 0.7, 0.28)
    ;[62, 67, 71].forEach((n, i) => this.banjo(t + 0.14 + i * 0.09, n, 0.24))
    this.bell(t + 0.42, D5, 0.1)
    for (let i = 0; i < (pay < 1 ? 1 : 3); i++) this.coin(t + 0.5 + i * 0.08, 0.035, 0.1)
    this.plop(t + 0.36, 0, 1, 0.4)
  }

  /** The rescue missed too: it sinks, with distant thunder. */
  private bust(t: number) {
    const { m } = this
    this.plop(t, 0, 1.9, 0.8)
    for (let i = 0; i < 6; i++) m.tone({ bus: 'sfx', when: t + 0.35 + i * 0.16, hz: 420 - i * 45, to: 640 - i * 60, dur: 0.07, gain: 0.06 * (1 - i * 0.12), pan: between(m.rnd, -0.15, 0.15) })
    ;[64, 59, 55, 52].forEach((n, i) => this.guitar(t + 0.3 + i * 0.26, n, 0.24))
    m.noise({ bus: 'sfx', when: t + 0.8, hz: 130, to: 60, filter: 'lowpass', dur: 2.4, attack: 0.3, q: 0.5, gain: 0.6, color: 'pink', pan: -0.4, echo: 0.3 })
  }

  private leave(t: number) {
    this.steps(t, 5, 0.27, 0.16, true)
    ;[67, 64, 59, 55].forEach((n, i) => this.guitar(t + 0.1 + i * 0.22, n, 0.18))
  }

  // ---- the Claim Jumper ----------------------------------------------------------------------

  /** He walks in: spurs, a low string, a hawk far off. */
  private jumper(t: number) {
    const { m } = this
    for (let i = 0; i < 4; i++) {
      const at = t + i * 0.46, pan = 0.7 - i * 0.2
      m.tone({ bus: 'sfx', when: at, hz: 88, to: 48, dur: 0.16, gain: 0.26, pan, echo: 0.2 })
      for (const [d, hz] of [[0.05, 3900], [0.1, 4650], [0.16, 4200]]) m.tone({ bus: 'sfx', when: at + d, hz, dur: 0.09, attack: 0.001, type: 'triangle', gain: 0.018, pan, echo: 0.25 })
    }
    this.guitar(t + 0.1, 40, 0.5)
    this.guitar(t + 0.1, 47, 0.3)
    this.banjo(t + 1.1, 64, 0.2)
    this.banjo(t + 1.34, 63, 0.18)
    m.tone({ bus: 'sfx', when: t + 1.7, hz: 2900, to: 1900, dur: 1.4, attack: 0.12, type: 'triangle', gain: 0.012, pan: -0.5, echo: 0.9 })
  }

  /** He grabbed the wrong claim: a held breath, then the strike of the day. */
  private dodged(t: number) {
    const { m } = this
    this.drum(t)
    const hit = t + 0.62
    ;[55, 59, 62, 67, 71, 74].forEach((n, i) => this.guitar(hit + i * 0.022, n, 0.19))
    ;[67, 71, 74, 79].forEach((n, i) => this.bell(hit + i * 0.1, n, 0.095, -0.2 + i * 0.13))
    ;[79, 78, 79, 83].forEach((n, i) => this.banjo(hit + 0.42 + i * 0.11, n, 0.2))
    for (let i = 0; i < 12; i++) this.coin(hit + 0.15 + i * 0.07 + m.rnd() * 0.03, 0.035, between(m.rnd, -0.6, 0.6), 1760 * between(m.rnd, 0.9, 1.3))
  }

  /** He took yours: a twang, and half the gold sliding away. */
  private jumped(t: number) {
    const { m } = this
    this.drum(t)
    const hit = t + 0.62
    m.noise({ bus: 'sfx', when: hit - 0.05, hz: 900, to: 3800, dur: 0.22, attack: 0.1, q: 0.8, gain: 0.16, pan: 0.2 })
    this.banjo(hit + 0.06, 52, 0.34)
    this.banjo(hit + 0.06, 58, 0.24)
    m.tone({ bus: 'sfx', when: hit, hz: 130, to: 55, dur: 0.5, gain: 0.26 })
    for (let i = 0; i < 9; i++) this.coin(hit + 0.25 + i * (0.06 + i * 0.008), 0.04 * (1 - i / 11), -0.1 + i * 0.1, 1900 * 0.95 ** i)
    ;[64, 63, 59, 52].forEach((n, i) => this.guitar(hit + 0.5 + i * 0.28, n, 0.24))
  }

  /** A soft roll before the claim is settled. */
  private drum(t: number) {
    const { m } = this
    for (let i = 0; i < 9; i++) {
      const at = t + 0.56 * (1 - (1 - i / 9) ** 0.8)
      m.tone({ bus: 'sfx', when: at, hz: 125, to: 88, dur: 0.1, gain: 0.07 + i * 0.012, pan: i % 2 ? 0.08 : -0.08 })
      m.noise({ bus: 'sfx', when: at, hz: 420, dur: 0.05, q: 0.7, gain: 0.03 + i * 0.006 })
    }
  }

  private walk(t: number) {
    this.steps(t, 6, 0.3, 0.18, true)
    ;[55, 59, 62, 67].forEach((n, i) => this.guitar(t + 0.25 + i * 0.18, n, 0.2))
    this.coin(t + 0.5, 0.03)
    this.coin(t + 1.1, 0.022, 0.3)
  }

  // ---- the result ----------------------------------------------------------------------------

  /** How the pan ranked: from a rueful shrug to a canyon full of bells. */
  private tier(t: number, tier: Tier) {
    const { m } = this, r = m.rnd
    this.wash(t, 0.8, 0.2)
    const s = t + 0.3
    const strum = (at: number, notes: number[], g: number) => notes.forEach((n, i) => this.guitar(at + i * 0.025, n, g * 0.72))
    const coins = (at: number, n: number, over: number, g = 0.03) => {
      for (let i = 0; i < n; i++) this.coin(at + r() * over, g * between(r, 0.5, 1), between(r, -0.8, 0.8), 1760 * between(r, 0.85, 1.4))
    }
    switch (tier) {
      case 'fool':
        this.banjo(s, 59, 0.26)
        this.banjo(s + 0.26, 58, 0.24)
        this.banjo(s + 0.52, 57, 0.24)
        this.banjo(s + 0.82, 52, 0.3)
        this.tin(s + 1.25, 0.12, 0.2, 0.7)
        return
      case 'copper':
        ;[55, 59, 62].forEach((n, i) => this.guitar(s + i * 0.16, n, 0.24))
        this.coin(s + 0.55, 0.035, 0, 1500)
        return
      case 'bronze':
        strum(s, [55, 59, 62, 67], 0.22)
        this.bell(s + 0.3, G4, 0.09)
        this.bell(s + 0.46, B4, 0.09)
        coins(s + 0.6, 3, 0.4)
        return
      case 'silver':
        strum(s, [55, 59, 62, 67], 0.24)
        ;[67, 71, 74].forEach((n, i) => this.bell(s + 0.28 + i * 0.14, n, 0.1, -0.15 + i * 0.15))
        coins(s + 0.6, 6, 0.8)
        return
      case 'golden':
        strum(s, [48, 55, 60, 64, 67], 0.22)
        strum(s + 0.5, [50, 57, 62, 66, 69], 0.22)
        strum(s + 1, [43, 50, 55, 59, 62, 67], 0.26)
        ;[67, 71, 74, 79].forEach((n, i) => this.bell(s + 1.02 + i * 0.12, n, 0.11, -0.3 + i * 0.2))
        coins(s + 0.9, 26, 4)
        return
      case 'platinum':
        strum(s, [48, 55, 60, 64, 67], 0.22)
        strum(s + 0.45, [50, 57, 62, 66, 69], 0.24)
        strum(s + 0.9, [43, 50, 55, 59, 62, 67, 71], 0.26)
        ;[67, 71, 74, 79, 83].forEach((n, i) => this.bell(s + 0.92 + i * 0.11, n, 0.11, -0.4 + i * 0.2))
        ;[79, 83, 86, 83].forEach((n, i) => this.banjo(s + 1.55 + i * 0.11, n, 0.16))
        coins(s + 0.9, 32, 4.5)
        return
      case 'diamond':
        // A perfect pan: the whole canyon rings.
        strum(s, [48, 55, 60, 64, 67], 0.24)
        strum(s + 0.42, [50, 57, 62, 66, 69], 0.24)
        strum(s + 0.84, [40, 47, 55, 59, 64, 67], 0.24)
        strum(s + 1.26, [48, 55, 60, 64, 72], 0.24)
        strum(s + 1.68, [43, 50, 55, 59, 62, 67, 71, 74], 0.28)
        ;[67, 71, 74, 79, 83, 86, 91].forEach((n, i) => this.bell(s + 1.7 + i * 0.1, n, 0.1, -0.6 + i * 0.2))
        ;[79, 83, 86, 91, 86, 83].forEach((n, i) => this.banjo(s + 2.5 + i * 0.1, n, 0.15))
        // Glittering gems, falling as drawn.
        for (let i = 0; i < 34; i++) m.tone({ bus: 'sfx', when: s + 1.6 + r() * 5, hz: midiHz([91, 95, 98, 103, 86][Math.floor(r() * 5)]), dur: 0.5, attack: 0.001, gain: 0.014, pan: between(r, -0.9, 0.9), echo: 0.5 })
        coins(s + 1.6, 10, 2)
        return
    }
  }

  // ---- controls ------------------------------------------------------------------------------

  private tap(t: number) {
    this.wood(t, between(this.m.rnd, 350, 390), 0.22)
  }

  /** Typing: a grain of gravel per letter (a softer brush when erasing). */
  private key(t: number, down: boolean) {
    if (t - this.lastType < 0.03) return
    this.lastType = t
    const r = this.m.rnd
    if (down) this.m.noise({ bus: 'sfx', when: t, hz: between(r, 1900, 3000), dur: 0.05, q: 1.2, attack: 0.001, gain: between(r, 0.2, 0.28), pan: between(r, -0.15, 0.15) })
    else this.m.noise({ bus: 'sfx', when: t, hz: 1500, to: 800, dur: 0.08, q: 0.9, gain: 0.16 })
  }

  /** Not an answer, or it doesn't fit: two dull knocks. */
  private wrong(t: number) {
    this.wood(t, 190, 0.34, -0.05)
    this.wood(t + 0.12, 160, 0.36, 0.05)
  }

  /** A free swap before the Claim Jumper. */
  private swap(t: number) {
    this.plop(t, 0, 1, 0.7)
    this.bell(t + 0.12, D5, 0.05)
  }

  /** The pay clock ran down to half: one coin slips away, quietly. */
  private late(t: number) {
    this.coin(t, 0.026, 0.2, 1480)
    this.plop(t + 0.16, 0.3, 1.2, 0.18)
  }

  /** The telegraph office: your claim goes out on the wire. */
  private share(t: number) {
    for (const [d, len] of [[0, 0.05], [0.09, 0.05], [0.18, 0.13], [0.36, 0.05]]) {
      this.m.tone({ bus: 'sfx', when: t + d, hz: 1180, dur: len, type: 'square', hold: true, gain: 0.03, echo: 0.1 })
      this.wood(t + d, 900, 0.1)
    }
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

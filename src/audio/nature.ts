// The canyon around the pan: river, slow waves lapping the bank, wind, birds, the campfire, the
// mine, crickets and rain. Each follows what the scene is drawing (soundstage.ts): the fire crackles
// from where it burns, birds call from where they fly, and the wind you hear is the one leaning on
// the smoke.
import { campfire, crickets, rain, river } from './dsp'
import type { Mixer } from './mixer'
import { between, pick } from './rand'
import { soundstage, type Event } from './soundstage'
import { gust } from './weather'

export type Place = 'mine' | 'river'

export interface Surroundings {
  place: Place
  /** Nugs' little rain cloud (a Fool's Gold result). */
  rain: boolean
  /** The last pan: birds hush, the wind picks up. */
  tense: boolean
}

type Bird = 'wren' | 'lark' | 'dove' | 'sparrow' | 'quail' | 'hawk'

/** How often the canyon stays for the next stretch rather than falling silent. */
const PRESENCE = 0.6
/** Birdsong's level: far off, under the music. */
const BIRD = 0.6

/** The wind's level for a gust strength: silent in a breeze, so you hear only the real gusts come and go. */
export const windLevel = (w: number) => Math.max(0, w - 0.45) * 0.28

export class Nature {
  private readonly m: Mixer
  private beds: Partial<Record<'river' | 'fire' | 'rain' | 'crickets', { gain: GainNode; pan: StereoPannerNode }>> = {}
  private wind: { gain: GainNode; filter: BiquadFilterNode; whistle: GainNode; tone: BiquadFilterNode } | null = null
  private around: Surroundings = { place: 'mine', rain: false, tense: false }
  private nextBird: number
  private nextFish: number
  private nextMine: number
  private nextWave: number
  /**
   * Like the layers of an ambient piece, the canyon comes and goes: every 25–45 s it stays for the
   * next stretch (PRESENCE of the time) or falls away completely, leaving the music on its own.
   */
  private present = true
  private nextSection: number
  private ready = false

  constructor(m: Mixer) {
    this.m = m
    this.nextBird = m.now + 2.5
    this.nextWave = m.now + 3
    this.nextSection = m.now + between(m.rnd, 25, 45)
    this.nextFish = m.now + between(m.rnd, 9, 16)
    this.nextMine = m.now + 5
    soundstage.happen = (event, pan) => this.event(event, pan)
  }

  /** Renders the beds a piece at a time, so starting the sound never stalls a frame. */
  async prepare(pause: () => Promise<void>) {
    const { m } = this, sr = m.ctx.sampleRate
    this.startWind()
    await pause()
    this.beds.river = m.loop(m.buffer(river(sr, 11, m.rnd)), 'nature')
    this.ready = true
    this.settle(2.5)
    await pause()
    this.beds.fire = m.loop(m.buffer([campfire(sr, 9, m.rnd)]), 'nature')
    await pause()
    this.beds.crickets = m.loop(m.buffer(crickets(sr, 13, m.rnd)), 'nature')
    await pause()
    this.beds.rain = m.loop(m.buffer(rain(sr, 6, m.rnd)), 'nature')
    this.settle(2)
  }

  set(around: Surroundings) {
    this.around = around
    // Rain and the last pan always have their sounds.
    if ((around.rain || around.tense) && !this.present) this.come(true, 2)
    if (this.ready) this.settle(1.2)
  }

  /** The canyon comes back (over `secs`) or falls away. */
  private come(present: boolean, secs: number) {
    this.present = present
    this.m.present('nature', present ? 1 : 0, secs)
  }

  /** Crossfades the beds to suit the place. */
  private settle(secs: number) {
    const { place, rain: wet, tense } = this.around
    const at = this.m.now
    const level = (b: keyof typeof this.beds, v: number) => this.beds[b]?.gain.gain.setTargetAtTime(v, at, secs / 3)
    level('river', place === 'river' ? 0.08 : 0.04)
    level('fire', place === 'river' ? (tense ? 0.06 : 0.04) : 0)
    level('crickets', wet ? 0 : place === 'river' ? 0.016 : 0.02)
    level('rain', wet ? 0.085 : 0)
  }

  private startWind() {
    const { m } = this, { ctx } = m
    const src = ctx.createBufferSource()
    src.buffer = m.noiseBuffer('pink')
    src.loop = true
    const filter = ctx.createBiquadFilter(), gain = ctx.createGain()
    filter.type = 'bandpass'
    filter.frequency.value = 420
    filter.Q.value = 0.55
    gain.gain.value = 0
    // Dulled, so a gust is a breath and not a hiss.
    const dull = ctx.createBiquadFilter()
    dull.type = 'lowpass'
    dull.frequency.value = 900
    dull.Q.value = 0.4
    src.connect(filter).connect(dull).connect(gain).connect(m.buses.nature)
    // A faint whistle over the canyon rim when it really blows.
    const tone = ctx.createBiquadFilter(), whistle = ctx.createGain()
    tone.type = 'bandpass'
    tone.frequency.value = 620
    tone.Q.value = 14
    whistle.gain.value = 0
    src.connect(tone).connect(whistle).connect(m.buses.nature)
    src.start()
    this.wind = { gain, filter, whistle, tone }
  }

  /** Call several times a second: follows the wind and the scene, and lets things happen. `clock` is the scene's clock in seconds. */
  tick(clock: number) {
    const { m } = this, t = m.now
    if (this.wind) {
      const w = Math.min(1, gust(clock) + (this.around.tense ? 0.22 : 0))
      this.wind.gain.gain.setTargetAtTime(windLevel(w), t, 0.6)
      this.wind.filter.frequency.setTargetAtTime(330 + w * 620, t, 0.4)
      this.wind.whistle.gain.setTargetAtTime(Math.max(0, w - 0.7) * 0.1, t, 0.6)
      this.wind.tone.frequency.setTargetAtTime(480 + w * 330, t, 0.6)
    }
    if (!this.ready) return
    this.beds.fire?.pan.pan.setTargetAtTime(soundstage.fire * 0.8, t, 0.3)
    if (t >= this.nextSection) {
      const stay = this.around.rain || this.around.tense || m.rnd() < PRESENCE
      if (stay !== this.present) this.come(stay, stay ? 5 : 7)
      this.nextSection = t + between(m.rnd, 25, 45)
    }
    // While the canyon is away, nothing in it happens.
    if (!this.present) return
    if (t >= this.nextWave) {
      this.wave(this.around.place === 'river' ? 1 : 0.6)
      this.nextWave = t + between(m.rnd, 18, 35)
    }
    if (t >= this.nextBird) {
      // Birds hush in the rain and on the last pan.
      const quiet = this.around.rain || this.around.tense
      if (!quiet) this.bird()
      this.nextBird = t + (quiet ? 4 : between(m.rnd, 8, 18))
    }
    if (t >= this.nextFish) {
      if (!this.around.rain) {
        const x = soundstage.fish()
        if (x !== null) this.fish(x)
      }
      this.nextFish = t + between(m.rnd, 14, 30)
    }
    if (t >= this.nextMine) {
      if (this.around.place === 'mine') this.mine()
      this.nextMine = t + between(m.rnd, 3.5, 8)
    }
  }

  /** Something small happened in the scene. */
  private event(kind: Event, pan: number) {
    const { m } = this, r = m.rnd, when = m.now + 0.05
    if (!this.ready || !this.present || m.ctx.state !== 'running') return
    switch (kind) {
      case 'train':
        // A whistle, miles off: three notes breathing together, twice.
        for (const [d, len] of [[1.5, 1.1], [2.9, 2.2]]) for (const hz of [370, 440, 554]) m.tone({ bus: 'nature', when: when + d, hz: hz * 0.985, to: hz, dur: len, attack: 0.18, hold: true, type: 'triangle', gain: 0.012, pan: pan * 0.6, echo: 0.9 })
        for (let i = 0; i < 26; i++) m.noise({ bus: 'nature', when: when + 4.5 + i * 0.42, hz: 420, dur: 0.16, q: 0.8, gain: 0.022 * Math.sin((i / 26) * Math.PI), pan: pan * (0.6 - i * 0.04), echo: 0.4 })
        return
      case 'ducks':
        for (let i = 0; i < 5; i++) { const at = when + 2 + i * 0.28 + (i > 2 ? 2.2 : 0); m.tone({ bus: 'nature', when: at, hz: 520, to: 360, dur: 0.16, attack: 0.02, type: 'sawtooth', gain: 0.011, pan, echo: 0.25 }) }
        return
      case 'hawk':
        return this.bird('hawk', pan)
      case 'bats':
        for (let i = 0; i < 12; i++) m.tone({ bus: 'nature', when: when + i * 0.13 + r() * 0.06, hz: between(r, 5200, 6800), to: between(r, 4200, 5600), dur: 0.04, gain: 0.012, pan, echo: 0.5 })
        for (let i = 0; i < 14; i++) m.noise({ bus: 'nature', when: when + i * 0.09, hz: 800, to: 1300, dur: 0.05, attack: 0.015, q: 0.8, gain: 0.03, pan, echo: 0.3 })
        return
      case 'tumbleweed':
        for (let i = 0; i < 16; i++) m.noise({ bus: 'nature', when: when + i * 0.33 + r() * 0.1, hz: between(r, 1400, 2600), dur: 0.12, attack: 0.03, q: 0.8, gain: 0.03 * (1 - i / 20), pan: pan + i * 0.1 })
        return
      case 'lizard':
        for (const d of [0, 1.5, 3.1]) for (let i = 0; i < 9; i++) m.noise({ bus: 'nature', when: when + d + i * 0.07, hz: 3200, dur: 0.03, q: 1.2, gain: 0.022, pan })
        return
      case 'dog':
        for (const d of [0.7, 1, 2.9]) m.tone({ bus: 'nature', when: when + d, hz: 1900, to: 1350, dur: 0.09, attack: 0.006, type: 'triangle', gain: 0.03, pan, echo: 0.3 })
        return
      case 'dragonfly':
        m.tone({ bus: 'nature', when, hz: 92, to: 118, dur: 3.5, attack: 0.8, type: 'sawtooth', gain: 0.004, pan })
        return
      case 'star':
        for (const [i, n] of [91, 95, 98].entries()) m.kalimba(n, { bus: 'nature', when: when + i * 0.12, gain: 0.025, pan, echo: 0.7 })
        return
      case 'miner':
        for (let i = 0; i < 4; i++) { m.tone({ bus: 'nature', when: when + 1.12 + i * 1.1, hz: 2350, dur: 0.24, type: 'triangle', gain: 0.012, pan, echo: 1 }); m.tone({ bus: 'nature', when: when + 1.12 + i * 1.1, hz: 3870, dur: 0.15, gain: 0.008, pan, echo: 1 }) }
        return
      case 'log':
      case 'butterfly':
        return
    }
  }

  /** A slow wave laps the bank: a low swell of water rising and falling, then the hiss of it drawing back over the sand. */
  private wave(level: number) {
    const { m } = this, r = m.rnd, when = m.now + 0.05, pan = between(r, -0.6, 0.6), size = between(r, 0.7, 1.1) * level
    m.noise({ bus: 'nature', when, color: 'pink', filter: 'lowpass', hz: 320, to: 620, dur: 2.8, attack: 1.3, q: 0.4, gain: 0.15 * size, pan, echo: 0.25 })
    m.noise({ bus: 'nature', when: when + 1.2, color: 'pink', hz: 1500, to: 700, dur: 2.2, attack: 0.5, q: 0.5, gain: 0.04 * size, pan: pan * 0.7, echo: 0.3 })
  }

  /** A fish turns over in the river. */
  fish(pan: number) {
    const { m } = this, when = m.now + 0.02
    m.tone({ bus: 'nature', when, hz: 260, to: 720, dur: 0.11, gain: 0.1, pan, echo: 0.1 })
    m.noise({ bus: 'nature', when: when + 0.03, hz: 900, to: 420, dur: 0.45, attack: 0.025, q: 0.7, gain: 0.2, pan, echo: 0.15 })
    m.tone({ bus: 'nature', when: when + 0.26, hz: 420, to: 1150, dur: 0.07, gain: 0.05, pan })
  }

  /** Sounds from the dark: drips, a creaking lantern, someone's pick a long way in. */
  private mine() {
    const { m } = this, when = m.now + 0.05, pan = soundstage.mine * 0.8, what = m.rnd()
    if (what < 0.6) {
      m.tone({ bus: 'nature', when, hz: between(m.rnd, 900, 1500), to: between(m.rnd, 1800, 2500), dur: 0.06, gain: 0.04, pan, echo: 0.9 })
    } else if (what < 0.8) {
      for (let i = 0; i < 2; i++) m.tone({ bus: 'nature', when: when + i * 0.55, hz: 320 + i * 40, to: 380 - i * 30, dur: 0.34, attack: 0.1, type: 'sawtooth', gain: 0.005, pan, echo: 0.4 })
    } else {
      const n = 2 + Math.floor(m.rnd() * 3)
      for (let i = 0; i < n; i++) {
        const at = when + i * 0.85
        m.tone({ bus: 'nature', when: at, hz: 2350, dur: 0.2, type: 'triangle', gain: 0.009, pan, echo: 1 })
        m.tone({ bus: 'nature', when: at, hz: 3870, dur: 0.13, gain: 0.006, pan, echo: 1 })
      }
    }
  }

  /** A bird calls from where one is flying (or from the canyon, off to one side). */
  bird(kind?: Bird, pan?: number) {
    const { m } = this
    const flying = soundstage.birds
    const where = pan ?? (flying.length && m.rnd() < 0.6 ? pick(m.rnd, flying) : between(m.rnd, -0.8, 0.8))
    this.call(kind ?? pick(m.rnd, ['wren', 'wren', 'lark', 'lark', 'dove', 'sparrow', 'sparrow', 'quail', 'hawk']), m.now + 0.03, where)
  }

  private call(kind: Bird, when: number, pan: number) {
    const { m } = this, r = m.rnd
    const whistle = (at: number, hz: number, to: number, dur: number, gain: number, echo = 0.3) => {
      m.tone({ bus: 'nature', when: when + at, hz, to, dur: dur * 1.35, attack: Math.min(0.03, dur * 0.3), gain: gain * 1.35 * BIRD, pan, echo })
      m.tone({ bus: 'nature', when: when + at, hz: hz * 2, to: to * 2, dur: dur * 0.7, attack: 0.02, gain: gain * 0.1 * BIRD, pan, echo })
    }
    switch (kind) {
      case 'wren': {
        // The canyon wren: a cascade of falling, slowing whistles.
        let at = 0, hz = between(r, 4300, 4900)
        const n = 8 + Math.floor(r() * 4)
        for (let i = 0; i < n; i++) {
          whistle(at, hz, hz * 0.84, 0.1 + i * 0.009, 0.04, 0.5)
          at += 0.12 + i * 0.016
          hz *= 0.905
        }
        break
      }
      case 'lark': {
        // A meadowlark: a few flute notes and a tumble at the end.
        const base = between(r, 2200, 2600)
        for (const [at, k, to, d] of [[0, 1.25, 1.2, 0.24], [0.28, 1.0, 1.02, 0.2], [0.52, 1.4, 1.1, 0.16], [0.7, 1.2, 0.92, 0.13], [0.84, 1.32, 1.0, 0.1], [0.95, 1.1, 0.86, 0.12]]) whistle(at, base * k, base * to, d, 0.042)
        break
      }
      case 'dove':
        // A mourning dove, low and far away.
        for (const [at, hz, to, d, g] of [[0, 440, 560, 0.3, 0.035], [0.34, 600, 520, 0.55, 0.06], [1.15, 505, 490, 0.5, 0.05], [1.85, 500, 485, 0.5, 0.045]]) m.tone({ bus: 'nature', when: when + at, hz, to, dur: d * 1.6, attack: 0.09, gain: g * 1.3 * BIRD, pan, echo: 0.45 })
        break
      case 'sparrow': {
        const n = 2 + Math.floor(r() * 4)
        for (let i = 0; i < n; i++) { const hz = between(r, 3600, 4700); whistle(i * between(r, 0.15, 0.24), hz, hz * between(r, 0.72, 1.2), 0.07, 0.03, 0.2) }
        break
      }
      case 'quail':
        // "Chi-CA-go."
        for (const [at, hz, to, d] of [[0, 900, 1150, 0.13], [0.2, 1250, 1750, 0.22], [0.48, 1400, 820, 0.24]]) m.tone({ bus: 'nature', when: when + at, hz, to, dur: d * 1.3, attack: 0.02, type: 'triangle', gain: 0.045 * BIRD, pan, echo: 0.4 })
        break
      case 'hawk':
        m.tone({ bus: 'nature', when, hz: 2900, to: 1900, dur: 1.5, attack: 0.12, type: 'triangle', gain: 0.018 * BIRD, pan, echo: 0.9 })
        m.noise({ bus: 'nature', when, hz: 2800, to: 1900, dur: 1.3, q: 9, attack: 0.1, gain: 0.04 * BIRD, pan, echo: 0.8 })
        break
    }
  }
}

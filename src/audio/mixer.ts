// The mixing desk: three buses (music, nature, effects), a shared canyon echo and a gentle limiter,
// plus the few playing helpers every sound is built from. Takes any audio context, so the same code
// plays live and renders offline.
import { canyon, chime, felt, kalimba, midiHz, pluck, pink, seamless, white, type PluckStyle } from './dsp'
import { between, type Rnd } from './rand'

export type Bus = 'music' | 'nature' | 'sfx'

export interface Route {
  bus: Bus
  when?: number
  gain?: number
  /** −1 left … 1 right. */
  pan?: number
  /** How much goes to the canyon echo. */
  echo?: number
}

export class Mixer {
  readonly ctx: BaseAudioContext
  readonly rnd: Rnd
  readonly master: GainNode
  private readonly bed: GainNode
  readonly buses: Record<Bus, GainNode>
  private readonly echoIn: Record<Bus, GainNode>
  /** A second fader on each bus (and its echo), for coming and going, apart from the player's volume. */
  private readonly presence: Record<Bus, GainNode[]>
  private readonly noises: Record<'white' | 'pink', AudioBuffer>
  private readonly strings = new Map<string, AudioBuffer>()

  constructor(ctx: BaseAudioContext, rnd: Rnd) {
    this.ctx = ctx
    this.rnd = rnd
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -9
    limiter.knee.value = 8
    limiter.ratio.value = 8
    limiter.attack.value = 0.004
    limiter.release.value = 0.22
    limiter.connect(ctx.destination)
    this.master = ctx.createGain()
    this.master.connect(limiter)
    const hall = ctx.createConvolver()
    hall.normalize = false
    hall.buffer = this.buffer(canyon(ctx.sampleRate, 2.4, rnd))
    hall.connect(this.master)
    // Each bus: its fader, then its presence fader (and, for nature, a gentle low-pass, so the
    // canyon never hisses or shrills over the music).
    const chain = (to: AudioNode, dark: boolean) => {
      const g = ctx.createGain(), p = ctx.createGain()
      let last: AudioNode = g.connect(p)
      if (dark) {
        const f = ctx.createBiquadFilter()
        f.type = 'lowpass'
        f.frequency.value = 4800
        f.Q.value = 0.5
        last = p.connect(f)
      }
      last.connect(to)
      return [g, p] as const
    }
    // Music and nature share a bed that ducks under important effects.
    this.bed = ctx.createGain()
    this.bed.connect(this.master)
    const [music, musicP] = chain(this.bed, false), [nature, natureP] = chain(this.bed, true), [sfx, sfxP] = chain(this.master, false)
    const [musicE, musicEP] = chain(hall, false), [natureE, natureEP] = chain(hall, true), [sfxE, sfxEP] = chain(hall, false)
    this.buses = { music, nature, sfx }
    this.echoIn = { music: musicE, nature: natureE, sfx: sfxE }
    this.presence = { music: [musicP, musicEP], nature: [natureP, natureEP], sfx: [sfxP, sfxEP] }
    this.noises = { white: this.buffer([white(ctx.sampleRate * 3, rnd)]), pink: this.buffer([seamless(pink(ctx.sampleRate * 4, rnd), ctx.sampleRate * 0.5)]) }
  }

  get now() {
    return this.ctx.currentTime
  }

  /** Sets a bus's fader (and its echo) at once. */
  open(bus: Bus, level: number) {
    for (const p of this.params(bus)) {
      p.cancelScheduledValues(this.now)
      p.setValueAtTime(level, this.now)
    }
  }

  /** Moves a bus's fader (and its echo) over `secs`. */
  fade(bus: Bus, level: number, secs = 0.4) {
    for (const p of this.params(bus)) p.setTargetAtTime(level, this.now, secs / 3)
  }

  /** Brings a bus in (1) or lets it fall away (0) over `secs`, whatever the player's volume. */
  present(bus: Bus, level: number, secs: number) {
    for (const g of this.presence[bus]) g.gain.setTargetAtTime(level, this.now, secs / 3)
  }

  /** Lowers music and nature to `depth` for `secs`, so an effect reads clearly. */
  duck(when: number, secs: number, depth: number) {
    const p = this.bed.gain
    p.cancelScheduledValues(when)
    p.setTargetAtTime(depth, when, 0.05)
    p.setTargetAtTime(1, when + secs, 0.5)
  }

  private params(bus: Bus) {
    return [this.buses[bus].gain, this.echoIn[bus].gain]
  }

  buffer(chs: Float32Array<ArrayBuffer>[]): AudioBuffer {
    const b = this.ctx.createBuffer(chs.length, chs[0].length, this.ctx.sampleRate)
    chs.forEach((c, i) => b.copyToChannel(c, i))
    return b
  }

  /** Where a sound goes: gain → pan → bus, with a share to the echo. Returns the gain to feed. */
  out({ bus, pan = 0, echo = 0 }: Route): GainNode {
    const g = this.ctx.createGain()
    const p = this.ctx.createStereoPanner()
    p.pan.value = Math.max(-1, Math.min(1, pan))
    g.connect(p).connect(this.buses[bus])
    if (echo > 0) {
      const s = this.ctx.createGain()
      s.gain.value = echo
      p.connect(s).connect(this.echoIn[bus])
    }
    return g
  }

  /** Plays a buffer once. */
  play(buf: AudioBuffer, r: Route & { rate?: number; offset?: number; dur?: number; lowpass?: number }) {
    const when = r.when ?? this.now
    const s = this.ctx.createBufferSource()
    s.buffer = buf
    s.playbackRate.value = r.rate ?? 1
    const g = this.out(r)
    g.gain.value = r.gain ?? 1
    let node: AudioNode = s
    if (r.lowpass) {
      const f = this.ctx.createBiquadFilter()
      f.type = 'lowpass'
      f.frequency.value = r.lowpass
      node = s.connect(f)
    }
    node.connect(g)
    s.start(when, r.offset ?? 0, r.dur)
  }

  /** A plucked note. Strings are rendered once each and kept. */
  string(kind: string, style: PluckStyle, midi: number, r: Route & { lowpass?: number }) {
    const key = `${kind}:${midi}`
    let b = this.strings.get(key)
    if (!b) this.strings.set(key, (b = this.buffer([pluck(this.ctx.sampleRate, midiHz(midi), style, this.rnd)])))
    this.play(b, r)
  }

  private note(kind: 'felt' | 'kalimba' | 'chime', midi: number): AudioBuffer {
    const key = `${kind}:${midi}`
    let b = this.strings.get(key)
    if (!b) this.strings.set(key, (b = this.buffer([{ felt, kalimba, chime }[kind](this.ctx.sampleRate, midiHz(midi))])))
    return b
  }

  private struck(kind: 'felt' | 'kalimba' | 'chime', midi: number, r: Route & { lowpass?: number }) {
    this.play(this.note(kind, midi), r)
  }

  /** Renders notes ahead, one per idle moment, so a run of them isn't built mid-animation. */
  prepare(kind: 'kalimba' | 'chime', midis: readonly number[]) {
    if (typeof requestIdleCallback !== 'function') return
    const next = (i: number) => {
      if (i < midis.length)
        requestIdleCallback(() => {
          this.note(kind, midis[i])
          next(i + 1)
        })
    }
    next(0)
  }

  felt(midi: number, r: Route & { lowpass?: number }) {
    this.struck('felt', midi, r)
  }

  kalimba(midi: number, r: Route & { lowpass?: number }) {
    this.struck('kalimba', midi, r)
  }

  chime(midi: number, r: Route & { lowpass?: number }) {
    this.struck('chime', midi, r)
  }

  /** A tone that glides from `hz` to `to` and fades. */
  tone(r: Route & { hz: number; to?: number; dur: number; attack?: number; type?: OscillatorType; wave?: PeriodicWave; hold?: boolean }) {
    const when = r.when ?? this.now, attack = r.attack ?? 0.004, end = when + r.dur
    const o = this.ctx.createOscillator()
    if (r.wave) o.setPeriodicWave(r.wave)
    else o.type = r.type ?? 'sine'
    o.frequency.setValueAtTime(r.hz, when)
    if (r.to) o.frequency.exponentialRampToValueAtTime(r.to, end)
    const g = this.out(r), level = r.gain ?? 0.2
    g.gain.setValueAtTime(0, when)
    g.gain.linearRampToValueAtTime(level, when + attack)
    if (r.hold) {
      g.gain.setValueAtTime(level, Math.max(when + attack, end - 0.05))
      g.gain.linearRampToValueAtTime(0, end)
    } else g.gain.exponentialRampToValueAtTime(Math.max(1e-4, level * 1e-3), end)
    o.connect(g)
    o.start(when)
    o.stop(end + 0.02)
    return o
  }

  /** A burst of filtered noise: splashes, rustles, gravel. */
  noise(r: Route & { dur: number; hz: number; to?: number; q?: number; attack?: number; filter?: BiquadFilterType; color?: 'white' | 'pink' }) {
    const when = r.when ?? this.now, attack = r.attack ?? 0.003, end = when + r.dur
    const s = this.ctx.createBufferSource()
    s.buffer = this.noises[r.color ?? 'white']
    s.loop = true
    const f = this.ctx.createBiquadFilter()
    f.type = r.filter ?? 'bandpass'
    f.Q.value = r.q ?? 1
    f.frequency.setValueAtTime(r.hz, when)
    if (r.to) f.frequency.exponentialRampToValueAtTime(r.to, end)
    const g = this.out(r), level = r.gain ?? 0.2
    g.gain.setValueAtTime(0, when)
    g.gain.linearRampToValueAtTime(level, when + attack)
    g.gain.exponentialRampToValueAtTime(Math.max(1e-4, level * 1e-3), end)
    s.connect(f).connect(g)
    s.start(when, between(this.rnd, 0, 2))
    s.stop(end + 0.02)
  }

  /** A looping bed with its own gain (starts silent). */
  loop(buf: AudioBuffer, bus: Bus): { gain: GainNode; pan: StereoPannerNode } {
    const s = this.ctx.createBufferSource()
    s.buffer = buf
    s.loop = true
    const gain = this.ctx.createGain(), pan = this.ctx.createStereoPanner()
    gain.gain.value = 0
    s.connect(gain).connect(pan).connect(this.buses[bus])
    s.start(this.now, between(this.rnd, 0, buf.duration * 0.9))
    return { gain, pan }
  }

  noiseBuffer(color: 'white' | 'pink') {
    return this.noises[color]
  }
}

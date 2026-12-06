// The game's sound: one engine for the page. It starts on the player's first tap or key (browsers
// allow no sound before that), follows the game through `follow` and `cue`, and remembers the
// player's volumes in this browser.
import type { Cue } from './cues'
import type { Engine } from './engine'
import type { Bus } from './mixer'
import type { Mood } from './music'
import type { Surroundings } from './nature'
import { mulberry } from './rand'
import { loudness, readSettings, type SoundSettings } from './settings'

const KEY = 'panful:sound'
const BUSES = ['music', 'nature', 'sfx'] as const
/** Each bus at full volume. */
const FULL: Record<Bus, number> = { music: 1.25, nature: 1, sfx: 1 }

const load = () => {
  try {
    return readSettings(localStorage.getItem(KEY))
  } catch {
    return readSettings(null)
  }
}

const loadEngine = () => import('./engine')

class Sound {
  private settings = load()
  private readonly listeners = new Set<() => void>()
  private engine: Engine | null = null
  private failed = false
  /** The audio clock, opened by the first tap (browsers allow it only then). */
  private ctx: AudioContext | null = null
  /** The last cue asked for while the engine was still loading, and when. */
  private waiting: { cue: Cue; at: number } | null = null
  private timer: number | undefined
  private mood: Mood = 'camp'
  private stage = 0
  private around: Surroundings = { place: 'mine', rain: false, tense: false }

  // ---- settings (an external store for React) ------------------------------------------------
  get = () => this.settings
  subscribe = (l: () => void) => {
    this.listeners.add(l)
    return () => void this.listeners.delete(l)
  }
  set(change: Partial<SoundSettings>) {
    this.settings = { ...this.settings, ...change }
    try {
      localStorage.setItem(KEY, JSON.stringify(this.settings))
    } catch {
      // Not remembered, then.
    }
    if (this.settings.on) this.wake()
    this.level(0.25)
    this.listeners.forEach((l) => l())
  }

  // ---- the game ------------------------------------------------------------------------------
  follow(mood: Mood, stage: number, around: Surroundings) {
    this.mood = mood
    this.stage = stage
    this.around = around
    const e = this.engine
    if (!e) return
    e.band.mood = mood
    e.band.stage = stage
    e.nature.set(around)
  }

  cue(c: Cue) {
    if (!this.settings.on || this.settings.sfx === 0 || document.hidden) return
    const e = this.engine
    if (!e) {
      if (this.ctx) this.waiting = { cue: c, at: performance.now() }
      return
    }
    // Built just after the frame showing the move: a pan's sound is dozens of little audio nodes,
    // and making them in the same frame held its picture up. Timed from now, so it lands as before.
    const at = e.mixer.now
    requestAnimationFrame(() => setTimeout(() => e.sfx.play(c, at), 0))
  }

  // ---- starting and stopping -----------------------------------------------------------------
  /** Starts (or resumes) the sound. Call from a tap or key press. */
  wake = () => {
    if (!this.settings.on || document.hidden) return
    if (!this.ctx) this.open()
    if (this.ctx && this.ctx.state !== 'running') void this.ctx.resume().catch(() => undefined)
    const e = this.engine
    if (!e) return
    if (this.timer === undefined) {
      e.band.restart()
      this.timer = window.setInterval(this.tick, 150)
    }
  }

  /** Silent while the page is hidden. */
  private visibility = () => {
    if (document.hidden) this.sleep()
    else this.wake()
  }

  private sleep() {
    window.clearInterval(this.timer)
    this.timer = undefined
    void this.ctx?.suspend().catch(() => undefined)
  }

  /** Fetches the engine ahead of the first tap, once the page has nothing better to do. */
  preload() {
    if (this.settings.on) void loadEngine().catch(() => undefined)
  }

  private open() {
    if (this.failed) return
    try {
      const ctx = (this.ctx = new AudioContext({ latencyHint: 'interactive' }))
      document.addEventListener('visibilitychange', this.visibility)
      loadEngine().then(
        (m) => this.build(ctx, m.createEngine),
        () => (this.ctx = null), // offline for a moment: the next tap tries again
      )
    } catch {
      this.failed = true
    }
  }

  private build(ctx: AudioContext, create: typeof import('./engine').createEngine) {
    try {
      this.engine = create(ctx, mulberry((Date.now() ^ (Math.random() * 0x7fffffff)) | 0))
      const { mixer, nature } = this.engine
      // Fade in from silence; the effects are there at once.
      mixer.master.gain.value = 1
      for (const b of BUSES) mixer.open(b, 0)
      this.level(1.2)
      mixer.open('sfx', loudness(this.settings.sfx) * FULL.sfx)
      this.follow(this.mood, this.stage, this.around)
      void nature.prepare(() => new Promise((done) => window.setTimeout(done, 60)))
      this.wake()
      // What was asked for while it loaded, if that was only a moment ago.
      if (this.waiting && performance.now() - this.waiting.at < 400) this.cue(this.waiting.cue)
      this.waiting = null
    } catch {
      // No Web Audio here: the game plays on in silence.
      this.failed = true
      this.engine = null
    }
  }

  private level(secs: number) {
    const e = this.engine
    if (!e) return
    const s = this.settings
    e.mixer.master.gain.setTargetAtTime(s.on ? 1 : 0, e.ctx.currentTime, secs / 3)
    for (const b of BUSES) e.mixer.fade(b, loudness(s[b]) * FULL[b], secs)
    // Turned off: let it fade, then stop the engine (and the battery drain) altogether.
    if (!s.on) window.setTimeout(() => !this.settings.on && this.sleep(), 600)
  }

  private tick = () => {
    const e = this.engine
    if (!e || e.ctx.state !== 'running') return
    if (this.settings.music > 0) e.band.schedule(e.ctx.currentTime + 0.9)
    else e.band.restart()
    if (this.settings.nature > 0) e.nature.tick(performance.now() / 1000)
  }
}

export const sound = new Sound()

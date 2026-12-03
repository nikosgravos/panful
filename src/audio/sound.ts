// The game's sound: one engine for the page. It starts on the player's first tap or key (browsers
// allow no sound before that), follows the game through `follow` and `cue`, and remembers the
// player's volumes in this browser.
import type { Cue } from './cues'
import { Mixer, type Bus } from './mixer'
import { Band, type Mood } from './music'
import { Nature, type Surroundings } from './nature'
import { mulberry } from './rand'
import { loudness, readSettings, type SoundSettings } from './settings'
import { Sfx } from './sfx'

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

interface Engine {
  ctx: AudioContext
  mixer: Mixer
  band: Band
  nature: Nature
  sfx: Sfx
}

class Sound {
  private settings = load()
  private readonly listeners = new Set<() => void>()
  private engine: Engine | null = null
  private failed = false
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
    const e = this.engine
    if (!e || !this.settings.on || this.settings.sfx === 0 || document.hidden) return
    e.sfx.play(c)
  }

  // ---- starting and stopping -----------------------------------------------------------------
  /** Starts (or resumes) the sound. Call from a tap or key press. */
  wake = () => {
    if (!this.settings.on || document.hidden) return
    if (!this.engine) this.build()
    const e = this.engine
    if (!e) return
    if (e.ctx.state !== 'running') void e.ctx.resume().catch(() => undefined)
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
    void this.engine?.ctx.suspend().catch(() => undefined)
  }

  private build() {
    if (this.failed) return
    try {
      const ctx = new AudioContext({ latencyHint: 'interactive' })
      const mixer = new Mixer(ctx, mulberry((Date.now() ^ (Math.random() * 0x7fffffff)) | 0))
      const nature = new Nature(mixer)
      this.engine = { ctx, mixer, band: new Band(mixer), nature, sfx: new Sfx(mixer) }
      // Fade in from silence; the effects are there at once.
      mixer.master.gain.value = 1
      for (const b of BUSES) mixer.open(b, 0)
      this.level(1.2)
      mixer.open('sfx', loudness(this.settings.sfx) * FULL.sfx)
      this.follow(this.mood, this.stage, this.around)
      void nature.prepare(() => new Promise((done) => window.setTimeout(done, 60)))
      document.addEventListener('visibilitychange', this.visibility)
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

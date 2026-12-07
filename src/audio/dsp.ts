// Sound made from arithmetic: pure functions that fill sample arrays. No files to download, nothing
// to license. The player (mixer.ts) wraps these in audio buffers.
import { between, type Rnd } from './rand'

export const midiHz = (m: number) => 440 * 2 ** ((m - 69) / 12)

export interface PluckStyle {
  seconds: number
  /** Seconds to fade by 60 dB. */
  ring: number
  /** 0 soft fingertip … 1 hard pick. */
  bright: number
  /** Where along the string it is plucked (0–0.5): nearer the bridge is twangier. */
  at: number
}

/** A plucked string (Karplus–Strong, tuned with an all-pass): guitar and bass. */
export function pluck(sr: number, hz: number, style: PluckStyle, rnd: Rnd): Float32Array<ArrayBuffer> {
  const n = Math.floor(sr * style.seconds), out = new Float32Array(n)
  // The averaging filter delays half a sample; the all-pass makes up the fraction left over.
  const period = sr / hz - 0.5
  let len = Math.floor(period), frac = period - len
  if (frac < 0.1) { len -= 1; frac += 1 }
  const ap = (1 - frac) / (1 + frac)
  const line = new Float32Array(len)
  // The pick: noise, softened for a fingertip, notched by where the string is plucked.
  let lp = 0
  const raw = new Float32Array(len)
  for (let i = 0; i < len; i++) { lp += (0.12 + 0.88 * style.bright) * (rnd() * 2 - 1 - lp); raw[i] = lp }
  const notch = Math.max(1, Math.round(len * style.at))
  let mean = 0
  for (let i = 0; i < len; i++) { line[i] = raw[i] - 0.85 * raw[(i - notch + len) % len]; mean += line[i] }
  mean /= len
  for (let i = 0; i < len; i++) line[i] -= mean
  const loss = 10 ** (-3 / (hz * style.ring))
  let prev = 0, apX = 0, apY = 0, peak = 1e-6
  for (let i = 0, p = 0; i < n; i++) {
    const x = line[p]
    // A hair of fade-in, then measured, so every note peaks the same.
    const v = x * Math.min(1, i / (sr * 0.0015))
    out[i] = v
    const avg = loss * 0.5 * (x + prev)
    prev = x
    const y = ap * avg + apX - ap * apY
    apX = avg; apY = y
    line[p] = y
    if (++p === len) p = 0
    if (Math.abs(v) > peak) peak = Math.abs(v)
  }
  const fade = Math.min(n, Math.floor(sr * 0.08))
  for (let i = 0; i < n; i++) out[i] *= (1 / peak) * (i > n - fade ? (n - i) / fade : 1)
  return out
}

/** A note built from a few fading partials: [multiple of the pitch, level, seconds to fade by 60 dB]. */
export function struck(sr: number, hz: number, seconds: number, partials: readonly (readonly [number, number, number])[], attack: number): Float32Array<ArrayBuffer> {
  const n = Math.floor(sr * seconds), out = new Float32Array(n)
  for (const [k, level, fade] of partials) {
    const w = (2 * Math.PI * hz * k) / sr
    if (hz * k > sr * 0.45) continue
    // A decaying sine by recurrence: two multiplications a sample instead of a sine and a power.
    const r = 10 ** (-3 / (sr * fade)), c = 2 * r * Math.cos(w), d = r * r
    let before = 0, y = level * r * Math.sin(w)
    for (let i = 1; i < n; i++) {
      out[i] += y
      const next = c * y - d * before
      before = y
      y = next
    }
  }
  let peak = 1e-6
  for (const v of out) peak = Math.max(peak, Math.abs(v))
  const tail = sr * 0.1
  for (let i = 0; i < n; i++) out[i] *= (Math.min(1, i / (sr * attack)) * Math.min(1, (n - 1 - i) / tail)) / peak
  return out
}

/** A felt piano: soft hammer, few overtones, low notes ringing longer. */
export const felt = (sr: number, hz: number) => {
  const ring = Math.min(5, 5 * (262 / hz) ** 0.5)
  return struck(sr, hz, 3.6, [[1, 1, ring], [2.001, 0.36, ring * 0.6], [3.003, 0.12, ring * 0.4], [4.008, 0.05, ring * 0.25], [5.01, 0.02, ring * 0.2]], 0.007)
}

/** A kalimba: a warm tine with a short woody tick. */
export const kalimba = (sr: number, hz: number) => struck(sr, hz, 2, [[1, 1, 1.5], [2, 0.12, 0.6], [5.4, 0.1, 0.09]], 0.003)

/** A clean chime: whole-number overtones only, so it always sounds sweet. */
export const chime = (sr: number, hz: number) => struck(sr, hz, 2.2, [[1, 1, 1.9], [2, 0.42, 1.2], [3, 0.16, 0.7], [4, 0.1, 0.4], [6, 0.04, 0.2]], 0.002)

/** White noise. */
export function white(n: number, rnd: Rnd): Float32Array<ArrayBuffer> {
  const out = new Float32Array(n)
  for (let i = 0; i < n; i++) out[i] = rnd() * 2 - 1
  return out
}

/** Pink noise (Paul Kellet's filter): the soft hiss of wind and water. */
export function pink(n: number, rnd: Rnd): Float32Array<ArrayBuffer> {
  const out = new Float32Array(n)
  let a = 0, b = 0, c = 0
  for (let i = 0; i < n; i++) {
    const w = rnd() * 2 - 1
    a = 0.99765 * a + w * 0.099046; b = 0.963 * b + w * 0.2965164; c = 0.57 * c + w * 1.0526913
    out[i] = (a + b + c + w * 0.1848) * 0.2
  }
  return out
}

/** Makes a loop seamless: the last `over` samples are blended into the first. The result is that much shorter. */
export function seamless(x: Float32Array, over: number): Float32Array<ArrayBuffer> {
  const n = x.length - over, out = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    if (i < over) {
      const k = (i / over) * (Math.PI / 2)
      out[i] = x[i] * Math.sin(k) + x[n + i] * Math.cos(k)
    } else out[i] = x[i]
  }
  return out
}

function normalise(chs: Float32Array[], to: number) {
  let peak = 1e-6
  for (const c of chs) for (const v of c) if (Math.abs(v) > peak) peak = Math.abs(v)
  for (const c of chs) for (let i = 0; i < c.length; i++) c[i] *= to / peak
}

/** Adds a bubble (a short rising sine) to a looping stereo pair, wrapping past the end. */
function bubble(l: Float32Array, r: Float32Array, sr: number, at: number, hz: number, rise: number, tau: number, amp: number, pan: number) {
  const n = l.length, len = Math.floor(sr * tau * 5)
  const gl = amp * Math.cos((pan + 1) * Math.PI / 4), gr = amp * Math.sin((pan + 1) * Math.PI / 4)
  let ph = 0
  for (let i = 0; i < len; i++) {
    const t = i / sr
    ph += 2 * Math.PI * hz * (1 + rise * t / tau) / sr
    const v = Math.sin(ph) * Math.exp(-t / tau) * Math.min(1, t / 0.002)
    const k = (at + i) % n
    l[k] += v * gl; r[k] += v * gr
  }
}

type Stereo = [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>]

/** A river nearby: a low wash, plus hundreds of little bubbles. Loops. */
export function river(sr: number, seconds: number, rnd: Rnd): Stereo {
  const over = Math.floor(sr * 0.6), n = Math.floor(sr * seconds)
  const make = () => {
    const p = pink(n + over, rnd)
    // One-pole coefficients for a cutoff, whatever the sample rate.
    const k = (hz: number) => 1 - Math.exp(-2 * Math.PI * hz / sr)
    const top = k(1100), floor = k(230), bright = k(2600), mid = k(800)
    let a = 0, a2 = 0, b = 0, c = 0, c2 = 0, d = 0, swell = 0.5, aim = 0.5
    for (let i = 0; i < p.length; i++) {
      const x = p[i]
      // Two poles on top, so it murmurs instead of hissing.
      a += top * (x - a); a2 += top * (a - a2); b += floor * (a2 - b)
      c += bright * (x - c); c2 += bright * (c - c2); d += mid * (c2 - d)
      // The chatter over the stones comes and goes in patches.
      if (i % Math.floor(sr * 0.11) === 0) aim = 0.25 + rnd() * rnd() * 1.1
      swell += (aim - swell) * 8 / sr
      // The murmur stays low, so the river is its bubbles and not a hiss.
      p[i] = (a2 - b) * 0.14 + (c2 - d) * 0.16 * swell
    }
    return seamless(p, over)
  }
  const l = make(), r = make()
  const clusters = Math.floor(seconds * 2.2)
  for (let c = 0; c < clusters; c++) {
    // Water runs over stones in little phrases: a few bubbles close in pitch and place.
    const at = rnd() * seconds, pan = between(rnd, -0.8, 0.8), base = between(rnd, 380, 1150), count = 3 + Math.floor(rnd() * 9)
    for (let i = 0; i < count; i++) bubble(l, r, sr, Math.floor((at + rnd() * 0.7) * sr) % n, base * between(rnd, 0.75, 1.45), between(rnd, 0.02, 0.14), between(rnd, 0.008, 0.032), 0.2 * rnd() * rnd() + 0.03, pan + between(rnd, -0.2, 0.2))
  }
  for (let i = 0; i < seconds * 26; i++) bubble(l, r, sr, Math.floor(rnd() * n), between(rnd, 500, 2300), between(rnd, 0, 0.1), between(rnd, 0.003, 0.012), 0.1 * rnd() * rnd(), between(rnd, -1, 1))
  normalise([l, r], 0.8)
  return [l, r]
}

/** A campfire: a soft low flutter with crackles and the odd pop. Loops. */
export function campfire(sr: number, seconds: number, rnd: Rnd): Float32Array<ArrayBuffer> {
  const over = Math.floor(sr * 0.5), n = Math.floor(sr * seconds)
  const p = pink(n + over, rnd)
  let lp = 0
  for (let i = 0; i < p.length; i++) { lp += 0.03 * (p[i] - lp); p[i] = lp * 0.5 * (0.7 + 0.3 * Math.sin(i / sr * 7 + Math.sin(i / sr * 2.1) * 2)) }
  const out = seamless(p, over)
  const crackle = (at: number, tau: number, amp: number, tone: number) => {
    const len = Math.floor(sr * tau * 6)
    let lo = 0, hi = 0
    for (let i = 0; i < len; i++) {
      const w = rnd() * 2 - 1
      lo += tone * (w - lo); hi += 0.12 * (lo - hi)
      out[(at + i) % n] += (lo - hi) * amp * Math.exp(-i / sr / tau)
    }
  }
  for (let c = 0; c < seconds * 1.2; c++) {
    const at = rnd() * seconds, count = 1 + Math.floor(rnd() * 7)
    for (let i = 0; i < count; i++) crackle(Math.floor((at + rnd() * 0.45) * sr) % n, between(rnd, 0.0008, 0.004), 0.5 * rnd() * rnd() + 0.08, between(rnd, 0.35, 0.9))
  }
  for (let i = 0; i < seconds * 0.3; i++) crackle(Math.floor(rnd() * n), between(rnd, 0.006, 0.012), between(rnd, 0.4, 0.8), 0.3)
  normalise([out], 0.8)
  return out
}

/** Rain on the river: a soft hiss and many small drops. Loops. */
export function rain(sr: number, seconds: number, rnd: Rnd): Stereo {
  const over = Math.floor(sr * 0.5), n = Math.floor(sr * seconds)
  const make = () => {
    const p = pink(n + over, rnd)
    let lp = 0
    for (let i = 0; i < p.length; i++) { lp += 0.25 * (p[i] - lp); p[i] = (p[i] - lp) * 0.07 + lp * 0.07 }
    return seamless(p, over)
  }
  const l = make(), r = make()
  for (let i = 0; i < seconds * 90; i++) bubble(l, r, sr, Math.floor(rnd() * n), between(rnd, 900, 3600), between(rnd, 0, 0.2), between(rnd, 0.002, 0.008), 0.11 * rnd() * rnd(), between(rnd, -1, 1))
  normalise([l, r], 0.7)
  return [l, r]
}

/** Two crickets, not quite together. Loops. */
export function crickets(sr: number, seconds: number, rnd: Rnd): Stereo {
  const n = Math.floor(sr * seconds), l = new Float32Array(n), r = new Float32Array(n)
  for (const [hz, every, pan, amp] of [[4150, 1.25, -0.55, 0.5], [4480, 1.6, 0.6, 0.35]] as const) {
    for (let t = rnd() * every; t < seconds - 0.4; t += every * between(rnd, 0.85, 1.3)) {
      if (rnd() < 0.15) continue
      const pulses = 3 + Math.floor(rnd() * 3)
      for (let p = 0; p < pulses; p++) {
        const at = Math.floor((t + p * 0.052) * sr), len = Math.floor(sr * 0.034)
        for (let i = 0; i < len; i++) {
          const v = Math.sin(2 * Math.PI * hz * i / sr) * Math.sin(Math.PI * i / len) ** 2 * amp
          l[at + i] += v * Math.cos((pan + 1) * Math.PI / 4); r[at + i] += v * Math.sin((pan + 1) * Math.PI / 4)
        }
      }
    }
  }
  return [l, r]
}

/** A canyon's echo: a few distinct slaps off the walls, then a dark wash. */
export function canyon(sr: number, seconds: number, rnd: Rnd): Stereo {
  const n = Math.floor(sr * seconds)
  const make = (off: number) => {
    const out = new Float32Array(n)
    let lp = 0
    for (let i = 0; i < n; i++) {
      const t = i / sr
      const dull = 0.5 * Math.exp(-t * 1.6) + 0.06
      lp += dull * (rnd() * 2 - 1 - lp)
      out[i] = lp * Math.exp(-t * 3.1) * Math.min(1, t / 0.012)
    }
    for (const [t, a] of [[0.17 + off, 0.5], [0.31 - off, 0.32], [0.52 + off * 2, 0.2]]) {
      const at = Math.floor(t * sr)
      for (let i = 0; i < sr * 0.02 && at + i < n; i++) out[at + i] += (rnd() * 2 - 1) * a * Math.exp(-i / sr / 0.005)
    }
    let e = 0
    for (const v of out) e += v * v
    const k = 1 / Math.sqrt(e)
    for (let i = 0; i < n; i++) out[i] *= k
    return out
  }
  return [make(0), make(0.023)]
}

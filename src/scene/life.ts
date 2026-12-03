// Small things that happen now and then: a tumbleweed, ducks, a far-off train, bats out of the mine…
// One at a time, minutes apart for the rarer ones, so the canyon feels lived in and never busy.
// Nothing happens with reduced motion.
import { soundstage, type Event } from '../audio/soundstage'
import { INK, ellipse, glow, hash, lin, rgba, smooth, sparkle, type G } from './paint'

export interface Air {
  t: number
  W: number
  H: number
  u: number
  X: (x: number) => number
  hz: number
  sand: number
  title: boolean
  wind: number
  lw: number
  /** Width not under the UI column. */
  view: number
}

/** far: on the horizon, behind everything standing. river: on the water, behind the rocks. near: in front. */
export type Depth = 'sky' | 'far' | 'river' | 'near'

interface Happening {
  kind: Event
  at: number
  /** Seconds it lasts. */
  for: number
  /** Its own random number. */
  seed: number
  dir: 1 | -1
}

const DEPTH: Record<Event, Depth> = { hawk: 'sky', star: 'sky', train: 'far', ducks: 'river', log: 'near', dragonfly: 'near', tumbleweed: 'near', lizard: 'near', dog: 'near', bats: 'near', miner: 'near', butterfly: 'near' }
/** How likely each is, when its time comes. */
const WEIGHT: Record<Event, number> = { tumbleweed: 4, lizard: 4, dog: 4, ducks: 3, dragonfly: 4, butterfly: 4, log: 3, hawk: 3, star: 2, train: 1.5, bats: 2, miner: 3 }
const TITLE_ONLY: Event[] = ['bats', 'miner']

export function createLife() {
  let now: Happening[] = []
  let nextAt = 5 + Math.random() * 5
  let last: Event | null = null
  let lastTitle: boolean | null = null

  function start(kind: Event, a: Air) {
    const seconds: Record<Event, number> = {
      tumbleweed: (a.view / a.u + 24) / 17, lizard: 5, dog: 5.5, ducks: (a.view / a.u + 40) / 6.5, dragonfly: 9, butterfly: 9, log: (a.view / a.u + 30) / 7, hawk: 15, star: 0.9, train: Math.max(22, a.view / a.u / 8), bats: 4, miner: 6,
    }
    const h: Happening = { kind, at: a.t, for: seconds[kind], seed: Math.random() * 1000, dir: kind === 'tumbleweed' || kind === 'log' ? 1 : Math.random() < 0.5 ? 1 : -1 }
    now.push(h)
    last = kind
    soundstage.happen(kind, panFor(h, a))
  }

  const panFor = (h: Happening, a: Air) => {
    const x = h.kind === 'bats' || h.kind === 'miner' ? a.X(20) : h.kind === 'dog' || h.kind === 'lizard' ? spot(h, a) : h.dir > 0 ? a.view * 0.1 : a.view * 0.9
    return Math.max(-1, Math.min(1, (x / a.W) * 2 - 1))
  }

  /** A place on the sand that isn't taken by something standing there. */
  const spot = (h: Happening, a: Air) => {
    for (let i = 0; i < 8; i++) {
      const x = (0.06 + hash(h.seed + i * 3.1) * 0.88) * a.view, d = (x - a.X(0)) / a.u
      if (a.title ? d < -6 || d > 113 || (d > 85 && d < 91) : (d > 50 && d < 59) || (d > 88 && d < 96) || d < 6 || d > 108) return x
    }
    return a.title ? a.X(114) : a.X(55)
  }

  /** Decides what happens. Call once a frame. */
  function tick(a: Air) {
    if (lastTitle !== a.title) {
      // A new place: whatever was happening stays behind.
      now = []
      lastTitle = a.title
    }
    now = now.filter((h) => a.t - h.at < h.for)
    if (a.t < nextAt || document.hidden) return
    nextAt = a.t + 9 + Math.random() * 13
    if (now.length > 1) return
    const can = (Object.keys(WEIGHT) as Event[]).filter((k) => k !== last && (a.title || !TITLE_ONLY.includes(k)) && !now.some((h) => h.kind === k) && (k !== 'tumbleweed' || a.wind > 0.16))
    let r = Math.random() * can.reduce((s, k) => s + WEIGHT[k], 0)
    const kind = can.find((k) => (r -= WEIGHT[k]) < 0)
    if (kind) start(kind, a)
  }

  function draw(g: G, depth: Depth, a: Air) {
    for (const h of now) if (DEPTH[h.kind] === depth) {
      g.save()
      DRAW[h.kind](g, a, h, (a.t - h.at) / h.for, a.t - h.at)
      g.restore()
    }
  }

  const DRAW: Record<Event, (g: G, a: Air, h: Happening, k: number, s: number) => void> = {
    tumbleweed(g, { u, hz, lw }, h, _k, s) {
      const r = 2.1 * u, x = (-8 + s * 17 + Math.sin(s * 1.3) * 2) * u, hop = Math.abs(Math.sin(s * 3.1 + h.seed)) * (1.4 + Math.sin(s * 1.7)) * u, y = hz + 3.4 * u - hop
      ellipse(g, x - 0.8 * u, hz + 5.3 * u, r * (1 - hop / (9 * u)), 0.6 * u); g.fillStyle = 'rgba(70,30,20,0.28)'; g.fill()
      g.translate(x, y); g.rotate(s * 6.5)
      ellipse(g, 0, 0, r, r * 0.94); g.fillStyle = 'rgba(150,104,54,0.35)'; g.fill()
      for (let i = 0; i < 13; i++) {
        const b = hash(i + h.seed) * Math.PI * 2, q = r * (0.45 + hash(i * 3) * 0.55)
        g.beginPath(); g.arc(Math.cos(b) * r * 0.25, Math.sin(b) * r * 0.25, q * 0.8, b, b + 2.2 + hash(i * 7) * 1.6)
        g.strokeStyle = ['#8a5f30', '#b5864a', '#6a4522', '#cda468'][i % 4]; g.lineWidth = lw * 0.75; g.stroke()
      }
    },

    lizard(g, a, h, k, s) {
      const { u, hz, lw } = a, x0 = spot(h, a)
      // Dashes and freezes.
      const run = [0, 0.9, 1.5, 2.6, 3.1, 4.3].reduce((d, at, i, all) => (i % 2 === 0 ? d + Math.max(0, Math.min(s, all[i + 1] ?? 9) - at) : d), 0)
      const moving = (s > 0 && s < 0.9) || (s > 1.5 && s < 2.6) || (s > 3.1 && s < 4.3)
      g.globalAlpha = smooth(0, 0.06, k) * (1 - smooth(0.93, 1, k))
      g.translate(x0 + h.dir * run * 9 * u, hz + 5.6 * u); g.scale(h.dir, 1)
      const w = moving ? Math.sin(s * 26) : 0
      g.beginPath(); g.moveTo(1.6 * u, -0.5 * u); g.quadraticCurveTo(0, -0.9 * u, -1.2 * u, -0.45 * u); g.quadraticCurveTo(-2.6 * u, w * 0.5 * u - 0.4 * u, -4 * u, w * -0.6 * u - 0.3 * u); g.strokeStyle = INK; g.lineWidth = 0.95 * u; g.lineCap = 'round'; g.stroke(); g.strokeStyle = '#a5874e'; g.lineWidth = 0.6 * u; g.stroke()
      ellipse(g, 1.9 * u, -0.65 * u, 0.75 * u, 0.48 * u); g.fillStyle = '#b5955a'; g.fill(); g.strokeStyle = INK; g.lineWidth = lw * 0.5; g.stroke()
      g.strokeStyle = '#7a6236'; g.lineWidth = 0.3 * u
      for (const [lx, p] of [[1, 0], [-0.8, 1]] as const) { g.beginPath(); g.moveTo(lx * u, -0.4 * u); g.lineTo((lx + (p ? -w : w) * 0.6) * u, 0.3 * u); g.stroke() }
    },

    dog(g, a, h, k, s) {
      // A prairie dog: up, a look each way, gone.
      const { u, hz, lw } = a, x = spot(h, a), up = smooth(0, 0.07, k) * (1 - smooth(0.92, 0.98, k)), look = s > 1.2 && s < 2.6 ? -1 : s > 3 && s < 4.4 ? 1 : 0
      const y = hz + 3.4 * u
      ellipse(g, x, y + 0.2 * u, 2.6 * u, 0.9 * u); g.fillStyle = lin(g, 0, y - 0.7 * u, 0, y + u, ['#f0cc8a', '#b98a4c']); g.fill()
      ellipse(g, x, y - 0.1 * u, 1.3 * u, 0.4 * u); g.fillStyle = '#4a2c16'; g.fill()
      g.beginPath(); g.rect(x - 4 * u, y - 8 * u, 8 * u, 8 * u); g.clip()
      const by = y - up * 4.4 * u
      ellipse(g, x, by + 2.2 * u, 1.1 * u, 2.6 * u); g.fillStyle = lin(g, x - u, 0, x + u, 0, ['#8a5f34', '#c4935a']); g.fill(); g.strokeStyle = INK; g.lineWidth = lw * 0.6; g.stroke()
      ellipse(g, x + 0.1 * u, by + 2.6 * u, 0.6 * u, 1.8 * u); g.fillStyle = '#e0bd8a'; g.fill()
      ellipse(g, x + look * 0.2 * u, by, 1 * u, 0.9 * u); g.fillStyle = lin(g, x - u, 0, x + u, 0, ['#946838', '#c99a60']); g.fill(); g.strokeStyle = INK; g.lineWidth = lw * 0.6; g.stroke()
      for (const d of look ? [look] : [-0.5, 0.5]) { ellipse(g, x + d * 0.7 * u, by - 0.1 * u, 0.17 * u, 0.2 * u); g.fillStyle = INK; g.fill() }
      ellipse(g, x + look * 0.85 * u, by + 0.3 * u, 0.2 * u, 0.15 * u); g.fillStyle = INK; g.fill()
    },

    ducks(g, { u, sand, view, lw, t }, h, _k, s) {
      const span = view + 36 * u
      for (let i = 0; i < 4; i++) {
        const kid = i > 0, sc = kid ? 0.52 : 1, p = s * 6.5 * u - (kid ? 5 + i * 3 : 0) * u
        const x = h.dir > 0 ? -12 * u + p : span - 24 * u - p, y = sand + (4.6 + Math.sin(t * 2.2 + i) * 0.15) * u
        if (x < -10 * u || x > view + 12 * u) continue
        g.save(); g.translate(x, y); g.scale(h.dir, 1)
        // Wake.
        g.strokeStyle = 'rgba(223,255,246,0.55)'; g.lineWidth = 0.35 * u
        for (const d of [1, 2]) { g.beginPath(); g.moveTo(-1.6 * sc * u, 0.5 * sc * u); g.lineTo((-2.6 - d * 2) * sc * u, (0.4 + d * 0.5) * sc * u); g.stroke() }
        g.beginPath(); g.moveTo(-2.6 * sc * u, -0.9 * sc * u); g.quadraticCurveTo(-1.6 * sc * u, 0.8 * sc * u, 0.6 * sc * u, 0.6 * sc * u); g.quadraticCurveTo(2 * sc * u, 0.4 * sc * u, 1.7 * sc * u, -0.8 * sc * u); g.quadraticCurveTo(0, -1.5 * sc * u, -2.6 * sc * u, -0.9 * sc * u); g.closePath()
        g.fillStyle = kid ? '#e6c25a' : lin(g, 0, -1.4 * u, 0, 0.7 * u, ['#b08a5a', '#8a6238', '#6a4726']); g.fill(); g.strokeStyle = INK; g.lineWidth = lw * 0.6; g.stroke()
        if (!kid) { g.beginPath(); g.moveTo(-1.4 * u, -0.7 * u); g.quadraticCurveTo(0, -0.1 * u, 0.8 * u, -0.6 * u); g.strokeStyle = 'rgba(50,28,12,0.6)'; g.lineWidth = 0.3 * u; g.stroke() }
        ellipse(g, 1.7 * sc * u, -1.9 * sc * u, 0.85 * sc * u, 0.8 * sc * u); g.fillStyle = kid ? '#f0d070' : '#7a5530'; g.fill(); g.strokeStyle = INK; g.lineWidth = lw * 0.6; g.stroke()
        g.beginPath(); g.moveTo(2.4 * sc * u, -2 * sc * u); g.lineTo(3.4 * sc * u, -1.7 * sc * u); g.lineTo(2.4 * sc * u, -1.5 * sc * u); g.closePath(); g.fillStyle = '#e8923a'; g.fill()
        ellipse(g, 1.95 * sc * u, -2.1 * sc * u, 0.15 * u, 0.15 * u); g.fillStyle = INK; g.fill()
        g.restore()
      }
    },

    log(g, { u, sand, t, lw }, _h, _k, s) {
      const x = (-14 + s * 7) * u, y = sand + (35 + Math.sin(t * 1.1) * 0.5) * u
      g.translate(x, y); g.rotate(Math.sin(t * 0.8) * 0.04)
      ellipse(g, 0, 1.3 * u, 8 * u, 1.1 * u); g.fillStyle = 'rgba(5,38,46,0.35)'; g.fill()
      g.beginPath(); g.roundRect(-6.5 * u, -1.1 * u, 13 * u, 2.2 * u, 1.1 * u); g.fillStyle = lin(g, 0, -1.1 * u, 0, 1.1 * u, ['#a87d50', '#7a5530', '#4a3018']); g.fill(); g.strokeStyle = INK; g.lineWidth = lw * 0.8; g.stroke()
      g.strokeStyle = 'rgba(50,30,14,0.5)'; g.lineWidth = 0.22 * u
      for (const [a, b, dy] of [[-5, 1, -0.4], [-2, 5, 0.2], [-4, 2, 0.6]]) { g.beginPath(); g.moveTo(a * u, dy * u); g.lineTo(b * u, dy * u + 0.1 * u); g.stroke() }
      g.beginPath(); g.moveTo(2 * u, -1 * u); g.lineTo(3.4 * u, -3 * u); g.strokeStyle = INK; g.lineWidth = 0.9 * u; g.stroke(); g.strokeStyle = '#7a5530'; g.lineWidth = 0.55 * u; g.stroke()
      ellipse(g, 6.2 * u, 0, 0.55 * u, 1 * u); g.fillStyle = '#cda468'; g.fill(); g.strokeStyle = '#6a4522'; g.lineWidth = 0.2 * u; g.stroke()
      g.beginPath(); g.ellipse(0, 0.95 * u, 7 * u, 0.6 * u, 0, 0.1, Math.PI - 0.1); g.strokeStyle = 'rgba(223,255,246,0.7)'; g.lineWidth = 0.4 * u; g.stroke()
    },

    dragonfly(g, { u, sand, view, lw }, h, k, s) {
      // Darts between points over the water, hovering at each.
      const n = 6, f = Math.min(n - 0.001, k * n), i = Math.floor(f), m = smooth(0.45, 1, f - i)
      const at = (j: number) => [(0.1 + hash(h.seed + j * 5.1) * 0.8) * view, sand + (6 + hash(h.seed + j * 9.7) * 22) * u]
      const [x0, y0] = i === 0 ? [h.dir > 0 ? -6 * u : view + 6 * u, sand + 4 * u] : at(i), [x1, y1] = i === n - 1 ? [h.dir > 0 ? view + 6 * u : -6 * u, sand - 8 * u] : at(i + 1)
      const x = x0 + (x1 - x0) * m, y = y0 + (y1 - y0) * m + Math.sin(s * 5) * 0.4 * u, face = x1 >= x0 ? 1 : -1
      ellipse(g, x, y + 5 * u, 1.5 * u, 0.35 * u); g.fillStyle = 'rgba(5,38,46,0.2)'; g.fill()
      g.translate(x, y); g.scale(face, 1)
      const flap = Math.sin(s * 70) * 0.5
      g.fillStyle = 'rgba(223,246,255,0.6)'; g.strokeStyle = 'rgba(40,80,90,0.55)'; g.lineWidth = lw * 0.3
      for (const [lx, up] of [[0.5, -1], [-0.1, -1], [0.5, 1], [-0.1, 1]] as const) { ellipse(g, lx * u - 0.3 * u, up * (0.9 + flap * 0.4) * u, 0.42 * u, 1.15 * u, up * 0.35); g.fill(); g.stroke() }
      g.beginPath(); g.moveTo(0.9 * u, 0); g.lineTo(-2.4 * u, 0.15 * u); g.strokeStyle = '#1f5a63'; g.lineWidth = 0.55 * u; g.lineCap = 'round'; g.stroke(); g.strokeStyle = '#4fd0c8'; g.lineWidth = 0.22 * u; g.stroke()
      ellipse(g, 1.1 * u, 0, 0.42 * u, 0.38 * u); g.fillStyle = '#1f5a63'; g.fill()
    },

    butterfly(g, a, h, k, s) {
      const { u, hz, view, lw } = a, x = spot(h, a) + Math.sin(s * 0.7 + h.seed) * 7 * u + h.dir * s * 1.4 * u, y = hz - (2 + Math.sin(s * 1.9) * 2.2 + Math.sin(s * 5) * 0.5) * u
      if (x > view) return
      g.globalAlpha = smooth(0, 0.08, k) * (1 - smooth(0.9, 1, k))
      g.translate(x, y); g.rotate(Math.sin(s * 1.3) * 0.3)
      const open = 0.25 + 0.75 * Math.abs(Math.sin(s * 9))
      for (const d of [-1, 1]) { g.beginPath(); g.moveTo(0, 0.3 * u); g.bezierCurveTo(d * 1.7 * open * u, -1.7 * u, d * 2 * open * u, 0.2 * u, 0, 0.4 * u); g.bezierCurveTo(d * 1.5 * open * u, 0.5 * u, d * 1 * open * u, 1.6 * u, 0, 0.5 * u); g.fillStyle = '#f29a3a'; g.fill(); g.strokeStyle = '#4a2010'; g.lineWidth = lw * 0.5; g.stroke() }
      g.beginPath(); g.moveTo(0, -0.4 * u); g.lineTo(0, 1 * u); g.strokeStyle = '#2a1208'; g.lineWidth = 0.35 * u; g.stroke()
    },

    hawk(g, { u, hz, view }, h, k, s) {
      // Rides the warm air in wide circles as it drifts across.
      const x = (h.dir > 0 ? -0.1 + k * 1.2 : 1.1 - k * 1.2) * view + Math.cos(s * 0.95) * 9 * u, y = hz * 0.34 + Math.sin(s * 0.95) * 3 * u - k * 3 * u, bank = Math.sin(s * 0.95) * 0.28
      g.translate(x, y); g.rotate(bank); g.scale(0.85 + 0.15 * Math.cos(s * 0.95), 1)
      g.beginPath(); g.moveTo(-4.6 * u, -1.1 * u); g.quadraticCurveTo(-2.4 * u, -1.7 * u, -0.5 * u, -0.2 * u); g.lineTo(0, -0.7 * u); g.lineTo(0.5 * u, -0.2 * u); g.quadraticCurveTo(2.4 * u, -1.7 * u, 4.6 * u, -1.1 * u); g.quadraticCurveTo(2.6 * u, -0.4 * u, 0.7 * u, 0.5 * u); g.lineTo(0.9 * u, 1.6 * u); g.lineTo(-0.9 * u, 1.6 * u); g.lineTo(-0.7 * u, 0.5 * u); g.quadraticCurveTo(-2.6 * u, -0.4 * u, -4.6 * u, -1.1 * u); g.closePath()
      g.fillStyle = '#3f1d3e'; g.fill()
    },

    star(g, { u, hz, view }, h, k) {
      const x = (0.15 + hash(h.seed) * 0.5) * view + k * 26 * u, y = hz * (0.04 + hash(h.seed + 1) * 0.1) + k * 9 * u, a = Math.sin(k * Math.PI)
      const gr = g.createLinearGradient(x - 15 * u, y - 5.2 * u, x, y)
      gr.addColorStop(0, 'rgba(255,240,222,0)'); gr.addColorStop(1, rgba('#fff8ee', 0.9 * a))
      g.beginPath(); g.moveTo(x - 15 * u, y - 5.2 * u); g.lineTo(x, y); g.strokeStyle = gr; g.lineWidth = 0.4 * u; g.lineCap = 'round'; g.stroke()
      glow(g, x, y, 2 * u, '#fff8ee', 0.7 * a)
    },

    train(g, { u, hz, W, view, title, wind }, h, _k, s) {
      // A locomotive and four cars, tiny on the horizon, between the canyon walls.
      const wall = title ? 1 : 0.55, lo = 30 * wall * u + 4 * u, hi = Math.min(W - 24 * wall * u, view)
      const L = 23 * u, speed = (hi - lo + L * 2) / h.for, x = h.dir > 0 ? lo - L + s * speed : hi + L - s * speed
      g.beginPath(); g.rect(lo, 0, Math.max(1, hi - lo), hz + 0.3 * u); g.clip()
      // Steam, trailing back and leaning with the wind.
      for (let i = 0; i < 9; i++) {
        const age = ((s * 1.5 + i) % 9) / 1.5, px = x + h.dir * (9.6 * u - age * 0.15 * u) - h.dir * age * speed * 0.8 + wind * age * u, py = hz - (4.4 + age * 1.5) * u, r = (0.6 + age * 0.55) * u
        ellipse(g, px, py, r, r * 0.8); g.fillStyle = rgba('#f7dccb', Math.max(0, 0.5 - age * 0.085)); g.fill()
      }
      g.translate(x, hz); g.scale(h.dir, 1)
      g.fillStyle = '#5a2748'
      g.beginPath(); g.roundRect(5 * u, -2.5 * u, 4.6 * u, 1.9 * u, 0.6 * u); g.fill() // boiler
      g.fillRect(4 * u, -3.5 * u, 2 * u, 2.9 * u); g.fillRect(3.7 * u, -3.8 * u, 2.6 * u, 0.4 * u) // cab
      g.beginPath(); g.moveTo(8.2 * u, -2.4 * u); g.lineTo(7.9 * u, -4.2 * u); g.lineTo(9.3 * u, -4.2 * u); g.lineTo(8.9 * u, -2.4 * u); g.closePath(); g.fill() // stack
      g.beginPath(); g.moveTo(9.6 * u, -1.2 * u); g.lineTo(11 * u, -0.1 * u); g.lineTo(9.4 * u, -0.1 * u); g.closePath(); g.fill() // cowcatcher
      for (let i = 0; i < 4; i++) { const cx = (0.2 - i * 4) * u; g.fillRect(cx, (i ? -2.5 : -1.9) * u, 3.4 * u, (i ? 1.9 : 1.3) * u); if (i) { g.fillStyle = '#ffd98a'; for (const w of [0.5, 1.5, 2.5]) g.fillRect(cx + w * u, -2 * u, 0.5 * u, 0.6 * u); g.fillStyle = '#5a2748' } }
      for (let i = 0; i < 9; i++) { ellipse(g, (9 - i * 2.4) * u, -0.35 * u, 0.42 * u, 0.42 * u); g.fill() }
      glow(g, 10 * u, -1.6 * u, 2 * u, '#ffe9a8', 0.6)
    },

    bats(g, { u, hz, X }, h, _k, s) {
      for (let i = 0; i < 6; i++) {
        const q = s - i * 0.16
        if (q < 0 || q > 2.8) continue
        const m = q / 2.8, x = X(20.5) + (m * (34 + hash(i + h.seed) * 22) + Math.sin(q * 7 + i) * 1.6) * u * (i % 3 === 2 ? -0.5 : 1), y = hz - (9 + m * (30 + hash(i * 3 + h.seed) * 16) + Math.sin(q * 9 + i * 2) * 1.4) * u, w = (0.9 + m * 0.9) * u, f = Math.sin(q * 24 + i)
        g.beginPath(); g.moveTo(x, y - 0.2 * w); g.quadraticCurveTo(x - 0.8 * w, y - (0.9 + f) * w, x - 2 * w, y - f * w); g.quadraticCurveTo(x - 1.2 * w, y - f * 0.2 * w + 0.2 * w, x, y + 0.6 * w); g.quadraticCurveTo(x + 1.2 * w, y - f * 0.2 * w + 0.2 * w, x + 2 * w, y - f * w); g.quadraticCurveTo(x + 0.8 * w, y - (0.9 + f) * w, x, y - 0.2 * w); g.closePath()
        g.fillStyle = rgba('#2a1420', Math.min(1, (2.8 - q) * 2)); g.fill()
      }
    },

    miner(g, { u, hz, X, t }, _h, k, s) {
      // Someone at work, deep in the tunnel: a lamp that swings, and sparks off the pick.
      g.beginPath(); g.roundRect(X(13.6), hz - 18.4 * u, 14 * u, 19 * u, u); g.clip()
      const a = smooth(0, 0.15, k) * (1 - smooth(0.85, 1, k)), x = X(20.6) + Math.sin(t * 1.7) * 1.6 * u, y = hz - 8.6 * u
      glow(g, x, y, 8 * u, '#ffb060', 0.5 * a); glow(g, x, y, 1.6 * u, '#fff3c4', 0.9 * a)
      const strike = (s % 1.1) / 1.1
      if (s > 0.8 && s < 5.2 && strike < 0.2) sparkle(g, X(22.4), hz - 6.6 * u, strike, 1.6 * u)
    },
  }

  return { tick, draw, start }
}

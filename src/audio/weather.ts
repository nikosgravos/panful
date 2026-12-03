// The wind, shared by the scene and the sound: smoke leans and flames bow in the same gust you hear.

const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return s - Math.floor(s)
}

/** Smooth value noise in [0, 1], one new value every `period` seconds. */
function drift(t: number, period: number, seed: number): number {
  const x = t / period, i = Math.floor(x), f = x - i, k = f * f * (3 - 2 * f)
  return hash(i + seed) * (1 - k) + hash(i + 1 + seed) * k
}

/** How hard the wind blows at `t` seconds (performance clock): 0 still air to 1 a strong gust. Mostly a light breeze. */
export function gust(t: number): number {
  const slow = drift(t, 9, 0), quick = drift(t, 2.3, 50)
  const swell = Math.max(0, slow - 0.35) / 0.65
  return Math.min(1, 0.12 + swell * swell * 0.7 + quick * 0.18)
}

// Seeded randomness for everything the sound engine improvises, so it can be tested and rendered
// the same way twice.

export type Rnd = () => number

/** A small seeded generator: numbers in [0, 1). */
export function mulberry(seed: number): Rnd {
  let a = seed | 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let q = Math.imul(a ^ (a >>> 15), 1 | a)
    q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q
    return ((q ^ (q >>> 14)) >>> 0) / 4294967296
  }
}

export const between = (rnd: Rnd, lo: number, hi: number) => lo + rnd() * (hi - lo)
export const pick = <T>(rnd: Rnd, list: readonly T[]): T => list[Math.min(list.length - 1, Math.floor(rnd() * list.length))]

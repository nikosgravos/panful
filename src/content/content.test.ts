import { describe, expect, it } from 'vitest'
import { matchTyped, normalize, validatePuzzle } from '../engine'
import { PUZZLES, loadPool, loadPuzzle, localDate, playablePuzzles, todaysPuzzle } from './index'

const POOL_IDS = [...new Set(PUZZLES.map((p) => p.poolId))]

describe.each(POOL_IDS)('pool %s', (poolId) => {
  it('has unique ids and unique names, most familiar first', async () => {
    const pool = await loadPool(poolId)
    expect(pool.length).toBeGreaterThan(100)
    expect(new Set(pool.map((a) => a.id)).size).toBe(pool.length)
    const names = pool.map((a) => normalize(a.name))
    expect(new Set(names).size).toBe(names.length)
    for (let i = 1; i < pool.length; i++) expect(pool[i - 1].pop ?? 0).toBeGreaterThanOrEqual(pool[i].pop ?? 0)
  })

  it('resolves a typed name to the most familiar answer with that name', async () => {
    const pool = await loadPool(poolId)
    const top = pool[0]
    expect(matchTyped(pool, top.name.toUpperCase())?.answer).toBe(top)
  })
})

// Each puzzle's design, pinned: the Claim Jumper's trap, some gold answers, and the filter (1–5)
// where key decoys fall. A pool rebuild that changes these fails here.
const PINS: Record<string, { trap: string; gold: string[]; out: Record<number, string[]> }> = {
  '2026-11-24': { trap: 'Casablanca', gold: ['Chinatown', 'Rebecca', 'Cleopatra', 'Gigi'], out: { 1: ['The Lion King'], 2: ['Parasite'], 3: ['Interstellar'], 4: ['Psycho', 'Vertigo'], 5: ['Lawrence of Arabia', 'The Sound of Music'] } },
  '2026-11-25': { trap: 'Denver', gold: ['Salt Lake City', 'Calgary', 'Albuquerque', 'Guadalajara'], out: { 1: ['Sydney'], 2: ['London', 'Paris'], 3: ['New York City', 'Los Angeles'], 5: ['San Francisco'] } },
  '2026-11-26': { trap: 'Georges Seurat', gold: ['Théodore Géricault', 'Jean-Antoine Watteau', 'Gustave Caillebotte', 'Frédéric Bazille'], out: { 1: ['Frida Kahlo'], 2: ['Pablo Picasso'], 3: ['Leonardo da Vinci'], 4: ['Raphael'], 5: ['Vincent van Gogh', 'Johannes Vermeer'] } },
  '2026-11-27': { trap: 'Firefly', gold: ['Deadwood', 'Carnivàle', 'Roswell'], out: { 1: ['The Simpsons'], 2: ['Doctor Who'], 3: ['Game of Thrones', 'Breaking Bad'], 4: ['Friends', 'The Sopranos'], 5: ['Twin Peaks'] } },
  '2026-11-30': { trap: 'Minecraft', gold: ['Roblox', 'Wordle', 'Fortnite', 'Among Us', 'Undertale'], out: { 1: ['Tetris', 'Pac-Man'], 2: ['The Legend of Zelda: Ocarina of Time'], 3: ['Grand Theft Auto V'], 4: ['Elden Ring'], 5: ['Doom'] } },
}

describe.each(PUZZLES.filter((p) => PINS[p.date!]).map((p) => [p.date, p] as const))('puzzle %s plays as designed', (date, puzzle) => {
  const pin = PINS[date!]
  it('has the intended trap, gold answers and decoys', async () => {
    const ctx = await loadPuzzle(puzzle)
    const id = (name: string) => ctx.pool.find((a) => a.name === name)?.id ?? `missing: ${name}`
    expect(ctx.byId.get(ctx.claimTarget!)?.name).toBe(pin.trap)
    for (const g of pin.gold) expect(ctx.finalists, g).toContain(id(g))
    for (const [k, names] of Object.entries(pin.out)) {
      for (const n of names) {
        expect(ctx.survivors[Number(k) - 1], `${n} reaches filter ${k}`).toContain(id(n))
        expect(ctx.survivors[Number(k)], `${n} falls at filter ${k}`).not.toContain(id(n))
      }
    }
  })
})

describe('puzzles', () => {
  it('are numbered by date from #1', () => {
    expect(PUZZLES.map((p) => p.number)).toEqual(PUZZLES.map((_, i) => i + 1))
    expect([...PUZZLES.map((p) => p.date)].sort()).toEqual(PUZZLES.map((p) => p.date))
  })

  it.each(PUZZLES.map((p) => [p.date, p] as const))('%s is valid', async (_, puzzle) => {
    const ctx = await loadPuzzle(puzzle)
    expect(validatePuzzle(puzzle, ctx.pool)).toEqual([])
    expect(ctx.claimTarget).not.toBeNull()
  })

  it("picks today's puzzle by local date, and never a future one", () => {
    const first = PUZZLES[0]
    const [y, m, d] = first.date!.split('-').map(Number)
    const day = new Date(y, m - 1, d, 12).getTime()
    expect(localDate(day)).toBe(first.date)
    expect(todaysPuzzle(day).id).toBe(first.id)
    expect(playablePuzzles(day).map((p) => p.id)).toEqual([first.id])
    expect(playablePuzzles(day + 365 * 86400000).length).toBe(PUZZLES.length)
  })
})

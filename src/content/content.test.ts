import { describe, expect, it, vi } from 'vitest'
import { matchTyped, normalize, validatePuzzle } from '../engine'
import { POOL_IDS, PUZZLES, loadPool, loadPuzzle, nextPanAt, panDate, playablePuzzles, todaysPuzzle } from './index'

// Answer lists are large JSON files (the film list is 10 MB); the first one to load also pays for
// transforming them, which takes longer than vitest's 5 s default on CI runners.
vi.setConfig({ testTimeout: 60_000 })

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

// Every list in the repo, used by a puzzle yet or not: whatever a future pan picks, each of its
// answers can be typed by its name (in any case) and by each alias that isn't another answer's name.
describe.each(POOL_IDS)('typing every answer in the %s list', (poolId) => {
  it('reaches it by name and alias', async () => {
    const pool = await loadPool(poolId)
    const names = new Map<string, string>()
    for (const a of pool) {
      const key = normalize(a.name)
      expect(key, `${a.id} "${a.name}" has nothing typeable`).not.toBe('')
      expect(names.get(key), `"${a.name}" reads the same as another answer's name`).toBeUndefined()
      names.set(key, a.id)
    }
    const bad: string[] = []
    for (const a of pool) {
      for (const typed of [a.name, a.name.toLowerCase(), a.name.toUpperCase()]) if (matchTyped(pool, typed)?.answer !== a) bad.push(typed)
      for (const al of a.aliases) {
        const owner = names.get(normalize(al))
        if ((owner ?? a.id) !== a.id) continue // another answer's name wins, by design
        if (matchTyped(pool, al)?.answer.id !== a.id && !pool.some((b) => b !== a && b.aliases.some((x) => normalize(x) === normalize(al)) && pool.indexOf(b) < pool.indexOf(a))) bad.push(`alias ${al} of ${a.name}`)
      }
    }
    expect(bad.slice(0, 20), `${bad.length} answers can't be typed`).toEqual([])
  })
})

// Each puzzle's design, pinned: the Claim Jumper's trap, some gold answers, and the filter (1–5)
// where key decoys fall, keyed by the puzzle's permanent id (so moving a puzzle to another day
// doesn't break it). A pool rebuild that changes these fails here.
const PINS: Record<string, { trap: string; gold: string[]; out: Record<number, string[]> }> = {
  'video-games-easy': { trap: 'The Legend of Zelda: Ocarina of Time', gold: ['Super Mario 64', "The Legend of Zelda: Majora's Mask", 'The Legend of Zelda: A Link to the Past', 'Resident Evil – Code: Veronica'], out: { 1: ['Minecraft', 'Grand Theft Auto V'], 2: ['Wordle'], 3: ['Grand Theft Auto: Vice City'], 4: ['Resident Evil 4', 'Final Fantasy VII'], 5: ['The Legend of Zelda: Breath of the Wild', 'Super Mario Galaxy'] } },
  'songs-solo-hits': { trap: 'Billie Jean', gold: ['Beat It', 'Thriller', 'My Way', 'Hallelujah'], out: { 1: ['Gangnam Style', 'Despacito'], 2: ['Bohemian Rhapsody', 'Hotel California'], 3: ['I Will Always Love You', 'All I Want for Christmas Is You'], 4: ['Take Me Home, Country Roads', 'Never Gonna Give You Up'], 5: ['Imagine', 'Space Oddity'] } },
  'dogs-big-mainland-europe': { trap: 'West Highland White Terrier', gold: ['English Cocker Spaniel', 'Shetland Sheepdog', 'Welsh Corgi', 'Miniature Schnauzer'], out: { 1: ['German Shepherd', 'Labrador Retriever'], 2: ['Golden Retriever', 'Rottweiler'], 3: ['Dachshund', 'Chihuahua'], 4: ['Shih Tzu', 'Yorkshire Terrier'], 5: ['Samoyed', 'Chow Chow'] } },
}

describe.each(PUZZLES.filter((p) => PINS[p.id]).map((p) => [p.id, p] as const))('puzzle %s plays as designed', (id, puzzle) => {
  const pin = PINS[id]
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

  it("picks today's puzzle by New York's date, and never a future one", () => {
    const first = PUZZLES[0]
    const [y, m, d] = first.date!.split('-').map(Number)
    const day = Date.UTC(y, m - 1, d, 17) // noon in New York
    expect(panDate(day)).toBe(first.date)
    expect(todaysPuzzle(day).id).toBe(first.id)
    expect(playablePuzzles(day).map((p) => p.id)).toEqual([first.id])
    expect(playablePuzzles(day + 365 * 86400000).length).toBe(PUZZLES.length)
  })
})

describe('pan day (midnight in New York, for everyone)', () => {
  const utc = (s: string) => Date.parse(s)
  it('uses the New York date, whatever the player’s time zone', () => {
    expect(panDate(utc('2026-11-30T04:59:59Z'))).toBe('2026-11-29') // 23:59:59 in New York
    expect(panDate(utc('2026-11-30T05:00:00Z'))).toBe('2026-11-30') // midnight in New York
    expect(panDate(utc('2026-07-01T03:59:59Z'))).toBe('2026-06-30') // summer: UTC−4
  })

  it('counts down to the next New York midnight, across daylight saving', () => {
    expect(nextPanAt(utc('2026-11-29T22:40:00Z'))).toBe(utc('2026-11-30T05:00:00Z'))
    expect(nextPanAt(utc('2026-07-01T12:00:00Z'))).toBe(utc('2026-07-02T04:00:00Z'))
    expect(nextPanAt(utc('2026-03-08T12:00:00Z'))).toBe(utc('2026-03-09T04:00:00Z')) // clocks went forward that night
    expect(nextPanAt(utc('2026-11-01T02:00:00Z'))).toBe(utc('2026-11-01T04:00:00Z')) // the day the clocks go back
  })
})

describe('every puzzle has a vein', () => {
  it.each(PUZZLES.map((p) => [p.id, p] as const))('%s', (_, p) => {
    expect(p.vein?.trim().length).toBeGreaterThan(5)
  })
})

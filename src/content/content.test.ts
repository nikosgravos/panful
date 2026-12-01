import { describe, expect, it, vi } from 'vitest'
import { matchTyped, normalize, validatePuzzle } from '../engine'
import { PUZZLES, loadPool, loadPuzzle, nextPanAt, panDate, playablePuzzles, todaysPuzzle } from './index'

// Answer lists are large JSON files (the film list is 10 MB); the first one to load also pays for
// transforming them, which takes longer than vitest's 5 s default on CI runners.
vi.setConfig({ testTimeout: 30_000 })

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
// where key decoys fall, keyed by the puzzle's permanent id (so moving a puzzle to another day
// doesn't break it). A pool rebuild that changes these fails here.
const PINS: Record<string, { trap: string; gold: string[]; out: Record<number, string[]> }> = {
  'film-classics': { trap: 'Casablanca', gold: ['Chinatown', 'Rebecca', 'Cleopatra', 'Gigi'], out: { 1: ['The Lion King'], 2: ['Parasite'], 3: ['Interstellar'], 4: ['Psycho', 'Vertigo'], 5: ['Lawrence of Arabia', 'The Sound of Music'] } },
  'city-high-altitude': { trap: 'Denver', gold: ['Salt Lake City', 'Calgary', 'Albuquerque', 'Guadalajara'], out: { 1: ['Sydney'], 2: ['London', 'Paris'], 3: ['New York City', 'Los Angeles'], 5: ['San Francisco'] } },
  'painter-french': { trap: 'Georges Seurat', gold: ['Théodore Géricault', 'Jean-Antoine Watteau', 'Gustave Caillebotte', 'Frédéric Bazille'], out: { 1: ['Frida Kahlo'], 2: ['Pablo Picasso'], 3: ['Leonardo da Vinci'], 4: ['Raphael'], 5: ['Vincent van Gogh', 'Johannes Vermeer'] } },
  'tv-short-runs': { trap: 'Firefly', gold: ['Deadwood', 'Carnivàle', 'Roswell'], out: { 1: ['The Simpsons'], 2: ['Doctor Who'], 3: ['Game of Thrones', 'Breaking Bad'], 4: ['Friends', 'The Sopranos'], 5: ['Twin Peaks'] } },
  'video-games-easy': { trap: 'Minecraft', gold: ['Roblox', 'Wordle', 'Fortnite', 'Among Us', 'Undertale'], out: { 1: ['Tetris', 'Pac-Man'], 2: ['The Legend of Zelda: Ocarina of Time'], 3: ['Grand Theft Auto V'], 4: ['Elden Ring'], 5: ['Doom'] } },
  'songs-solo-hits': { trap: 'Billie Jean', gold: ['Thriller', 'Beat It', 'Hallelujah', 'Hello', 'Bad Romance'], out: { 1: ['Gangnam Style', 'Despacito'], 2: ['Bohemian Rhapsody', 'Hotel California'], 3: ['Smells Like Teen Spirit'], 4: ['All I Want for Christmas Is You'], 5: ['Abracadabra'] } },
  'songs-women': { trap: 'I Will Always Love You', gold: ['Jolene', 'Total Eclipse of the Heart', 'Hello', 'Bad Romance', 'Toxic'], out: { 1: ['Last Christmas'], 2: ['Hey Jude'], 3: ['Bohemian Rhapsody'], 4: ['Billie Jean', 'Thriller'], 5: ['Abracadabra'] } },
  'songs-90s-bands': { trap: 'Zombie', gold: ['Creep', 'Wonderwall', 'Numb', 'Iris', 'Yellow'], out: { 1: ['Gangnam Style'], 2: ['Billie Jean'], 3: ['Bohemian Rhapsody', 'Hotel California'], 4: ['Smells Like Teen Spirit'], 5: ['Golden'] } },
  'rappers-new-school': { trap: 'Travis Scott', gold: ['Lil Uzi Vert', 'Tyler, the Creator', 'Lil Nas X', 'Playboi Carti'], out: { 1: ['Wu-Tang Clan'], 2: ['Tupac Shakur'], 3: ['Nicki Minaj', 'Drake', 'Bad Bunny'], 4: ['Eminem', 'Kanye West'], 5: ['Cardi B'] } },
  'dogs-big-mainland-europe': { trap: 'German Shepherd', gold: ['Rottweiler', 'Dobermann', 'Great Dane', 'Dalmatian'], out: { 1: ['Australian Shepherd'], 2: ['Chihuahua', 'Siberian Husky'], 3: ['Labrador Retriever', 'Golden Retriever'], 4: ['Poodle', 'Boxer'], 5: ['Dachshund', 'French Bulldog'] } },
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

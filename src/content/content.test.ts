import { describe, expect, it, vi } from 'vitest'
import { AREAS, ROUND_COUNT, matchTyped, normalize, validatePuzzle } from '../engine'
import { DAYS, POOL_IDS, PUZZLES, loadPool, loadPuzzle, nextPanAt, panDate, playableDays, todaysDay } from './index'

// Answer lists are large JSON files (the film list is 10 MB); the first one to load also pays for
// transforming them, which takes longer than vitest's 5 s default on CI runners.
vi.setConfig({ testTimeout: 60_000 })

describe.each(POOL_IDS)('pool %s', (poolId) => {
  it('has unique ids and unique names, most familiar first', async () => {
    const pool = await loadPool(poolId)
    expect(pool.length).toBeGreaterThanOrEqual(80)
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

// Each round's design, pinned: some vein answers, and the sieve (1–5) that catches key decoys,
// keyed by the round's permanent id (so moving it to another day doesn't break it). A pool rebuild
// that changes these fails here.
const PINS: Record<string, { gold: string[]; out: Record<number, string[]> }> = {
  'fruit-tropical-stones': { gold: ['Mango', 'Coconut', 'Avocado'], out: { 1: ['Grape', 'Watermelon'], 2: ['Strawberry', 'Cherry'], 3: ['Orange', 'Lemon'], 4: ['Apple', 'Banana'], 5: ['Peach', 'Plum'] } },
  'sport-water-solo': { gold: ['Swimming', 'Surfing', 'Diving'], out: { 1: ['Cricket'], 2: ['Football', 'Basketball'], 3: ['Tennis', 'Golf'], 4: ['Boxing', 'Judo'], 5: ['Athletics', 'Cycling'] } },
  'instrument-orchestra-wood': { gold: ['Harp', 'Xylophone', 'Bassoon'], out: { 1: ['Piano'], 2: ['Guitar', 'Drums'], 3: ['Flute', 'Trumpet'], 4: ['Violin', 'Cello'], 5: ['Clarinet', 'Oboe'] } },
  'country-big-g20': { gold: ['Australia', 'Brazil', 'Mexico'], out: { 3: ['Egypt'], 2: ['Japan', 'Germany'], 4: ['China', 'India'], 5: ['United States', 'Canada'] } },
  'flower-orange-americas': { gold: ['Marigold', 'Zinnia', 'Nasturtium'], out: { 1: ['Sunflower', 'Daisy'], 2: ['Rose', 'Hibiscus'], 3: ['Lily'], 4: ['Tulip', 'Dahlia'], 5: ['Poppy', 'Gerbera'] } },
  'drink-plain-fruit': { gold: ['Orange juice', 'Lemonade', 'Apple juice'], out: { 1: ['Milk', 'Hot chocolate'], 2: ['Coca-Cola', 'Pepsi'], 3: ['Smoothie', 'Iced tea'], 4: ['Lipton', 'Capri-Sun'], 5: ['Coffee', 'Tea'] } },
  'animal-big-sea-hunters': { gold: ['Dolphin', 'Shark', 'Whale'], out: { 1: ['Dog', 'Cat'], 2: ['Horse', 'Cow'], 3: ['Lion', 'Elephant'], 4: ['Crab', 'Lobster'], 5: ['Octopus', 'Jellyfish'] } },
  'boardgame-ancient-asia': { gold: ['Snakes and Ladders', 'Backgammon', 'Royal Game of Ur'], out: { 1: ['Monopoly', 'Uno'], 2: ['Jenga', 'Connect Four'], 3: ['Scrabble', 'Battleship'], 4: ['Checkers', 'Mancala'], 5: ['Chess', 'Go'] } },
  'villain-singing-sorcerers': { gold: ['Bowser', 'Dr. Facilier', 'King Magnifico'], out: { 1: ['Syndrome', 'Lotso'], 2: ['Maleficent', 'Cruella de Vil'], 3: ['Scar', 'Captain Hook'], 4: ['Ursula', 'Fairy Godmother'], 5: ['Jafar', 'Kaa'] } },
  'country-green-crowds': { gold: ['Nigeria', 'Iran', 'Ethiopia'], out: { 1: ['France', 'Germany'], 2: ['United States', 'Japan'], 3: ['Argentina', 'Egypt'], 4: ['India', 'South Africa'], 5: ['Morocco', 'Saudi Arabia'] } },
  'sport-solo-judged': { gold: ['Gymnastics', 'Surfing', 'Skateboarding'], out: { 1: ['Baseball', 'American football'], 2: ['Football', 'Basketball'], 3: ['Tennis', 'Badminton'], 4: ['Golf', 'Archery'], 5: ['Swimming', 'Running'] } },
  'kitchen-old-handheld': { gold: ['Cup', 'Mug', 'Glass'], out: { 1: ['Knife', 'Fork'], 2: ['Oven', 'Microwave'], 3: ['Fridge', 'Blender'], 4: ['Pan', 'Pot'], 5: ['Plate', 'Bowl'] } },
  'carbrand-animal-luxury': { gold: ['Ferrari', 'Jaguar', 'Shelby'], out: { 1: ['Ford', 'BMW'], 2: ['Toyota', 'Honda'], 3: ['Tesla', 'Volkswagen'], 4: ['Mercedes-Benz', 'Land Rover'], 5: ['Lamborghini', 'Porsche'] } },
  'instrument-modern-acoustic': { gold: ['Ukulele', 'Accordion', 'Steel drum'], out: { 1: ['Violin', 'Flute'], 2: ['Piano', 'Guitar'], 3: ['Drums', 'Drum machine'], 4: ['Saxophone', 'Harmonica'], 5: ['Bass guitar', 'Keyboard'] } },
  'vegetable-green-americas': { gold: ['Green beans', 'Butter beans', 'Marrow'], out: { 1: ['Broccoli', 'Cabbage'], 2: ['Carrot', 'Lettuce'], 3: ['Potato', 'Sweet potato'], 4: ['Tomato', 'Corn'], 5: ['Pepper', 'Zucchini'] } },
  'superhero-early-avengers': { gold: ['Hulk', 'Black Widow', 'Hawkeye'], out: { 1: ['Batman', 'Superman'], 2: ['Iron Man', 'Thor'], 3: ['Black Panther', 'Wolverine'], 4: ['Groot', 'Daredevil'], 5: ['Spider-Man', 'Captain America'] } },
  'drink-brown-bottles': { gold: ['Coca-Cola', 'Pepsi', 'Iced tea'], out: { 1: ['Water', 'Orange juice'], 2: ['Coffee', 'Latte'], 3: ['Tea', 'Green tea'], 4: ['Chai', 'Bubble tea'], 5: ['Red Bull', 'Mountain Dew'] } },
  'country-crown-kingdoms': { gold: ['Sweden', 'Norway', 'Denmark'], out: { 1: ['United States', 'France'], 2: ['Greece', 'Portugal'], 3: ['Canada', 'Australia'], 4: ['Italy', 'Argentina'], 5: ['Spain', 'Saudi Arabia'] } },
  'vgchar-talking-heroes': { gold: ['Ryu', 'Solid Snake', 'Mega Man'], out: { 1: ['Pikachu', 'Lara Croft'], 2: ['Mario', 'Link'], 3: ['Sonic', 'Bowser'], 4: ['Princess Peach', 'Zelda'], 5: ['Ganondorf', 'Scorpion'] } },
  'animal-wild-omnivore-birds': { gold: ['Duck', 'Flamingo', 'Peacock'], out: { 1: ['Dog', 'Cat'], 2: ['Lion', 'Elephant'], 3: ['Monkey', 'Dolphin'], 4: ['Penguin', 'Eagle'], 5: ['Chicken', 'Ostrich'] } },
  'sport-snow-ice': { gold: ['Ice hockey', 'Skiing', 'Snowboarding'], out: { 1: ['Football', 'Baseball'], 2: ['Tennis', 'Golf'], 3: ['Basketball', 'Volleyball'], 4: ['Boxing', 'Wrestling'], 5: ['Swimming', 'Running'] } },
  'country-mainland-crowds': { gold: ['Turkey', 'South Korea', 'Thailand'], out: { 1: ['United States', 'China'], 2: ['Greece', 'Portugal'], 3: ['France', 'Germany'], 4: ['United Kingdom', 'Kenya'], 5: ['Japan'] } },
  'superhero-flying-humans': { gold: ['Doctor Strange', 'Green Lantern', 'Shazam'], out: { 1: ['Spider-Man', 'Batman'], 2: ['Storm', 'Star-Lord'], 3: ['Superman', 'Wonder Woman'], 4: ['Iron Man', 'Falcon'], 5: ['Captain Marvel', 'Scarlet Witch'] } },
  'vegetable-onion-family': { gold: ['Onion', 'Garlic', 'Shallot'], out: { 1: ['Lettuce', 'Spinach'], 2: ['Potato', 'Tomato'], 3: ['Broccoli', 'Cucumber'], 4: ['Carrot', 'Beetroot'], 5: ['Radish', 'Ginger'] } },
  'boardgame-american-teams': { gold: ['Pictionary', 'Dungeons & Dragons', 'Cranium'], out: { 1: ['Chess', 'Checkers'], 2: ['Battleship', 'Connect Four'], 3: ['Scrabble', 'Uno'], 4: ['Monopoly'], 5: ['Yahtzee', 'Boggle'] } },
  'instrument-european-metal': { gold: ['Flute', 'Saxophone', 'Harmonica'], out: { 1: ['Piano', 'Drums'], 2: ['Guitar', 'Bass guitar'], 3: ['Tambourine', 'Cymbals'], 4: ['Violin', 'Clarinet'], 5: ['Trumpet', 'Trombone'] } },
  'carbrand-f1-founders': { gold: ['Mercedes-Benz', 'Audi', 'Porsche'], out: { 1: ['Tesla', 'Rivian'], 2: ['BMW', 'Volkswagen'], 3: ['Toyota', 'Ford'], 4: ['Ferrari', 'Lamborghini'], 5: ['Rolls-Royce', 'Bentley'] } },
  'villain-doomed-henchmen': { gold: ['Gaston', 'Lord Farquaad', 'Shan Yu'], out: { 1: ['Scar', 'Jafar'], 2: ['Cruella de Vil', 'Captain Hook'], 3: ['Ursula', 'Maleficent'], 4: ['Mother Gothel', 'Syndrome'], 5: ['Frollo', 'Clayton'] } },
  'vgchar-armed-nintendo-heroes': { gold: ['Link', 'Samus', 'Fox McCloud'], out: { 1: ['Master Chief', 'Kratos'], 2: ['Lara Croft', 'Crash Bandicoot'], 3: ['Sonic', 'Pac-Man'], 4: ['Mario', 'Pikachu'], 5: ['Ganondorf', 'Diddy Kong'] } },
  'kitchen-plastic-blades': { gold: ['Blender', 'Food processor', 'Hand blender'], out: { 1: ['Knife', 'Fork'], 2: ['Pan', 'Pot'], 3: ['Oven', 'Kettle'], 4: ['Fridge', 'Microwave'], 5: ['Coffee maker', 'Air fryer'] } },
  'office-sticky': { gold: ['Sticky notes', 'Sticky tape', 'Glue stick'], out: { 1: ['Pen', 'Highlighter'], 2: ['Stapler', 'Paper clip'], 3: ['Ruler', 'Calculator'], 4: ['Pencil', 'Paper'], 5: ['Envelope', 'Glue'] } },
  'fairytale-disney': { gold: ['Cinderella', 'Rapunzel', 'Beauty and the Beast'], out: { 1: ['Jack and the Beanstalk', 'The Three Little Pigs'], 2: ['Little Red Riding Hood', 'Hansel and Gretel'], 3: ['Rumpelstiltskin', 'The Princess and the Pea'], 4: ['Snow White', 'Sleeping Beauty'], 5: ['The Little Mermaid', 'The Snow Queen'] } },
  'bread-european-loaves': { gold: ['Ciabatta', 'Rye bread', 'Pumpernickel'], out: { 1: ['Tortilla', 'Chapati'], 2: ['Banana bread', 'Soda bread'], 3: ['Brioche', 'Panettone'], 4: ['Sourdough', 'Naan'], 5: ['Baguette', 'Focaccia'] } },
  'alien-green-cartoons': { gold: ['Kang and Kodos', 'Toy Story aliens', 'Zim'], out: { 1: ['Superman', 'Chewbacca'], 2: ['Yoda', 'Grogu'], 3: ['E.T.', 'Stitch'], 4: ['Predator', 'Alf'], 5: ['Optimus Prime', 'Megamind'] } },
  'animal-black-white': { gold: ['Penguin', 'Skunk', 'Badger'], out: { 1: ['Dog', 'Cat'], 2: ['Elephant', 'Zebra'], 3: ['Dolphin', 'Shark'], 4: ['Snake', 'Seal'], 5: ['Lion', 'Tiger'] } },
  'office-paper': { gold: ['Paper', 'Notebook', 'Envelope'], out: { 1: ['Pen', 'Pencil'], 2: ['Paper clip', 'Sticky notes'], 3: ['Calculator', 'Printer'], 4: ['Stapler', 'Folder'], 5: ['Sticky tape', 'Glue'] } },
  'genre-club': { gold: ['EDM', 'Techno', 'House'], out: { 1: ['Rock', 'Heavy metal'], 2: ['Jazz', 'Classical'], 3: ['Pop', 'R&B'], 4: ['Hip hop', 'Trap'], 5: ['K-pop', 'Reggaeton'] } },
  'country-asian-islands': { gold: ['Japan', 'Indonesia', 'Philippines'], out: { 1: ['France', 'Germany'], 2: ['United Kingdom', 'India'], 3: ['Norway', 'Iceland'], 4: ['United States', 'China'], 5: ['Madagascar'] } },
  'bread-eggy': { gold: ['Brioche', 'Cinnamon roll', 'Scone'], out: { 1: ['Tortilla', 'Cornbread'], 2: ['Naan', 'Pita'], 3: ['Banana bread', 'Hamburger bun'], 4: ['Baguette', 'Sourdough'], 5: ['Challah', 'Panettone'] } },
  'fairytale-numbered-animals': { gold: ['The Three Little Pigs', 'Three Billy Goats Gruff', 'The Wolf and the Seven Young Goats'], out: { 1: ['Snow White', 'Sleeping Beauty'], 2: ['Cinderella', 'The Frog Prince'], 3: ['Jack and the Beanstalk', 'Rumpelstiltskin'], 4: ['Little Red Riding Hood', 'Goldilocks and the Three Bears'], 5: ['The Ugly Duckling', 'The Tortoise and the Hare'] } },
}

describe.each(PUZZLES.filter((p) => PINS[p.id]).map((p) => [p.id, p] as const))('puzzle %s plays as designed', (id, puzzle) => {
  const pin = PINS[id]
  it('has the intended vein answers and decoys', async () => {
    const ctx = await loadPuzzle(puzzle)
    const id = (name: string) => ctx.pool.find((a) => a.name === name)?.id ?? `missing: ${name}`
    for (const g of pin.gold) expect(ctx.vein, g).toContain(id(g))
    for (const [k, names] of Object.entries(pin.out)) {
      for (const n of names) {
        expect(ctx.survivors[Number(k) - 1], `${n} reaches sieve ${k}`).toContain(id(n))
        expect(ctx.survivors[Number(k)], `${n} is caught at sieve ${k}`).not.toContain(id(n))
      }
    }
  })
})

describe('days', () => {
  it('are numbered by date from #1', () => {
    expect(DAYS.map((d) => d.number)).toEqual(DAYS.map((_, i) => i + 1))
    expect([...DAYS.map((d) => d.date)].sort()).toEqual(DAYS.map((d) => d.date))
  })

  it.each(DAYS.map((d) => [d.date, d] as const))('%s has five rounds from five different areas, never getting easier', (_, day) => {
    expect(day.rounds.map((r) => r.round)).toEqual([1, 2, 3, 4, 5].slice(0, ROUND_COUNT))
    for (const r of day.rounds) expect(Object.keys(AREAS)).toContain(r.area)
    expect(new Set(day.rounds.map((r) => r.area)).size).toBe(ROUND_COUNT)
    const level = (d?: string) => ['easy', 'medium', 'hard'].indexOf(d ?? 'medium')
    for (let i = 1; i < ROUND_COUNT; i++) expect(level(day.rounds[i - 1].difficulty)).toBeLessThanOrEqual(level(day.rounds[i].difficulty))
  })
})

describe('rounds', () => {
  it.each(PUZZLES.map((p) => [p.id, p] as const))('%s has rules short enough to read in a glance', (_, p) => {
    for (const f of p.filters) expect(f.rule.length, f.rule).toBeLessThanOrEqual(30)
  })

  it.each(PUZZLES.map((p) => [p.date, p] as const))('%s is valid', async (_, puzzle) => {
    const ctx = await loadPuzzle(puzzle)
    expect(validatePuzzle(puzzle, ctx.pool)).toEqual([])
    expect(ctx.vein.length).toBeGreaterThanOrEqual(3)
  })

  it("picks today's day by New York's date, and never a future one", () => {
    const first = DAYS[0]
    const [y, m, d] = first.date.split('-').map(Number)
    const day = Date.UTC(y, m - 1, d, 17) // noon in New York
    expect(panDate(day)).toBe(first.date)
    expect(todaysDay(day).id).toBe(first.id)
    expect(playableDays(day).map((p) => p.id)).toEqual([first.id])
    expect(playableDays(day + 365 * 86400000).length).toBe(DAYS.length)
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

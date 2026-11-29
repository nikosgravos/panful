// A small, hand-checkable pool and puzzle for the engine tests.
import { makeAnswer } from './answers'
import { createPuzzleContext } from './puzzle'
import type { Answer, Puzzle } from './types'

const a = (id: string, name: string, legs: number, regions: string[], diet: string, massKg: number, aliases: string[] = []): Answer =>
  makeAnswer({ id, name, aliases, tags: { legs, regions, diet, massKg } })

export const ZOO: Answer[] = [
  a('lion', 'Lion', 4, ['africa', 'asia'], 'carnivore', 190),
  a('zebra', 'Zebra', 4, ['africa'], 'herbivore', 350),
  a('giraffe', 'Giraffe', 4, ['africa'], 'herbivore', 1000),
  a('elephant', 'Elephant', 4, ['africa', 'asia'], 'herbivore', 4000),
  a('hippopotamus', 'Hippopotamus', 4, ['africa'], 'herbivore', 1500, ['hippo']),
  a('okapi', 'Okapi', 4, ['africa'], 'herbivore', 250),
  a('tiger', 'Tiger', 4, ['asia'], 'carnivore', 200),
  a('ostrich', 'Ostrich', 2, ['africa'], 'omnivore', 105),
  a('wildebeest', 'Wildebeest', 4, ['africa'], 'herbivore', 200, ['gnu']),
]

// Survivors: 9 → 8 (four legs) → 7 (Africa) → 6 (no meat) → 4 (7+ letters) → 3 (> 500 kg), then the Claim Jumper takes 1
export const ZOO_PUZZLE: Puzzle = {
  id: 'zoo-7',
  number: 7,
  prompt: 'Name an animal',
  poolId: 'zoo',
  filters: [
    { label: 'Body', text: '…has four legs', sides: { pass: 'Has four legs', fail: "Doesn't have four legs" }, test: { tag: 'legs', op: '==', value: 4 }, receipt: "{answer} doesn't have four legs." },
    { label: 'Habitat', text: '…found in the wild in Africa', sides: { pass: 'Found in the wild in Africa', fail: 'Not found in the wild in Africa' }, test: { tag: 'regions', op: 'includes', value: 'africa' }, receipt: "{answer} isn't found in the wild in Africa." },
    { label: 'Diet', text: "…doesn't eat meat", sides: { pass: "Doesn't eat meat", fail: 'Eats meat' }, test: { tag: 'diet', op: '==', value: 'herbivore' }, receipt: '{answer} eats meat.' },
    { label: 'Name', text: '…has a name with 7+ letters', sides: { pass: 'Name has 7 or more letters', fail: 'Name has 6 letters or fewer' }, test: { tag: 'letters', op: '>=', value: 7 }, receipt: '“{answer}” has only {letters} letters.' },
    { label: 'Size', text: '…is heavier than a grand piano', sides: { pass: 'Heavier than a grand piano', fail: 'A grand piano or lighter' }, test: { tag: 'massKg', op: '>', value: 500 }, receipt: '{answer} is lighter than a grand piano.' },
  ],
  // Lion is the most-picked overall but is knocked out by "no meat",
  // so the Claim Jumper takes Elephant, the most-picked answer that fits all five filters.
  picks: { lion: 0.3, elephant: 0.25, tiger: 0.15, giraffe: 0.1, zebra: 0.1, hippopotamus: 0.05, ostrich: 0.05 },
}

export const zooContext = () => createPuzzleContext(ZOO_PUZZLE, ZOO)

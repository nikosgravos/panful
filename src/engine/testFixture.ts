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

// Survivors: 9 → 8 (four legs) → 7 (Africa) → 6 (no meat) → 4 (7+ letters) → 3 (> 500 kg): the vein is
// Giraffe, Elephant and Hippopotamus.
export const ZOO_PUZZLE: Puzzle = {
  id: 'zoo-7',
  number: 7,
  prompt: 'Name an animal',
  poolId: 'zoo',
  filters: [
    { rule: 'Four legs', test: { tag: 'legs', op: '==', value: 4 } },
    { rule: 'Lives wild in Africa', test: { tag: 'regions', op: 'includes', value: 'africa' } },
    { rule: 'Eats no meat', test: { tag: 'diet', op: '==', value: 'herbivore' } },
    { rule: 'Name of 7+ letters', test: { tag: 'letters', op: '>=', value: 7 } },
    { rule: 'Over 500 kg', test: { tag: 'massKg', op: '>', value: 500 } },
  ],
  // Lion is the most-picked overall but is caught by "No meat"; the vein's favourite is Elephant.
  picks: { lion: 0.3, elephant: 0.25, tiger: 0.15, giraffe: 0.1, zebra: 0.1, hippopotamus: 0.05, ostrich: 0.05 },
}

export const zooContext = () => createPuzzleContext(ZOO_PUZZLE, ZOO)

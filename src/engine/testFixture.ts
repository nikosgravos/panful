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

// Survivors: 9 → 8 (four legs) → 7 (Africa) → 6 (no meat) → 4 (7+ letters) → 3 (> 500 kg) → 2 (claim)
export const ZOO_PUZZLE: Puzzle = {
  id: 'zoo-7',
  number: 7,
  prompt: 'Name an animal',
  poolId: 'zoo',
  filters: [
    { category: 'body', text: '…has four legs', short: 'FOUR LEGS', hint: 'Something about its body', test: { tag: 'legs', op: '==', value: 4 }, receipt: "{answer} doesn't have four legs." },
    { category: 'where', text: '…found in the wild in Africa', short: 'AFRICA', hint: 'Something about where it lives', test: { tag: 'regions', op: 'includes', value: 'africa' }, receipt: "{answer} isn't found in the wild in Africa." },
    { category: 'diet', text: "…doesn't eat meat", short: 'NO MEAT', hint: 'Something about what it eats', test: { tag: 'diet', op: '==', value: 'herbivore' }, receipt: '{answer} eats meat.' },
    { category: 'letters', text: '…has a name with 7+ letters', short: '7+ LETTERS', hint: 'Something about its name', test: { tag: 'letters', op: '>=', value: 7 }, receipt: '“{answer}” has only {letters} letters.' },
    { category: 'size', text: '…is heavier than a grand piano', short: 'OVER 500 KG', hint: 'Something about how heavy it is', test: { tag: 'massKg', op: '>', value: 500 }, receipt: '{answer} is lighter than a grand piano.' },
    { category: 'claim', text: '…is not the most-picked surviving answer today', short: 'NOT TOP PICK', hint: 'The Claim Jumper takes the most-picked answer still in the pan', test: { op: 'notMostPicked' }, receipt: 'Everyone else picked it too.' },
  ],
  // Lion is the most-picked overall but is knocked out by "no meat",
  // so the Claim Jumper takes Elephant, the most-picked survivor of filters 1–5.
  picks: { lion: 0.3, elephant: 0.25, tiger: 0.15, giraffe: 0.1, zebra: 0.1, hippopotamus: 0.05, ostrich: 0.05 },
}

export const zooContext = () => createPuzzleContext(ZOO_PUZZLE, ZOO)

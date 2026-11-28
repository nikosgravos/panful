// Prop sprites, drawn in Nugs' style: 1px dark outline, two or three flat tones per
// material, light from the top-left. Each sprite is a list of equal-length rows;
// '.' is transparent and every other letter is a color in PROP_PALETTE.

export const PROP_PALETTE: Readonly<Record<string, string>> = {
  O: '#1e120a', // outline
  L: '#ffe98a', M: '#f2b325', D: '#c97a0e', // gold
  w: '#b07a40', W: '#8a5a2a', d: '#5a3618', // wood
  s: '#d8dee2', S: '#8a9196', t: '#4a5157', // steel
  g: '#7aa85a', G: '#4f7f42', q: '#2c4f2a', // cactus green
  c: '#f4e4c0', C: '#d8c296', k: '#a8916c', // canvas
  r: '#b4a88f', R: '#857a6a', x: '#4a4038', // rock
  f: '#fff3c4', y: '#ffd27a', F: '#f59a58', e: '#d8452a', // fire
  n: '#0b0605', // darkness
  p: '#e86a8a', // cactus bloom
  l: '#ffe9a8', // lantern glass
}

export type Sprite = readonly string[]

export const CACTUS: Sprite = [
  '.....OpO.....',
  '....OgGqO....',
  '....OgGqO....',
  '.OO.OgGqO....',
  'OgGOOgGqO....',
  'OgGOOgGqO.OO.',
  'OgGOOgGqOOgGO',
  'OgGqOgGqOOgGO',
  'OgGGGgGqOOgqO',
  '.OqqqgGqOOgqO',
  '..OOOgGqGGGqO',
  '....OgGqqqqO.',
  '....OgGqOOO..',
  '....OgGqO....',
  '....OgGqO....',
  '....OgGqO....',
  '....OgGqO....',
  '...OOOOOOO...',
]

export const BARREL_CACTUS: Sprite = [
  '..OpO..',
  '.OgGqO.',
  'OgGGqqO',
  'OgGGqqO',
  'OgGGqqO',
  '.OOOOO.',
]

export const CART: Sprite = [
  'OOOOOOOOOOOOOOOOOOOOOOOO',
  'OssssssssssssssssssssssO',
  'OSSSSSSSSSSSSSSSSSSSSSSO',
  '.OWWtWWWWWWWWWWWWWWtWWO.',
  '.OddtddddddddddddddtddO.',
  '..OWtWWWWWWWWWWWWWWtWO..',
  '..OdtddddddddddddddtdO..',
  '...OWtWWWWWWWWWWWWtWO...',
  '...OOOOOOOOOOOOOOOOOO...',
]

/** The load of gold, drawn behind the cart's rim. */
export const HEAP: Sprite = [
  '..........OOO.........',
  '......OOOOLLMOO.......',
  '...OOOLLMMMMMMDOOO....',
  '.OOLLMMMMLMMMMMMDDOO..',
  'OLLMMMMMMMMMMMMMMMDDDO',
]

export const WHEEL: Sprite = [
  '..OOO..',
  '.OSSSO.',
  'OSOWOSO',
  'OSWOWSO',
  'OSOWOSO',
  '.OSSSO.',
  '..OOO..',
]

export const LANTERN: Sprite = [
  '..O..',
  '.OOO.',
  'OWWWO',
  'OlflO',
  'OlylO',
  'OlllO',
  'OWWWO',
  '.OOO.',
]

export const PICKAXE: Sprite = [
  '....OOOOO....',
  '..OOsssSSOO..',
  '.OsSOOWOOStO.',
  'OsO..OWO..OtO',
  'OO...OwO...OO',
  '.....OWO.....',
  '.....OwO.....',
  '.....OWO.....',
  '.....OwO.....',
  '.....OWO.....',
  '.....OwO.....',
  '.....OWO.....',
  '.....OdO.....',
  '.....OOO.....',
]

export const SHOVEL: Sprite = [
  'OOOOO',
  'OW.WO',
  'OOWOO',
  '.OwO.',
  '.OWO.',
  '.OwO.',
  '.OWO.',
  '.OwO.',
  '.OWO.',
  'OOtOO',
  'OsSSO',
  'OsSSO',
  'OsSSO',
  '.OsO.',
  '..O..',
]

export const TENT: Sprite = [
  '........O........',
  '.......OcO.......',
  '......OccCO......',
  '.....OcccCCO.....',
  '....OcccCCCCO....',
  '...OcccOOCCCkO...',
  '..OcccOnnOCCCkO..',
  '.OcccOnnnnOCCkkO.',
  'OcccOnnnnnnOCkkkO',
  'OOOOOOOOOOOOOOOOO',
]

export const LOGS: Sprite = [
  '..OO.OO..',
  '.OWWOWWO.',
  'OWdOOOdWO',
  '.OO...OO.',
]

/** Campfire flame, three frames. */
export const FLAMES: readonly Sprite[] = [
  ['..y..', '.yfy.', '.yFy.', 'yFeFy', 'yFeFy', '.FeF.'],
  ['.y...', '.yy..', 'yfFy.', 'yFeFy', 'yFeFy', '.FeF.'],
  ['...y.', '..yy.', '.yFfy', 'yFeFy', 'yFeFy', '.FeF.'],
]

export const ROCK: Sprite = [
  '...OOOO...',
  '.OOrrRRO..',
  'OrrRRRRRO.',
  'ORRRRRxxxO',
  'OxRRxxxxO.',
  '.OOOOOOO..',
]

export const STONE: Sprite = ['..OOO.', '.OrRRO', 'OrRRxO', '.OOOO.']

export const PEBBLE: Sprite = ['.OO.', 'OrRO', '.OO.']

export const REEDS: Sprite = [
  '.O...O.',
  'OdO.OdO',
  'OdO.OdO',
  '.G...g.',
  '.G.g.g.',
  '.G.g.G.',
  '.GgG.G.',
  '..GGgG.',
  '..qGG..',
  '..qq...',
]

/** A spinning coin: face, turning, edge, turning. */
export const COIN: readonly Sprite[] = [
  ['.OO.', 'OLMO', 'OMDO', '.OO.'],
  ['.O.', 'OMO', 'ODO', '.O.'],
  ['O', 'M', 'D', 'O'],
  ['.O.', 'OMO', 'ODO', '.O.'],
]

/** A bird, wings up and wings down. */
export const BIRD: readonly Sprite[] = [
  ['O...O', '.O.O.', '..O..'],
  ['.....', '.OOO.', 'O.O.O'],
]

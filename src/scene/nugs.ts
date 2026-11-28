// Nugs, the mascot: a gold nugget prospector, drawn as one 32×32 pixel sprite.
// This grid is the only definition of Nugs. The scene draws it 1:1, and
// public/favicon.svg is the same grid. Keep them identical.

export const NUGS_SPRITE = [
  '................................',
  '................................',
  '..........OOOO....OOOO..........',
  '.........OhhHHOOOOHHHHO.........',
  '.........OhhHHHHHHHHHHdO........',
  '........OhhHHHHHHHHHHHddO.......',
  '........OhhHHHHHHHHHHHddO.......',
  '........OhHHHHHHHHHHHHddO.......',
  '........OBBBBBBBBBBBBBBO........',
  '........ObbbBBBBBBBBBBBO........',
  '..OOOOOOhhhhhhhhhhhhhhhHHHOOOOO.',
  '.OhhhhhhhhhhhhhhhhhhHHHHHHHHHHdO',
  'OhhhhhhhhhhhhhhhHHHHHHHHHHHHHddO',
  '.OOOddddddddddddddddddddddddOOO.',
  '...OOOOOOOOOOOOOOOOOOOOOOOOOO...',
  '...OLLDDDDDDDDDDDDDDDDDDDDDDO...',
  '..OLLLMDDDDDDDDDDDDDDDDDDDDPPO..',
  '..OLLSSMMMMMMMMMMMMMMMMMMMDDPO..',
  '.OLLSSMMEEEMMMMMMMMMMEEEMMMDDPO.',
  '.OLLMMMMEWEMMMMMMMMMMEWEMMMDDPO.',
  'OLLMMMMMEEEMMMMMMMMMMEEEMMMMDDPO',
  'OLMMMMMMOOOOOOOOOOOOOOOOMMMMDDPO',
  'OLMMMMMOkkkkkkkkkkkkkkkkOMMMDDPO',
  'OMMMMMOKKKKKKKKOOKKKKKKKKOMMDDPO',
  'OMMMMOKKKOOOOOMMMMOOOOOKKKOMDDPO',
  '.OMMMOKOMMMMMMMMMMMMMMMMOKOMDPO.',
  '.OMMMMOMMMMMMMMMMMMMMMMMMOMDDPO.',
  '.ODMMMMMMMMMMMMMMMMMMMMMMMDDPPO.',
  '..ODMMMMMMMMMMMMMMMMMMMMDDDPPO..',
  '...ODDMMMMMMMMMMMMMMMDDDDPPPO...',
  '.....OODDDDDDDDDDDDDDDDPPOO.....',
  '.......OOOOOOOOOOOOOOOOOO.......',
] as const

export const NUGS_PALETTE: Readonly<Record<string, string>> = {
  O: '#1e120a', // outline
  h: '#a8743c', // hat, lit
  H: '#7a4c22', // hat
  d: '#5a3618', // hat, shaded
  B: '#2e1c10', // hat band
  b: '#4a3020', // hat band, lit
  S: '#fffbe0', // shine
  L: '#ffe98a', // gold, lit
  M: '#f2b325', // gold
  D: '#c97a0e', // gold, shaded
  P: '#9a5a08', // gold, deep shade
  E: '#1e120a', // eyes
  W: '#fff3c4', // eye glint
  K: '#6a4020', // mustache
  k: '#9c6a35', // mustache, lit
}

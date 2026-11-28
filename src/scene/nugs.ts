// Nugs, the mascot: a gold nugget prospector, drawn as one 16×16 pixel sprite.
// This grid is the only definition of Nugs. The scene draws it (scaled by whole numbers),
// and public/favicon.svg is the same grid. Keep them identical.

export const NUGS_SPRITE = [
  '................',
  '.....OOOOOO.....',
  '....OhHHHHHO....',
  '....OhHHHHHO....',
  '....OBBBBBBO....',
  '.OOOhhhhhhHHOOO.',
  'OhhhhhhHHHHHHHHO',
  '.OOOOOOOOOOOOOO.',
  '.OLLDDDDDDDDDDO.',
  'OLLMEMMMMMEMMDDO',
  'OLMMKKKKKKKKMDDO',
  'OMMKKMMMMMMKKDDO',
  'OMMMMMMMMMMMDDDO',
  '.ODMMMMMMMMDDDO.',
  '..OODDDDDDDDOO..',
  '....OOOOOOOO....',
] as const

export const NUGS_PALETTE: Readonly<Record<string, string>> = {
  O: '#1e120a', // outline
  h: '#a8743c', // hat, lit
  H: '#7a4c22', // hat
  B: '#2e1c10', // hat band
  L: '#ffe98a', // gold, lit
  M: '#f2b325', // gold
  D: '#c97a0e', // gold, shaded
  E: '#1e120a', // eyes
  K: '#6a4020', // mustache
}

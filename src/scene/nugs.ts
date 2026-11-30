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

/** One Nugs per finish. Same layout as the golden sprite; colors and a few pixels change. */
export type NugsVariant = 'diamond' | 'platinum' | 'golden' | 'silver' | 'bronze' | 'copper' | 'fool'

export interface NugsLook {
  sprite: readonly string[]
  palette: Readonly<Record<string, string>>
}

/** The golden sprite with some rows swapped out. */
const withRows = (rows: Record<number, string>): readonly string[] => NUGS_SPRITE.map((r, i) => rows[i] ?? r)

export const NUGS: Readonly<Record<NugsVariant, NugsLook>> = {
  // Diamond Pan (a perfect pan): ice-blue facets, a white hat band, sparkles on the brow and cheek.
  diamond: {
    sprite: withRows({ 8: '.OSLDDDDDDDDDDO.', 11: 'OMMKKMMMMMMKKDSO' }),
    palette: { ...NUGS_PALETTE, h: '#e8f6ff', H: '#9fc4d8', B: '#ffffff', L: '#ffffff', M: '#9fe8ff', D: '#4aa8d8', K: '#2a5a78', S: '#ffffff' },
  },
  // Golden Pan: exactly the favicon.
  golden: { sprite: NUGS_SPRITE, palette: NUGS_PALETTE },
  // Platinum Pan: white metal with a lavender sheen, a dark slate hat, glints on brow and cheek.
  platinum: {
    sprite: withRows({ 8: '.OSLDDDDDDDDDDO.', 12: 'OMMMMSMMMMMMDDDO' }),
    palette: { ...NUGS_PALETTE, h: '#6a6f8a', H: '#454a62', B: '#d8d4ff', L: '#ffffff', M: '#d8d8ec', D: '#9a9cc0', K: '#3a3e56', S: '#ffffff' },
  },
  // Silver Pan: polished silver, a grey hat and mustache, a bright glint on the brow.
  silver: {
    sprite: withRows({ 8: '.OSLDDDDDDDDDDO.' }),
    palette: { ...NUGS_PALETTE, h: '#8a9196', H: '#5a6168', B: '#24282c', L: '#f4f6f8', M: '#c9d0d4', D: '#8a9196', K: '#4a4f54', S: '#ffffff' },
  },
  // Bronze Pan: deep bronze, a medal-ribbon hat band, one worn bright spot from handling.
  bronze: {
    sprite: withRows({ 9: 'OLLMEMMMMMEMMSDO' }),
    palette: { ...NUGS_PALETTE, B: '#3a6ea8', L: '#e8c08a', M: '#b8864a', D: '#7a5428', K: '#4a2e14', S: '#f6dcb0' },
  },
  // Copper Pan: warm copper with two spots of green patina.
  copper: {
    sprite: withRows({ 12: 'OMMMMMMMMPMMDDDO', 13: '.ODMMPMMMMMDDDO.' }),
    palette: { ...NUGS_PALETTE, L: '#f6b088', M: '#d07a42', D: '#8f4a22', K: '#5a2e18', P: '#5fb39a' },
  },
  // Fool's Gold: dull pyrite, a faded hat, and a mustache that droops.
  fool: {
    sprite: withRows({ 12: 'OMKKMMMMMMMMKKDO' }),
    palette: { ...NUGS_PALETTE, h: '#8a7a52', H: '#6a5a3a', L: '#e6e09a', M: '#bdb45a', D: '#8a8230', K: '#4a4420' },
  },
}

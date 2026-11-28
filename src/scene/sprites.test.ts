import { describe, expect, it } from 'vitest'
import { NUGS_PALETTE, NUGS_SPRITE } from './nugs'
import * as S from './sprites'

const sprites: [string, readonly string[], Readonly<Record<string, string>>][] = [
  ['NUGS', NUGS_SPRITE, NUGS_PALETTE],
  ...Object.entries(S).flatMap(([name, value]): [string, readonly string[], Readonly<Record<string, string>>][] => {
    if (name === 'PROP_PALETTE' || !Array.isArray(value)) return []
    // A frame list is an array of arrays; a single sprite is an array of strings.
    return typeof value[0] === 'string'
      ? [[name, value as readonly string[], S.PROP_PALETTE]]
      : (value as readonly (readonly string[])[]).map((frame, i): [string, readonly string[], Readonly<Record<string, string>>] => [`${name}[${i}]`, frame, S.PROP_PALETTE])
  }),
]

describe('sprites', () => {
  it.each(sprites)('%s has equal-length rows and only palette colors', (_name, rows, palette) => {
    expect(rows.length).toBeGreaterThan(0)
    for (const row of rows) {
      expect(row.length).toBe(rows[0].length)
      for (const ch of row) if (ch !== '.') expect(palette[ch], `color "${ch}"`).toBeDefined()
    }
  })

  it('keeps Nugs a 16×16 sprite', () => {
    expect(NUGS_SPRITE).toHaveLength(16)
    expect(NUGS_SPRITE.every((r) => r.length === 16)).toBe(true)
  })
})

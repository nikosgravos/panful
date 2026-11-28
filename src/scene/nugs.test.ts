import { describe, expect, it } from 'vitest'
import { NUGS, NUGS_PALETTE, NUGS_SPRITE } from './nugs'

describe('Nugs sprite', () => {
  it('is 16×16 and uses only palette colors', () => {
    expect(NUGS_SPRITE).toHaveLength(16)
    for (const row of NUGS_SPRITE) {
      expect(row).toHaveLength(16)
      for (const ch of row) if (ch !== '.') expect(NUGS_PALETTE[ch], `color "${ch}"`).toBeDefined()
    }
  })

  it.each(Object.entries(NUGS))('%s keeps the same 16×16 layout and a complete palette', (_name, look) => {
    expect(look.sprite).toHaveLength(16)
    let changed = 0
    look.sprite.forEach((row, y) => {
      expect(row).toHaveLength(16)
      for (let x = 0; x < 16; x++) {
        if (row[x] !== '.') expect(look.palette[row[x]], `color "${row[x]}"`).toBeDefined()
        // Same silhouette: transparent pixels never change.
        expect(row[x] === '.').toBe(NUGS_SPRITE[y][x] === '.')
        if (row[x] !== NUGS_SPRITE[y][x]) changed++
      }
    })
    // Only slight pixel changes per variant.
    expect(changed).toBeLessThanOrEqual(4)
  })

  it('keeps the golden Nugs identical to the favicon sprite', () => {
    expect(NUGS.golden.sprite).toBe(NUGS_SPRITE)
    expect(NUGS.golden.palette).toBe(NUGS_PALETTE)
  })
})

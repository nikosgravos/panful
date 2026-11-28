import { describe, expect, it } from 'vitest'
import { NUGS_PALETTE, NUGS_SPRITE } from './nugs'

describe('Nugs sprite', () => {
  it('is 16×16 and uses only palette colors', () => {
    expect(NUGS_SPRITE).toHaveLength(16)
    for (const row of NUGS_SPRITE) {
      expect(row).toHaveLength(16)
      for (const ch of row) if (ch !== '.') expect(NUGS_PALETTE[ch], `color "${ch}"`).toBeDefined()
    }
  })
})

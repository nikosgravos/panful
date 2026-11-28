import { describe, expect, it } from 'vitest'
import { NUGS_PALETTE, NUGS_SPRITE } from './nugs'

describe('Nugs sprite', () => {
  it('is 32×32 and uses only palette colors', () => {
    expect(NUGS_SPRITE).toHaveLength(32)
    for (const row of NUGS_SPRITE) {
      expect(row).toHaveLength(32)
      for (const ch of row) if (ch !== '.') expect(NUGS_PALETTE[ch], `color "${ch}"`).toBeDefined()
    }
  })
})

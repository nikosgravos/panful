// The player's sound settings, as saved in this browser.

export interface SoundSettings {
  on: boolean
  /** Volumes, 0–1. */
  music: number
  nature: number
  sfx: number
}

export const DEFAULT_SOUND: SoundSettings = { on: true, music: 0.6, nature: 0.6, sfx: 0.7 }

/** Saved settings, with anything missing or odd replaced by the default. */
export function readSettings(saved: string | null): SoundSettings {
  const d = DEFAULT_SOUND
  try {
    const s = (JSON.parse(saved ?? '{}') ?? {}) as Partial<SoundSettings>
    const vol = (v: unknown, def: number) => (typeof v === 'number' && v >= 0 && v <= 1 ? v : def)
    return { on: typeof s.on === 'boolean' ? s.on : d.on, music: vol(s.music, d.music), nature: vol(s.nature, d.nature), sfx: vol(s.sfx, d.sfx) }
  } catch {
    return d
  }
}

/** Slider position → gain: ears hear loudness on a curve. */
export const loudness = (v: number) => v * v * 2

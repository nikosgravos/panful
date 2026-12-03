// The sounding part of the game, loaded on its own once the page is idle (or at the first tap), so it
// never delays the first paint.
import { Mixer } from './mixer'
import { Band } from './music'
import { Nature } from './nature'
import type { Rnd } from './rand'
import { Sfx } from './sfx'

export interface Engine {
  ctx: AudioContext
  mixer: Mixer
  band: Band
  nature: Nature
  sfx: Sfx
}

export function createEngine(ctx: AudioContext, rnd: Rnd): Engine {
  const mixer = new Mixer(ctx, rnd)
  return { ctx, mixer, band: new Band(mixer), nature: new Nature(mixer), sfx: new Sfx(mixer) }
}

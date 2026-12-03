// What the scene tells the sound, so each sound comes from where its source is drawn. The renderer
// writes it every frame; positions are stereo pans (−1 left edge … 1 right edge of the window).

export const soundstage = {
  /** Birds on screen. */
  birds: [] as number[],
  fire: -0.5,
  mine: -0.6,
  pan: 0,
  /** Makes a fish jump in the scene; returns where, or null when there's nowhere to see it. */
  fish: (): number | null => null,
}

/** Something in the scene that answers a tap. */
export type Thing = 'water' | 'rock' | 'pan' | 'nugs' | 'fire' | 'tent' | 'cactus' | 'bird' | 'mine' | 'cart' | 'tools' | 'sand' | 'cliff' | 'sky'

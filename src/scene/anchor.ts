/**
 * Where the scene stands its river pan (and Nugs in it), set by the round on phones: the top of
 * the dock, in CSS px from the top of the scene, so Nugs sits right on the dock whatever the
 * phone's height. `null`: the scene's own layout (bottom-aligned).
 *
 * A plain shared value rather than a prop: the round measures the dock, the scene reads it on its
 * next frame, and nothing re-renders.
 */
export const sceneAnchor: { floor: number | null } = { floor: null }

/** How far above the dock's top the pan's foot sits, and where Nugs' hat reaches, in scene units (drawScene.ts: the river pan's rim ends at y ≈ 189, the hat at y ≈ 147). */
export const ANCHOR_FOOT = 192
export const ANCHOR_HAT = 147

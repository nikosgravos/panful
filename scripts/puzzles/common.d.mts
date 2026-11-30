// Types for the parts of common.mjs that TypeScript code imports (src/content/sync.test.ts).

export const DIFFICULTY: Record<string, { min: number; max: number; firstKeeps: number; atClaim: number }>
export const BALANCE: { min: number; max: number; minEachWay: number }
export const NEGATION: RegExp
export function sideWording(sides: { pass: string; fail: string }): string[]

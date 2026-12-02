// Types for the parts of freshness.mjs that TypeScript code imports (src/content/audit.test.ts).

export const SAME_FACT: string[][]
export const ONE_PER_PAN: string[]
export function kindOf(tag: string): string
export function repeatedFacts(puzzle: { filters: readonly { label: string; test: { tag: string } }[] }): string[]

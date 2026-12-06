// Types for the parts of freshness.mjs that TypeScript code imports (src/content/audit.test.ts).

export function repeatedFacts(puzzle: { filters: readonly { rule: string; test: { tag: string } }[] }): string[]

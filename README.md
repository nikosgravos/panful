# SIEVE

The daily pan. Type one answer to a broad prompt ("Name a TV show") before you see any filters. **Five hidden filters** are then revealed one at a time, and each one your answer fits pays gold, deeper ones more: **100, 200, 300, 400, 500**. Before each shake you see the next filter's label and a hint (not the exact cutoff) and decide: **hold**, or **re-pan** by typing any answer that fits every filter revealed so far; switching makes that filter pay half. Miss a filter and you can **salvage** the pan (after any miss): swap in an answer that fits every filter so far and stay in at half pay. A wrong answer, or running out of time, ends the pan, but you keep your gold. After the five filters comes the **Claim Jumper**, a final phase of its own with no timer: keep your claim or switch for free to any answer that fits all five, then he takes the most-picked one. Dodge him for **+1,000**; if he takes yours, **he steals half your gold**. Your tier comes from your total out of 2,500: **Golden Pan** 2,200+, **Silver** 1,600+, **Copper** 600+, otherwise **Fool's Gold**. You never see a list of answers; close misspellings are autocorrected and you confirm. On phones the UI is a slim top bar (filters, Claim Jumper, gold) and a compact bottom dock, so the scene stays in view.

The scene (a canyon river at sunset) fills the whole window. The mascot, Nugs, is a gold nugget prospector in a cowboy hat: a single 16×16 pixel sprite defined in `src/scene/nugs.ts`, drawn in the scene (scaled by whole numbers, with only a gentle wobble) and identical to the site icon `public/favicon.svg`. Each finish has its own Nugs with the same layout (`NUGS` in the same file): golden (the favicon), silver, copper with patina, and dull fool's gold with a drooping mustache. Nugs shows the tier you're on track for during play and your finish on the result screen. The scene is vector art drawn with the browser's canvas at the device's pixel density (60 fps): anti-aliased paths, rounded shapes and gradients, a fine film-grain layer instead of pixel dithering, and soft glows and shadows for light. Only Nugs stays a pixel sprite.

Client-only demo, deployed to GitHub Pages at `https://nikosgravos.github.io/sieve/`.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server at `http://localhost:5173/sieve/` |
| `npm test` | Engine and content unit tests (Vitest) |
| `npm run lint` | ESLint |
| `npm run check-puzzles` | Fairness audit: prints each puzzle's funnel, decoys, trap and gold answers |
| `npm run build` | Type-check and build to `dist/` |
| `npm run preview` | Serve the production build |

Pushing to `master` runs lint, tests and the build, then deploys through `.github/workflows/deploy.yml`.

## Layout

```
src/
  engine/    pure TS game rules (no React): filters, gold scoring, re-pans, salvages, the Claim Jumper, stats, share text
  content/   pools/<id>.json (answer pools built from Wikidata) and puzzles/YYYY-MM-DD.json (one per day)
  scene/     drawScene.ts (vector canvas renderer), nugs.ts (the Nugs sprites) and Scene.tsx
  ui/        HUD, answer bar, filter track, Nugs badge, style helpers
  screens/   Title, Archive, Pan, Shake, Claim, Result
  App.tsx    screen state machine: title (or archive) → pan → shake ×5 (with salvages) → claim → result
scripts/pools/  builds answer pools from Wikidata: build.mjs, lib.mjs, one <pool>.config.mjs per pool
design/      the approved UI design files and HANDOFF.md brief
```

## Puzzles and pools

Each day's puzzle is a file named by its date, `src/content/puzzles/2026-11-29.json`. The app plays the newest puzzle dated on or before the player's local date, and numbers puzzles by date (the earliest is Pan #1). **Previous pans** on the title screen lists every earlier puzzle; results are remembered in the browser. Write puzzles ahead: a future-dated file goes live at midnight on its own.

A puzzle names an answer **pool** (`src/content/pools/<id>.json`). Pools are as complete as possible: every item in the category on Wikidata that at least a few Wikipedias cover, with aliases, the facts filters test (as tags), and a familiarity score `pop` (the number of Wikipedia language editions). The mock picks come from familiarity (`pop ^ popPower`), so famous answers dominate as in real play. Each pool loads only when its puzzle is played.

```
node scripts/pools/build.mjs tv      # rebuild a pool (cached queries in scripts/pools/.cache)
```

A pool is defined by `scripts/pools/<id>.config.mjs` (which items, which facts, how they map to tags, the counting rules). Verified fixes, extra answers and exclusions go in `<id>.overrides.json`.

## Adding a puzzle

The design method (fair but challenging, worked backward from the ending) is the Claude Code skill in `.claude/skills/sieve-puzzle/`. Give it a theme with `/sieve-puzzle <theme> [guidance]` and it:
1. reuses or builds the pool;
2. designs the five filters;
3. verifies the deciding facts;
4. writes the dated puzzle file;
5. audits the result.

`npm run check-puzzles` runs the same audit on every puzzle. Problems fail the tests; warnings flag a flat or too-easy difficulty curve.

A puzzle has a `prompt`, a `poolId` and five filters, each with a free-text `label`, the `text` revealed on the slip, a `hint` shown beforehand, a `test` and a `receipt`. The Claim Jumper needs no entry: he always takes the most-picked answer that fits all five. Tag tests look like `{ "tag": "seasons", "op": "<=", "value": 3 }` (ops: `==`, `!=`, `<`, `<=`, `>`, `>=`, `includes`). Receipts can use `{answer}` and any tag name, e.g. `{letters}`. Puzzles are validated when they load.

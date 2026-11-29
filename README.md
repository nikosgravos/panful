# SIEVE

The daily pan. Type one answer to a broad prompt ("Name an animal") before you see any filters. **Five hidden filters** are then revealed one at a time, and each one your answer fits pays gold, deeper ones more: **100, 200, 300, 400, 500**. Before each shake you see the next filter's label and a hint (not the exact cutoff) and decide: **hold**, or **re-pan** by typing any answer that fits every filter revealed so far; switching makes that filter pay half. Miss a filter and you can **salvage** the pan (after any miss): swap in an answer that fits every filter so far and stay in at half pay. A wrong answer, or running out of time, ends the pan, but you keep your gold. After the five filters comes the **Claim Jumper**, a final phase of its own with no timer: keep your claim or switch for free to any answer that fits all five, then he takes the most-picked one. Dodge him for **+1,000**; if he takes yours, **he steals half your gold**. Your tier comes from your total out of 2,500: **Golden Pan** 2,200+, **Silver** 1,600+, **Copper** 600+, otherwise **Fool's Gold**. You never see a list of answers; close misspellings are autocorrected and you confirm. On phones the UI is a slim top bar (filters, Claim Jumper, gold) and a compact bottom dock, so the scene stays in view.

The scene (a canyon river at sunset) fills the whole window. The mascot, Nugs, is a gold nugget prospector in a cowboy hat: a single 16×16 pixel sprite defined in `src/scene/nugs.ts`, drawn in the scene (scaled by whole numbers, with only a gentle wobble) and identical to the site icon `public/favicon.svg`. Each finish has its own Nugs with the same layout (`NUGS` in the same file): golden (the favicon), silver, copper with patina, and dull fool's gold with a drooping mustache. Nugs shows the tier you're on track for during play and your finish on the result screen. The scene is vector art drawn with the browser's canvas at the device's pixel density (60 fps): anti-aliased paths, rounded shapes and gradients, a fine film-grain layer instead of pixel dithering, and soft glows and shadows for light. Only Nugs stays a pixel sprite.

Client-only demo, deployed to GitHub Pages at `https://nikosgravos.github.io/sieve/`.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server at `http://localhost:5173/sieve/` |
| `npm test` | Engine and content unit tests (Vitest) |
| `npm run lint` | ESLint |
| `npm run build` | Type-check and build to `dist/` |
| `npm run preview` | Serve the production build |

Pushing to `master` runs lint, tests and the build, then deploys through `.github/workflows/deploy.yml`.

## Layout

```
src/
  engine/    pure TS game rules (no React): filters, gold scoring, re-pans, salvages, the Claim Jumper, stats, share text
  content/   animals.ts (tagged answer pool) and puzzles.json (puzzles + mock pick distribution)
  scene/     drawScene.ts (vector canvas renderer), nugs.ts (the Nugs sprites) and Scene.tsx
  ui/        HUD, answer bar, filter track, Nugs badge, style helpers
  screens/   Title, Pan, Shake, Claim, Result
  App.tsx    screen state machine: title → pan → shake ×5 (with salvages) → claim → result
design/      the approved UI design files and HANDOFF.md brief
```

## Adding a puzzle

Add an entry to `src/content/puzzles.json` (number them from 1). A puzzle has five filters, each with a free-text `label`, the `text` revealed on the slip, a `hint` shown beforehand, a `test` and a `receipt`. The Claim Jumper needs no entry: he always takes the most-picked answer that fits all five. Tag tests look like `{ "tag": "legs", "op": "==", "value": 4 }` (ops: `==`, `!=`, `<`, `<=`, `>`, `>=`, `includes`). Receipts can use `{answer}` and any tag name, e.g. `{letters}`. `picks` is the mock share of players per answer id. Puzzles are validated when the app loads; `src/content/content.test.ts` shows how to pin down a puzzle's expected outcomes.

Tags in `src/content/animals.ts` marked `// verify` are borderline calls worth a second look.

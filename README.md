# SIEVE

The daily pan. Type one answer to a broad prompt ("Name an animal") before you see any filters. Six hidden filters are then revealed one at a time, and your answer survives every one it fits. Before each shake you see the next filter's label and a hint (not the exact cutoff) and decide: **hold**, or **re-pan** by typing any answer that fits every filter revealed so far. You never see a list of answers; close misspellings are autocorrected and you confirm. Every move is timed, and running out of time holds your answer. Re-pans are unlimited but cost you: survive all six with no re-pans for a **Golden Pan**, 1–2 for a **Silver Pan**, 3 or more for a **Copper Pan**. The sixth filter is always the **Claim Jumper**: it knocks out the most-picked surviving answer. Get knocked out and it's **Fool's Gold**.

The pixel-art scene (a canyon river at sunset) fills the whole window. The mascot, Nugs, is a gold nugget prospector in a cowboy hat: a single 16×16 pixel sprite defined in `src/scene/nugs.ts`, drawn in the scene (scaled by whole numbers, with only a gentle wobble) and identical to the site icon `public/favicon.svg`. Each finish has its own Nugs with the same layout (`NUGS` in the same file): golden (the favicon), silver, copper with patina, and dull fool's gold with a drooping mustache. Nugs shows the tier you're on track for during play and your finish on the result screen. The scene renders near screen resolution at 30 fps. Its static background is drawn with exact color blends and then error-diffused (Floyd–Steinberg) into the scene's palette; moving effects (glows, the pan shadow, the sun on the water, smoke, ripples) use smooth alpha blending.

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
  engine/    pure TS game rules (no React): filters, survival, re-pan rule, Claim Jumper, stats, share text
  content/   animals.ts (tagged answer pool) and puzzles.json (puzzles + mock pick distribution)
  scene/     drawScene.ts (pixel-art canvas renderer) and Scene.tsx
  ui/        Icon, HUD, chips, pixel-border helpers, the scaled phone Stage
  screens/   Title, Pan, Shake, Result
  App.tsx    screen state machine: title → pan → shake ×6 → result
design/      the approved UI design files and HANDOFF.md brief
```

## Adding a puzzle

Add an entry to `src/content/puzzles.json` (number them from 1). A puzzle has six filters, each with a free-text `label`, the `text` revealed on the slip, a `hint` shown beforehand, a `test` and a `receipt`; the last must be the Claim Jumper (`{ "op": "notMostPicked" }`). Tag tests look like `{ "tag": "legs", "op": "==", "value": 4 }` (ops: `==`, `!=`, `<`, `<=`, `>`, `>=`, `includes`). Receipts can use `{answer}` and any tag name, e.g. `{letters}`. `picks` is the mock share of players per answer id. Puzzles are validated when the app loads; `src/content/content.test.ts` shows how to pin down a puzzle's expected outcomes.

Tags in `src/content/animals.ts` marked `// verify` are borderline calls worth a second look.

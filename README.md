# SIEVE

The daily pan. Name one answer to a broad prompt ("Name an animal") before you see any filters. Six hidden filters are then revealed one at a time, and your answer survives every one it fits. Once per game you can **re-pan** between shakes to a new answer that fits every filter revealed so far. The sixth filter is always the **Claim Jumper**: it knocks out the most-picked surviving answer. Survive all six for a **Golden Pan**; get knocked out and it's **Fool's Gold**.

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

Add an entry to `src/content/puzzles.json`. A puzzle has six filters; the last must be the Claim Jumper (`{ "op": "notMostPicked" }`). Tag tests look like `{ "tag": "legs", "op": "==", "value": 4 }` (ops: `==`, `!=`, `<`, `<=`, `>`, `>=`, `includes`). Receipts can use `{answer}` and any tag name, e.g. `{letters}`. `picks` is the mock share of players per answer id. Puzzles are validated when the app loads; `src/content/content.test.ts` shows how to pin down a puzzle's expected outcomes.

Tags in `src/content/animals.ts` marked `// verify` are borderline calls worth a second look.

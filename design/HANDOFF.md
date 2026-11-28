# SIEVE: build brief for the app

Build the SIEVE daily game as a playable, client-only demo in this Vite + React + TypeScript project, deployed to GitHub Pages at `https://nikosgravos.github.io/sieve/` (the `base: '/sieve/'` setting in `vite.config.ts` is already in place; keep it).

The six `.dc.html` files in this folder are the approved UI design. Port them faithfully: same layout, colors, fonts, copy, pixel borders and animated scene. They are written in a small template format (explained below); turn them into normal React components.

## The game in one paragraph

You get one broad prompt ("Name an animal") and commit to one answer before seeing any filters. Six filters are then revealed one at a time ("…has four legs", "…found in the wild in Africa", …). Your answer survives each filter it fits. Before each reveal you can **hold** or **re-pan**: once per game, swap to a new answer that fits every filter revealed so far. You can only re-pan *before* a reveal, never after being knocked out. Filter 6 is always the **Claim Jumper**: "…is not the most-picked surviving answer today". Surviving all six is a **Golden Pan**; being knocked out turns your nugget into **Fool's Gold**.

## Screens and flow (one artboard per screen)

| File | Screen | Goes to |
|---|---|---|
| `Main.dc.html` | Title screen: logo, rules plaque, "How to play" panel, featured card, START PANNING, Archive / Claim packs / Unlimited | Pan |
| `Pan.dc.html` | Commit: HUD (gold, 6 face-down filter pips, re-pans), prompt card with the six filter categories, answer bar with timer, autocomplete chips, "Drop it in" (errors if empty) | Shake |
| `Shake.dc.html` | One reveal: assay slip (filter text, SURVIVED stamp, % knocked out), nugget tag, "Next shake" panel with HOLD and RE-PAN (opens a picker of answers that still fit) | next Shake, or Result |
| `Result.dc.html` | Golden Pan / Fool's Gold (prop `outcome`), answer, summary, pool funnel, claim ticket with icon row, SHARE, BACK TO CAMP, next-pan countdown | Main |
| `Scene.dc.html` | Animated pixel-art background on a `<canvas>`; prop `variant`: `title` / `pan` / `shake` / `result`, prop `outcome`: `gold` / `fool` | (component) |
| `Icon.dc.html` | 12×12 pixel icons drawn as SVG rects; props `kind`, `size` | (component) |

In the design the Shake screen is a static mock of filter 3. In the app it must be driven by real game state: one Shake screen reused for filters 1–6, with the HUD pips, gold count, re-pan count, slip text and SURVIVED / KNOCKED OUT stamp all coming from state. A knockout goes to Result with `outcome: 'fool'`; surviving filter 6 goes to Result with `outcome: 'gold'`.

## How to read the `.dc.html` format

- Everything visible is inside `<x-dc>`. `<helmet>` holds the font `<link>` and a few global styles.
- `{{ name }}` is a value from `renderVals()` in the `<script type="text/x-dc">` block at the bottom. Treat `renderVals()` as the component body and its return object as the values the JSX uses.
- `<sc-for list="{{ items }}" as="item">…</sc-for>` → `items.map(item => …)`.
- `<sc-if value="{{ cond }}">…</sc-if>` → `{cond && …}`.
- `<dc-import name="Icon" kind="coin" size="{{ 28 }}">` → `<Icon kind="coin" size={28} />` (same for `Scene`).
- `this.state` / `this.setState` → `useState`. `<a href="Shake.dc.html">` → a screen change in app state (no router needed).
- `data-props` lists each component's props and defaults.
- `Scene.dc.html` draws everything in `draw()` into a 130×281 pixel buffer scaled 3× with `image-rendering: pixelated`, redrawing about 12 times a second. Move that code into `src/scene/drawScene.ts` almost unchanged and run it from a `useRef` + `useEffect` loop with cleanup. Keep the pixel-perfect polygon rasterizer, Bayer dithering, cached background and the seeded nugget shapes.

## Suggested structure

```
src/
  engine/        pure TS: types, filter evaluation, survival, re-pan rule, Claim Jumper, scoring, share text
  content/       puzzles.json, answer pool with tags
  scene/         drawScene.ts + Scene.tsx
  ui/            Icon.tsx, Panel / Button helpers for the pixel-border styles
  screens/       Title.tsx, Pan.tsx, Shake.tsx, Result.tsx
  App.tsx        screen state machine: title → pan → shake ×N → result
```

Keep `engine/` free of React so it can be unit-tested and later reused on a server.

## Data model

- **Answer pool:** each answer has `id`, `name`, `aliases`, and tags, e.g. `legs`, `regions[]`, `diet` (`herbivore` | `carnivore` | `omnivore`), `massKg`, `letters` (derived from the name). Autocomplete only accepts answers from the pool.
- **Puzzle:** `{ id, number, prompt, poolId, filters: Filter[6] }`. A filter has `category` (`body` | `where` | `diet` | `letters` | `size` | `claim`), `text` (e.g. "…has four legs"), `test` (a tag predicate like `{ tag: 'legs', op: '==', value: 4 }`), and `receipt` (one line explaining a knockout).
- **Claim Jumper (filter 6):** no backend in this demo. Ship a mock pick distribution per puzzle in `puzzles.json` (answer → share of players) and knock out the most-picked answer that survived filters 1–5.
- **Stats** ("knocked out 41% of panners", "7% struck gold", the pool funnel): compute them from the pool and the mock distribution, not hard-coded text.
- Create one complete demo puzzle, "Name an animal", with about 60 tagged animals and these filters: four legs → found in the wild in Africa → doesn't eat meat → name has 7+ letters → heavier than a grand piano (~500 kg) → Claim Jumper. Giraffe, rhinoceros and hippopotamus should survive to the end, and elephant should be the most-picked answer so the Claim Jumper takes it. Tag facts must be correct; leave a `// verify` comment on any borderline tag.

## Share text

```
SIEVE #142 · Name an animal
🪙🪙🪙🔄🪙🪙🪙 GOLDEN PAN
400 → 3 · 7% struck gold
```

🪙 = survived a filter, 🔄 = re-pan (inserted where it happened), 🪨 = knocked out, ⛏️ = knocked out by the Claim Jumper. Never include the answer itself. Use the Web Share API when available, otherwise copy to the clipboard and show "COPIED".

## Look and feel (from the design files)

- Fonts (Google Fonts): **Rye** for the logo, headings and tier names; **Silkscreen** for labels, HUD and buttons; **Special Elite** for prompts, slips, chips and inputs.
- Colors: walnut `#2a1a14` / `#1a0f0b`, cream `#fbe8c0` / `#e8d3a8`, gold `#f2b325` / `#ffd34d` / `#c97a0e`, parchment `#f3dfb4` with brown `#7a4c22`, teal `#2bb3a8` / `#bff5ea`, fool's gold `#d8d27a`.
- Pixel borders use four zero-blur box-shadows (top, bottom, left, right) so the corners stay notched, plus a `0 8px 0 -3px` drop shadow. Buttons have an inset bottom shadow for the pressed-key look. No soft shadows, gradients or rounded corners.
- Layout is designed at 390×844 (phone). Center it as a phone-sized column on desktop, scaling the whole column up by whole numbers where it fits.
- Respect `prefers-reduced-motion`: turn off pan shake and coin rain and slow the water.

## Done when

- `npm run lint` and `npm run build` pass, and the app works under `npm run dev` at `/sieve/`.
- A full game can be played: commit → 6 reveals with hold or re-pan → Golden Pan or Fool's Gold → share → back to camp.
- The engine has unit tests (Vitest) for survival, the re-pan rule (must fit every revealed filter, once per game, only before a reveal) and the Claim Jumper.
- Pushing to `master` deploys through `.github/workflows/deploy.yml`.

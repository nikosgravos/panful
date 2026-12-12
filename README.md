# PANFUL

A daily trivia pan: **five rounds a day** (easy, easy, medium, medium, hard), each from a different area (food, home & life, nature, world, sport, music, film & TV, games, pop culture). Prompts are everyday, in the spirit of Wonderhop or Krillion ("Name a fruit", "Name a sport"). But the rarest answer doesn't win here: your answer has to pass five set rules, and only a handful of answers (3–10) pass them all.

**A round:**
- The prompt hangs on a wooden sign. Below it, a gold pan seen from above has **five hidden rings** round the vein in the middle, broad on the outside and sharp near the middle.
- You type an answer and pan it. It rolls in ring by ring until a rule catches it.
- Each ring stays under sand until an answer reaches it. Then its rule shows along the ring: red with a ✗ while it catches you, clean steel with a gold ✓ once an answer gets through.
- The ring that catches an answer keeps it (its name lies in the ring), and the rings inside stay under sand.
- You get **six pans** a round, no answer twice, so each pan is a better guess. The pans left rest on the dock.
- **A fuse timer** burns per pan: 40 seconds for the first (you're reading the prompt), 30 for each after. It keeps burning if you switch tab or app, so answers can't be looked up. When it runs out, the round ends, paid for its best pan so far.

**Scoring:**
- An answer that passes all five **strikes the gold vein** and ends the round: 450 on pan 1 or 2, then 400, 350, 300, 250.
- No strike pays 50 per ring your best pan passed, and the whole pan is rinsed so you see what you missed.
- Striking all five rounds adds 250, for 2,500 a day at most.

**Around the game:**
- The title has a short "How to play" toggle, the speaker (sound on or off) and the gear. The gear opens **Settings**: sound, and a four-picture guide to how to play.
- **All pans** lists every day, past and future, with how each went in this browser. Any day can be played from there.
- The **streak** is the unbroken chain of played days running through today. It counts days played ahead of time, as long as they join the chain, and only this schedule's days (day #1 is 2026-12-11).
- The result is coloured by tier and lists every accepted answer of each round behind a dropdown.

- **Tiers** out of 2,500: Diamond (perfect), Platinum 2,200+, Golden 1,800+, Silver 1,200+, Bronze 800+, Copper 400+, else Fool's Gold. Each has its own Nugs.
- **Share:** plain text with no answers and no emoji, so it looks the same wherever it's pasted. A header line (`PANFUL #10 · 1,940 gold · Golden Pan`), then one line per round with a mark per pan: a bar taller the deeper it got (▁ caught by the first rule … ▅ caught by the last), ★ for the vein, and · for a pan whose time ran out (`src/engine/share.ts`).
- **Score curve:** the result screen shows where your gold sits among the day's panners, a smooth line through a histogram of scores, with the share you beat filled in. Until plays are recorded it shows a normal distribution around the difficulty's typical score (`typicalDay` in `src/engine/distribution.ts`, marked "est."); in production one `setScoreSource` call (`src/content/scores.ts`) swaps in `distributionOf` the real scores.
- **Sound:** everything is synthesised in the browser with Web Audio (`src/audio/`), so there are no files to download or license. It starts on the first tap. `music.ts` holds a few written tunes in G and who plays them in each mood (tests check every melody against its chords); `nature.ts` follows the scene (`soundstage.ts`: the fire crackles from where it is drawn, the wind in `weather.ts` also leans the smoke); `sfx.ts` has every effect, each with one meaning (rising chimes good, falling horn a miss, dry buzz not accepted, rattle danger); `cues.ts` decides, purely, which sounds a move makes. Tapping the scenery answers with sound and a splash, spark or hop. Volumes are saved in `panful:sound`.
- **Performance:** scenery that doesn't move is painted once and cached; a device that can't keep up gets fewer pixels, then 30 fps (`Scene.tsx`). Builds pack each answer list to the facts its puzzles use (`src/content/slim.ts`), fonts are self-hosted (`public/fonts/`), and the sound engine loads after the first screen.
- **Answers:** no list is shown. Autocorrect is generous, Krillion-style: case, accents, punctuation, a missing "The", "&" vs "and", numbers as words or Roman numerals, plurals and a few typos are all read past, aliases and subtitles count, and the closest answer is taken without a confirm step ("Counts as …" shows it while typing). Matching lives in `src/engine/answers.ts`.

Client-only on GitHub Pages: `https://nikosgravos.github.io/panful/`. Node 22+. Answer lists are hand-made tables, so building them needs no internet.

```
npm install && npm run dev     # http://localhost:5173/panful/
```

## Layout

Each folder maps to one future production service (see [docs/production.md](docs/production.md)), so the app can move over step by step.

```
src/
  engine/     pure TypeScript rules, no React or DOM: sieves, rounds and day scoring, the vein, audit, share text
              → later shared by the API server, which checks answers so lists never ship to browsers
  content/    puzzles/YYYY-MM-DD-N.json (round N of a day), pools/<id>.json, loader and pan-day clock (New York midnight)
              → later a database (puzzles, plays, picks) plus versioned list files on a CDN
  screens/    Title, Archive (All pans), Play (sign, pan, dock), Result ┐
  ui/         answer bar, settings, picture guide, score curve,  │
              saved results and streak, share                    ├ the client: stays a static app
  audio/      sound, all synthesised (no files): music, nature, effects, cues│
  scene/      canvas scene: drawScene.ts (sky, river, pan), props.ts (mine, cart, camp),
              life.ts (random events), paint.ts (helpers) and Nugs sprites ┘
  App.tsx     screen state machine: title → play (five rounds, up to six pans each) → result
  admin/      local admin page (schedule calendar, round preview) → later the internal tool behind a login
scripts/      offline jobs (Node, no build step)
  pools/      list.mjs builds the hand-made answer lists in lists/<id>.txt
  refs/       collect.mjs saves the day's Wonderhop and Krillion prompts for inspiration
  puzzles/    try, search, queue (add/list/fresh), freshness, preview, schedule, common
  admin/      the admin page's API (a Vite dev-server plugin): read the schedule, preview, move rounds
admin/        the admin page's HTML entry (npm run admin)
docs/         production plan
.claude/skills/panful-puzzle/   the puzzle-design skill and its references
drafts/       your drafts (git-ignored); queued ones move to drafts/queued/
```

## Commands

| Command | Does | Time |
|---|---|---|
| `npm run dev` · `build` · `preview` · `lint` · `test` | Dev server · type-check + build to `dist/` · serve `dist/` · ESLint · Vitest (engine, content, fairness audit) | s |
| `npm run admin` | Admin page at `http://localhost:5180/admin/` (below) | instant |
| `npm run check-puzzles` | Fairness audit of every scheduled puzzle, printed in full | ~3 s |
| `npm run puzzle:try <draft>` | Preview: what each sieve lets through and catches, shape, the vein and its favourite, difficulty verdict, verify list, freshness | < 1 s |
| `npm run puzzle:search <pool> <difficulty> [-- --gold "A,B" --trap A --avoid tag --replace id]` | Search sieve sequences; print complete designs meeting every rule | < 1 s |
| `npm run puzzle:add <drafts…> [-- --date YYYY-MM-DD]` | Queue drafts in the next free rounds, one area per day (or on a given day) | < 1 s |
| `npm run puzzle:list` · `puzzle:fresh` | The schedule and gaps · freshness of every puzzle | < 1 s |
| `npm run pool:list <id>` · `-- --all` | Build a hand-made list from `scripts/pools/lists/<id>.txt` (below): checks duplicates, aliases, blanks and tag notes, prints each tag's split | ~1 s |
| `npm run refs:collect` | Open today's Wonderhop and Krillion in Edge or Chrome and add their prompts to `.claude/skills/panful-puzzle/reference/prompts.md` | ~30 s |

The `--` passes flags through npm to the script.

## Making pans

**With Claude Code:** `/panful-puzzle <theme>, <difficulty>` (or "10 new days") reuses or builds a list, designs the five sieves, checks them with `puzzle:try` and shows a design card. Ask for changes, then "queue them" and "commit push". The method is in [.claude/skills/panful-puzzle/SKILL.md](.claude/skills/panful-puzzle/SKILL.md).

**With the admin page** (`npm run admin`, local only): it shows the schedule and only ever moves rounds.
- **Calendar:** every day's five rounds. Drag a round to another day, or drop it on a round to swap them. Today's rounds are marked Live, and ⚠ shows warnings (off target, a sieve out of band, a long rule, a repeated question, stale sieves).
- **Details:** open a round to see how it plays out (the same preview as `puzzle:try`), and look up any answer to see which sieve catches it.
- It never writes drafts, commits or pushes: make rounds with the skill or by hand, and commit yourself.

**By hand:** write `drafts/<name>.json`, iterate with `puzzle:try`, then `puzzle:add` and `check-puzzles`.

### Draft format

```json
{
  "area": "screen", "prompt": "Name a superhero", "poolId": "superhero", "difficulty": "easy",
  "vein": "Unmasked early Avengers who can't fly",
  "filters": [
    { "rule": "A Marvel hero", "test": { "tag": "publisher", "op": "==", "value": "marvel" } }
  ]
}
```

- Round: `area` (one of food, home, nature, world, sport, music, screen, games, culture), `prompt`, `poolId`, `difficulty` (`easy`, `medium` or `hard`), `vein` (what the vein answers share, shown at the end), exactly five `filters` (the sieves, broad first); optional `popPower` (default 3) or explicit `picks`. `id` is added on queueing. Saved results are kept per day (its date).
- Sieve: `rule` (what passes, about four words, shown once the sieve is rinsed), `test` (`==` `!=` `<` `<=` `>` `>=`, or `includes`/`excludes` for lists); optional `ifMissing: "fails"` when a missing tag rightly fails.
- Every pool also has `letters` and `words` tags from the name.

### Rules the checks enforce

| | Easy | Medium | Hard |
|---|---|---|---|
| Answers in the vein (a handful) | 4–10 | 3–8 | 3–6 |
| First answers in the vein | 4–20% | 1.5–10% | 0.5–5% |
| Sieve 1 lets through | 50%+ | 40%+ | 35%+ |
| Well-known vein answers | 3+ | 2+ | 1+ |

- **Broad first, sharp last:** each sieve lets through 15–85% of the first answers that reach it, no sieve much broader than the one above. **Exact, short rules:** what passes, in 30 characters or fewer ("Not by Pixar", never "From Disney's own studios"). **Five different questions:** never the same fact twice, at most one date, place and name-form sieve. **A day:** five rounds from five different areas, never getting easier (easy, easy, medium, medium, hard).
- **Problems** fail `npm test` (and the deploy), and scheduling refuses them (`puzzle:add`, the admin page): a sieve that catches nothing, a vein under 3 answers, popular answers lacking a tested tag, a repeated question, a rule over 30 characters, a vein nobody picks. Everything else above is a warning.
- **Freshness** (`puzzle:try`, `puzzle:fresh`): no exact sieve from the last 7 rounds, no fact from the last 3 rounds on the same list, 3+ of 5 sieves fresh, at least two kinds of fact, no repeated sequence of fact kinds in the last 7 rounds, vein favourite or vein (under 30% shared with an earlier vein on the list). The windows count rounds, so queue a day's rounds in order.
- Targets live in `src/engine/audit.ts` and are mirrored in `scripts/puzzles/common.mjs`; `src/content/sync.test.ts` fails if they drift.

## Schedule

- Each round is `src/content/puzzles/<date>-<N>.json` (N = 1–5) with an `area`. The app plays the newest day dated on or before today in New York; days change at New York midnight for everyone. Day numbers follow dates from day #1, 2026-12-11. Future days ship too and show in All pans.
- Plan days so that no list or prompt appears on neighbouring days.
- `puzzle:add` validates every draft first, then writes dated files and moves drafts to `drafts/queued/`. A gap day keeps the previous pan up.
- Edit, delete or rename queued files directly, then `npm run check-puzzles`. Avoid re-dating released puzzles: it renumbers later ones.

## Answer lists (pools)

Every list is a hand-made table in `scripts/pools/lists/<id>.txt`, one row per answer, built with `npm run pool:list <id>` in about a second. Adding a fact is adding a column.

```
# title: Fruits
# rules: A fruit people eat, by its everyday name. Nuts and vegetables don't count.
# tag tropical: grown mainly in the tropics
# tag colours: the colours its skin commonly comes in
name       | pop | aka         | tropical | colours[]
Apple      | 98  | apples      | no       | red; green; yellow
Mango      | 70  | mangoes     | yes      | green; yellow; orange
```

`pop` (1–100) is how readily people say it (picks follow pop³), `aka` holds other names separated by `;`, `yes`/`no` are true/false, numbers are numbers, a `[]` header holds a list, and a blank means unknown (it fails a positive test, so never write "not X" on a fact with blanks). Every tag needs a `# tag` note saying how it is decided; the notes become the list's rules. Lists need 80+ answers.

There are about 240 lists, from everyday ones (fruit, animal, sport, country, kitchen) to narrower ones (cured meats, F1 drivers, Mario characters, ABBA songs, monarchs); `ls scripts/pools/lists` shows them all, and each file's header says what counts and how every tag is decided. Sieve ideas for the main themes are in [.claude/skills/panful-puzzle/reference/filter-palettes.md](.claude/skills/panful-puzzle/reference/filter-palettes.md). A list uses five facts a round and a fact stays stale for the list's next 3 rounds, so lists want 12+ tags.

## Deploy

Push to `master`: `.github/workflows/deploy.yml` runs lint, tests (with the audit) and the build, then publishes to Pages. Queued puzzles unlock on their days with no redeploy. If the deploy fails with an artifact error, re-run the whole workflow run.

## Troubleshooting

- **`No pool "x"`:** write `scripts/pools/lists/x.txt`, then `npm run pool:list x`.
- **`no answer in pool has a "…" tag`:** a typo, or the list lacks the column.
- **Famous answers lack data:** fill the blank in the list's table and rebuild, or use `ifMissing: "fails"` if missing means "doesn't fit".
- **Vitest finds no tests in Git Bash on Windows:** run `npm test` from PowerShell or cmd.

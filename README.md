# PANFUL

A daily trivia pan. Type one answer to a prompt ("Name an animated film"), then face **five filters**. Each filter shows two named halves ("Before 2000" / "2000 or later") without saying which stays in the pan; keep your answer or **re-pan** to any answer that fits every filter so far. Fitting filters pay 100–500. Miss one and you can **rescue** (name an answer from the half that stayed, half pay) or leave. After filter 5 the **Claim Jumper** takes the most-picked answer that fits all five: challenge him (+1,000 if he misses you, half your gold if he takes it) or walk away.

- **Tiers** out of 2,500: Diamond (perfect), Platinum 2,200+, Golden 1,800+, Silver 1,200+, Bronze 800+, Copper 400+, else Fool's Gold. Each has its own Nugs.
- **Pay clock:** full pay within 30 s, half after. It never ends the pan; the Claim Jumper has no clock.
- **Score curve:** the result screen shows where your gold sits among the day's panners, a smooth line through a histogram of scores, with the share you beat filled in. Until plays are recorded it simulates 4,000 panners by the real rules at the pan's difficulty (`simulateScores` in `src/engine/distribution.ts`, marked "est."); in production one `setScoreSource` call (`src/content/scores.ts`) swaps in `distributionOf` the real scores.
- **Sound:** everything is synthesised in the browser with Web Audio (`src/audio/`), so there are no files to download or license. It starts on the first tap. `music.ts` holds a few written tunes in G and who plays them in each mood (tests check every melody against its chords); `nature.ts` follows the scene (`soundstage.ts`: the fire crackles from where it is drawn, the wind in `weather.ts` also leans the smoke); `sfx.ts` has every effect, each with one meaning (rising chimes good, falling horn a miss, dry buzz not accepted, rattle danger); `cues.ts` decides, purely, which sounds a move makes. Tapping the scenery answers with sound and a splash, spark or hop. Volumes are saved in `panful:sound`.
- **Performance:** scenery that doesn't move is painted once and cached; a device that can't keep up gets fewer pixels, then 30 fps (`Scene.tsx`). Builds pack each answer list to the facts its puzzles use (`src/content/slim.ts`), fonts are self-hosted (`public/fonts/`), and the sound engine loads after the first screen.
- **Answers:** no list is shown. Autocorrect is generous, Krillion-style: case, accents, punctuation, a missing "The", "&" vs "and", numbers as words or Roman numerals, plurals and a few typos are all read past, aliases and subtitles count, and the closest answer is taken without a confirm step ("Counts as …" shows it while typing). Typing a side ("animated") gets a reminder instead (`src/engine/answers.ts`).

Client-only on GitHub Pages: `https://nikosgravos.github.io/panful/`. Node 22+; pool building needs internet (Wikidata, QRank, the configs' datasets).

```
npm install && npm run dev     # http://localhost:5173/panful/
```

## Layout

Each folder maps to one future production service (see [docs/production.md](docs/production.md)), so the app can move over step by step.

```
src/
  engine/     pure TypeScript rules, no React or DOM: filters, scoring, rescues, Claim Jumper, audit, share text
              → later shared by the API server, which checks answers so lists never ship to browsers
  content/    puzzles/YYYY-MM-DD.json, pools/<id>.json, loader and pan-day clock (New York midnight)
              → later a database (puzzles, plays, picks) plus versioned list files on a CDN
  screens/    Title, Archive, Pan, Shake, Claim, Result         ┐
  ui/         HUD, answer bar, filter track, saved results       ├ the client: stays a static app
  audio/      sound, all synthesised (no files): music, nature, effects, cues│
  scene/      canvas scene: drawScene.ts (sky, river, pan), props.ts (mine, cart, camp),
              life.ts (random events), paint.ts (helpers) and Nugs sprites ┘
  App.tsx     screen state machine: title → pan → shake ×5 (rescues) → claim → result
  admin/      local admin page (calendar, editor, preview, Claude jobs) → later the internal tool behind a login
scripts/      offline jobs (Node, no build step)
  pools/      build, check, new, facts, lib, declarative; sources/<id>.config.mjs + <id>.overrides.json
  puzzles/    try, splits, search, queue (add/list/fresh), freshness, preview, schedule, common
  admin/      the admin page's API (a Vite dev-server plugin)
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
| `npm run puzzle:try <draft>` | Preview: splits, balance, decoys, Claim Jumper, gold, difficulty verdict, verify list, freshness | < 1 s |
| `npm run puzzle:splits <pool \| draft> [k]` | Every coin-flip split for the answers still in, with famous answers on each side | < 1 s |
| `npm run puzzle:search <pool> <difficulty> [-- --gold "A,B" --trap A --avoid tag --replace id]` | Search filter sequences; print complete designs meeting every rule | < 1 s |
| `npm run puzzle:add <drafts…> [-- --date YYYY-MM-DD]` | Queue drafts on the next free days (or a given future day) | < 1 s |
| `npm run puzzle:list` · `puzzle:fresh` | The schedule and gaps · freshness of every puzzle | < 1 s |
| `npm run pool:new <id> "<theme>" [-- --dry --drop Q… --class Q… --mode … --min-links N --build]` | Create a complete list for any theme (below) | ~1 min |
| `npm run pool:build <id>` | Build a list: Wikidata + QRank, merged with the config's datasets (`sources`) | s cached; 1–10 min fresh |
| `npm run pool:probe -- <url> --pool <id> --name <col>` | Judge a candidate dataset (CSV/JSON/JSONL, `--wikitable`, `--infobox`): how many best-known answers it joins, how full each field is | ~5 s |
| `npm run pool:check <id> [-- --list N]` | Data check (gaps, impossible values, outliers, duplicates, aliases); `--list` prints the N best-known answers with facts | ~1 s |
| `npm run pool:facts <id> [top]` | Every fact Wikidata has for the best-known answers; `+` marks unused ones | ~1 min |

The `--` passes flags through npm to the script.

## Making pans

**With Claude Code:** `/panful-puzzle <theme>, <difficulty>` reuses or builds a list, designs the five filters, checks them with `puzzle:try` and shows a design card. Ask for changes, then "queue them" and "commit and push". The method is in [.claude/skills/panful-puzzle/SKILL.md](.claude/skills/panful-puzzle/SKILL.md).

**With the admin page** (`npm run admin`, local only, reads and writes the same files):
- **✦ New pan** runs Claude Code with the skill in the background; double-click a free day to ask for a pan for that date. Jobs show progress.
- **Calendar:** drag pans between days (dropping on a pan swaps), into Drafts to unschedule, or drafts onto days. Released days ask first. ⚠ shows warnings (off target, stale filters, same list three days, too many hard pans).
- **Editor:** live preview (same as `puzzle:try`), answer lookup, hand edits, **✦ Revise** with Claude.
- **Publish:** runs lint, tests and build, then commits `src/content` and `scripts/pools` and pushes; nothing is committed if a check fails.

**By hand:** write `drafts/<name>.json`, iterate with `puzzle:splits` and `puzzle:try`, then `puzzle:add` and `check-puzzles`.

### Draft format

```json
{
  "prompt": "Name a film", "poolId": "film", "difficulty": "medium",
  "vein": "Live-action American originals before 1990",
  "filters": [
    { "label": "Format", "sides": { "pass": "Live action", "fail": "Animated" }, "text": "…is live action",
      "test": { "tag": "animated", "op": "==", "value": false }, "receipt": "{answer} is animated." }
  ]
}
```

- Puzzle: `prompt`, `poolId`, `difficulty` (`easy`–`expert`), `vein` (what the gold answers share, shown at the end), exactly five `filters`; optional `popPower` (default 3) or explicit `picks`. `id` is added on queueing; scores are stored under it, so puzzles can move dates.
- Filter: `label`, `sides` (`pass` stays in; both named, never "not X"), `text`, `test` (`==` `!=` `<` `<=` `>` `>=`, or `includes`/`excludes` for lists), `receipt` (`{answer}` and any `{tag}`); optional `ifMissing: "fails"` + `missingReceipt` when a missing tag rightly fails (still alive, still running).
- Every pool also has `letters` and `words` tags from the name.

### Rules the checks enforce

| | Easy | Medium | Hard | Expert |
|---|---|---|---|---|
| Strike gold | 4–12% | 1.5–6% | 0.5–3% | 0.15–1.2% |
| Filter 1 keeps | 50%+ | 40%+ | 35%+ | 35%+ |
| Reach the Claim Jumper | ≤ 20% | ≤ 12% | ≤ 7% | ≤ 4% |
| Well-known gold answers | 6+ | 4+ | 3+ | 2+ |

- **Every filter is a coin flip** to a logical player (a hard rule): the side that stays in holds 35–65% of the panners still in, and both sides name what they are. No catch-all side: "not X", "outside Europe", "another…", "something else", a list trailing off in "…", or three groups against one. A membership against everyone else ("In the EU" / "Outside the EU") can't be worded fairly; use two named halves (driving left / right, before / after a year, Marvel / DC). The bigger side stays in at some filters and the smaller at others.
- **Problems** fail `npm test` (and the deploy), and scheduling refuses them (`puzzle:add`, the admin page): a lopsided split or catch-all side, a filter that cuts nothing or leaves < 3 answers, < 2 gold answers, famous answers lacking a tested tag, a Claim Jumper target nobody picks. Everything else above is a warning.
- **Freshness** (`puzzle:try`, `puzzle:fresh`): no exact filter from the last 7 puzzles, no fact from the last 3 on the same list, 3+ of 5 filters fresh, no repeated opener, ending or Claim Jumper target.
- Targets live in `src/engine/audit.ts` and are mirrored in `scripts/puzzles/common.mjs`; `src/content/sync.test.ts` fails if they drift.

## Schedule

- Each puzzle is `src/content/puzzles/<date>.json`. The app plays the newest one dated on or before today in New York; pans change at New York midnight for everyone. Future files ship but stay locked; numbers follow dates.
- `puzzle:add` validates every draft first, then writes dated files and moves drafts to `drafts/queued/`. A gap day keeps the previous pan up.
- Edit, delete or rename queued files directly, then `npm run check-puzzles`. Avoid re-dating released puzzles: it renumbers later ones.

## Answer lists (pools)

Themes are targeted ("Name an animated film", "Name a reptile", "Name a Greek dish") and lists are complete, like Krillion's: every member with a Wikipedia article, no size cap.

```
npm run pool:new pastry "pastry" -- --dry                       # read the plan
npm run pool:new pastry "pastry" -- --drop Q2957687 --build     # write, build, check
npm run pool:check pastry -- --list 300                         # read what players will type
```

`pool:new` searches Wikidata and tries four readings of the theme: items that **are** one, **kinds** of it, people with it as an **occupation**, species in a **taxon**. For integrity it lists the branches feeding the list (cut off-theme ones with `--drop`), flags people famous for something else (damp with `popScale`), and picks facts: a type, country, years, measures, small categories, and yes/no facts only where a missing value means "no". It writes a declarative config:

```js
// scripts/pools/sources/<id>.config.mjs
export default {
  id: 'pastry', title: 'Pastries', rules: 'What counts…', minLinks: 1,
  where: `?item wdt:P279 ?via . ?via wdt:P279? wd:Q477248 .`,
  facts: [
    { tag: 'countries', prop: 'P495', kind: 'country' },   // ISO codes + continents
    { tag: 'released', prop: 'P577', kind: 'year' },
    { tag: 'minutes', prop: 'P2047', kind: 'number', si: true, scale: 1 / 60 },
    { tag: 'genre', prop: 'P136', kind: 'category' },     // item values → names
    { tag: 'basedOn', prop: 'P144', kind: 'has' },        // yes/no
  ],
}
```

Configs can instead give `props` (`item`, `time`, `quantity`, `dated`, `si`, `string`, `coord`), `refs` for facts of linked items, `prepare()` and a `map()` function; the older configs in `sources/` are examples, using helpers from `scripts/pools/lib.mjs`.

**Fixes** go in `sources/<id>.overrides.json`, one entry per line, and survive rebuilds:

```json
{
  "exclude": ["Q123456"],
  "answers": {
    "Q60": { "aliases": ["NYC", "The Big Apple"] },
    "Q1079": { "name": "Breaking Bad", "tags": {"year": 2008}, "untag": ["endYear"], "popScale": 0.5 }
  },
  "add": [ { "id": "x-my-answer", "name": "My Answer", "pop": 40, "tags": {"year": 1999} } ]
}
```

**Familiarity:** `pop` is the cube root of the geometric mean of QRank yearly pageviews and a sitelinks-based estimate; picks are modelled as `pop ^ popPower`. Queries and the QRank table are cached in `scripts/pools/.cache` (delete it for fresh data).

| Pool | Answers | Tags |
|---|---|---|
| `film` | 36,963 | animated, documentary, sequel, basedOn, blackAndWhite, franchise, fantastical, comedy, horror, countries, year, minutes, oscars |
| `tv` | 20,615 | animated, miniseries, countries, firstYear, lastYear, seasons, episodes |
| `song` | 19,205 | english, band, female, christmas, countries, year |
| `scientist` | 22,859 | fields, nobel, nobelIn, bornIn, continents, female, birthYear, deathYear, ageAtDeath |
| `painter` | 15,830 | bornIn, continents, female, movements, birthYear, deathYear, ageAtDeath |
| `game` | 13,287 | nintendo, series, multiplayer, platforms, countries, year |
| `city` | 4,055 | country, continents, capital, population, lat, elevation, founded |
| `rapper` | 3,532 | group, female, lil, grammy, realName, actor, producer, alive, bornIn, debut, birthYear, deathYear, formed |
| `war` | 1,737 | startYear, endYear, years, continents, civil, independence, world, hyphen |
| `dog` | 802 | countries, continents, heightCm, akc |
| `bug` | 291 | curated folk names: flies, stings, social, venom, legCount, colors, sizeMm, … |
| `element` | 118 | z, symbol, gas, liquid, radioactive, symbolFromName, endsIum, discovered |

Each pool file's `rules` says exactly how its tags are counted. Countries are lowercase ISO codes; continents are `africa`, `asia`, `europe`, `north-america`, `south-america`, `oceania`.

## Deploy

Push to `master`: `.github/workflows/deploy.yml` runs lint, tests (with the audit) and the build, then publishes to Pages. Queued puzzles unlock on their days with no redeploy. If the deploy fails with an artifact error, re-run the whole workflow run.

## Troubleshooting

- **`No pool "x"`:** `npm run pool:build x` (needs `scripts/pools/sources/x.config.mjs`).
- **`no answer in pool has a "…" tag`:** a typo, or the pool lacks the fact (see the table).
- **Famous answers lack data:** add the fact in the overrides, or `ifMissing: "fails"` if missing means "doesn't fit".
- **Vitest finds no tests in Git Bash on Windows:** run `npm test` from PowerShell or cmd.
- **A pool build stalls:** Wikidata is busy; queries retry with backoff, and reruns skip cached queries.

# SIEVE

The daily pan. Type one answer to a broad prompt ("Name a TV show"). **Five filters** follow, one at a time, and each one your answer fits pays gold, deeper ones more: **100, 200, 300, 400, 500**. Every filter splits the answers in two, and **you see both halves before it's revealed**, e.g. "Ran 3 seasons or fewer" or "Ran more than 3 seasons"; you just don't know which half stays in the pan. Before each filter you **keep** your answer or **re-pan** with any answer that fits every filter so far, for the same pay. If your answer lands on the wrong side, you can **rescue** the pan by naming an answer from the half that stayed in (half pay), or **leave** with your gold; a rescue that doesn't fit ends the pan, and you still keep your gold. After the five filters comes the **Claim Jumper**: he grabs the most popular answer that fits all five. **Challenge** him (keeping or re-panning your answer for free): if he grabs yours, **he steals half your gold**; if not, **+1,000**. Or **walk away** with what you have. Your tier comes from your total out of 2,500: a perfect **Diamond Pan** (2,500: every filter at full pay and the Claim Jumper dodged), **Platinum** 2,200+, **Golden** 1,800+, **Silver** 1,200+, **Bronze** 800+, **Copper** 400+, otherwise **Fool's Gold**. Each tier has its own Nugs. Every answer is on a **pay clock** with one rule: answers made within 20 seconds earn full pay, slower ones half. It shows as a calm chip on the filter (a soft fill that drains, never a countdown). Taking your time never ends the pan; it only earns less, and the Claim Jumper has no clock. You never see a list of answers; close misspellings are autocorrected and you confirm, and typing one of the halves ("4", "animated") gets a reminder to type an answer instead. On phones the UI is a slim top bar (filters, Claim Jumper, gold) and a compact bottom dock, so the scene stays in view; on wide screens the pan and one column of UI sit side by side, centred together; the column reads top to bottom (status, the last filter, your move, the history).

The scene (a canyon river at sunset) fills the whole window. The mascot, Nugs, is a gold nugget prospector in a cowboy hat: a single 16×16 pixel sprite defined in `src/scene/nugs.ts`, drawn in the scene (scaled by whole numbers, with only a gentle wobble) and identical to the site icon `public/favicon.svg`. Each finish has its own Nugs with the same layout (`NUGS` in the same file): golden (the favicon), silver, copper with patina, and dull fool's gold with a drooping mustache. Nugs shows the tier you're on track for during play and your finish on the result screen. The scene is vector art drawn with the browser's canvas at the device's pixel density (60 fps): anti-aliased paths, rounded shapes and gradients, a fine film-grain layer instead of pixel dithering, and soft glows and shadows for light. Only Nugs stays a pixel sprite.

Client-only, deployed to GitHub Pages at `https://nikosgravos.github.io/sieve/`.

**Contents**
- [Quick start](#quick-start)
- [All commands](#all-commands)
- [How to: create puzzles for the coming days](#how-to-create-puzzles-for-the-coming-days)
- [How to: write a draft by hand](#how-to-write-a-draft-by-hand)
- [How to: keep every pan fresh](#how-to-keep-every-pan-fresh)
- [How to: read a preview](#how-to-read-a-preview)
- [How to: manage the queue](#how-to-manage-the-queue)
- [How to: run the fairness audit](#how-to-run-the-fairness-audit)
- [How to: build a new answer pool](#how-to-build-a-new-answer-pool)
- [How to: fix a fact or add an answer in a pool](#how-to-fix-a-fact-or-add-an-answer-in-a-pool)
- [How to: deploy](#how-to-deploy)
- [Reference: draft format](#reference-draft-format)
- [Reference: difficulty](#reference-difficulty)
- [Reference: pools and their tags](#reference-pools-and-their-tags)
- [Troubleshooting](#troubleshooting)
- [Layout](#layout)

## Quick start

```
npm install
npm run dev          # http://localhost:5173/sieve/
```

Requires Node 22+. Pool building also needs internet access (Wikidata and QRank).

## All commands

| Command | What it does | Typical time |
|---|---|---|
| `npm run dev` | Dev server at `http://localhost:5173/sieve/`, with hot reload | instant |
| `npm run admin` | The admin page at `http://localhost:5180/admin/`: new pans from Claude, a drag-and-drop calendar, pan checks with live preview, Publish (see "How to: use the admin page") | instant |
| `npm run build` | Type-check and build to `dist/` | ~3 s |
| `npm run preview` | Serve the production build from `dist/` | instant |
| `npm run lint` | ESLint over the whole repo | ~4 s |
| `npm test` | All unit tests: engine, content and the fairness audit (Vitest) | ~3 s |
| `npm run test:watch` | Tests in watch mode | — |
| `npm run check-puzzles` | Fairness audit of every scheduled puzzle, printed in full | ~3 s |
| `npm run puzzle:try <draft>` | Preview a draft: funnel, decoys, Claim Jumper's target, gold answers | < 1 s |
| `npm run puzzle:add <drafts…>` | Queue one or more drafts on the next free days | < 1 s |
| `npm run puzzle:add <draft> -- --date YYYY-MM-DD` | Queue one draft on a specific day: a future one, or today if today has no puzzle yet | < 1 s |
| `npm run puzzle:list` | The schedule: live today, unlocked, queued, and any gaps | < 1 s |
| `npm run puzzle:fresh` | Freshness of every puzzle: how many of its filters are new compared with the puzzles before it | < 1 s |
| `npm run puzzle:splits <pool \| draft> [k]` | Every coin-flip split in the data for the answers still in (the whole list, or after a draft's first k filters): both sides' famous answers, what "the rest" is, answers on a cutoff | < 1 s |
| `npm run puzzle:search <pool> <difficulty> [-- --gold "A,B" --trap A --avoid tag --replace id]` | Search thousands of filter sequences and print the best complete designs: every split even, the bigger side staying in only sometimes, on target for the difficulty, fresh. You write the wording | < 1 s |
| `npm run pool:check <pool> [-- --list N]` | Data check: famous answers missing a fact, impossible values and outliers, duplicate names, ambiguous aliases; `--list 300` prints the 300 most familiar answers with every fact, for a full read | ~1 s |
| `npm run pool:new <id> "<theme>" [-- --difficulty <level> --dry --drop Q… --build]` | Create a list for any theme from scratch: finds the Wikidata category, sizes it for the difficulty (easy ~800 answers … expert ~3,500), shows the branches feeding it and the facts it picked, and writes a declarative `scripts/pools/<id>.config.mjs` | ~1 min (seconds cached) |
| `npm run pool:build <pool>` | Build or rebuild an answer pool from Wikidata and QRank | 8 s cached; 1–10 min fresh |
| `npm run pool:facts <pool> [top]` | List every fact Wikidata has for a pool's best-known answers (default top 300), with coverage and examples; `+` marks facts the pool doesn't use yet | ~1 min |

Examples:

```
npm run puzzle:try drafts/musicals.json
npm run puzzle:add drafts/musicals.json drafts/presidents.json
npm run puzzle:add drafts/xmas.json -- --date 2026-12-25
npm run puzzle:list
npm run pool:build city
```

Note the `--` before `--date`: it tells npm to pass the flag on to the script.

## How to: create puzzles for the coming days

Puzzles are queued ahead of time and unlock by themselves. A puzzle you add today unlocks **tomorrow** at the earliest. Add four and they unlock one a day, in the order you list them. You can add any number at any time; each lands on the next free day after the last scheduled puzzle.

### With Claude Code (fastest)

1. Ask for the themes with the skill, one or several at once:
   ```
   /sieve-puzzle two puzzles: Broadway musicals, and US presidents
   /sieve-puzzle a film puzzle that ends on 90s thrillers
   /sieve-puzzle cities, but make filter 3 about elevation
   ```
   For each theme Claude reuses a pool (or builds one), designs five filters backward from the ending, checks them with `puzzle:try`, and shows you a design card: the filters, the popular answers each one knocks out, the Claim Jumper's target and the gold answers. The drafts are saved in `drafts/`.
2. Ask for changes ("make #2 harder", "swap filter 3 for something about awards", "the ending is too obvious") until you're happy.
3. Say "queue them". Claude runs:
   ```
   npm run puzzle:add drafts/musicals.json drafts/presidents.json
   npm run check-puzzles
   ```
   ```
   Queued "Name a musical" for 2026-11-30
   Queued "Name a US president" for 2026-12-01
   ```
4. Say "commit and push". The site deploys, and each puzzle unlocks at midnight New York time on its day, at the same moment for every player worldwide. No redeploy is needed.

With a theme whose pool already exists (TV, films, cities, painters, or any pool you've built), this takes a few minutes per puzzle. A new theme adds one pool build (see [How to: build a new answer pool](#how-to-build-a-new-answer-pool)).

### By hand

1. Write a draft (see the next section), for example `drafts/tv-hard.json`.
2. Preview it and adjust the filters until the funnel looks right:
   ```
   npm run puzzle:try drafts/tv-hard.json
   ```
3. Queue it and audit:
   ```
   npm run puzzle:add drafts/tv-hard.json
   npm run check-puzzles
   ```
4. Commit and push:
   ```
   git add src/content/puzzles
   git commit -m "Queue a TV puzzle"
   git push
   ```

## How to: write a draft by hand

A draft is a JSON file anywhere (by convention in `drafts/`, which git ignores). It names a pool and has exactly five filters. Example, `drafts/films-classic.json`:

```json
{
  "prompt": "Name a film",
  "poolId": "film",
  "difficulty": "medium",
  "vein": "Live-action American originals under 100 minutes, before 1990",
  "filters": [
    {
      "label": "Format",
      "sides": { "pass": "Live action", "fail": "Animated" },
      "text": "…is live action",
      "test": { "tag": "animated", "op": "==", "value": false },
      "receipt": "{answer} is animated."
    },
    {
      "label": "Origin",
      "sides": { "pass": "Made in the US (co-productions count)", "fail": "Not made in the US" },
      "text": "…was made in the US",
      "test": { "tag": "countries", "op": "includes", "value": "us" },
      "receipt": "{answer} wasn't made in the US."
    },
    {
      "label": "Decade",
      "sides": { "pass": "Came out before 1990", "fail": "Came out in 1990 or later" },
      "text": "…came out before 1990",
      "test": { "tag": "year", "op": "<", "value": 1990 },
      "receipt": "{answer} came out in {year}."
    },
    {
      "label": "Original",
      "sides": { "pass": "Not a sequel", "fail": "A sequel" },
      "text": "…is not a sequel",
      "test": { "tag": "sequel", "op": "==", "value": false },
      "receipt": "{answer} is a sequel."
    },
    {
      "label": "Length",
      "sides": { "pass": "Runs under 100 minutes", "fail": "Runs 100 minutes or more" },
      "text": "…runs under 100 minutes",
      "test": { "tag": "minutes", "op": "<", "value": 100 },
      "receipt": "{answer} runs {minutes} minutes."
    }
  ]
}
```

Each filter's `sides` are the two halves players see before it's revealed: `pass` is the half that stays in, `fail` the other. The game shows them in an order mixed per puzzle, so write each in whatever reads naturally. Together they must cover every answer, including ones with no data for the tag (e.g. "Died in 1950 or later, or still alive").

Tips:
- **Coin-flip sides.** Statistics alone must never tell a player which side stays in:
  - **Name both halves.** Write "Born in North America" / "Born in Europe", never "Born in North America" / "Not born in North America": the catch-all side is an obvious bet.
  - **Split evenly.** Each filter's staying side holds 35–65% of the players still in.
  - **Mix the direction.** The bigger half stays in at some filters and the smaller half at others.
- **Find splits with `npm run puzzle:splits <pool>`**, then `npm run puzzle:splits drafts/x.json` after each filter you add. It lists the balanced splits in the data, with famous answers on each side and what "the rest" is, so both sides can be named.
- **Steer toward the ending**: at each step pick the split whose staying side holds the answers you want to strike gold.
- **The deciding facts should be checkable**: years, countries, counts, formats. Avoid facts players can't know or that sources disagree on. `puzzle:try` ends with the short list worth verifying online.
- **The tags you can test** are listed under [Reference: pools and their tags](#reference-pools-and-their-tags). Every pool also has `letters` (letters in the name) and `words` (words in the name).
- The full method, with filter ideas per domain, is in `.claude/skills/sieve-puzzle/SKILL.md` and `reference/filter-palettes.md`.

## How to: keep every pan fresh

Each puzzle should feel new. `npm run puzzle:try` ends with a freshness report comparing the draft with the scheduled puzzles, and `npm run puzzle:fresh` shows the same for the whole schedule:

```
Freshness: 2 of 5 filters fresh (aim 3+, no repeats) → NEEDS A REFRESH
  1. Language     REPEAT english == true  (used in #8 Name a song (easy))
  2. Artist       STALE  band == true  (used in #9 Name a song (easy))
  …
  - ends on the same fact as the previous puzzle (Recent)
```

- **REPEAT:** the exact filter (same fact and cutoff) was used in one of the last 7 puzzles.
- **STALE:** the same fact on the same answer list was used in the last 3 puzzles there (word and letter counts count across every list).
- **Shape notes:** the same opening or final fact as the previous puzzle, the same sequence of filter kinds as a recent puzzle, or the same Claim Jumper target as before on that list.
- **Variety:** at most 2 of the 5 filters may be dates or places, with at least 3 kinds of fact (traits, measures, achievements, relations, name facts). `.claude/skills/sieve-puzzle/reference/fact-library.md` lists hundreds of interesting facts across about 30 domains with their Wikidata properties, plus fact generators that work on any list. To see what a pool could test, run `npm run pool:facts <pool>`:

  ```
  npm run pool:facts dog
  + P2067   mass                               Quantity        44%
  + P7725   litter size                        Quantity        31%
  + P138    named after                        WikibaseItem     9%  Dalmatia (2), …
  · P2048   height                             Quantity        52%
  ```

  To use a `+` fact, add it to `props` in the pool config, map it to a tag, and rebuild.
- **Unique endings:** a new vein, a new Claim Jumper target, and gold answers overlapping any earlier puzzle's on the same list by less than 30%.

Aim for at least 3 of 5 fresh filters, no repeats and no shape notes. To refresh a filter, change its cutoff or which side stays in, swap it for an unused fact, or add a new fact to the pool's config. `puzzle:add` prints the report when a draft needs a refresh, but still queues it. The rules live in `scripts/puzzles/freshness.mjs`.

## How to: read a preview

`npm run puzzle:try <draft>` prints, for each filter, how many answers survive, what share of players are still in, and the most popular answers it knocks out:

```
Name a TV show · pool "tv" · 20527 answers
Most picked: Stranger Things 0.34%, Game of Thrones 0.32%, The Simpsons 0.27%, …

1. Format       …is live action
   sides: "Live action" (stays in)  vs  "Animated"
   20527 → 17119 answers · cuts 18% of panners · 82% still in
   out: The Simpsons, SpongeBob SquarePants, Avatar: The Last Airbender, …
2. Origin       …was made in the US
   17119 → 5011 answers · cuts 45% of panners · 45% still in · 243 lack "countries"
   out: Peaky Blinders, Doctor Who, Squid Game, …
…
5. Title        …has a one-word title
   940 → 170 answers · cuts 79% of panners · 0.67% still in
   out: Twin Peaks, Band of Brothers, …

Claim Jumper takes: Firefly (7.1% of those left)
Gold (169 answers, 0.62% of panners): Jackass, It, Deadwood, Batman, Joey, Roots, …
```

- **cuts / still in**: the share of players (weighted by how likely each answer is to be picked) knocked out by this filter, and the share left after it.
- **out**: the decoys, the popular answers this filter catches. Each filter should catch a few well-known ones; that is where the tension comes from.
- **lack "tag"**: answers with no data for that tag. They always fail the filter. Fine for obscure answers; a problem if famous answers are among them (the audit flags it).
- **sides**: the two halves shown before the filter, the first one being the half that stays in.
- **Claim Jumper takes**: the most-picked answer that fits all five. Players who challenge him with it lose half their gold.
- **Gold**: everything else that fits all five. Aim for about 0.3–10% of players striking gold, with several well-known answers among them.

## How to: use the admin page

```
npm run admin
```

This opens `http://localhost:5180/admin/` in your browser. The page runs only on your computer: it reads and writes the same files as the scripts (`src/content/puzzles/`, `drafts/`) and is never part of the built site. It's styled like the game: sky, water and parchment slips.

New pans are made only by Claude. The admin page schedules them, lets you check and fine-tune them, and publishes.

**✦ New pan**
- Type a theme, difficulty and any guidance ("make Vesuvius a gold answer").
- It runs Claude Code in the background with the sieve-puzzle skill. It builds the answer list if needed, designs and checks the pan, and leaves it in Drafts.
- **Double-click a free day** to ask for a pan for that date. Claude then considers calendar tie-ins and the pans around it.
- Follow it under Jobs. It takes a few minutes and uses your Claude plan.

**Calendar**
- Each day shows its pan as a slip: number, difficulty (the coloured edge), the prompt, the strike-gold share and the Claim Jumper's target. Hover ⚠ to see its warnings:
  - off target for its difficulty;
  - repeated or stale filters, and the other freshness notes;
  - the same answer list three days running;
  - more than two hard pans in a row.
- **Drag a pan** to another day to move it. Drop it on another pan and the two swap days.
- **Drag a pan into Drafts** to unschedule it. It keeps its id, so scores stay with it.
- **Drag a draft** onto a free day to schedule it.
- Days already released (today and earlier) ask for confirmation before they change: players have seen them, and later pans get renumbered.

**Checking a pan** (click a pan or draft)
- **✦ Revise:** tell Claude what to change ("make it easier", "swap filter 3 for an award", "a less obvious ending"). It edits that draft or pan in place, keeping its id, and checks it again.
- The preview shows the difficulty verdict, the sieve (each filter, the share still in, who it knocks out), the Claim Jumper, the gold answers and freshness. It's the same as `npm run puzzle:try`.
- **Look up an answer** to see which filters it passes (green or red per filter).
- Small fixes by hand: wording of labels, sides and receipts, or a cutoff. The preview updates as you type. Use **Save** or **Save changes**, and **Schedule** on a date for drafts.

**Publish**
- Shows the uncommitted content changes.
- Runs lint, tests (including the fairness audit) and the build, then commits `src/content` and `scripts/pools` and pushes. The site redeploys in a minute or two.
- If any check fails, nothing is committed.

## How to: manage the queue

```
npm run puzzle:list
```
```
2026-11-26  #1   Name a film                  [film]     unlocked
2026-11-27  #2   Name a city                  [city]     unlocked
2026-11-28  #3   Name a painter               [painter]  unlocked
2026-11-29  #4   Name a TV show               [tv]       LIVE TODAY
2026-11-30  #5   Name a musical               [musical]  queued · unlocks in 1 day
2026-12-01  #6   Name a US president          [president] queued · unlocks in 2 days

Queued through 2026-12-01 (2 days ahead).
```

How it works:
- Each puzzle is a file named by its date: `src/content/puzzles/2026-11-30.json`. The app plays the newest puzzle dated on or before today's date in New York: pans change at midnight New York time (`src/content/panTime.ts`), for everyone at once, and the result screen counts down to it. The queue scripts count New York days too. Future files ship with the site but stay locked.
- Puzzles are numbered by date (the earliest is Pan #1). **Previous pans** on the title screen lists every unlocked puzzle; results are remembered in the browser.
- `puzzle:add` checks every draft first (shape, pool exists, tags exist) and queues none if any has a problem. Then it writes the dated files and moves each draft to `drafts/queued/<date>-<name>.json`.
- `--date` picks a specific future day for one draft. It refuses past dates and today (released puzzles keep their numbers) and days that already have a puzzle.
- **Gaps:** if a day has no puzzle, the previous one stays up. `puzzle:list` names any gaps.
- **Change a queued puzzle:** edit its file in `src/content/puzzles/` directly, then run `npm run check-puzzles`.
- **Remove a queued puzzle:** delete its file. Later puzzles keep their dates; the empty day shows the previous puzzle. Avoid deleting or re-dating a puzzle that has already unlocked, since that renumbers the ones after it.
- **Reorder or move:** rename the files (for example swap `2026-11-30.json` and `2026-12-01.json`). Scores follow each puzzle, because they're saved under its permanent `id`, not its date. Moving released puzzles still renumbers them (numbers follow dates).

## How to: run the fairness audit

```
npm run check-puzzles
```

Audits every scheduled puzzle and prints its funnel, decoys, trap and gold answers. It also runs as part of `npm test`, so a puzzle with problems blocks the deploy.

**Problems** (fail the tests):
- a filter knocks nothing out, or leaves fewer than 3 answers (salvaging needs choices);
- fewer than 2 gold answers;
- famous answers lack data for a filter's tag, so they can never pass (unless the filter says `"ifMissing": "fails"`);
- the Claim Jumper's target is an answer nobody picks.

**Warnings** (printed, don't block):
- the pool is under 120 answers;
- filter 1 keeps under 60% of players in;
- over 25% of players reach the Claim Jumper;
- striking gold is too easy (over 10%) or too hard (under 0.3%);
- fewer than 3 well-known gold answers;
- a filter knocks out no popular answer, or cuts fewer players than filter 1;
- a gold answer is among the most-picked overall (the ending is too obvious).

The thresholds are `AUDIT_TARGETS` in `src/engine/audit.ts`.

## How to: build a new answer pool

A pool is the full list of valid answers for a prompt, with the facts the filters test. **Keep prompts focused and pools small**: "Name an animated film" (about 1,100 answers) rather than "Name a film" (36,000). Size it by difficulty: about 800 answers for easy, 1,500 for medium, 2,500 for hard and 3,500 for expert, never more than 5,000 (the audit warns above that). A small list can be read in full, so every fact players will meet is checked, and it builds in seconds.

**Fastest: generate it.** One command turns a theme into a working list, sized for the day's difficulty:

```
npm run pool:new pastry "pastry" -- --difficulty easy --dry       # read the plan
npm run pool:new pastry "pastry" -- --difficulty easy --drop Q2957687,Q625825 --build
npm run pool:check pastry -- --list 300                            # read every answer players will type
```

It searches Wikidata for the theme and tries the three ways Wikidata models a category (items that *are* one, *kinds* of it, people with it as an *occupation*), picks the coverage floor that lands the list in the difficulty's size band, and profiles the 300 best-known members to choose the facts (a type, a country, years, measures, small categories, and yes/no facts only where a missing value really means "no"). For data integrity it prints the branches the members come through, with examples, so off-theme ones can be cut with `--drop` ("meat pastry" brings in hot dogs), and on people lists it flags members famous mainly for something else (damp them with `popScale` in the overrides).

The result is a **declarative** config, a list of facts instead of mapping code (compiled by `scripts/pools/declarative.mjs`):

```js
facts: [
  { tag: 'type', prop: 'P279', kind: 'category' },          // item values → names
  { tag: 'countries', prop: 'P495', kind: 'country' },      // ISO codes + continents
  { tag: 'released', prop: 'P577', kind: 'year' },
  { tag: 'minutes', prop: 'P2047', kind: 'number', si: true, scale: 1 / 60 },
  { tag: 'basedOn', prop: 'P144', kind: 'has' },            // yes/no
]
```

Edit it freely, write the counting rules in `rules`, fix wrong facts in `<id>.overrides.json` and rebuild with `npm run pool:build <id>` (seconds from the cache).

**By hand, for categories Wikidata models oddly,** build a focused list the way Krillion builds its answer sets: a tight dataset (Wikidata, CC0), ranked by how often people actually look each answer up (QRank, a year of Wikipedia pageviews over all languages).

1. Write `scripts/pools/<id>.config.mjs`. Example, a pool of US presidents:
   ```js
   import { minOf, maxOf } from './lib.mjs'

   export default {
     id: 'president',
     title: 'US presidents',
     rules: 'A president of the United States. birthYear and deathYear from Wikidata; parties = Wikidata party ids.',
     minLinks: 2,                                  // keep items covered by at least 2 Wikipedias
     where: `?item wdt:P39 wd:Q11696 .`,           // SPARQL: which items belong (held position: US president)
     props: {                                      // the facts to fetch, by Wikidata property
       P569: 'time',                               // date of birth → year
       P570: 'time',                               // date of death → year
       P102: 'item',                               // member of political party → item ids
     },
     map({ f }) {                                  // turn the facts into tags; return null to skip an item
       const birthYear = minOf(f('P569'))
       if (birthYear === undefined) return null
       const deathYear = maxOf(f('P570'))
       return {
         tags: {
           birthYear,
           ...(deathYear !== undefined ? { deathYear } : {}),
           parties: f('P102'),
         },
       }
     },
   }
   ```
   Fact kinds for `props`:

   | Kind | Gives | Use for |
   |---|---|---|
   | `item` | Wikidata ids | countries, genres, parties, places |
   | `time` | years | dates of birth, release, founding |
   | `quantity` | numbers | counts like seasons or episodes |
   | `dated` | `{ value, year }` list, take the newest with `latest()` | figures that change over time, like population |
   | `si` | numbers in SI units (metres, seconds) | elevation, length, duration |
   | `string` | text | codes, titles |
   | `coord` | `{ lat, lon }` | locations |

   To fetch facts about linked items, add `refs`: `refs: { P19: { P17: 'item' } }` fetches the country (P17) of each birthplace (P19), read in `map` with `ref('P19', 'P17', placeId)` (see `painter.config.mjs`).

   Helpers in `scripts/pools/lib.mjs`: `ctx.countries` (Wikidata id → `{ iso, continents }`), `minOf`, `maxOf`, `latest`, `uniq`, `instancesOf(classId)`, and `sparql(query)` for anything else (use it in an `async prepare()` that returns extra context, as `city.config.mjs` does for capitals). The existing configs (`tv`, `film`, `city`, `painter`) are working examples.
2. Build it:
   ```
   npm run pool:build president
   ```
   ```
   Building pool "president": US presidents
     50 items with 2+ sitelinks
     familiarity: QRank yearly views (for 45 of 45 answers) blended with sitelinks
     wrote 45 answers to src/content/pools/president.json (9 KB)
     most familiar: Donald Trump 286.9, Barack Obama 233.3, Abraham Lincoln 206.6, Ronald Reagan 205.2, …
     birthYear    known for 100% of all, 100% of the top 500
     parties      known for 100% of all, 100% of the top 500
     deathYear    known for 89% of all, 89% of the top 500
   ```
   (This example builds in about 4 seconds. A pool this small gets an audit warning, since open prompts want 120+ answers; it suits narrow prompts like "Name a US president".)
   Check the "most familiar" line looks right and that the tags your filters need are known for nearly all of the top 500.
3. Use `"poolId": "president"` in a draft. The pool loads only when its puzzle is played, as its own file.

Speed: Wikidata queries and the QRank table (about 125 MB, refreshed monthly) are cached in `scripts/pools/.cache`, so a rebuild takes seconds. A fresh build takes about 1 minute for 4,000 cities, 2 minutes for 15,000 painters and 7–8 minutes for 35,000 films; the first build on a machine also downloads the QRank table once. To force fresh data, delete `scripts/pools/.cache`.

How familiarity works: each answer's `pop` is the cube root of the geometric mean of its QRank views and a sitelinks-based estimate of lasting fame. Either alone is biased (a year of views overrates new releases; sitelinks overrate children's shows dubbed into many languages). The game models players' picks as `pop ^ popPower` (default 3), so famous answers dominate, as in real play.

## How to: fix a fact or add an answer in a pool

Put verified corrections in `scripts/pools/<id>.overrides.json` and rebuild. They survive every rebuild.

```json
{
  "exclude": ["Q123456"],
  "answers": {
    "Q60": { "aliases": ["NYC", "New York", "The Big Apple"] },
    "Q824594": { "tags": { "lat": 35.17 } },
    "Q1079": { "name": "Breaking Bad" }
  },
  "add": [
    { "id": "x-my-answer", "name": "My Answer", "aliases": ["Alt name"], "pop": 40, "tags": { "year": 1999 } }
  ]
}
```

- `exclude`: Wikidata ids to drop.
- `answers`: per id, a new `name`, extra `aliases` (put first, so they're never cut by the 8-alias limit) or `tags` to overwrite.
- `add`: answers Wikidata lacks; give them a `pop` by comparing with similar answers.

Then `npm run pool:build <id>` (seconds, from the cache) and `npm run check-puzzles`.

## How to: deploy

Commit and push to `master`. `.github/workflows/deploy.yml` runs lint, tests (including the fairness audit) and the build, then publishes to GitHub Pages. Queued puzzles go out with the deploy and unlock on their days with no further action.

To run SIEVE as a real service (a server, a database, accounts, real pick counts), see [docs/production.md](docs/production.md). It covers the recommended stack, costs, how Krillion does it, and the build order.

## Reference: draft format

| Field | Required | Meaning |
|---|---|---|
| `id` | added for you | A permanent id, e.g. `"songs-women"`. Saved scores are kept under it, so a puzzle can move to another date and keep everyone's score. `puzzle:add` sets it from the draft's file name (or the draft's own `id`), made unique |
| `vein` | yes | A short name for what the gold answers share, e.g. `"Solo hits sung only by women"`. Revealed on the result screen (and in the archive once played) |
| `prompt` | yes | The broad question, e.g. `"Name a TV show"`. Shown on the title screen as today's theme |
| `poolId` | yes | Which pool in `src/content/pools/` holds the valid answers |
| `filters` | yes | Exactly five, in reveal order |
| `difficulty` | yes | `easy`, `medium`, `hard` or `expert`. Shown to players; sets the audit's targets (see [Difficulty](#reference-difficulty)) |
| `popPower` | no | How strongly picks favour famous answers (default 3; higher means more concentrated) |
| `picks` | no | Explicit pick weights by answer id, replacing the familiarity model |

Each filter:

| Field | Required | Meaning |
|---|---|---|
| `label` | yes | One word on the filter track, e.g. `"Premiere"` |
| `sides` | yes | The two halves shown before the reveal: `{ "pass": "First aired before 2005", "fail": "First aired in 2005 or later" }`. `pass` stays in the pan |
| `text` | yes | The rule as a phrase, shown in the history: `"…first aired before 2005"` |
| `test` | yes | `{ "tag": "firstYear", "op": "<", "value": 2005 }` |
| `receipt` | yes | Why an answer missed: `"{answer} first aired in {firstYear}."` |
| `ifMissing` | no | `"fails"` says a missing tag rightly fails the filter (e.g. living painters have no `deathYear`), so the audit doesn't flag it |
| `missingReceipt` | no | The receipt to show when the answer has no value for the tag: `"{answer} is still alive."` |

Test operators: `==`, `!=`, `<`, `<=`, `>`, `>=` for single values, and `includes` / `excludes` for lists (e.g. `countries` includes `"us"`; `countries` excludes `"jp"` for "not made in Japan"). An answer with no value for the tag never fits, so give popular answers the data (overrides) before using `excludes`. Booleans are tested with `==` and `true` or `false`.

Receipts can use `{answer}` and any tag name, e.g. `{seasons}`, `{letters}`. Numbers of 10,000 and up get thousands separators.

## Reference: difficulty

Every puzzle has a difficulty, shown to players as a tag on the title card ("Easy", with one to four pips). The audit (`npm run check-puzzles`) and the preview (`npm run puzzle:try`) check the puzzle against its level:

| | Easy | Medium | Hard | Expert |
|---|---|---|---|---|
| Strike gold (first pick) | 4–12% | 1.5–6% | 0.5–3% | 0.15–1.2% |
| Filter 1 keeps | 50%+ | 40%+ | 35%+ | 35%+ |
| Reach the Claim Jumper | ≤ 20% | ≤ 12% | ≤ 7% | ≤ 4% |
| Each filter splits (the staying side) | 35–65% | 35–65% | 35–65% | 35–65% |
| Well-known gold answers | 6+ | 4+ | 3+ | 2+ |
| Facts tested | everyday knowledge | casual-fan facts | real-fan facts | specialist facts |

Every filter is a coin flip to the eye at every level. Difficulty comes from how well known the deciding facts are, not from lopsided cuts. The audit also warns about "not X" sides and about pans where the bigger side always stays in.

The targets live in `DIFFICULTY` and `BALANCE` in `src/engine/audit.ts`, mirrored in `scripts/puzzles/common.mjs`; `src/content/sync.test.ts` fails if the two copies drift. New games start easy; the `/sieve-puzzle` skill asks for a difficulty and explains how to make a puzzle easier or harder.

## Reference: pools and their tags

| Pool | Answers | Tags |
|---|---|---|
| `tv` | 20,527 | `animated`, `miniseries` (booleans); `countries` (list of ISO codes); `firstYear`, `lastYear`, `seasons`, `episodes` |
| `dog` | 802 | `countries`, `continents` (lists; Turkish and Siberian breeds count as Asian); `heightCm` (tallest standard height at the shoulder); `akc` (boolean) |
| `film` | 35,154 | `animated`, `documentary`, `sequel`, `basedOn`, `blackAndWhite` (booleans); `countries` (list); `year`, `minutes`, `oscars` |
| `city` | 4,023 | `country` (ISO code); `continents` (list); `capital` (boolean); `population`, `lat`, `elevation` (metres), `founded` |
| `game` | 13,287 | `nintendo` (made, or published as a Nintendo-only game, by Nintendo), `series`, `multiplayer` (booleans); `countries` (list); `platforms` (list: `nintendo`, `playstation`, `xbox`, `pc`, `mobile`, `arcade`; includes later ports, so noisy); `year` |
| `song` | 19,205 | `english` (sung in English), `band` (original performer is a band or group; covers don't count), `female` (one solo singer, a woman) (booleans); `countries` (list); `year`. Anthems and folk songs are damped in the pick model |
| `rapper` | 3,532 | `group`, `alive`, `female`, `lil` (stage name starts with "Lil") (booleans); `bornIn` (ISO code; Puerto Rico is `pr`); `birthYear`, `deathYear`, `formed` (groups). Stars famous for something else (John Cena, BTS) are damped in the pick model |
| `painter` | 15,617 | `bornIn` (ISO code); `continents` (list); `female` (boolean); `movements` (list of Wikidata ids); `birthYear`, `deathYear`, `ageAtDeath` |

Every pool also has `letters` and `words`, worked out from the name. Each pool file's `rules` field says exactly how its tags are counted (for example, `tv`'s `lastYear` is absent while a show is still running). Country codes are lowercase ISO 3166 (`us`, `gb`, `fr`); continents are `africa`, `asia`, `europe`, `north-america`, `south-america` and `oceania`.

## Troubleshooting

- **`No pool "x" in src/content/pools`**: build it first with `npm run pool:build x` (it needs `scripts/pools/x.config.mjs`).
- **`filter 2: no answer in pool "tv" has a "…" tag`** from `puzzle:try` or `puzzle:add`: a typo in the tag name, or the pool doesn't have that fact. Check the table above.
- **The audit says famous answers lack data**: either the data is missing (add the fact in the pool's overrides file) or a missing value really means "doesn't fit" (add `"ifMissing": "fails"` and a `missingReceipt`).
- **`--date must be in the future`**: released puzzles can't be replaced through the queue. Edit the file directly if you must fix one.
- **Vitest finds no tests in Git Bash on Windows**: run `npm test` from PowerShell or cmd.
- **A pool build stalls**: Wikidata is busy. Queries retry by themselves with backoff; rerun later and cached queries are skipped.

## Layout

```
src/
  engine/    pure TS game rules (no React): filters, gold scoring, re-pans, rescues, the Claim Jumper, audit, share text
  content/   pools/<id>.json (answer pools) and puzzles/YYYY-MM-DD.json (one per day)
  scene/     drawScene.ts (vector canvas renderer), nugs.ts (the Nugs sprites) and Scene.tsx
  ui/        HUD, answer bar, filter track, Nugs badge, saved results, style helpers
  screens/   Title, Archive, Pan, Shake, Claim, Result
  App.tsx    screen state machine: title (or archive) → pan → shake ×5 (with rescues) → claim → result
scripts/
  pools/     build.mjs, lib.mjs, <pool>.config.mjs and <pool>.overrides.json; .cache/ (ignored)
  puzzles/   try.mjs (preview), queue.mjs (add, list), common.mjs
drafts/      your drafts (ignored by git); queued ones move to drafts/queued/
.claude/skills/sieve-puzzle/   the puzzle design skill and its reference notes
design/      the approved UI design files and HANDOFF.md brief
```

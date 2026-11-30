---
name: sieve-puzzle
description: Design a fair SIEVE daily puzzle for any theme or niche (TV, cinema, music, theatre, history, literature, sport, geography, science, video games and other trivia) at the difficulty the user chooses (easy, medium, hard or expert). Builds the answer pool, works the five filters backward from the ending, models how players pick, verifies the deciding facts, and checks the result with the fairness audit against that difficulty. Use when the user gives a theme or niche for a new pan, or asks to design, redesign, tune, or make a puzzle easier or harder.
argument-hint: "<theme or niche> [easy|medium|hard|expert] [guidance: the ending, filters to use or avoid, era or region]"
---

# Designing a SIEVE puzzle

The user gives a theme or niche ("TV shows", "Broadway musicals", "Roman emperors", "90s hip-hop albums"), **a difficulty**, and possibly guidance. You design one daily puzzle at that difficulty, build it into the repo, prove it with the audit, and present it for review. The user has the final say on difficulty: they pick it, see whether the puzzle hits it, and can ask for it easier or harder.

## How the game uses a puzzle

- **Prompt**: one open question ("Name a TV show"). The player types one answer before seeing any filter.
- **Five filters**: revealed one at a time. Each tests one fact about the answer and **splits the answers in two**. Before each, the player sees **both halves** (the filter's `sides`, e.g. "Ran 3 seasons or fewer" or "Ran more than 3 seasons"), but not which half stays in the pan. They **keep** their answer or **switch** to one that fits every filter so far, for the same pay.
- **Rescue**: after a miss the player can name an answer from the half that stayed in (one that fits every filter so far) for half pay, or leave with their gold. A rescue that doesn't fit ends the pan.
- **Claim Jumper**: after filter 5 the player challenges him (keeping or switching their claim for free) or walks away with their gold. He takes the **most-picked answer that fits all five**. Everyone else who challenges with an answer that fits all five strikes gold.
- Filters pay 100, 200, 300, 400 and 500. Dodging the Claim Jumper pays +1,000; getting jumped costs half your gold.
- **Pay clock**: every answer (first, keep or switch, rescue) pays in full for 10 seconds, then slides to half pay at one minute. It never ends the pan, and the Claim Jumper has no clock. So a fair puzzle is one a knowledgeable player can reason through in well under a minute per step: the sides must be quick to read and the deciding facts recallable, not researchable.

So a puzzle is: a pool of tagged answers, a difficulty, five tag tests, two sides per filter, and a mock pick distribution (how often players type each answer).

## Difficulty: the user's dial

Every puzzle has a `difficulty` (`easy`, `medium`, `hard` or `expert`). Players see it on the title card, and the audit checks the puzzle against that level's targets (`DIFFICULTY` in `src/engine/audit.ts`; `npm run puzzle:try` prints the verdict).

**Settle the difficulty first.** If the user named one, use it. If not, ask them (one question, the four levels with one line each). Until the user says otherwise, **new games start easy**: a player's first few pans should feel generous, so they learn the game before it bites. After that, mix levels and avoid more than two hard or expert pans in a row (`npm run puzzle:list` shows recent ones).

| | Easy | Medium | Hard | Expert |
|---|---|---|---|---|
| Strike gold (first pick) | 10–45% | 3–12% | 0.3–4% | 0.05–1% |
| Filter 1 keeps | 75%+ | 65%+ | 60%+ | 50%+ |
| Reach the Claim Jumper | ≤ 60% | ≤ 40% | ≤ 25% | ≤ 15% |
| Well-known gold answers | 8+ | 5+ | 3+ | 2+ |
| Gold may include top-of-mind answers | yes | no | no | no |

The levers, from easy to expert:

| Lever | Easy | Medium | Hard | Expert |
|---|---|---|---|---|
| **Facts tested** | everyday knowledge anyone has: format, rough era, home country, famous company, one-word title | what a casual fan knows: the decade, the studio or network, whether it won a major award | what a real fan knows: exact year ranges, season counts, birthplaces | specialist facts: runtimes, elevations, minor awards, co-production countries |
| **Cutoffs** | round and far from famous answers (no top-50 answer within a few years or units of a cutoff) | round, a little closer | anywhere fair (rule 5 still applies) | sharp, but never on a contested value |
| **The sides** | obvious which side famous answers are on | a moment's thought for famous answers | needs real recall | needs deep recall |
| **The ending** | a broad group full of famous answers; the trap is just the single most obvious one | well-known answers that aren't the first ones people think of | second-thought answers (rule 8) | deep cuts that fans still recognise |
| **Decoys** | each filter knocks out a few top picks, not most of them | top picks fall steadily | most top picks are gone by filter 3 | almost every top pick is gone by filter 2 |

Rules 6 to 9 below are written for medium and harder. On easy, relax them: gold answers can be famous, and filters cut gently.

## Engagement: hook the player every day

A pan is a short story, and every puzzle should land each beat:

1. **Hook:** a prompt anyone can answer in a second ("Name a song"). Broad and inviting, never a quiz question.
2. **Tension:** each filter topples a famous answer the player might be holding.
3. **Surprise:** at least one filter turns on a fact that's clearly true but surprises most players ("Minecraft is Swedish", "Blinding Lights is from 2019", "Bohemian Rhapsody is from 1975"). That's the moment people talk about.
4. **Rescue:** after a miss there's always a fair way back.
5. **Climax:** the Claim Jumper takes the answer people groan at: "of course it was that".
6. **Reveal:** the result screen names the **vein**, what the gold answers share, with a few famous examples. It should feel like the puzzle had a secret.
7. **Share:** a result worth posting, and a streak worth keeping.

Rules that make that happen:

- **E1. Write a vein.** Every puzzle needs `vein`: a short, factual name for the ending, eight words or fewer ("One-word band songs from 1990 to 2014", "Solo hits sung only by women"). In hindsight it should be obvious; while playing it should be hidden. If you can't name the ending crisply, the ending isn't crisp yet.
- **E2. Rotate themes.** Don't use the same answer list more than two days running unless the user asks. Tie in to the calendar when it fits: holidays, anniversaries, big releases, the season ("Not a Christmas song" in December).
- **E3. Plan the surprise.** Name the surprising fact on the design card. It must still be fair: true, checkable and recallable (rule 5), not trivia nobody could know.
- **E4. Keep a weekly rhythm.** Mix difficulty across the week so the game is never a slog: e.g. easy, medium, easy, hard, medium, easy, then medium or expert. A new game's first week stays mostly easy.
- **E5. Reward replays.** Archive pans can be replayed, so endings need several gold answers. A player who knows the vein should still have to think about which answer survives every filter.
- **E6. Keep it short.** Players read under a pay clock. Labels are one or two words, sides six words or fewer ("By a band or group", "Made in Japan"), receipts one short sentence. Fine print ("duos count", "a part in brackets doesn't count") goes in the receipt, which players see when it matters, not on the side. Cut every word that doesn't change a decision.

## The formula

**Fair**, because a player who knows the domain can always reason their way through:
1. **Every filter is an objective, checkable fact.** It must be single-attribute and stable over time. Never use a judgement ("acclaimed", "a comedy" unless the classification is canonical) or something that changes (still airing, current members, active player) unless pinned to a date in the text.
2. **The pool is as complete as possible.** Every answer to the prompt that a player could reasonably type must be accepted, so "not in today's pool" almost never happens. That means thousands of answers for open prompts ("Name a reptile" has about 13,000 species), aggregated from every good source, with aliases. Top-of-mind answers must all be there, even though they die early.
3. **A rescue is always possible.** At least 3 answers survive every filter, and several well-known answers strike gold at the end, not one secret answer.
4. **The two sides are a real choice.** Players see the cutoff before every filter, so knowledge is the whole game: they must know (or reason out) which side their answer is on and guess which side stays in. Both sides should hold well-known answers; write them as plain, symmetric statements ("Ran 3 seasons or fewer" / "Ran more than 3 seasons") that together cover every answer, including ones with no data ("Died in 1950 or later, or still alive"). Never phrase a side so it hints at which one stays in.
5. **No boundary sits on a contested value.** If any answer's tag is debatable at the cutoff, verify it, move the cutoff, or remove the answer.

**Challenging**, because it pushes players from the obvious to the second-thought:
6. **The popularity gradient.** Each filter disproportionately knocks out the *most-picked* answers still in. How hard it cuts, how many reach the Claim Jumper and how many strike gold all come from the difficulty table above.
7. **Every filter has a decoy**: it knocks out at least one answer many players would pick. A filter that cuts only obscure answers adds no tension.
8. **Gold answers are "second-thought" answers.** A casual fan recognises each instantly when told, but wouldn't name it in their first ten guesses. Not niche: someone who knows the domain can reach it by reasoning through the sides.
9. **The trap.** The Claim Jumper's target is the most obvious answer that fits all five. A player who reaches it on autopilot gets jumped; one who thinks one step further strikes gold.
10. **Freshness: every pan feels new.** Players should never think "I've seen this one". Before designing, read the recent puzzles (`npm run puzzle:fresh` lists every puzzle's freshness; open the last few in `src/content/puzzles/`), and design against them:
    - **No repeats:** don't reuse an exact filter (same fact and cutoff) from the last 7 puzzles. If a fact has to come back, change it: a new cutoff ("before 1990" instead of "1980 or later"), the other side staying in, or a related fact (decade instead of "before X").
    - **Rest facts:** don't test a fact used on the same answer list in the last 3 puzzles (name facts such as word counts count across every list). At least **3 of the 5 filters must be fresh**.
    - **New shape:** don't open or end on the same fact as the previous puzzle, don't repeat a recent puzzle's sequence of filter kinds, and don't let the Claim Jumper take the same answer as before on that list.
    - **Bring something new:** when a list keeps coming back (songs three days running), add a new fact to the pool (a genre, an award, a chart run, a decade of first release) rather than reshuffling the old ones.
    - Within a puzzle, never test the same fact twice; zooming in (born in Europe, then born in France) is fine once in a while.

    `npm run puzzle:try` prints the freshness of a draft (REPEAT / STALE / fresh for each filter, plus shape notes). A draft that says "NEEDS A REFRESH" isn't ready unless the user accepts the repeat.

11. **Interesting facts, unique endings.** Dates and places are the easiest facts to fetch and the dullest to play, so:
    - **At most 2 of the 5 filters are dates or places.** The rest come from traits (what it is or does), measures (a number), achievements (awards, number ones, records), relations (a link to another thing: based on a book, member of a group, named after a place) and name facts. Use at least 3 kinds of fact per puzzle.
    - **A signature fact:** every puzzle uses at least one fact that hasn't appeared on that answer list before, ideally one players won't expect to matter ("Has an M rating", "Longer than 5 minutes", "Named after a place"). When the list doesn't have one yet, add it. Two places to look: `npm run pool:facts <pool>` lists every fact Wikidata actually has for the list's 300 best-known answers, with coverage and example values (`+` marks facts the pool doesn't use yet); and [reference/fact-library.md](reference/fact-library.md) has hundreds of fact ideas across about 30 domains, with their Wikidata properties, plus generators that make new facts from any data (thresholds, counts, ranks, name patterns, curated lists). Adding a fact is a line in the pool config and a rebuild from the cache.
    - **Unique endings:** a new vein every time, a different Claim Jumper target from every earlier puzzle on the list, and gold answers that overlap any earlier puzzle's gold on the same list by less than 30%.

    `npm run puzzle:try` checks all of this (kinds of fact, dates/places, gold overlap) along with freshness.

### Kinds of filter

Mix kinds, and avoid two filters on the same attribute (rule 10).

| Kind | Tests | Examples |
|---|---|---|
| Trait (category) | what it is or does | animated or live action, a herding dog, rated M, endangered, a Christmas song |
| Measure (number) | a count or measure | 3 seasons or fewer, longer than 5 minutes, over 45 cm tall |
| Achievement | awards, charts, records | won a Grammy, reached number one, hosted the Olympics |
| Relation | a link to another thing | based on a book, was in a group first, named after a place |
| Name form | the name itself | one-word title, starts with a vowel, 8+ letters, contains a number |
| Time | when it happened | released before 2005, born after 1990 (at most two time/place filters per pan) |
| Place | where it's from | made in the US, born in Europe |

Name-form filters are always objective (derived tags `letters` and `words`), so they make good sharp final cuts. Measures and achievements make the best middle cuts. Traits make good openers. Time and place are the fallback, never the backbone.

Domain-by-domain attribute ideas and pitfalls are in [reference/filter-palettes.md](reference/filter-palettes.md). Read the section for the user's theme.

## Guidance the user can give (all optional)

- **Prompt wording and scope**, e.g. "Name a musical" (does an opera count? a film musical?).
- **The ending**: a group of gold answers or a property they share ("short-lived cult shows").
- **Filters to use or avoid**, or filter kinds ("no name-form filters today").
- **Difficulty**: easy, medium, hard or expert (see the table above). Ask if it isn't given.
- **Era or region focus.**

Follow guidance over defaults. If a guided choice breaks a fairness rule, say so and propose the closest fair alternative. Don't silently comply or ignore it.

## Procedure

0. **Settle the difficulty** (see "Difficulty: the user's dial"). Everything after this aims at it.
1. **Frame the prompt and its counting rules.** Write down what counts as an answer and how edge cases are decided, e.g. "TV show = a series; miniseries count; revivals count towards seasons and end year; films and spin-offs don't". These rules go in the pool file's header and decide every tag.
2. **Get the data first.** Reuse the pool in `src/content/pools/` or build it (steps 6–7). Then map the answer space in three tiers, using the pool's familiarity order:
   - **Top of mind**: the ~30 answers most players type first.
   - **Mid tier**: known to anyone interested in the domain.
   - **Deep tier**: well known to fans.
   Gold answers come from the mid and deep tiers. Decoys come from the top.
3. **Choose the ending, sized for the difficulty.** Pick a crisp, factual intersection of properties shared by enough well-known answers for the level (8+ on easy, 2+ on expert), plus the trap: the most obvious answer that also fits. Obscure answers that also fit are fine: anyone who knows them deserves gold. On medium and harder, check gold answers against rule 8; on easy, a broad ending full of famous answers is the point.
3b. **Check what's been done.** Run `npm run puzzle:fresh` and read the last few puzzles on this answer list: which facts, cutoffs, openers, endings and traps they used. Pick an ending and facts they didn't (rule 10). For a signature fact, run `npm run pool:facts <pool>` (about a minute) and skim [reference/fact-library.md](reference/fact-library.md) for the domain.
4. **Work backward.** Filter 5 is the sharpest fact that separates the finalists (gold answers plus the trap) from their nearest popular neighbours. Filter 4 removes the next layer of popular answers that would otherwise pass filter 5, and so on. Filter 1 is a broad category or place cut. At each step write down which popular answers it knocks out (its decoys) and roughly what share of panners survive.
5. **Order forward and write the copy.** For each filter, write:
   - `label`: one or two words.
   - `sides`: `{ "pass": "Ran 3 seasons or fewer", "fail": "Ran more than 3 seasons" }`. `pass` is the half that stays in. The game shows the two in an order mixed per puzzle, so each can be written naturally.
   - `text`: the rule as a phrase for the history, written as "…ran 3 seasons or fewer".
   - `receipt`: why an answer missed, e.g. "{answer} ran longer than 3 seasons". Receipts can use `{answer}` and any tag name.
   - If a missing value legitimately means "doesn't fit" (living people have no death year, ongoing shows no end year), add `"ifMissing": "fails"` so the audit doesn't flag it, and a `missingReceipt` such as "{answer} is still alive."
6. **Build the pool from data, as completely as possible.** Follow [reference/data-sources.md](reference/data-sources.md):
   - **Aggregate every good source** for the category, the way Krillion does ("dictionaries, wiki pages, encyclopedias, whatever sources the question calls for"), then merge and clean them into one answer set. The backbone is Wikidata, because it lists every item in a category *with the facts the filters need*. Add specialist databases and Wikipedia lists for answers Wikidata misses.
   - **Reuse a pool if one exists** in `src/content/pools/` (`npm run puzzle:list` shows which pools recent puzzles use). Most days only need new filters on an existing pool: that takes seconds. Otherwise write `scripts/pools/<pool>.config.mjs` (membership query, properties, mapping to tags, counting rules) and run `npm run pool:build <pool>`. A new pool of ~20,000 answers takes a few minutes; rebuilding from the cache takes under a minute. It writes `src/content/pools/<pool>.json`, most familiar answers first, and prints how complete each tag is.
   - **Set the coverage floor** (`minLinks`: Wikipedia language editions covering the item) low enough that anything a player might type is in. Typically 2–8 depending on how big the category is, and 1 for species. The pool can hold tens of thousands of answers; it loads only when its puzzle is played.
   - **Aliases:** Wikidata's English aliases come in automatically. Add common abbreviations, nicknames and alternate or translated titles (*HIMYM*, *GoT*, *Les Mis*, *NYC*) through `<pool>.overrides.json`.
   - **Shared names** are disambiguated automatically: the most familiar keeps the bare name ("The Office"), the others get a year or country ("The Office (2001)").
   - **Fill gaps and fix errors** through `<pool>.overrides.json`: `exclude` wrong members, fix `tags` on specific answers, `add` answers no source has. Every fix should be verified (step 8).
7. **Tags come from the data**, mapped in the pool config. Only tags filters need, plus spares for future puzzles. `letters` and `words` are derived from the name automatically. Write the counting rules into the config's `rules`: they decide every tag.
8. **Verify the deciding facts online** (WebSearch, then fetch a source page). Check the trap, the best-known gold answers, every decoy, and the best-known answers whose tag sits within one step of a cutoff. Wikidata is good but not perfect, especially for counts such as seasons and awards. Fix errors in the overrides file and rebuild. List anything still uncertain for the user.
9. **Picks come from familiarity.** Leave `picks` out of the puzzle file: the engine derives them from each answer's `pop`, which comes from QRank (a year of Wikipedia pageviews over all languages, looked up in a downloaded table, like Krillion's "familiarity database") raised to `popPower` (default 3). So picks are proportional to views, and a handful of famous answers take most picks, as in real play. Tune `popPower` if the numbers look off (higher = more concentrated). List `picks` explicitly only to override, e.g. for a famous answer players don't associate with the prompt. The trap must be clearly the most picked of the answers fitting all five. Gold answers must not be among the most picked overall.
10. **Write the draft and queue it.** Write `drafts/<slug>.json` (prompt, poolId, difficulty, vein, filters; see the template below) and preview it with `npm run puzzle:try drafts/<slug>.json`. That takes about a second and prints the funnel, decoys, trap, gold answers and whether the puzzle hits its difficulty ("on target", "TOO EASY", "TOO HARD"), so iterate on cutoffs there until it's on target **and fresh** (at least 3 of 5 fresh filters, no repeats, no shape notes). When it's right, `npm run puzzle:add drafts/<slug>.json` puts it in the queue on the next free day after the last scheduled puzzle (a puzzle made today unlocks tomorrow at the earliest). Several drafts queue one per day, in order; `-- --date YYYY-MM-DD` picks a specific future day, or today when today has no puzzle yet. The puzzle lands in `src/content/puzzles/YYYY-MM-DD.json`; numbers follow the dates. The user can also schedule drafts themselves by dragging them onto the calendar in the admin page (`npm run admin`). When this skill runs from the admin page (New pan, or Revise on a draft or pan), the prompt says so. For a new pan, stop at the checked draft in `drafts/`. For a revision, edit that file in place and keep its `id`. Either way, don't queue, move, commit or push. If the user asks, add a content test pinning the trap, a few gold answers and key decoys.
11. **Audit, then publish.** Run `npm run check-puzzles`, the full fairness audit over every puzzle (funnel, decoys, panners still in, trap, gold answers):
    - **Problems** (unfair) must be fixed.
    - **Warnings** (off the curve for the puzzle's difficulty) should be fixed by retuning cutoffs, the pool or the picks. Justify any you leave.

    Then run `npm test`, `npm run lint` and `npm run build`. Commit and push when the user says so: the site deploys, and each queued puzzle unlocks on its day with no further work.
12. **Present the design card.** Show:
    - the prompt, its counting rules and **the difficulty, with the verdict** (e.g. "Easy · 24% strike gold, on target");
    - **the vein** and **the surprise** (rules E1 and E3), and where it sits in the week's rhythm (E4);
    - a table of the five filters with their two sides (marking the one that stays in), decoys knocked out and % of panners still in;
    - the trap and the gold answers;
    - % strike gold;
    - **freshness** (e.g. "4 of 5 fresh; filter 2 reuses Artist from #9 with a new side"), the kinds of fact used and the **signature fact**, and how the ending differs from earlier puzzles on this list (gold overlap);
    - the audit verdict;
    - facts left to verify;
    - the knobs the user can turn: swap a filter, change the ending, and concrete ways to make it **easier** (e.g. "move the year cutoff from 2005 to 2000 so Friends survives") or **harder** (e.g. "add a seasons cut that knocks out the famous long-runners"), with the strike-gold share each would give.

## File templates

A pool config (`scripts/pools/tv.config.mjs`; see the existing configs for films, cities and painters):

```js
export default {
  id: 'tv',
  title: 'TV shows',
  rules: 'A TV series, miniseries or programme. Revivals count towards seasons and end year …',
  minLinks: 4,
  // Binds ?item: every member of the category.
  where: `VALUES ?class { wd:Q5398426 wd:Q117467246 wd:Q1259759 } ?item wdt:P31 ?class .`,
  // Properties to fetch: 'item' | 'time' (year) | 'quantity' | 'si' (SI units) | 'string' | 'coord'.
  props: { P495: 'item', P580: 'time', P582: 'time', P2437: 'quantity' },
  // Optional: facts of linked items, e.g. the country of a birthplace: refs: { P19: { P17: 'item' } }.
  map({ f, ctx }) {
    // Return null to leave an item out.
    return { tags: { countries: f('P495').map((c) => ctx.countries.get(c)?.iso).filter(Boolean), seasons: Math.max(...f('P2437').map((q) => q.amount)) }, disambig: Math.min(...f('P580')) }
  },
}
```

A draft (`drafts/old-sitcoms.json`), which `npm run puzzle:add` turns into `src/content/puzzles/YYYY-MM-DD.json`. Tag-test ops are `==`, `!=`, `<`, `<=`, `>`, `>=`, and `includes` / `excludes` for list tags (an answer with no value never fits, so fill in popular answers before using `excludes`):

```json
{
  "prompt": "Name a TV show",
  "poolId": "tv",
  "difficulty": "easy",
  "vein": "Short-lived live-action sitcoms",
  "filters": [
    { "label": "Format", "sides": { "pass": "Live action", "fail": "Animated" }, "text": "…is live action", "test": { "tag": "animated", "op": "==", "value": false }, "receipt": "{answer} is animated." }
  ]
}
```

`difficulty` and `vein` are required: `difficulty` is `easy`, `medium`, `hard` or `expert`; `vein` names the ending (rule E1). Optional puzzle fields: `popPower` (steepness of picks from familiarity, default 3), and `picks` (explicit answer id → share, overriding familiarity).

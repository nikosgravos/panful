---
name: sieve-puzzle
description: Design a fair but challenging SIEVE daily puzzle for any theme or niche (TV, cinema, music, theatre, history, literature, sport, geography, science, games and other trivia). Builds the answer pool, works the five filters backward from the ending, models how players pick, verifies the deciding facts, and checks the result with the fairness audit. Use when the user gives a theme or niche for a new pan, or asks to design, redesign or tune a puzzle.
argument-hint: "<theme or niche> [guidance: the ending, filters to use or avoid, difficulty, era or region]"
---

# Designing a SIEVE puzzle

The user gives a theme or niche ("TV shows", "Broadway musicals", "Roman emperors", "90s hip-hop albums") and possibly guidance. You design one daily puzzle, build it into the repo, prove it with the audit, and present it for review.

## How the game uses a puzzle

- **Prompt**: one open question ("Name a TV show"). The player types one answer before seeing any filter.
- **Five filters**: revealed one at a time. Each tests one fact about the answer and **splits the answers in two**. Before each, the player sees **both halves** (the filter's `sides`, e.g. "Ran 3 seasons or fewer" or "Ran more than 3 seasons"), but not which half stays in the pan. They **keep** their answer or **switch** to one that fits every filter so far, for the same pay.
- **Rescue**: after a miss the player can name an answer from the half that stayed in (one that fits every filter so far) for half pay, or leave with their gold. A rescue that doesn't fit ends the pan.
- **Claim Jumper**: after filter 5 the player challenges him (keeping or switching their claim for free) or walks away with their gold. He takes the **most-picked answer that fits all five**. Everyone else who challenges with an answer that fits all five strikes gold.
- Filters pay 100, 200, 300, 400 and 500. Dodging the Claim Jumper pays +1,000; getting jumped costs half your gold.
- **Pay clock**: every answer (first, keep or switch, rescue) pays in full for 10 seconds, then slides to half pay at one minute. It never ends the pan, and the Claim Jumper has no clock. So a fair puzzle is one a knowledgeable player can reason through in well under a minute per step: the sides must be quick to read and the deciding facts recallable, not researchable.

So a puzzle is: a pool of tagged answers, five tag tests, two sides per filter, and a mock pick distribution (how often players type each answer).

## The formula

**Fair**, because a player who knows the domain can always reason their way through:
1. **Every filter is an objective, checkable fact.** It must be single-attribute and stable over time. Never use a judgement ("acclaimed", "a comedy" unless the classification is canonical) or something that changes (still airing, current members, active player) unless pinned to a date in the text.
2. **The pool is as complete as possible.** Every answer to the prompt that a player could reasonably type must be accepted, so "not in today's pool" almost never happens. That means thousands of answers for open prompts ("Name a reptile" has about 13,000 species), aggregated from every good source, with aliases. Top-of-mind answers must all be there, even though they die early.
3. **A rescue is always possible.** At least 3 answers survive every filter, and several well-known answers strike gold at the end, not one secret answer.
4. **The two sides are a real choice.** Players see the cutoff before every filter, so knowledge is the whole game: they must know (or reason out) which side their answer is on and guess which side stays in. Both sides should hold well-known answers; write them as plain, symmetric statements ("Ran 3 seasons or fewer" / "Ran more than 3 seasons") that together cover every answer, including ones with no data ("Died in 1950 or later, or still alive"). Never phrase a side so it hints at which one stays in.
5. **No boundary sits on a contested value.** If any answer's tag is debatable at the cutoff, verify it, move the cutoff, or remove the answer.

**Challenging**, because it pushes players from the obvious to the second-thought:
6. **The popularity gradient.** Each filter disproportionately knocks out the *most-picked* answers still in. Filter 1 is a gentle opener (60%+ of panners survive); by the Claim Jumper 25% or less remain; 1–12% strike gold.
7. **Every filter has a decoy**: it knocks out at least one answer many players would pick. A filter that cuts only obscure answers adds no tension.
8. **Gold answers are "second-thought" answers.** A casual fan recognises each instantly when told, but wouldn't name it in their first ten guesses. Not niche: someone who knows the domain can reach it by reasoning through the sides.
9. **The trap.** The Claim Jumper's target is the most obvious answer that fits all five. A player who reaches it on autopilot gets jumped; one who thinks one step further strikes gold.
10. **Variety.** Mix kinds of attribute (see below) and don't repeat the sequence of recent puzzles in `src/content/puzzles/`. Never test the same fact twice; zooming in (born in Europe, then born in France) is fine once in a while.

### Kinds of filter

Mix kinds, and avoid two filters on the same attribute (rule 10).

| Kind | Tests | Examples |
|---|---|---|
| Category | what type of thing it is | animated or live action, play or musical, solo artist or band |
| Place | where it's from or set | made in the US, set in London, born in Europe |
| Time | when it happened or how long | ended before 2010, reigned under 10 years, released in the 90s |
| Number | a count or measure | 3 seasons or fewer, won 2+ Oscars, over 1,000 km long |
| Name form | the name itself | one-word title, starts with a vowel, 7+ letters, contains a number |
| Relation | a link to another thing | based on a book, has a sequel, founded by a woman |

Name-form filters are always objective (derived tags `letters` and `words`), so they make good sharp final cuts. Time and number filters make the best middle cuts. Category and place filters make good openers.

Domain-by-domain attribute ideas and pitfalls are in [reference/filter-palettes.md](reference/filter-palettes.md). Read the section for the user's theme.

## Guidance the user can give (all optional)

- **Prompt wording and scope**, e.g. "Name a musical" (does an opera count? a film musical?).
- **The ending**: a group of gold answers or a property they share ("short-lived cult shows").
- **Filters to use or avoid**, or filter kinds ("no name-form filters today").
- **Difficulty**: easy (8–12% strike gold; gold answers are well known), standard (3–8%), hard (1–3%; gold answers are deeper cuts, still recognisable).
- **Era or region focus.**

Follow guidance over defaults. If a guided choice breaks a fairness rule, say so and propose the closest fair alternative. Don't silently comply or ignore it.

## Procedure

1. **Frame the prompt and its counting rules.** Write down what counts as an answer and how edge cases are decided, e.g. "TV show = a series; miniseries count; revivals count towards seasons and end year; films and spin-offs don't". These rules go in the pool file's header and decide every tag.
2. **Get the data first.** Reuse the pool in `src/content/pools/` or build it (steps 6–7). Then map the answer space in three tiers, using the pool's familiarity order:
   - **Top of mind**: the ~30 answers most players type first.
   - **Mid tier**: known to anyone interested in the domain.
   - **Deep tier**: well known to fans.
   Gold answers come from the mid and deep tiers. Decoys come from the top.
3. **Choose the ending.** Pick a crisp, factual intersection of properties that 3 or more well-known answers share (the gold answers), plus the trap: the most obvious answer that also fits. Obscure answers that also fit are fine: anyone who knows them deserves gold. Check gold answers against rule 8.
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
10. **Write the draft and queue it.** Write `drafts/<slug>.json` (prompt, poolId, filters; see the template below) and preview it with `npm run puzzle:try drafts/<slug>.json`. That takes about a second and prints the funnel, decoys, trap and gold answers, so iterate on cutoffs there. When it's right, `npm run puzzle:add drafts/<slug>.json` puts it in the queue on the next free day after the last scheduled puzzle (a puzzle made today unlocks tomorrow at the earliest). Several drafts queue one per day, in order; `-- --date YYYY-MM-DD` picks a specific future day. The puzzle lands in `src/content/puzzles/YYYY-MM-DD.json`; numbers follow the dates. If the user asks, add a content test pinning the trap, a few gold answers and key decoys.
11. **Audit, then publish.** Run `npm run check-puzzles`, the full fairness audit over every puzzle (funnel, decoys, panners still in, trap, gold answers):
    - **Problems** (unfair) must be fixed.
    - **Warnings** (off the difficulty curve) should be fixed by retuning cutoffs, the pool or the picks. Justify any you leave.

    Then run `npm test`, `npm run lint` and `npm run build`. Commit and push when the user says so: the site deploys, and each queued puzzle unlocks on its day with no further work.
12. **Present the design card.** Show:
    - the prompt and its counting rules;
    - a table of the five filters with their two sides (marking the one that stays in), decoys knocked out and % of panners still in;
    - the trap and the gold answers;
    - % strike gold;
    - the audit verdict;
    - facts left to verify;
    - the knobs the user can turn (swap a filter, change the ending, harder or easier).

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

A draft (`drafts/old-sitcoms.json`), which `npm run puzzle:add` turns into `src/content/puzzles/YYYY-MM-DD.json`. Tag-test ops are `==`, `!=`, `<`, `<=`, `>`, `>=`, and `includes` for list tags:

```json
{
  "prompt": "Name a TV show",
  "poolId": "tv",
  "filters": [
    { "label": "Format", "sides": { "pass": "Live action", "fail": "Animated" }, "text": "…is live action", "test": { "tag": "animated", "op": "==", "value": false }, "receipt": "{answer} is animated." }
  ]
}
```

Optional puzzle fields: `popPower` (steepness of picks from familiarity, default 3), and `picks` (explicit answer id → share, overriding familiarity).

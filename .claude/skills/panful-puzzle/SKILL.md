---
name: panful-puzzle
description: Design a fair PANFUL daily puzzle for any theme or niche (TV, cinema, music, theatre, history, literature, sport, geography, science, video games and other trivia) at the difficulty the user chooses (easy, medium, hard or expert). Builds the answer pool, picks five coin-flip filters whose two named sides split the answers evenly (so no side is the statistical safe bet), models how players pick, verifies the deciding facts, and checks the result with the fairness audit against that difficulty. Use when the user gives a theme or niche for a new pan, or asks to design, redesign, tune, or make a puzzle easier or harder.
argument-hint: "<theme or niche> [easy|medium|hard|expert] [guidance: the ending, filters to use or avoid, era or region]"
---

# Designing a PANFUL puzzle

The user gives a theme, **a difficulty** and maybe guidance. You design one daily puzzle at that difficulty, build it into the repo, prove it with the audit and present it. The user has the final say on difficulty.

## How the game uses a puzzle

- **Prompt:** one open question ("Name an animated film"); the player types an answer before any filter.
- **Five filters**, one at a time, each splitting the answers in two. The player sees **both halves** (`sides`) but not which stays in, then **keeps** or **re-pans** to an answer fitting every filter so far. Filters pay 100–500.
- **Rescue:** after a miss, name an answer from the staying half (half pay) or leave. A wrong rescue ends the pan.
- **Claim Jumper:** after filter 5 he takes the **most-picked answer fitting all five**. Challengers with another fitting answer strike gold (+1,000); his target loses half its gold.
- **Pay clock:** full pay within 30 s, half after. So sides must be quick to read and deciding facts recallable, not researchable.

A puzzle = a pool of tagged answers, a difficulty, five tag tests with two sides each, and a pick model.

## Scope: a targeted theme, a complete list

- **Targeted:** one notch narrower than a domain, a category anyone can name a few of: "Name an animated film" (not "a film"), a reptile, a pastry, a Greek dish, a car manufacturer, a rapper, a dog breed, a cheese, a volcano. Obscure is fine if players can start ("Name a Bauhaus architect" isn't).
- **Complete, no size cutoff:** every member with a Wikipedia article (10,000 reptiles, 9,000 animated films are fine). Players can type anything true. The theme focuses the list; difficulty comes from the filters.
- **Accurate where it matters:** the few hundred best-known answers carry almost every pick, decoy and gold answer, so read those in full (`pool:check --list 300`) and fix them; cut off-theme branches (`pool:new --drop`) so the tail is the right kind of thing; verify the facts on `puzzle:try`'s verify list.
- A new theme gets its own list from `npm run pool:new`; reuse an existing list only when the theme matches.

## Difficulty: the user's dial

**Settle it first.** Use the user's level, or ask (one question, the four levels in a line each). New games start **easy** until the user says otherwise; after that mix levels, with no more than two hard/expert pans in a row (`npm run puzzle:list`). Every filter is a coin flip at every level (rule 4): difficulty comes from **how well known the deciding facts are**, never from lopsided cuts.

| | Easy | Medium | Hard | Expert |
|---|---|---|---|---|
| Strike gold (first pick) | 4–12% | 1.5–6% | 0.5–3% | 0.15–1.2% |
| Filter 1 keeps | 50%+ | 40%+ | 35%+ | 35%+ |
| Reach the Claim Jumper | ≤ 20% | ≤ 12% | ≤ 7% | ≤ 4% |
| Well-known gold answers | 6+ | 4+ | 3+ | 2+ |
| Facts tested | everyday: format, rough era, continent, famous company | casual fan: decade, studio, major award | real fan: exact ranges, counts, birthplaces | specialist: runtimes, elevations, minor awards |
| Cutoffs | round, no top-50 answer near them | round, a little closer | anywhere fair (rule 5) | sharp, never contested |
| The ending | a broad group of famous answers; the trap is the most obvious | well-known but not first-thought | second-thought (rule 9) | deep cuts fans recognise |

Targets live in `DIFFICULTY` in `src/engine/audit.ts`. Rules 7–10 are for medium and harder; on easy, gold answers can be famous.

## Engagement

A pan is a short story: **hook** (a prompt anyone answers in a second), **tension** (each filter topples a famous answer), **surprise** (a true fact most players don't expect: "Minecraft is Swedish"), **rescue**, **climax** (the Claim Jumper takes the answer people groan at), **reveal** (the vein), **share**.

- **E1. Vein:** a factual name for the ending, eight words or fewer ("Solo hits sung only by women"). Obvious in hindsight, hidden in play. Can't name it crisply? The ending isn't crisp.
- **E2. Rotate themes:** the same list at most two days running; tie in to the calendar (holidays, anniversaries, releases).
- **E3. Plan the surprise** and name it on the design card. It must be true, checkable and recallable.
- **E4. Weekly rhythm:** e.g. easy, medium, easy, hard, medium, easy, medium/expert; a new game's first week mostly easy.
- **E5. Replays:** several gold answers, so knowing the vein still takes thought.
- **E6. Short copy:** labels one or two words, sides six words or fewer, receipts one sentence; fine print goes in the receipt.

## The formula

**Fair:**
1. **Objective, stable facts.** One attribute, checkable; no judgements ("acclaimed"; "a comedy" unless canonical) and nothing that changes (still airing, current members) unless pinned to a date.
2. **Complete, checked list.** Every answer a player could type is accepted, with common aliases; the famous ones are all there with the right facts.
3. **A rescue is always possible:** 3+ answers survive every filter, and several well-known answers strike gold.
4. **Coin-flip sides: no side is the safe bet. A hard rule, at every difficulty: the audit fails the tests and scheduling refuses the draft.** "In Europe / Outside Europe" is dead: any logical player picks the catch-all, and when the smaller side stays in, the pan feels rigged.
   - **Name both sides** as what they are: "Born in North America" / "Born in Europe", "A gas" / "A solid or liquid", "Before 2000" / "2000 or later", "Drives on the left" / "Drives on the right". Never "not X", "non-", "other", "another", "outside", "elsewhere", "something else", "doesn't", "no …", a list ending in "…", or three groups against one (the audit flags them all). With more than two groups, let earlier filters (on other facts) narrow them, or fold the remainder into a named side ("Born in Europe or Africa"). Keep the sides about the same length.
   - **Memberships against everyone else can't be worded fairly** ("In the EU", "An Avenger", "Created by Stan Lee", "A burger chain"): avoid them. Build lists with two-sided facts instead: numbers (years, sizes, counts) cut at a round value, pairs (Marvel / DC, left / right, island / mainland), types that split two ways.
   - **Split evenly:** the staying side holds 35–65% of the panners still in (by picks), with famous answers on both sides. Never accept a lopsided or catch-all filter as a known warning; if no fair design exists, add two-sided facts to the list.
   - **Mix which side stays:** the bigger half stays at some filters and the smaller at others (ideally 2–3 each).
   - **Look natural:** splits a person would make (era, origin, format, size, an award), round cutoffs; at most one name-form filter, and only a natural one (one word / several).
   - **Cover every answer,** including ones with no data ("Died in 1950 or later, or still alive").
5. **No cutoff on a contested value:** verify it, move the cutoff, or remove the answer.
6. **Five different questions. A hard rule, at every difficulty: the audit fails the tests and scheduling refuses the draft** (`repeatedFacts` in `scripts/puzzles/freshness.mjs`). A pan that asks "Debuted before 1970?", then "1963 or later?", then "before 1965?" is one question asked three times, and it's dull.
   - **Never the same tag twice**, not even zooming in with a tighter cutoff ("Before 2000", then "1990s") or a narrower place.
   - **Never two tags that ask the same thing.** `SAME_FACT` lists them: gin / rum / clear spirit (the base spirit), theropod / sauropod (the group), burgers / pizza (what a chain sells), cooked / oven (how it's cooked), tall / highball (the glass), female / gender. When a list gains facts like these, add the group there.
   - **At most one date, one place and one name-form filter.** Two dates ("born before 1990", "debuted before 1990") still read as the same question.
   - **When a list can't fill five different questions fairly, add a fact to it** (a category, an infobox field, a short hand-checked list for the famous answers) rather than repeating one. Aim for facts players enjoy: "Capital isn't the biggest city", "Has superpowers / Relies on skill and gear", "Named after a person", "Topped with fizz".

**Challenging:**
7. **Famous answers on both sides;** pressure comes from which famous answers fall, not lopsided cuts.
8. **Every filter has a decoy:** it knocks out an answer many players would pick.
9. **Gold answers are second-thought answers:** recognised instantly when told, not in a casual fan's first ten guesses, reachable by reasoning.
10. **The trap:** the Claim Jumper's target is the most obvious answer fitting all five.
11. **Fresh:** read recent puzzles first (`npm run puzzle:fresh`, the last few files in `src/content/puzzles/`).
    - No exact filter (fact + cutoff) from the last 7 puzzles; to reuse a fact, change the cutoff, the staying side, or use a related fact.
    - No fact used on the same list in the last 3 puzzles (name facts count across lists); 3+ of 5 filters fresh.
    - Don't open or end on the previous puzzle's fact, repeat a recent sequence of filter kinds, or reuse a Claim Jumper target on that list.
    - When a list keeps returning, add a new fact to it. Never test the same fact twice in one puzzle (rule 6).
12. **Interesting facts, unique endings.**
    - At most one date and one place filter (rule 6); use 3+ kinds of fact (traits, measures, achievements, relations, name facts).
    - A **signature fact** new to the list, ideally one players won't expect to matter. Find one with `npm run pool:facts <pool>` or [reference/fact-library.md](reference/fact-library.md); adding it is a line in the config and a cached rebuild.
    - A new vein and Claim Jumper target, and gold overlapping any earlier puzzle's on the list by < 30%.

`npm run puzzle:try` checks rules 4, 6, 11 and 12 (balance, "not X" wording, the same question twice, REPEAT/STALE, shape notes, kinds, gold overlap); `puzzle:search` never proposes a design that repeats a question. "NEEDS A REFRESH" isn't ready unless the user accepts it.

### Kinds of filter

| Kind | Example sides |
|---|---|
| Trait | Animated / Live action · Herding dog / Hunting dog · Solo artist / Band or group |
| Measure | 3 seasons or fewer / 4 or more · Under 4 minutes / 4 minutes or longer |
| Achievement | Won an Oscar / Nominated only · Reached number one / Peaked at 2–10 |
| Relation | Based on a book / Original story · Named after a person / Named after a place |
| Name form | One word / Two words or more (at most one per pan) |
| Time, place | Before 2005 / 2005 or later · Made in North America / Made in Europe (at most one of each) |

Traits make good openers, measures and achievements good middle cuts; time and place are the fallback. A boolean only splits evenly when the answers still in are about half and half, which earlier filters on other facts can arrange (never by zooming into the same fact). Domain ideas and pitfalls: [reference/filter-palettes.md](reference/filter-palettes.md).

## Guidance the user can give

Prompt wording and scope, the ending, filters to use or avoid, difficulty, era or region. Follow it over defaults; if it breaks a fairness rule, say so and propose the closest fair alternative.

## Procedure

### Fast path: a finished pan in about 5 minutes, 10 at most

The user wants pans in minutes. Follow these steps in order and don't add to them:

1. **About 2 min: get a list.**
   - Reuse a list whose theme matches.
   - Otherwise run `pool:new <id> "<noun>" -- --build`, once with `--dry` first if the category is unclear. It builds the list, checks it, and prints the Wikipedia categories.
   - Copy 2–4 everyday categories that hold 25–75% into `categoryTags` and rebuild (seconds).
2. **About 1 min: search.** Run `puzzle:search <id> <level>` with `--avoid` for specialist facts on easy pans: ratings, runtimes, countries. It widens by itself when the first pass finds nothing, and never repeats a question. Take the best on-target design.
3. **About 1 min: write and try.** Write the draft copy and run `puzzle:try` once; fix only what it flags.
4. **About 1 min: verify.** Check the trap, the top 3 gold answers and any famous answer on a cutoff, all in one turn of parallel searches. Fix errors in the overrides and rebuild.
5. **About 1 min: queue and check.** Run `puzzle:add`. Run `check-puzzles`, `npm test`, `lint` and `build`, from PowerShell (vitest fails in Git Bash). Then give a short design card.

**Don'ts:**
- Don't build new tooling or wire extra datasets during a pan. Note the gap on the design card and offer it as follow-up work.
- Don't fetch monthly pageviews (rate-limited to about 10 a minute). Use `pageviews: 'recent'`.
- Don't hand-tune familiarity beyond a few `popScale`s.
- Never write regexes or escapes through shell heredocs: they lose their backslashes. Use Edit.

**If two searches find nothing on target,** stop and give the user the closest design with its numbers, or a nearby difficulty or prompt. Don't iterate for long.

Everything below is the full procedure, for new kinds of themes and for revisions.

| Step | Tool | Time |
|---|---|---|
| Existing lists and schedule | `ls src/content/pools` · `npm run puzzle:list` · `npm run puzzle:fresh` | instant |
| New list | `npm run pool:new <id> "<theme>" -- --dry`, then with `--drop Q…` and without `--dry` (`--build` builds and checks) | ~1 min |
| Category facts | `npm run pool:probe -- --categories --pool <id>` → `categoryTags` in the config | ~5 s |
| Find datasets | web search (several queries in one turn), then `npm run pool:probe -- <url> --pool <id> --name <col>` · `-- --infobox <template> --pool <id>` · `-- --wikitable "<page>" --name <col> --pool <id>` | ~5 s each |
| Rebuild after edits | `npm run pool:build <id>` | s cached |
| Read the data | `npm run pool:check <id> -- --list 300` (incl. facts the sources disagree on) | 1 s + a read |
| New fact | `npm run pool:facts <id>` | ~1 min |
| Designs | `npm run puzzle:search <id> <difficulty> [-- --trap X --gold "A,B" --avoid tag --replace <id>]` | < 1 s |
| One step at a time | `npm run puzzle:splits <id>` or `drafts/<slug>.json` | < 1 s |
| Check the draft | `npm run puzzle:try drafts/<slug>.json` | < 1 s |

0. **Settle the difficulty.**
1. **Frame a targeted prompt and counting rules.** Narrow a broad theme one notch ("films" → "animated films", "food" → "Greek dishes") and say so. Write what counts and how edge cases are decided ("feature-length; shorts and TV specials don't count"); these go in the config's `rules` and decide every tag.
2. **Get a complete, checked list** (details in [reference/data-sources.md](reference/data-sources.md)):
   - `pool:new` with the singular noun players use. It tries four readings (items that **are** one, **kinds** of it, an **occupation**, species in a **taxon**; force with `--class Q… --mode …`), takes every member with a Wikipedia article (`--min-links N` only to cut junk), and prints the 30 best-known members: if they aren't what players type, it's the wrong category.
   - **Branches:** read them and `--drop` off-theme ones ("meat pastry" makes hot dogs pastries; birds sit inside reptiles: `--drop Q5113`). An item stays if it also belongs through a good branch.
   - **People famous for something else** (John Cena as a rapper): damp with `"popScale": 0.3` in the overrides.
   - **Facts:** it picks a type, country, years, measures, small categories and yes/no facts only where a missing value means "no"; awards are patchy, so verify the famous ones. Edit the declarative `facts` freely (add from its "also available" line).
   - It writes `scripts/pools/sources/<id>.config.mjs` and an empty `<id>.overrides.json`.
   - **Merge ready-made datasets; don't hand-curate facts a dataset already holds.** Wikidata gives the complete list and familiarity, but its facts are thin. For every new list, search the web for the theme's best structured data, several queries in one turn: TidyTuesday, GitHub raw CSV/JSON, Kaggle mirrors, official registers and open APIs, Wikipedia list tables, and the uniform infobox most themes' articles share (`{{Infobox cheese}}`, `{{Infobox dog breed}}`). Judge each in seconds with `pool:probe`, which shows how many of the top 300 it joins and how full each field is. Then wire the best one to three into the config's `sources` and `combine`, as in `cheese.config.mjs`. Choose each tag's source order and mode by scoring against a few dozen answers you know. Sources that only record presence (a "whey" label) return true or nothing, never false.
   - **Hand-curate only what no source has** (what a name means, "sold fresh"). Put verified fixes in the overrides; derived tags (`derive`) are computed after them.
   - **Read the list** with `pool:check -- --list 300`: facts the sources disagree on (the main review list: settle each in the overrides), missing famous members, wrong facts, impossible values, duplicate names, ambiguous aliases. Fix through the overrides (`exclude`, `answers` with `name`/`aliases`/`tags`/`untag`/`popScale`, `add`) and rebuild; never edit the built JSON. Add common nicknames as aliases (*GoT*, *NYC*). Shared names are disambiguated automatically.
3. **Map the answer space** by familiarity: top of mind (~30 first answers: decoys and the trap), mid tier and deep tier (gold).
4. **Choose the ending** sized for the level (8+ well-known gold answers on easy, 2+ on expert) and the trap. Check what's been done on this list (rule 11) and pick a signature fact (rule 12).
5. **Design the filters.** Start with `puzzle:search`; pick a design whose deciding facts players can know. Or build step by step with `puzzle:splits`, steering each staying side toward the gold answers and alternating bigger/smaller. Every filter asks a different question (rule 6). If nothing balances, reorder, change cutoffs, or add a fact; never repeat one.
6. **Write the copy:** `label`; `sides` `{ "pass": …, "fail": … }` (`pass` stays in; shown in a mixed order); `text` ("…ran 3 seasons or fewer"); `receipt` ("{answer} ran longer than 3 seasons", any `{tag}`); `"ifMissing": "fails"` + `missingReceipt` when a missing value rightly fails (still alive).
7. **Picks come from familiarity:** leave `picks` out; the engine uses `pop ^ popPower` (default 3; higher = more concentrated). Override only for a famous answer players don't associate with the prompt. The trap must clearly be the most picked fitting answer; gold answers must not be among the most picked overall.
8. **Preview** with `puzzle:try` until it is on target, every split balanced and mixed ("→ coin flips"), and fresh.
9. **Verify the deciding facts online,** only the verify list (trap, top gold, top decoys, famous answers on a cutoff), several searches in one turn. Fix errors in the overrides; list anything uncertain.
10. **Queue:** `npm run puzzle:add drafts/<slug>.json` (next free day; `-- --date YYYY-MM-DD` for a specific future day, or today if it has no puzzle). **From the admin page** (the prompt says so): for a new pan stop at the checked draft in `drafts/`; for a revision edit the file in place keeping its `id`; never queue, move, commit or push.
11. **Audit:** `npm run check-puzzles`; fix problems, fix or justify warnings. Then `npm test`, `npm run lint`, `npm run build`. Commit and push only when the user says so.
12. **Present the design card:** prompt, counting rules, difficulty with verdict ("Easy · 8% strike gold, on target"); vein, surprise and place in the week; a table of the five filters (both sides, which stays, split, decoys, % still in); trap and gold answers; % strike gold; freshness, kinds of fact and the signature fact; audit verdict; facts left to verify; knobs to make it **easier** or **harder** with the strike-gold share each would give.

## Draft template

```json
{
  "prompt": "Name a TV show", "poolId": "tv", "difficulty": "easy", "vein": "Short-lived live-action sitcoms",
  "filters": [
    { "label": "Format", "sides": { "pass": "Live action", "fail": "Animated" }, "text": "…is live action",
      "test": { "tag": "animated", "op": "==", "value": false }, "receipt": "{answer} is animated." }
  ]
}
```

Ops: `==` `!=` `<` `<=` `>` `>=`, and `includes`/`excludes` for list tags (an answer with no value never fits). Optional: `popPower`, `picks` (answer id → share).

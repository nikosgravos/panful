---
name: sieve-puzzle
description: Design a fair SIEVE daily puzzle for any theme or niche (TV, cinema, music, theatre, history, literature, sport, geography, science, video games and other trivia) at the difficulty the user chooses (easy, medium, hard or expert). Builds the answer pool, picks five coin-flip filters whose two named sides split the answers evenly (so no side is the statistical safe bet), models how players pick, verifies the deciding facts, and checks the result with the fairness audit against that difficulty. Use when the user gives a theme or niche for a new pan, or asks to design, redesign, tune, or make a puzzle easier or harder.
argument-hint: "<theme or niche> [easy|medium|hard|expert] [guidance: the ending, filters to use or avoid, era or region]"
---

# Designing a SIEVE puzzle

The user gives a theme or niche ("TV shows", "Broadway musicals", "Roman emperors", "90s hip-hop albums"), **a difficulty**, and possibly guidance. You design one daily puzzle at that difficulty, build it into the repo, prove it with the audit, and present it for review. The user has the final say on difficulty: they pick it, see whether the puzzle hits it, and can ask for it easier or harder.

## How the game uses a puzzle

- **Prompt**: one open question ("Name a TV show"). The player types one answer before seeing any filter.
- **Five filters**: revealed one at a time. Each tests one fact about the answer and **splits the answers in two**. Before each, the player sees **both halves** (the filter's `sides`, e.g. "Ran 3 seasons or fewer" or "Ran more than 3 seasons"), but not which half stays in the pan. They **keep** their answer or **re-pan** with one that fits every filter so far, for the same pay.
- **Rescue**: after a miss the player can name an answer from the half that stayed in (one that fits every filter so far) for half pay, or leave with their gold. A rescue that doesn't fit ends the pan.
- **Claim Jumper**: after filter 5 the player challenges him (keeping or re-panning their claim for free) or walks away with their gold. He takes the **most-picked answer that fits all five**. Everyone else who challenges with an answer that fits all five strikes gold.
- Filters pay 100, 200, 300, 400 and 500. Dodging the Claim Jumper pays +1,000; getting jumped costs half your gold.
- **Pay clock**: every answer (first, keep or re-pan, rescue) pays in full within 20 seconds, half after that. It never ends the pan, and the Claim Jumper has no clock. So a fair puzzle is one a knowledgeable player can reason through in under 20 seconds per step: the sides must be quick to read and the deciding facts recallable, not researchable.

So a puzzle is: a pool of tagged answers, a difficulty, five tag tests, two sides per filter, and a mock pick distribution (how often players type each answer).

## Scope: focused prompts, small lists

**Every pan asks about a focused category anyone can name a few of without thinking**, not a whole domain: "Name an animated film", "Name a car manufacturer", "Name a rapper", "Name a pastry", "Name a dog breed", "Name an NBA team", "Name a chemical element". Not "Name a film" (40,000 answers) and not "Name a Bauhaus architect" (nobody can start). Each day's list is **built from scratch for that day's theme** with `npm run pool:new` (below), sized by the difficulty:

| Difficulty | Answers | Why |
|---|---|---|
| easy | ~500–1,500 (aim 800) | only well-known members; everything a casual player types is in |
| medium | ~800–2,500 (aim 1,500) | |
| hard | ~1,500–4,000 (aim 2,500) | room for fan-level answers |
| expert | ~2,500–5,000 (aim 3,500) | deep cuts that fans still recognise |

Under ~300 is too narrow (rescues and gold answers need room); over 5,000 is too broad: narrow the theme.

Why small lists win on every count:
- **Accuracy:** a few hundred answers carry almost every pick. Read them all (`npm run pool:check <id> -- --list 300`) and fix every wrong fact by hand. On a 20,000-answer list, errors hide in answers you'll never read.
- **Completeness:** a narrow category can be listed in full, so "not in today's pool" never happens, and the missing famous answers are easy to spot.
- **Speed:** `pool:new` finds the category, sizes it and picks its facts in about a minute (seconds on a re-run), and the build takes a minute or two. No 10-minute crawls, no hand-written query code.
- **Better play:** a focused theme makes the facts more knowable ("Pixar or DreamWorks?" is easy among animated films), balanced splits come from the answers players actually type rather than a long tail of obscure ones, and each day feels distinct.

Existing lists (`film`, `song`, `tv`, …) can still be reused for a pan, but a new theme gets its own list from `pool:new`, never a slice of a bigger one.

## Difficulty: the user's dial

Every puzzle has a `difficulty` (`easy`, `medium`, `hard` or `expert`). Players see it on the title card, and the audit checks the puzzle against that level's targets (`DIFFICULTY` in `src/engine/audit.ts`; `npm run puzzle:try` prints the verdict).

**Settle the difficulty first.** If the user named one, use it. If not, ask them (one question, the four levels with one line each). Until the user says otherwise, **new games start easy**: a player's first few pans should feel generous, so they learn the game before it bites. After that, mix levels and avoid more than two hard or expert pans in a row (`npm run puzzle:list` shows recent ones).

Every filter is a **coin flip to the eye** at every level (rule 4): its two sides split the panners still in between 35/65 and 65/35. So difficulty doesn't come from lopsided cuts. It comes from **how well known the deciding facts are**: on easy anyone knows which side Titanic is on; on expert only fans do.

| | Easy | Medium | Hard | Expert |
|---|---|---|---|---|
| Strike gold (first pick) | 4–12% | 1.5–6% | 0.5–3% | 0.15–1.2% |
| Filter 1 keeps | 50%+ | 40%+ | 35%+ | 35%+ |
| Reach the Claim Jumper | ≤ 20% | ≤ 12% | ≤ 7% | ≤ 4% |
| Each filter splits | 35–65% | 35–65% | 35–65% | 35–65% |
| Well-known gold answers | 6+ | 4+ | 3+ | 2+ |
| Gold may include top-of-mind answers | yes | no | no | no |

The levers, from easy to expert:

| Lever | Easy | Medium | Hard | Expert |
|---|---|---|---|---|
| **Facts tested** | everyday knowledge anyone has: format, rough era, home continent, famous company, one-word title | what a casual fan knows: the decade, the studio or network, whether it won a major award | what a real fan knows: exact year ranges, season counts, birthplaces | specialist facts: runtimes, elevations, minor awards, co-production countries |
| **Cutoffs** | round and far from famous answers (no top-50 answer within a few years or units of a cutoff) | round, a little closer | anywhere fair (rule 5 still applies) | sharp, but never on a contested value |
| **Knowing the side** | obvious for famous answers once you read it | a moment's thought for famous answers | needs real recall | needs deep recall |
| **The ending** | a broad group full of famous answers; the trap is just the single most obvious one | well-known answers that aren't the first ones people think of | second-thought answers (rule 8) | deep cuts that fans still recognise |

Rules 6 to 9 below are written for medium and harder. On easy, relax them: gold answers can be famous.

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
- **E2. Rotate themes.** Don't use the same answer list more than two days running unless the user asks. Tie in to the calendar when it fits: holidays, anniversaries, big releases, the season ("Christmas song / Any-season song" in December).
- **E3. Plan the surprise.** Name the surprising fact on the design card. It must still be fair: true, checkable and recallable (rule 5), not trivia nobody could know.
- **E4. Keep a weekly rhythm.** Mix difficulty across the week so the game is never a slog: e.g. easy, medium, easy, hard, medium, easy, then medium or expert. A new game's first week stays mostly easy.
- **E5. Reward replays.** Archive pans can be replayed, so endings need several gold answers. A player who knows the vein should still have to think about which answer survives every filter.
- **E6. Keep it short.** Players read under a pay clock. Labels are one or two words, sides six words or fewer ("By a band or group", "Made in Japan"), receipts one short sentence. Fine print ("duos count", "a part in brackets doesn't count") goes in the receipt, which players see when it matters, not on the side. Cut every word that doesn't change a decision.

## The formula

**Fair**, because a player who knows the domain can always reason their way through:
1. **Every filter is an objective, checkable fact.** It must be single-attribute and stable over time. Never use a judgement ("acclaimed", "a comedy" unless the classification is canonical) or something that changes (still airing, current members, active player) unless pinned to a date in the text.
2. **The list is complete for its focused prompt, and checked.** Every answer to the prompt that a player could reasonably type must be accepted, with its common aliases, so "not in today's pool" never happens. Keep the prompt focused so the list stays small enough to check in full (see "Scope"): read the most familiar 300 answers and confirm the famous ones are all there, with the right facts.
3. **A rescue is always possible.** At least 3 answers survive every filter, and several well-known answers strike gold at the end, not one secret answer.
4. **Coin-flip sides: no side is the safe bet.** Players see both sides before every filter and must guess which stays in. If statistics alone answer that, the filter is dead: "Lives in North America / Doesn't live in North America" is a giveaway, because the catch-all side obviously holds more answers. So every filter classifies the answers into **two named, comparable halves**:
    - **Name both sides.** Each side says what it *is*: "Born in North America" / "Born in Europe", "A gas" / "A solid or liquid", "Animated" / "Live action", "Solo artist" / "Band or group", "Before 2000" / "2000 or later". Never "not X", "non-", "other", "elsewhere", "doesn't", "no …" (the audit flags these words). If the answers still in fall into more than two groups, either zoom in first so only two remain (an earlier filter removes Asia and Africa, then it's Americas vs Europe), or fold the small remainder into a named side ("Born in Europe or Africa"). Keep the two sides about the same length: a much longer side reads as the catch-all.
    - **Split evenly.** Of the panners still in, the side that stays in holds **35–65%** (by picks). Both sides hold famous answers. `npm run puzzle:splits` finds these splits in the data in under a second.
    - **Mix which side stays.** Across the five filters, the bigger half stays in at some and the smaller half at others (at least once each, ideally 2–3 each), so "always pick the bigger side" or "always pick the side with the famous answers" never works.
    - **Look natural, not engineered.** Each split is a way a person would naturally sort these answers (era, origin, format, size, an award), with round cutoffs. A split that only exists to carve out the ending ("Name doesn't end in -ium", "Has yellow on it") looks rigged; at most one name-form filter per pan, and only a natural one (one word / several words).
    - **Cover every answer.** Together the sides cover every answer, including ones with no data ("Died in 1950 or later, or still alive").

    `npm run puzzle:try` prints each filter's split (e.g. "52% / 48% → balanced · smaller side stays"), whether the pattern is mixed, and any "not X" wording.
5. **No boundary sits on a contested value.** If any answer's tag is debatable at the cutoff, verify it, move the cutoff, or remove the answer.

**Challenging**, because it pushes players from the obvious to the second-thought:
6. **Famous answers on both sides.** Each filter splits the panners about evenly (rule 4), so pressure comes from *which* famous answers land on the losing side, not from a lopsided cut. How many reach the Claim Jumper and how many strike gold come from the difficulty table above.
7. **Every filter has a decoy**: it knocks out at least one answer many players would pick. A filter that cuts only obscure answers adds no tension. Since both sides hold famous answers, this comes naturally with balanced splits.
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

Every example is written as its two named sides (rule 4):

| Kind | Tests | Example sides |
|---|---|---|
| Trait (category) | what it is or does | Animated / Live action · Herding dog / Hunting dog · A gas / A solid or liquid · Solo artist / Band or group |
| Measure (number) | a count or measure | 3 seasons or fewer / 4 seasons or more · Under 4 minutes / 4 minutes or longer · Under 50 cm / 50 cm or taller |
| Achievement | awards, charts, records | Won an Oscar / Nominated only · Reached number one / Peaked at 2–10 (zoom in to charting songs first) |
| Relation | a link to another thing | Based on a book / Original story · Debut single / Later single · Named after a person / Named after a place |
| Name form | the name itself | One word / Two words or more (at most one per pan, and only a natural one) |
| Time | when it happened | Before 2005 / 2005 or later (at most two time/place filters per pan) |
| Place | where it's from | Made in North America / Made in Europe · Born in the Americas / Born in Europe or Africa |

A boolean fact ("won a Grammy") only works as a coin flip when the answers still in are about half and half on it: often true only after earlier filters zoom in, so check with `puzzle:splits` on the draft so far. Measures and achievements make the best middle cuts. Traits make good openers. Time and place are the fallback, never the backbone.

Domain-by-domain attribute ideas and pitfalls are in [reference/filter-palettes.md](reference/filter-palettes.md). Read the section for the user's theme.

## Guidance the user can give (all optional)

- **Prompt wording and scope**, e.g. "Name a musical" (does an opera count? a film musical?).
- **The ending**: a group of gold answers or a property they share ("short-lived cult shows").
- **Filters to use or avoid**, or filter kinds ("no name-form filters today").
- **Difficulty**: easy, medium, hard or expert (see the table above). Ask if it isn't given.
- **Era or region focus.**

Follow guidance over defaults. If a guided choice breaks a fairness rule, say so and propose the closest fair alternative. Don't silently comply or ignore it.

## Procedure

**Fast path (minutes, not tens of minutes).** The tools do the slow parts; don't redo them by hand:

| Step | Tool | Time |
|---|---|---|
| Is there a list already? | `ls src/content/pools` · `npm run puzzle:list` | instant |
| **New list for the theme** | `npm run pool:new <id> "<theme>" -- --difficulty <level> --dry`: finds the Wikidata category, sizes it for the difficulty, shows the branches feeding it, flags people famous for something else, and picks the facts. Re-run with `--drop Q…` to cut off-theme branches, then without `--dry` (add `--build` to build and check in one go) | ~1 min (seconds cached) |
| Build an edited config | `npm run pool:build <id>` | 1–2 min (seconds cached) |
| Check the list's data | `npm run pool:check <id> -- --list 300`: gaps among famous answers, impossible values, outliers, ambiguous aliases, and every answer players will type, with its facts. Read the whole list; fix what's wrong in the overrides | 1 s + a read |
| Find a new fact | `npm run pool:facts <id>` | ~1 min |
| Design the five filters | `npm run puzzle:search <id> <difficulty>` searches thousands of sequences and prints complete designs that meet every balance, difficulty and freshness rule (`-- --trap X`, `--gold "A,B"`, `--avoid tag`, `--replace <id>` when redoing a pan). Pick one whose deciding facts players can know, then write the wording | < 1 s |
| Fine-tune a step | `npm run puzzle:splits <id>`, or `npm run puzzle:splits drafts/<slug>.json` after the filters so far | < 1 s |
| No design found? | The list lacks facts that split evenly. Add one (`pool:facts`, the fact library) and check it with `pool:check`. A fact Wikidata covers badly (awards, occupations) needs hand fixes for the best-known answers in the overrides | minutes |
| Check the draft | `npm run puzzle:try drafts/<slug>.json`: balance, difficulty, freshness, and the **verify list** | < 1 s |
| Verify facts online | only the names on the verify list (trap, top gold, top decoys, famous answers on a cutoff) | a few searches |

A list that fits today's theme can be reused with new filters; a new theme gets a new list from `pool:new`. Fix data problems in the overrides file as `pool:check` finds them, never by hand-editing the built JSON.

0. **Settle the difficulty** (see "Difficulty: the user's dial"). Everything after this aims at it.
1. **Frame a focused prompt and its counting rules.** Narrow the user's theme to a category anyone can name a few of, sized for the difficulty (see "Scope"): "films" becomes "animated films" or "horror films"; "cars" becomes "car manufacturers"; "food" becomes "pastries" or "cheeses". If the user names a broad theme, pick the focused slice that makes the best pan and say so. Then write down what counts as an answer and how edge cases are decided, e.g. "animated film = a feature-length animated film from any studio or country; shorts and TV specials don't count; released by 2026". These rules go in the list's header and decide every tag.
2. **Get the data first.** Reuse the pool in `src/content/pools/` or build it (steps 6–7). Then map the answer space in three tiers, using the pool's familiarity order:
   - **Top of mind**: the ~30 answers most players type first.
   - **Mid tier**: known to anyone interested in the domain.
   - **Deep tier**: well known to fans.
   Gold answers come from the mid and deep tiers. Decoys come from the top.
3. **Choose the ending, sized for the difficulty.** Pick a crisp, factual intersection of properties shared by enough well-known answers for the level (8+ on easy, 2+ on expert), plus the trap: the most obvious answer that also fits. Obscure answers that also fit are fine: anyone who knows them deserves gold. On medium and harder, check gold answers against rule 8; on easy, a broad ending full of famous answers is the point.
3b. **Check what's been done.** Run `npm run puzzle:fresh` and read the last few puzzles on this answer list: which facts, cutoffs, openers, endings and traps they used. Pick an ending and facts they didn't (rule 10). For a signature fact, run `npm run pool:facts <pool>` (about a minute) and skim [reference/fact-library.md](reference/fact-library.md) for the domain.
4. **Build the filters from coin-flip splits.** Run `npm run puzzle:splits <pool>`: it lists every split in the data that divides the panners 35–65%, with the famous answers on each side, what "the rest" is made of (so both sides can be named), famous answers sitting on a cutoff, and facts used recently on this list. Pick filter 1 from it, write it into the draft, then run `npm run puzzle:splits drafts/<slug>.json` for filter 2, and so on. Steer toward the ending: at each step choose the split whose staying side holds your gold answers, and let the side that stays alternate between the bigger and the smaller half (rule 4). If no balanced split leads where you want, zoom in with a different filter first, or add a fact (`npm run pool:facts`). Write down each filter's decoys.
5. **Order forward and write the copy.** For each filter, write:
   - `label`: one or two words.
   - `sides`: `{ "pass": "3 seasons or fewer", "fail": "4 seasons or more" }`. `pass` is the half that stays in. Both name what they are (rule 4), about the same length. The game shows the two in an order mixed per puzzle, so each can be written naturally.
   - `text`: the rule as a phrase for the history, written as "…ran 3 seasons or fewer".
   - `receipt`: why an answer missed, e.g. "{answer} ran longer than 3 seasons". Receipts can use `{answer}` and any tag name.
   - If a missing value legitimately means "doesn't fit" (living people have no death year, ongoing shows no end year), add `"ifMissing": "fails"` so the audit doesn't flag it, and a `missingReceipt` such as "{answer} is still alive."
6. **Get a small, complete, checked list.** Follow [reference/data-sources.md](reference/data-sources.md):
   - **Generate it: `npm run pool:new <id> "<theme>" -- --difficulty <level> --dry`.** Use the singular noun players would use ("pastry", "car manufacturer", "rapper", "animated film"). In about a minute it:
     1. searches Wikidata for the theme and tries the three ways Wikidata models a category: items that **are** one (Toyota is a car manufacturer), **kinds** of it (a croissant is a kind of pastry), and people with it as an **occupation** (rapper). It picks the candidate and mode that best fit the size band and prints the alternatives; force one with `--class Q… --mode instances|kinds|occupation`.
     2. sets the coverage floor (`minLinks`, Wikipedias covering an item) that lands the list in the difficulty's band (`--size N` to aim elsewhere).
     3. prints the 30 best-known members. If they aren't what players would type, it's the wrong category.
     4. **Integrity: branches.** For classes it lists every branch the members come through, with examples. Wikidata's class tree wanders (a "meat pastry" branch makes hot dogs and croque-monsieurs pastries; "cracker" isn't a pastry to most people), so read the branches and re-run with `--drop Q1,Q2` to cut the off-theme ones. An item stays if it also belongs through a good branch.
     5. **Integrity: people.** For occupations it flags well-known members famous mainly for something else (John Cena, Shaquille O'Neal as rappers). Damp each one players wouldn't type with `"popScale": 0.3` in the overrides.
     6. profiles the 300 best-known members and picks the facts: the branch as a `type`, a country, years, measures in proper units, small categories (genre, label, technique, MPA rating, ingredient) and yes/no facts. Yes/no facts come only from a vetted list where a missing value really means "no" (based on a book, has a sequel, defunct, member of a group, won an award), never "has a number of children"-style facts that only measure how complete Wikidata is. Awards are flagged as patchy: verify the famous answers. It also lists other well-covered facts to add by hand.
   - Then write it: the same command without `--dry` writes `scripts/pools/<id>.config.mjs`, a **declarative** config (a list of `facts`, compiled by `scripts/pools/declarative.mjs`: kinds `year`, `number`, `country`, `category`, `has`, `count`), and an empty `<id>.overrides.json`. Edit the facts list freely (add a property from the "also available" line, drop a dull fact), write the counting rules in `rules`, and build with `npm run pool:build <id>` (or pass `--build` to `pool:new` to build and run `pool:check` at once).
   - **Never ship it unread.** The generator picks the category and facts; correctness still comes from the full read in `pool:check` below.
   - **Curated is fine.** For categories Wikidata models badly (the bug list's folk names, a chart's songs), a hand-written table keyed by Wikidata ids is often faster and more accurate than a query.
   - **Aliases:** Wikidata's English aliases come in automatically. Add common abbreviations, nicknames and alternate or translated titles (*HIMYM*, *GoT*, *Les Mis*, *NYC*) through `<pool>.overrides.json`.
   - **Shared names** are disambiguated automatically: the most familiar keeps the bare name ("The Office"), the others get a year or country ("The Office (2001)").
   - **Check the data, all of it** with `npm run pool:check <pool> -- --list 300` right after building. It lists famous answers missing a fact, impossible values (future years, a 555,555,555 cm dog), outliers, duplicate names and ambiguous aliases, then every answer players will type with its facts. Read the list: are the famous members all there (the anime films a film query missed, say)? Is each fact right? On a focused list this is one read, and it's what makes the data accurate.
   - **Fill gaps and fix errors** through `<pool>.overrides.json`: `exclude` wrong members, fix `tags` on specific answers, `add` answers no source has. Then rebuild (seconds, from the cache) and run `pool:check` again.
7. **Tags come from the data**, mapped in the pool config. Only tags filters need, plus spares for future puzzles. `letters` and `words` are derived from the name automatically. Write the counting rules into the config's `rules`: they decide every tag.
8. **Verify the deciding facts online**, and only those. `npm run puzzle:try` ends with a **verify list**: the trap, the best-known gold answers, each filter's top decoy, and famous answers sitting on a numeric cutoff. Check those with a web search (several in one turn), not the whole list. Wikidata is good but not perfect, especially for counts such as seasons and awards. Fix errors in the overrides file and rebuild. List anything still uncertain for the user.
9. **Picks come from familiarity.** Leave `picks` out of the puzzle file: the engine derives them from each answer's `pop`, which comes from QRank (a year of Wikipedia pageviews over all languages, looked up in a downloaded table, like Krillion's "familiarity database") raised to `popPower` (default 3). So picks are proportional to views, and a handful of famous answers take most picks, as in real play. Tune `popPower` if the numbers look off (higher = more concentrated). List `picks` explicitly only to override, e.g. for a famous answer players don't associate with the prompt. The trap must be clearly the most picked of the answers fitting all five. Gold answers must not be among the most picked overall.
10. **Write the draft and queue it.** Write `drafts/<slug>.json` (prompt, poolId, difficulty, vein, filters; see the template below) and preview it with `npm run puzzle:try drafts/<slug>.json`. That takes about a second and prints each filter's split, the decoys, trap, gold answers, whether the puzzle hits its difficulty ("on target", "TOO EASY", "TOO HARD"), the verify list and freshness. Iterate there until it's on target, **every split is balanced and the pattern is mixed** ("Balance: … → coin flips"), and it's **fresh** (at least 3 of 5 fresh filters, no repeats, no shape notes). When it's right, `npm run puzzle:add drafts/<slug>.json` puts it in the queue on the next free day after the last scheduled puzzle (a puzzle made today unlocks tomorrow at the earliest). Several drafts queue one per day, in order; `-- --date YYYY-MM-DD` picks a specific future day, or today when today has no puzzle yet. The puzzle lands in `src/content/puzzles/YYYY-MM-DD.json`; numbers follow the dates. The user can also schedule drafts themselves by dragging them onto the calendar in the admin page (`npm run admin`). When this skill runs from the admin page (New pan, or Revise on a draft or pan), the prompt says so. For a new pan, stop at the checked draft in `drafts/`. For a revision, edit that file in place and keep its `id`. Either way, don't queue, move, commit or push. If the user asks, add a content test pinning the trap, a few gold answers and key decoys.
11. **Audit, then publish.** Run `npm run check-puzzles`, the full fairness audit over every puzzle (funnel, decoys, panners still in, trap, gold answers):
    - **Problems** (unfair) must be fixed.
    - **Warnings** (off the curve for the puzzle's difficulty) should be fixed by retuning cutoffs, the pool or the picks. Justify any you leave.

    Then run `npm test`, `npm run lint` and `npm run build`. Commit and push when the user says so: the site deploys, and each queued puzzle unlocks on its day with no further work.
12. **Present the design card.** Show:
    - the prompt, its counting rules and **the difficulty, with the verdict** (e.g. "Easy · 24% strike gold, on target");
    - **the vein** and **the surprise** (rules E1 and E3), and where it sits in the week's rhythm (E4);
    - a table of the five filters with their two sides (marking the one that stays in), the split (e.g. 48/52, smaller side stays), decoys knocked out and % of panners still in;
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
    { "label": "Format", "sides": { "pass": "Live action", "fail": "Animated" }, "text": "…is live action", "test": { "tag": "animated", "op": "==", "value": false }, "receipt": "{answer} is animated." },
    { "label": "Origin", "sides": { "pass": "Made in North America", "fail": "Made in Europe" }, "text": "…was made in North America", "test": { "tag": "continents", "op": "includes", "value": "north-america" }, "receipt": "{answer} was made outside North America." }
  ]
}
```

`difficulty` and `vein` are required: `difficulty` is `easy`, `medium`, `hard` or `expert`; `vein` names the ending (rule E1). Optional puzzle fields: `popPower` (steepness of picks from familiarity, default 3), and `picks` (explicit answer id → share, overriding familiarity).

---
name: panful-puzzle
description: Design PANFUL rounds and their answer lists. A round is an everyday prompt in the style of Wonderhop or Krillion ("Name a fruit", "Name a sport") with five hidden sieves that narrow it down to a handful of answers; a day is five rounds (easy, easy, medium, medium, hard) from five areas. Writes the hand-made answer list (a table that's quick to check), finds five sieves that leave 3–10 answers, verifies the deciding facts, queues the round and checks it with the audit. Use when the user gives a theme for a new round or day, asks for a new answer list, or asks to design, redesign, tune, or make a round easier or harder.
argument-hint: "<theme or prompt> [easy|medium|hard] [guidance: the vein, sieves to use or avoid]"
---

# Designing PANFUL rounds

The user gives a theme (or asks for a day), maybe **a difficulty** and maybe guidance. You write or reuse a small answer list, design the round at that difficulty, prove it with the audit and present it. The user has the final say.

## How the game uses a round

- **A day is five rounds** from five different areas (`area`: food, home, nature, world, sport, music, screen, games, culture), ordered **easy, easy, medium, medium, hard** (never getting easier). Each round is one file, `src/content/puzzles/YYYY-MM-DD-N.json`.
- **Prompt:** an everyday "Name a …" anyone answers in a second, like Wonderhop or Krillion. But instead of the rarest answer winning, the answer must **pass five set sieves**.
- **Five hidden sieves** stacked top to bottom, each one fact (`rule` + `test`). An answer washes down until a sieve catches it. Every sieve it reaches is rinsed and shows its rule with ✓ or ✗; sieves below stay muddy.
- **Six pans,** no answer twice. Each pan teaches the player more rules, so later pans are deductions: "a fruit that isn't citrus, with one big stone, from the tropics…"
- **The vein:** an answer passing all five strikes gold and ends the round. **450** on pan 1 or 2, then 400, 350, 300, 250. No strike in six pans pays 50 per sieve the best pan passed. Striking all five rounds adds 250, for a maximum of **2,500 a day**. Any vein answer counts the same, popular or not.
- **About a minute a round,** five minutes a day. So rules must be read at a glance and the deciding facts known by anyone, not looked up.

## What makes a good round

1. **An everyday prompt with a closed list.** The answers can be written down in a table of 80–150 rows: fruits, sports, instruments, flowers, vegetables, pets, kitchen tools, board games, countries, planets and moons, breakfast foods, school subjects. Avoid open survey prompts ("something in a fridge") whose members can't be listed.
2. **A handful of final answers.** **3–10** answers pass all five sieves, **not one**. Finding any of them is the goal; the round isn't meant to be really hard.
3. **Facts anyone knows,** checkable and stable: colour, size, where it grows, what it's made of, how it's played, team or solo, ball or no ball. No judgements ("tasty", "popular").
4. **Rules say exactly what passes,** in **30 characters or fewer** (the audit enforces this): "Bigger than a golf ball", "Played on your own", "Not made of metal", "Native to the Americas". No fine print.
5. **Broad first, sharp last.** Sieve 1 lets most first answers through (50%+ on easy); later sieves get narrower; the last sieve is the one that reveals the vein.
6. **Five different questions** (a hard rule; `repeatedFacts` fails it). Never the same tag twice, never two tags from one `SAME_FACT` group, and at most one date, place and name-form sieve.
7. **Every sieve catches a famous answer** (a decoy): Apple at "one big stone", Football at "played on your own", Rose at "doesn't grow on a bush".
8. **No "not X" on a fact with blanks.** A blank means unknown, so "Not native to Asia" would pass every blank. Use positive tests there, with `"ifMissing": "fails"`.
9. **A crisp vein name,** eight words or fewer, obvious in hindsight: "Tropical fruits with one big stone", "Solo water sports".

## Difficulty

| | Easy | Medium | Hard |
|---|---|---|---|
| Answers in the vein | 4–10 | 3–8 | 3–6 |
| First answers already in the vein | 4–20% | 1.5–10% | 0.5–5% |
| Sieve 1 lets through | 50%+ | 40%+ | 35%+ |
| Well-known vein answers | 3+ | 2+ | 1+ |
| Facts tested | anyone: colour, size, team or solo | a little thought: orchestra, family, bulbs | a closer look: native continent, scent, climbing |

The targets live in `DIFFICULTY` in `src/engine/audit.ts`, mirrored in `scripts/puzzles/common.mjs`. A day mixes them as easy, easy, medium, medium, hard.

## Answer lists: hand-made, quick to collect

Every list is hand-made. An everyday prompt's answers fit in a table you can write and check in a few minutes: `scripts/pools/lists/<id>.txt`, built with `npm run pool:list <id>` into `src/content/pools/<id>.json`.

```
# title: Fruits
# rules: A fruit people eat, by its everyday name. Nuts and vegetables don't count.
# tag grows: what it grows on: tree, bush, vine, plant, cactus (a banana counts as a plant)
# tag tropical: grown mainly in the tropics
# tag colours: the colours its skin commonly comes in
name       | pop | aka         | grows | tropical | colours[]
Apple      | 98  | apples      | tree  | no       | red; green; yellow
Watermelon | 85  | water melon | vine  | no       | green
```

- **name** is what players type. **pop** (1–100) is how readily people say it: 100 is everyone's first answer. Players' picks follow pop³.
- **aka** holds other names, separated by `;`: plurals, spellings and regional names.
- **Tags:**
  - Each tag needs a `# tag` note that says exactly how it's decided. The notes are added to the list's rules.
  - `yes`/`no` become true/false; numbers become numbers; a header ending in `[]` makes a list.
  - A blank means unknown (it fails a positive test). Use blanks only where the honest answer is "several" or "it depends", and never on a well-known answer: the audit fails a round when a popular answer reaches a sieve it can never pass for lack of data. Give such answers an honest value instead (`worldwide` for animals found on every continent).
- **Aim for 12+ tags** of different kinds: categories with 3–6 values, yes/no traits, a number or size, a place, a date (`invented`, `debut`, `founded`). A list burns five facts per round, and a fact stays stale for the list's next 3 rounds, so a list with 8 tags runs dry after one round. Each tag should split the top answers somewhere between 20% and 80%.
- **Name tags so the freshness check knows their kind** (`kindOf` in `scripts/puzzles/freshness.mjs`): `from`, `native`, `americas` are places; `year`, `debut`, `founded`, `invented` are dates; `legs`, `players`, `population`, `size` are numbers; `named…`, `publisher`, `nintendo` are relations. Every round needs at least two kinds.
- **80+ answers**, including everything a player might type, with common aliases.
- **The build checks the list:** duplicates, alias clashes, blanks, missing tag notes, and how each tag splits the picks. Fix the table and rebuild (it takes about a second).
- **Reuse lists:** `ls scripts/pools/lists`. They are animal, boardgame, carbrand, country, drink, flower, fruit, instrument, kitchen, sport, superhero, vegetable, vgchar (video game characters) and villain (animated-film villains). A new prompt on an old list just needs a new combination of tags. To add a tag, add a column. When a search finds "too few facts that narrow it steadily", the list needs new columns, not more searching.
- **Check facts while writing:** verify anything you're not sure of with a quick search, several in one turn. Common traps:
  - What it's made of: timpani are copper.
  - Bulbs versus rhizomes: an iris is a rhizome, a dahlia is a tuber.
  - Where a plant is native.
  - Olympic status: Paris 2024 and Milan Cortina 2026.

## Procedure: a day in about 15 minutes, a round in about 3

1. **Plan the day:** five areas, five lists, difficulties in the order easy, easy, medium, medium, hard. Run `npm run puzzle:list` to see what's queued, and avoid the lists used yesterday.
   - **Ideas:** run `npm run refs:collect` to save today's Wonderhop and Krillion prompts into [reference/prompts.md](reference/prompts.md), and read the latest sections there. Their prompts ("an instrument you blow into", "a country with a king or queen", "a villain from an animated film") make good lists and good sieves.
2. **List:**
   - Reuse an existing list, or write a new table and run `npm run pool:list <id>`.
   - Read the splits it prints and fix blanks and wrong facts.
3. **Search:** run `npm run puzzle:search <id> <level>`.
   - Add `-- --min-kinds 1` when a list is mostly traits.
   - Add `--avoid tag` to skip a fact, and `--gold "A,B"` to force answers into the vein.
   - Take an on-target design whose rules read naturally and whose decoys are famous.
4. **Draft:** write `drafts/<slug>.json` (template below), then run `npm run puzzle:try drafts/<slug>.json` and fix what it flags.
5. **Verify** the vein answers and decoys online if you're not sure of them, several searches in one turn. Fix the table and rebuild.
6. **Queue:**
   - Run `npm run puzzle:add drafts/<slug>.json -- --date YYYY-MM-DD`; it takes the next free round of that day.
   - Queue a day's rounds in order and try each draft after queuing the one before. The freshness windows count rounds, not days (repeats and shapes look at the last 7 rounds), so a draft is only judged correctly once the rounds before it are queued.
   - **From the admin page:** for a new round, stop at the checked draft; for a revision, edit the file in place and keep its `id`. Never queue, move, commit or push from there.
7. **Check** from PowerShell (vitest fails in Git Bash): `npm run check-puzzles`, `npm test`, `npm run lint`, `npm run build`.
   - Add pins for the new round to `PINS` in `src/content/content.test.ts`: some vein answers, and the sieve that catches each key decoy.
   - Commit and push only when the user says so.
8. **Design card,** one per round:
   - prompt, area and difficulty, with the verdict;
   - the vein and its answers;
   - the five rules, each with its decoys and the share still in;
   - knobs to make it easier or harder.

**Don'ts:**
- Don't build new tooling mid-round.
- Don't iterate for long: if two searches find nothing on target, add a tag to the list, or offer the closest design.
- Never write regexes or escapes through shell heredocs. Use Edit.

## Draft template

```json
{
  "area": "food", "prompt": "Name a fruit", "poolId": "fruit", "difficulty": "easy", "vein": "Tropical fruits with one big stone",
  "filters": [
    { "rule": "Doesn't grow on a vine", "test": { "tag": "grows", "op": "!=", "value": "vine" } },
    { "rule": "Bigger than a golf ball", "test": { "tag": "size", "op": "!=", "value": "small" } },
    { "rule": "Not a citrus fruit", "test": { "tag": "citrus", "op": "==", "value": false } },
    { "rule": "One big seed or stone", "test": { "tag": "stone", "op": "==", "value": true } },
    { "rule": "Grown in the tropics", "test": { "tag": "tropical", "op": "==", "value": true } }
  ]
}
```

- Ops: `==` `!=` `<` `<=` `>` `>=`, plus `includes` and `excludes` for list tags. An answer with no value never fits.
- `"ifMissing": "fails"` makes a blank fail on purpose.
- Optional fields: `popPower` and `picks` (answer id → share).

## References

More sieve ideas per theme: [reference/filter-palettes.md](reference/filter-palettes.md).
Krillion's past prompts (Oct 28 – Nov 29, 2026), for more round ideas: [reference/krillion-archive.md](reference/krillion-archive.md).

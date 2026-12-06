# Sieve palettes for the hand-made lists

What each list in `scripts/pools/lists/` can test, ideas for new columns, and the pitfalls found so far. A list burns five facts per round, and a fact stays stale for its next 3 rounds, so keep adding columns: a list with 12+ tags can be used every few days.

Pick sieves of different kinds (at least two per round): traits make good openers, numbers and dates good middle sieves, surprising facts good last sieves. A rule names what passes in 30 characters or fewer ("Served cold", "Fewer than four legs", "Has raced in Formula One"). Check with `npm run puzzle:try`.

Name-form tags (`words`, `letters`) work everywhere but make dull sieves; searches pass `--avoid words,letters`.

---

## The lists

| List | Prompt | Tags |
|---|---|---|
| animal | Name an animal | class · diet · flies · water · stripes · spots · spikes · shell · big · pet · farm · native (worldwide for animals on several continents) · legs |
| boardgame | Name a board game | dice · cards · board · words · teams · twoPlayer · ancient · capture · money · from |
| carbrand | Name a car brand | country · luxury · electric · animal (logo) · founded · active · vw · namedPerson · f1 |
| country | Name a country | continents[] · population · areaKm2 · drivesLeft · landlocked · island · eu · nato · commonwealth · englishOfficial · g20 · monarchy · capitalLargest · summerOlympics · flag[] (colours) · currency |
| drink | Name a drink | base · hot · milk · fizzy · caffeine · brand · from · colour · bottle |
| flower | Name a flower | colours[] · bulb · woody · person · daisy · scent · climber · native |
| fruit | Name a fruit | colours[] · grows · tropical · citrus · stone · size · peel · dried |
| instrument | Name a musical instrument | family · brass · bow · electric · orchestra · march · metal · tune · blow · plucked · invented · from |
| kitchen | Name something in a kitchen | electric · blade · metal · baking · heats · hand · drawer · kind · invented |
| sport | Name a sport | ball · team · players · water · winter · olympic · hitWith · from · combat · target · net · horse · judged |
| superhero | Name a superhero | publisher · female · flies · powers · mask · cape · team · human · debut |
| vegetable | Name a vegetable | part · colours[] · raw · underground · pod · cabbage · onion · spicy · americas |
| vgchar | Name a video game character | female · human · nintendo · hero · weapon · fighting · speaks · debut · smash |
| villain | Name a villain from an animated film | studio · kind · female · magic · sings · royal · year · dies · sidekick |

**Running low** (add columns before the next round): flower, fruit, drink, vegetable and animal.

## Column ideas

- **Fruit:** berry in its name · grows in Europe · sold canned · used in jam.
- **Drink:** served with ice · sweetened · from Asia · has a famous mascot.
- **Vegetable:** sold frozen · eaten in salads · grows on a vine · purple variety exists.
- **Animal:** nocturnal · lays eggs · lives in groups · has a tail · black and white.
- **Flower:** edible · a national flower · blooms in spring · grows wild by roads.
- **Country:** hosted the World Cup · has a desert · name ends in -ia/-stan · flag has a star · borders the sea on two sides.
- **Superhero:** has a film of their own · secret identity known to the public · uses a shield, hammer or bow.
- **Board game:** made before 1950 · has a timer · played with tiles · plays in under 30 minutes.
- **New lists from the reference prompts** ([prompts.md](prompts.md)): coffee or tea drinks, currencies, ice cream brands, things that fasten, bags and luggage, cats, sources of protein, teams of heroes.

## Pitfalls

- **Blanks on popular answers fail the audit.** If Monkey has no `native`, it can never pass "Lives in the ocean", even though the honest answer is plain. Give a value (`worldwide`) instead of a blank wherever a well-known answer could reach the sieve.
- **Positive tests and blanks:** a blank fails every test. Leave blanks only for genuinely disputed cases (whether Samus "talks", whether a villain truly dies) and keep those answers away from that sieve.
- **Cutoffs on moving numbers:** populations change and lists go stale (Iraq, Sudan and Ukraine had old figures). Check every answer within about 10% of a population or area cutoff, and prefer round cutoffs far from famous answers.
- **Transcontinental and disputed places:** Georgia, Turkey, Russia and Egypt span continents; Israel and the Caucasus count as Asia. Say so in the tag note.
- **What things are made of** surprises people: timpani are copper; a saxophone is brass but a woodwind; blenders are mostly plastic.
- **Botanical versus everyday names:** a banana "tree" is a plant; tomatoes and olives are fruit; radish, horseradish and wasabi are in the cabbage family. Write the everyday reading into the tag note.
- **Two tags, one question:** `SAME_FACT` in `scripts/puzzles/freshness.mjs` groups tags that ask the same thing (family / brass / blow; eu / currency; continents / native / from). Add a group whenever a list gains overlapping tags.
- **Vein overlap:** a new vein should share under 30% of the answers of any earlier vein on the same list, measured against the smaller vein. One shared answer with a 3-answer vein is already 33%.

# Filter palettes by domain

For each domain this file gives:
- example prompts;
- the **counting rules** to settle before tagging;
- objective attributes, by kind of filter;
- **pitfalls**: facts that look objective but aren't, or that change over time.

Name-form filters (`letters`, `words`, first letter, contains a number or a person's name) work in every domain and are not repeated below.

Pick filters of different kinds. Category and place filters make good openers; time and number filters make good middle cuts; relations make good final cuts.

These are **facts**, not sides. When you turn one into a filter, write both sides as named, comparable halves that split the panners still in about evenly (SKILL.md rule 4): "Metal / Gas or non-metal solid" becomes "A metal" / "A gas or brittle solid", and "non-English language" becomes "In English" / "In Spanish" (after zooming in to those two). Check with `npm run puzzle:splits`.

---

## TV
- **Prompts:** Name a TV show · a sitcom · a TV detective · a reality show.
- **Counting rules:**
  - Series vs miniseries vs TV film.
  - Do revivals and reboots extend the original?
  - Are spin-offs separate shows?
  - Which country counts for co-productions?
- **Category:** animated / live action; scripted / unscripted; anthology; network vs streaming original; half-hour vs hour.
- **Place:** production country; set in a real city; set in the US / UK / space.
- **Time:** first year; last year (ended before X); decade it premiered.
- **Number:** seasons; episodes (100+); Emmy wins; years on air.
- **Relation:** based on a book, comic or film; has a spin-off; created by a showrunner who also made X.
- **Pitfalls:**
  - "Still airing" changes over time; pin it with a date or avoid it.
  - Genre is subjective (comedy-drama).
  - Season counts differ between countries (split seasons, "parts").
  - Streaming "seasons" vs volumes.

## Cinema
- **Prompts:** Name a film · a Pixar film · a Best Picture winner · a horror film.
- **Counting rules:**
  - Original vs remake (same title).
  - Theatrical vs streaming release.
  - Release year by first release anywhere, or US release?
- **Category:** animated; sequel / original; black and white; silent; musical (canonical); rating (PG, R).
- **Place:** production country; non-English language; set in a real city.
- **Time:** release year or decade; runtime over 2 hours; won before or after 2000.
- **Number:** Oscar wins or nominations; box office over $1B (inflation not adjusted; say so); sequels count.
- **Relation:** based on a novel, a true story or a play; same director as X; stars an actor who also…
- **Pitfalls:**
  - Box office figures change with re-releases; use a cited figure and date.
  - "Based on a true story" is loose.
  - Rotten Tomatoes scores change.

## Music: artists and bands
- **Prompts:** Name a band · a solo artist · a rapper · a composer.
- **Counting rules:**
  - Solo vs group.
  - Stage name vs real name (aliases!).
  - Country of origin is where the act formed, not where members were born.
- **Category:** solo / group; genre only if canonical (classical vs pop is fine; indie vs alternative is not).
- **Place:** country or city of origin; sings mainly in English.
- **Time:** debut year; decade of first hit; disbanded before X (pin reunions).
- **Number:** members at formation; studio albums; Grammy wins; number-one singles in the US / UK charts (name the chart).
- **Relation:** has a member who went solo; covered by X; headlined Glastonbury.
- **Pitfalls:**
  - Member counts change; use at formation.
  - Charts differ by country.
  - "Active" status changes.

## Music: songs and albums
- **Prompts:** Name a Beatles song · a number-one single · a debut album.
- **Counting rules:** original vs cover; single vs album track; which version's release year.
- **Category:** single / album track; instrumental; duet or feature.
- **Time:** release year; decade.
- **Number:** chart peak (name the chart); length over 5 minutes; track number.
- **Relation:** title names a person or place; title is in the chorus; from a film soundtrack.
- **Pitfalls:** remasters and re-releases change the years; live versions.

## Theatre
- **Prompts:** Name a musical · a Shakespeare play · a play.
- **Counting rules:**
  - Play vs musical vs opera vs operetta (is *Les Mis* a musical? yes; *Carmen*? opera).
  - Revivals vs originals.
  - Broadway vs West End premiere.
- **Category:** musical / play; tragedy / comedy / history (canonical for Shakespeare); sung-through; jukebox musical.
- **Place:** premiered on Broadway or the West End; setting (Paris, Italy, the US).
- **Time:** year of premiere; still running (pin a date); century written.
- **Number:** Tony / Olivier wins; acts; performances in the original run (1,000+).
- **Relation:** adapted from a film or book; has a film adaptation; composer also wrote X.
- **Pitfalls:**
  - Long-running shows close and reopen.
  - Genre of Shakespeare's "problem plays".
  - Many works share titles with their sources.

## History: people
- **Prompts:** Name a Roman emperor · a US president · a famous scientist · a queen.
- **Counting rules:**
  - Which list counts (co-emperors, usurpers, regents)?
  - Name forms and regnal numbers (aliases: "Elizabeth I", "Queen Elizabeth").
- **Category:** ruler / not; military leader; woman; saint; dynasty.
- **Place:** born in X; ruled from X; buried in X.
- **Time:** century of birth; reigned before or after X; lived past 70.
- **Number:** years in office or reigning; age at death; number of spouses.
- **Relation:** assassinated; succeeded a parent; has a city named after them; appears on currency.
- **Pitfalls:**
  - Disputed dates (use the standard reference and say which).
  - "Born in" for places that changed countries; use the present-day country and say so.

## History: events, battles, empires
- **Prompts:** Name a battle · a war · an empire · a revolution.
- **Counting rules:** start and end dates (use the standard reference); which empire successor counts.
- **Category:** land / naval; civil war; empire / kingdom / republic.
- **Place:** continent; modern country; coastal capital.
- **Time:** century; lasted under a year; before or after 1500.
- **Number:** casualties (orders of magnitude only, contested); peak area; years it lasted.
- **Relation:** named after a place / person; part of a larger war; led to a treaty named after a city.
- **Pitfalls:** casualty figures and empire areas vary widely by source; prefer coarse cutoffs, far from contested values.

## Literature
- **Prompts:** Name a novel · a children's book · a poet · a Dickens novel.
- **Counting rules:** original language title vs translation (aliases); series book vs standalone; year of first publication.
- **Category:** novel / poetry / play; series / standalone; children's / adult (only if canonical).
- **Place:** author's country; set in a real city.
- **Time:** published before X; century.
- **Number:** pages (editions vary; avoid or use coarse cutoffs); books in the series; film adaptations.
- **Relation:** has a film adaptation; written under a pen name; author won the Nobel.
- **Pitfalls:** page counts; posthumous publication dates.

## Sport
- **Prompts:** Name a footballer · an NBA team · an Olympic sport · a tennis champion.
- **Counting rules:** current vs historical teams (relocations); players' nationality for dual nationals.
- **Category:** team / individual sport; position; men's / women's.
- **Place:** country; team city; continent of the club.
- **Time:** retired before X (pin a date); career started in decade X; founded before X.
- **Number:** championships / majors / Ballon d'Ors; career goals (pin a date); Olympic golds.
- **Relation:** played for club X; coached after playing; has a stadium named after them.
- **Pitfalls:**
  - Active careers change every week; freeze stats "as of" a date in the filter text.
  - Transfers.

## Geography
- **Prompts:** Name a country · a capital city · a river · a mountain · an island.
- **Counting rules:**
  - Which list of countries (UN members? include Kosovo, Taiwan?).
  - Transcontinental countries.
  - River length sources differ.
- **Category:** landlocked; island nation; monarchy; uses the euro.
- **Place:** continent; borders X; in the Northern Hemisphere.
- **Time:** independence after 1900; capital moved.
- **Number:** population (coarse, dated); area; number of neighbours; official languages.
- **Relation:** flag has a star or red; name contains another country; capital shares its name.
- **Pitfalls:** populations change (cite the year); borders count disputed territories.

## Science and inventions
- **Prompts:** Name a chemical element · a planet or moon · a scientist · an invention.
- **Counting rules:** the definitive list (IUPAC elements, IAU planets, Pluto?).
- **Category:** metal / non-metal; gas at room temperature; radioactive; moon vs planet.
- **Place:** discovered or invented in country X.
- **Time:** discovered before 1800; invented in the 20th century.
- **Number:** atomic number; moons; Nobel prizes.
- **Relation:** named after a person or place; symbol doesn't match its English name (Fe, Au).
- **Pitfalls:** disputed inventors (telephone, light bulb); prefer discovery or naming facts.

## Art
- **Prompts:** Name a painter · a famous painting · a sculptor · an art movement.
- **Counting rules:** attribution disputes; the artist's nationality across changing borders.
- **Category:** painting / sculpture; movement (canonical: Impressionism, Cubism).
- **Place:** artist's country; museum that holds the work.
- **Time:** century; painted before or after 1900.
- **Number:** artist's age at death; works sold over $100M.
- **Relation:** self-portrait; stolen at some point; artist cut off an ear (keep it factual!).
- **Pitfalls:** dates of undated works; movement labels for borderline artists.

## Video games
- **Prompts:** Name a video game · a Nintendo character · a game console.
- **Counting rules:** series vs single game; remakes vs originals; release platform.
- **Category:** genre (canonical: platformer, racing); multiplayer; open world; first-party.
- **Place:** developer's country.
- **Time:** release year; console generation.
- **Number:** sales (cited, dated); sequels; maximum players.
- **Relation:** has a film adaptation; mascot appears in Smash Bros.
- **Pitfalls:** sales figures update; remasters muddy years.

## Mythology and religion
- **Prompts:** Name a Greek god · a mythical creature · a Norse figure.
- **Counting rules:** which tradition (Greek vs Roman names as aliases or separate answers).
- **Category:** god / hero / monster; Olympian; mortal.
- **Place:** pantheon; associated city.
- **Number:** heads, eyes or legs (canonical depictions only); children (contested; avoid).
- **Relation:** has a planet or moon named after them; child of Zeus; appears in the *Odyssey*.
- **Pitfalls:** myths vary by source; stick to the standard handbook version.

## Food and drink
- **Prompts:** Name a cheese · a cocktail · a pasta shape · a fruit.
- **Counting rules:** botanical vs culinary categories (tomato); regional names (aliases).
- **Category:** fruit / vegetable (say which sense); alcoholic; protected origin (PDO).
- **Place:** country of origin.
- **Number:** ingredients in the classic recipe; calories (coarse).
- **Relation:** named after a person or place; main ingredient is X.
- **Pitfalls:** origin claims are disputed (pizza, croissant); recipes vary.

# Fact library: interesting facts beyond dates and places

Dates ("born after 1990") and places ("made in the US") are the easiest facts to fetch and the dullest to play. A pan uses at most two of them; the others come from traits, measures, achievements, relations and name facts. This file is the menu. Two more ways to find facts:

- **Discover them:** `npm run pool:facts <pool>` asks Wikidata which facts the pool's 300 best-known answers actually have, with coverage and example values. Every category has dozens nobody would think of.
- **Make them:** sections A–C below turn any data into new facts (thresholds, counts, ranks, name patterns, curated lists).

How to add a fact: add its property to the pool config (`props: { P2047: 'si' }`), map it to a tag in `map`, rebuild from the cache (seconds), check coverage on the top 500 in the build report, and fill famous gaps in the overrides file. Prefer facts that split famous answers both ways and that a fan could recall in under a minute.

Kinds: **trait** (what it is or does) · **measure** (a number) · **achievement** (awards, records, charts) · **relation** (a link to another thing) · **name** (the name itself) · time · place.

---

## A. Fact generators (work on any list)

| Generator | Turns … | … into a fact like | Kind |
|---|---|---|---|
| Threshold | any number | "Over 2 hours long", "Weighs more than a person (70 kg)" | measure |
| Human-scale comparison | any number | "Taller than a door (2 m)", "Older than the Eiffel Tower (1889)", "Longer than a football pitch" | measure |
| Count of linked items | any multi-valued property | "Has 3+ members", "Married more than once", "Won 2+ Oscars", "Appears in 5+ films" | measure |
| Presence | any property | "Has a sequel", "Has a twin", "Has a museum named after them" | relation |
| Rank within the list | any number | "Among the 10 tallest", "One of the 5 oldest" | achievement |
| Same as another fact | two properties | "Directed by its star", "Named after its founder", "Born and died in the same city" | relation |
| Odd / even, digit facts | numbers | "Debuted in an odd year", "Jersey number under 10" | measure |
| Ratio | two numbers | "Box office over 10× budget", "Population denser than London" | measure |
| Span | two dates | "Career over 40 years", "Lived past 90", "Ran longer than it was off air" | measure |
| Before / after a landmark | a date | "Before the internet (1991)", "Before colour TV", "After the moon landing" | time (counts as time) |

## B. Name facts (always objective; add a derived tag)

Starts with a vowel · starts with "The" · one word / 3+ words · 8+ letters · contains a number · contains a digit vs a written number · contains a colour · contains an animal · contains a place name · contains a person's name · named after a person · named after a place · alliterative (Mickey Mouse, Coca-Cola) · repeats a word ("Bye Bye Bye") · has a hyphen or punctuation · all capitals / an acronym (ABBA, NASA) · ends in a vowel · ends in "-a" / "-y" · palindrome-ish · same first and last letter · contains its own category word ("Pink Floyd" contains a colour; "Lake Placid" contains "lake") · named in a language other than English · title is a question · title is a single letter or number · contains "Love" / "Night" / "Girl" (songs) · name changed (Mumbai, Prince, Puff Daddy → Diddy).

## C. Curated facts (a hand list or a specialist source, for things Wikidata lacks)

Mascot or emoji exists · appears on a flag or coin · has a theme-park ride · was a Google Doodle · was banned somewhere · appears in a famous video game · featured in a Super Bowl halftime show · has a Lego set · has a Barbie / action figure · inspired a film · has a day named after it · is a national symbol · is on a stamp · featured on The Simpsons. Keep a source for each entry and prefer lists with clear inclusion rules.

---

## People (anyone famous)

- **achievement:** Won an Oscar / Grammy / Emmy / Tony / Nobel / Pulitzer / Olympic gold (P166, match the award class); EGOT or "two of the four" (P166 (count across Emmy, Grammy, Oscar, Tony)); Nominated but never won (P1411 nominated for minus P166); Knighted, damed or given a peerage (P166 / P511 honorific prefix); Has a star on the Hollywood Walk of Fame (P166); Time Person of the Year (P166); Holds a doctorate (P512 academic degree); Has a museum, street or asteroid named after them (reverse P138 named after); Appears on a banknote or stamp (curated / reverse P180 depicts)
- **name:** Uses a stage name or pen name (P742 pseudonym / P1477 birth name ≠ label); Known by one name (Madonna, Pelé) (label is one word)
- **relation:** Was in a group before going solo (P463 member of); Has a famous parent, child or sibling (P22 / P25 / P40 / P3373 / P1038); Married to another famous person (P26 spouse (with a sitelink count)); Has a twin (P1038 with "twin" qualifier, curated); Studied at Oxford / Harvard / a drama school (P69 educated at); Signed to a famous label (P264 record label); Played a superhero / a real person (reverse P161 cast member, curated)
- **measure:** Married more than once (P26 (count)); Height over / under a cutoff (P2048 height); Was a child star (famous before 18) (P2031 work period start − P569); Number of children (P1971 number of children); Social-media followers over a cutoff (P8687 (changes: pin a date))
- **trait:** Left-handed (P552 handedness); Plays an instrument (P1303 instrument); Voice type (soprano, baritone) (P412 voice type); Speaks a language natively other than English (P103 native language); Served in the military (P241 military branch); Religious order / vegetarian / activist (P611, P1576 lifestyle, P106 activist)

## Musicians and bands

- **measure:** Number of members (P527 has part (count) / P463 reverse); Albums released over a cutoff (reverse P175 on albums (count))
- **trait:** Has a lead singer who is a woman (P527 + P21); Genre: punk, metal, country, K-pop, reggae (P136 genre (broad, canonical))
- **relation:** Sibling band (Jonas Brothers, Oasis) (P3373 among members); Named after a song, book or film (P138 named after)
- **achievement:** Has had a number one (P2291 with P1352 = 1 on their songs); Played Live Aid / Woodstock / Glastonbury (P1344 participant in); Inducted into the Rock and Roll Hall of Fame (P166); Eurovision entrant / winner (P1344 participant in Eurovision)
- **time:** Still together vs split (P576 dissolved (pin "as of" date))

## Songs

- **achievement:** Reached number one (US / UK) (P2291 charted in, qualifier P1352 ranking); Won a Grammy (Song / Record of the Year) (P166); Has an official music video over 1B views (curated (pin a date)); Eurovision entry (P1344); Banned by the BBC / radio (curated)
- **measure:** Longer than 5 minutes / under 3 (P2047 duration); Key (major / minor) or tempo over 120 bpm (P826 tonality, P1725 beats per minute)
- **relation:** Written by the performer (P86 composer, P676 lyricist ∩ P175); A cover version (P144 based on / "cover" in P31); From a film soundtrack (P1433 published in, P361 part of); Has a featured artist (multiple P175 / "feat."); A debut single (P155 follows is empty for the artist); Sampled another song (P5150 / P144)
- **trait:** A duet (two P175 humans); In a non-English language / bilingual (P407 language); Instrumental (P31 instrumental); Christmas / summer / protest song (P136 genre, P921 main subject); Released as a double A-side (P31)
- **name:** Title mentions a person, a place, a colour, a number, love (derived)

## Albums

- **relation:** Debut album (P155 follows empty)
- **trait:** Live / compilation / soundtrack album (P7937 form of creative work); Double album (P31 / P2635 number of parts); Cover features the artist (curated)
- **achievement:** Won Album of the Year (P166); Certified diamond (P437 / curated)
- **measure:** More than 12 tracks (P658 tracklist (count))
- **name:** Self-titled (title = artist)

## Films

- **achievement:** Won Best Picture / any Oscar / 3+ Oscars (P166 (done: `oscars`)); Nominated for Best Picture (P1411); Box office over $1B (P2142); Shown at Cannes / won the Palme d'Or (P166, P1344)
- **relation:** Based on a book / comic / play / true story / video game (P144 based on (+ P31 of source)); A remake (P144 / P31 remake); Has a sequel / is a sequel (P156 / P155 (done: `sequel`)); Part of a franchise or cinematic universe (P179 / P8345); Directed by its star (P57 ∩ P161); Directed by a woman (P57 + P21); Score by John Williams / Hans Zimmer (P86 composer)
- **measure:** Runtime over 2 or 3 hours (P2047 (done: `minutes`)); Budget over $100M (P2130 cost); Number of cast members over a cutoff (P161 (count))
- **trait:** Rated R / PG-13 (P1657 MPA rating); Black and white / silent (P462 (done), P31 silent film); Animated with stop motion (P31 / P136); Musical (P136 musical film); Set in space / at sea / in the future / in New York (P840 narrative location, P921 main subject); Has a talking animal (curated)
- **name:** Title is a character's name ("Rocky", "Amélie") (derived from P674 characters)
- **place:** Filmed in New Zealand / in one location (P915 filming location)

## TV shows

- **achievement:** Won an Emmy for best series (P166); Theme song was a hit (curated)
- **measure:** Episodes over 100 / seasons over 5 (P1113 / P2437 (done: `seasons`, `episodes`))
- **relation:** A spin-off (P144 / P155); On a streaming service first (Netflix, HBO) (P449 original broadcaster); Revived after a break (P580/P582 gaps, curated); Based on a book or comic (P144)
- **trait:** Animated for adults (P136 adult animation); Sitcom / soap / reality / anthology (P136 / P31); Has a laugh track or live audience (curated); Set in a high school / hospital / office (P840, P921)
- **name:** Title has a number ("24", "30 Rock") (derived)

## Books, comics and authors

- **achievement:** Won the Pulitzer / Booker / Hugo / Newbery (P166); Banned or challenged (curated (ALA list))
- **relation:** Part of a series (P179); Adapted into a film (reverse P144); Debut novel (curated / P155); Superhero: Marvel or DC (P123 publisher, P1080 fictional universe)
- **name:** Written under a pen name (P50 author with P742)
- **trait:** Narrated in the first person (curated); Genre: fantasy, horror, romance, dystopia (P136); Originally written in another language (P407); Has a secret identity / superpower type (P1080 fictional, P2563 superhuman ability)
- **measure:** Over 500 pages (P1104 number of pages)

## Video games

- **trait:** Rated M / PEGI 18 (P852 ESRB, P908 PEGI); Has multiplayer / online (P404 game mode (done: `multiplayer`)); Open world / platformer / shooter / RPG / puzzle (P136 genre); On Steam / free to play (P750 distributed by, P2869 record or business model); Has a battle royale mode (P136)
- **relation:** Part of a series / a remake / a spin-off (P179 (done: `series`), P144); Made by an indie (solo) developer (P178 count = 1 + P31 of developer); Based on a film or book (P144); Has a female protagonist (P674 characters + P21); Engine: Unreal / Unity (P408 software engine)
- **achievement:** Sold over 10 / 50 million copies (P2664 units sold); Won Game of the Year (P166); Was banned in a country (curated)
- **measure:** Speedrun record under an hour (curated)

## Sport (athletes, teams, events)

- **achievement:** Won an Olympic gold / a World Cup / a Grand Slam / the Ballon d'Or (P166, P1344); Team has never been relegated / won the league (curated, P166)
- **relation:** Plays (or played) for a specific club (P54 member of sports team)
- **measure:** Played for 5+ clubs (P54 (count)); Height over 2 m (P2048); Shirt number (P1618); Stadium capacity over 50,000 (P115 home venue → P1083 capacity)
- **trait:** Position: goalkeeper, point guard, quarterback (P413 position played); Left-footed / left-handed (P552); Team colours include red (P6364 official colour)
- **time:** Team founded before 1900 (P571)
- **name:** Team named after an animal / a person (derived, P138); Nickname ("The Red Devils") (P1449)

## Animals (species)

- **trait:** Endangered / extinct in the wild / least concern (P141 IUCN status); Mammal, bird, reptile, fish, insect (P171 parent taxon (class)); Carnivore / herbivore / omnivore (P1034 main food source (patchy)); Venomous (curated (venomous animals list)); Nocturnal / lays eggs / lives in groups (curated); Lives in water / can fly / hibernates (curated); Domesticated (P31 domesticated animal)
- **measure:** Weight over 100 kg / under 1 kg (P2067 mass); Length over 2 m (P2043 length); Lifespan over 20 years (P2250 life expectancy); Gestation over 9 months (P3063 gestation period); Top speed over 50 km/h (P2052 speed); Number of legs (curated)
- **place:** Native to Australia / Africa / the Arctic (P9714 taxon range)
- **achievement:** National animal of a country (reverse P1584 / curated)
- **relation:** Has a sports team named after it (curated)
- **name:** Named after a person (P138)

## Breeds (dogs, cats, horses)

- **trait:** Breed group: herding, toy, hound, terrier, working, sporting (AKC / FCI group (curated from the standards)); Hypoallergenic / non-shedding (curated); Bred for hunting / herding / guarding / companionship (P366 use, curated); Coat: curly, wire, hairless (curated)
- **achievement:** Recognised by the AKC / FCI / TICA (P13890 (done: `akc`), P528 catalog code)
- **measure:** Weight over 40 kg (P2067 mass); Height over 60 cm (P2048 (done: `heightCm`)); Litter size over 6 (P7725 litter size); Lifespan over 12 years (P2250)
- **name:** Named after a place / a person (P138 named after (Dalmatian, Jack Russell))
- **relation:** Famous fictional dog of this breed (Scooby-Doo, Snoopy) (curated)

## Food and drink

- **trait:** Vegetarian / vegan / contains meat (P527 has part, curated); Sweet or savoury / served hot or cold (curated); Eaten with hands / chopsticks (curated)
- **achievement:** Has a protected origin (PDO / AOC) (P1441 / curated); A national dish (reverse P5658 / curated)
- **relation:** Main ingredient is rice / potato / cheese (P186 made from material, P527)
- **measure:** Calories over 300 per serving (P2045 / curated); Alcoholic / ABV over 40% (P2665 alcohol by volume); Spicy (Scoville over a cutoff) (P2658 Scoville grade)
- **name:** Named after a person or place (Margherita, Bolognese) (P138)

## Brands and companies

- **relation:** Founded by siblings / a woman / in a garage (P112 founded by, curated); Named after its founder (P138 ∩ P112); Owned by another company (P127 owned by, P749 parent organization); Has a mascot (P822 mascot)
- **measure:** Employees over 100,000 (P1128 employees); Revenue over a cutoff (P2139 total revenue)
- **trait:** Listed on the stock market (P414 stock exchange); Logo features an animal / is a single letter (curated); Industry: tech, fashion, food, cars (P452 industry)

## Cars and vehicles

- **trait:** Electric / hybrid (P516 powered by); A convertible / an SUV / a supercar (P31 / P279)
- **measure:** Top speed over 300 km/h (P2052); In production for 20+ years (P580 / P582)
- **relation:** Made by a company in its own country (P176 manufacturer → P17); Starred in a film (DeLorean, Herbie) (curated)
- **name:** Named after an animal or place (P138, derived)

## Places (cities)

- **trait:** On the coast / on a river / on an island (P206 located next to body of water); A capital (national or regional) (P1376 capital of (done: `capital`))
- **achievement:** Hosted the Olympics / a World Cup final / Eurovision (reverse P276 on events, curated); Has a UNESCO World Heritage Site (reverse P131 on P1435 heritage sites)
- **relation:** Has a metro / an NBA team (curated, reverse P115); Twinned with a famous city (P190 twinned administrative body); Mayor is a woman (pin a date) (P6 head of government + P21)
- **measure:** Population over a cutoff (P1082 (done)); Area over a cutoff / denser than (P2046 area); Elevation over 1,000 m (P2044 (done: `elevation`))
- **name:** Name changed in the last century (P1448 with dates); Named after a person (Washington, Saint Petersburg) (P138)

## Countries

- **trait:** Landlocked (P31 landlocked country); Monarchy / republic (P122 basic form of government); Drives on the left (P1622 driving side); Flag has a star / an animal / only two colours (curated / P163 flag); Island nation (P31 island country)
- **measure:** Official languages over 1 (P37 (count)); Population over 100 million (P1082); Borders over 5 countries (P47 shares border with (count))
- **achievement:** Has won the World Cup (curated); Hosted the Olympics (curated)
- **relation:** Currency is the euro / dollar (P38 currency); Capital isn't its largest city (P36 vs P1082)
- **name:** Name ends in "-stan" / "-land" / contains "Republic" (derived)

## Geography (rivers, mountains, lakes, islands)

- **measure:** Longer than 2,000 km / taller than 8,000 m (P2043 / P2044); Crosses 3+ countries (P17 (count))
- **relation:** Flows into a sea vs a lake (P403 mouth of the watercourse)
- **trait:** Active volcano (P31 active volcano)
- **time:** Climbed before 1950 (P1619 first ascent)
- **name:** Named after a person (Everest, Hudson) (P138)
- **achievement:** On a national flag or coat of arms (curated)

## Landmarks and buildings

- **measure:** Taller than 300 m (P2048)
- **achievement:** UNESCO World Heritage Site (P1435 heritage designation); Appears on a coin or banknote (curated)
- **trait:** Still in use for its original purpose (P366 use, curated)
- **relation:** Designed by a famous architect (P84 architect); Destroyed and rebuilt (P576 / curated)
- **time:** Over 500 years old (P571)

## History (wars, battles, empires, leaders)

- **relation:** Ended with a treaty named after a city (P1534 end cause, curated); Succeeded a parent (P1365 replaces + P22/P25); Featured in a famous film (reverse P921 / P144)
- **measure:** More than 2 sides (P710 participant (count)); Reigned over 40 years (P580 / P582 on positions); Empire larger than 10 million km² (P2046)
- **trait:** Naval battle / siege / civil war (P31 (done: `civil`)); Leader assassinated (P1196 manner of death)
- **name:** Has a numeral ("Henry VIII") (derived)

## Science and nature

- **trait:** Chemical element: metal, gas at room temperature, radioactive (P31, P515 phase of matter); Planet or moon: has rings, has an atmosphere (curated); Disease: caused by a virus / bacteria / vaccine exists (P1478, curated)
- **name:** Symbol doesn't match its English name (Fe, Au) (P246 element symbol, derived); Named after a person / place / planet (P138)
- **measure:** Atomic number over 50 (P1086); Moons over 10 (P398 child astronomical body (count))
- **time:** Discovered before 1800 (P575 time of discovery)
- **relation:** Invention: patented, named after its inventor (P61 discoverer or inventor, P138)

## Art and culture

- **trait / relation:** Painting: oil on canvas / fresco / in the Louvre (P186 made from material, P276 location)
- **trait:** Stolen at some point (P1424 / curated); Sculpture: bronze / marble (P186); Artist: self-portrait famous, cut off an ear (curated); Movement: impressionism, cubism, surrealism (P135)
- **measure:** Larger than 2 m (P2048 / P2049); Museum: over 5 million visitors (P1174 visitors per year)

## Mythology, religion and fiction

- **trait:** Greek, Norse, Egyptian (P1080 from narrative universe); God of the sea / war / love (P2925 domain of saint or deity); Fictional character: a villain, an animal, a robot (P31, curated); Has a secret identity (curated)
- **relation:** Has a Roman equivalent (Zeus → Jupiter) (P2924 / curated); A planet / weekday is named after them (reverse P138); Appears in a Disney film (reverse P674); Voiced by a famous actor (P725 voice actor)

## Holidays, events and everyday things

- **achievement:** A public holiday in the US / UK (P17 + P31 public holiday); Olympic sport (P1344 / curated)
- **trait:** Date moves every year (P837 day in year); Sport played with a ball / on ice / indoors (curated); Board game with dice / for 2 players only (P1872 minimum players, curated); Instrument: string, brass, percussion (P1762 Hornbostel–Sachs)
- **relation:** Has a traditional food (curated)
- **trait / measure:** Language: uses Latin script / spoken by 100M+ (P282, P1098)

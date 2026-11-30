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

| Fact | Kind | Wikidata |
|---|---|---|
| Won an Oscar / Grammy / Emmy / Tony / Nobel / Pulitzer / Olympic gold | achievement | P166 award received (match the award class) |
| EGOT or "two of the four" | achievement | P166 (count across Emmy, Grammy, Oscar, Tony) |
| Nominated but never won | achievement | P1411 nominated for minus P166 |
| Knighted, damed or given a peerage | achievement | P166 / P511 honorific prefix |
| Has a star on the Hollywood Walk of Fame | achievement | P166 |
| Time Person of the Year | achievement | P166 |
| Uses a stage name or pen name | name | P742 pseudonym / P1477 birth name ≠ label |
| Known by one name (Madonna, Pelé) | name | label is one word |
| Was in a group before going solo | relation | P463 member of |
| Has a famous parent, child or sibling | relation | P22 / P25 / P40 / P3373 / P1038 |
| Married to another famous person | relation | P26 spouse (with a sitelink count) |
| Married more than once | measure | P26 (count) |
| Has a twin | relation | P1038 with "twin" qualifier, curated |
| Left-handed | trait | P552 handedness |
| Plays an instrument | trait | P1303 instrument |
| Voice type (soprano, baritone) | trait | P412 voice type |
| Height over / under a cutoff | measure | P2048 height |
| Speaks a language natively other than English | trait | P103 native language |
| Studied at Oxford / Harvard / a drama school | relation | P69 educated at |
| Holds a doctorate | achievement | P512 academic degree |
| Served in the military | trait | P241 military branch |
| Was a child star (famous before 18) | measure | P2031 work period start − P569 |
| Has a museum, street or asteroid named after them | achievement | reverse P138 named after |
| Appears on a banknote or stamp | achievement | curated / reverse P180 depicts |
| Religious order / vegetarian / activist | trait | P611, P1576 lifestyle, P106 activist |
| Number of children | measure | P1971 number of children |
| Social-media followers over a cutoff | measure | P8687 (changes: pin a date) |
| Signed to a famous label | relation | P264 record label |
| Played a superhero / a real person | relation | reverse P161 cast member, curated |

## Musicians and bands

| Fact | Kind | Wikidata |
|---|---|---|
| Number of members | measure | P527 has part (count) / P463 reverse |
| Has a lead singer who is a woman | trait | P527 + P21 |
| Sibling band (Jonas Brothers, Oasis) | relation | P3373 among members |
| Named after a song, book or film | relation | P138 named after |
| Has had a number one | achievement | P2291 with P1352 = 1 on their songs |
| Played Live Aid / Woodstock / Glastonbury | achievement | P1344 participant in |
| Inducted into the Rock and Roll Hall of Fame | achievement | P166 |
| Eurovision entrant / winner | achievement | P1344 participant in Eurovision |
| Genre: punk, metal, country, K-pop, reggae | trait | P136 genre (broad, canonical) |
| Albums released over a cutoff | measure | reverse P175 on albums (count) |
| Still together vs split | time | P576 dissolved (pin "as of" date) |

## Songs

| Fact | Kind | Wikidata |
|---|---|---|
| Reached number one (US / UK) | achievement | P2291 charted in, qualifier P1352 ranking |
| Won a Grammy (Song / Record of the Year) | achievement | P166 |
| Longer than 5 minutes / under 3 | measure | P2047 duration |
| Written by the performer | relation | P86 composer, P676 lyricist ∩ P175 |
| A cover version | relation | P144 based on / "cover" in P31 |
| From a film soundtrack | relation | P1433 published in, P361 part of |
| Has a featured artist | relation | multiple P175 / "feat." |
| A duet | trait | two P175 humans |
| Has an official music video over 1B views | achievement | curated (pin a date) |
| A debut single | relation | P155 follows is empty for the artist |
| Sampled another song | relation | P5150 / P144 |
| In a non-English language / bilingual | trait | P407 language |
| Instrumental | trait | P31 instrumental |
| Christmas / summer / protest song | trait | P136 genre, P921 main subject |
| Title mentions a person, a place, a colour, a number, love | name | derived |
| Key (major / minor) or tempo over 120 bpm | measure | P826 tonality, P1725 beats per minute |
| Released as a double A-side | trait | P31 |
| Eurovision entry | achievement | P1344 |
| Banned by the BBC / radio | achievement | curated |

## Albums

| Fact | Kind | Wikidata |
|---|---|---|
| Debut album | relation | P155 follows empty |
| Live / compilation / soundtrack album | trait | P7937 form of creative work |
| Won Album of the Year | achievement | P166 |
| More than 12 tracks | measure | P658 tracklist (count) |
| Self-titled | name | title = artist |
| Double album | trait | P31 / P2635 number of parts |
| Certified diamond | achievement | P437 / curated |
| Cover features the artist | trait | curated |

## Films

| Fact | Kind | Wikidata |
|---|---|---|
| Won Best Picture / any Oscar / 3+ Oscars | achievement | P166 (done: `oscars`) |
| Nominated for Best Picture | achievement | P1411 |
| Based on a book / comic / play / true story / video game | relation | P144 based on (+ P31 of source) |
| A remake | relation | P144 / P31 remake |
| Has a sequel / is a sequel | relation | P156 / P155 (done: `sequel`) |
| Part of a franchise or cinematic universe | relation | P179 / P8345 |
| Directed by its star | relation | P57 ∩ P161 |
| Directed by a woman | relation | P57 + P21 |
| Runtime over 2 or 3 hours | measure | P2047 (done: `minutes`) |
| Budget over $100M | measure | P2130 cost |
| Box office over $1B | achievement | P2142 |
| Rated R / PG-13 | trait | P1657 MPA rating |
| Black and white / silent | trait | P462 (done), P31 silent film |
| Animated with stop motion | trait | P31 / P136 |
| Musical | trait | P136 musical film |
| Set in space / at sea / in the future / in New York | trait | P840 narrative location, P921 main subject |
| Has a talking animal | trait | curated |
| Title is a character's name ("Rocky", "Amélie") | name | derived from P674 characters |
| Filmed in New Zealand / in one location | place | P915 filming location |
| Score by John Williams / Hans Zimmer | relation | P86 composer |
| Shown at Cannes / won the Palme d'Or | achievement | P166, P1344 |
| Number of cast members over a cutoff | measure | P161 (count) |

## TV shows

| Fact | Kind | Wikidata |
|---|---|---|
| Won an Emmy for best series | achievement | P166 |
| Episodes over 100 / seasons over 5 | measure | P1113 / P2437 (done: `seasons`, `episodes`) |
| A spin-off | relation | P144 / P155 |
| On a streaming service first (Netflix, HBO) | relation | P449 original broadcaster |
| Animated for adults | trait | P136 adult animation |
| Sitcom / soap / reality / anthology | trait | P136 / P31 |
| Has a laugh track or live audience | trait | curated |
| Set in a high school / hospital / office | trait | P840, P921 |
| Theme song was a hit | achievement | curated |
| Revived after a break | relation | P580/P582 gaps, curated |
| Based on a book or comic | relation | P144 |
| Title has a number ("24", "30 Rock") | name | derived |

## Books, comics and authors

| Fact | Kind | Wikidata |
|---|---|---|
| Won the Pulitzer / Booker / Hugo / Newbery | achievement | P166 |
| Part of a series | relation | P179 |
| Adapted into a film | relation | reverse P144 |
| Written under a pen name | name | P50 author with P742 |
| Narrated in the first person | trait | curated |
| Over 500 pages | measure | P1104 number of pages |
| Genre: fantasy, horror, romance, dystopia | trait | P136 |
| Debut novel | relation | curated / P155 |
| Banned or challenged | achievement | curated (ALA list) |
| Originally written in another language | trait | P407 |
| Superhero: Marvel or DC | relation | P123 publisher, P1080 fictional universe |
| Has a secret identity / superpower type | trait | P1080 fictional, P2563 superhuman ability |

## Video games

| Fact | Kind | Wikidata |
|---|---|---|
| Rated M / PEGI 18 | trait | P852 ESRB, P908 PEGI |
| Has multiplayer / online | trait | P404 game mode (done: `multiplayer`) |
| Open world / platformer / shooter / RPG / puzzle | trait | P136 genre |
| Part of a series / a remake / a spin-off | relation | P179 (done: `series`), P144 |
| Made by an indie (solo) developer | relation | P178 count = 1 + P31 of developer |
| Sold over 10 / 50 million copies | achievement | P2664 units sold |
| Won Game of the Year | achievement | P166 |
| On Steam / free to play | trait | P750 distributed by, P2869 record or business model |
| Based on a film or book | relation | P144 |
| Has a female protagonist | relation | P674 characters + P21 |
| Has a battle royale mode | trait | P136 |
| Was banned in a country | achievement | curated |
| Engine: Unreal / Unity | relation | P408 software engine |
| Speedrun record under an hour | measure | curated |

## Sport (athletes, teams, events)

| Fact | Kind | Wikidata |
|---|---|---|
| Won an Olympic gold / a World Cup / a Grand Slam / the Ballon d'Or | achievement | P166, P1344 |
| Plays (or played) for a specific club | relation | P54 member of sports team |
| Played for 5+ clubs | measure | P54 (count) |
| Position: goalkeeper, point guard, quarterback | trait | P413 position played |
| Left-footed / left-handed | trait | P552 |
| Height over 2 m | measure | P2048 |
| Shirt number | measure | P1618 |
| Team founded before 1900 | time | P571 |
| Team has never been relegated / won the league | achievement | curated, P166 |
| Stadium capacity over 50,000 | measure | P115 home venue → P1083 capacity |
| Team colours include red | trait | P6364 official colour |
| Team named after an animal / a person | name | derived, P138 |
| Nickname ("The Red Devils") | name | P1449 |

## Animals (species)

| Fact | Kind | Wikidata |
|---|---|---|
| Endangered / extinct in the wild / least concern | trait | P141 IUCN status |
| Mammal, bird, reptile, fish, insect | trait | P171 parent taxon (class) |
| Carnivore / herbivore / omnivore | trait | P1034 main food source (patchy) |
| Venomous | trait | curated (venomous animals list) |
| Nocturnal / lays eggs / lives in groups | trait | curated |
| Lives in water / can fly / hibernates | trait | curated |
| Weight over 100 kg / under 1 kg | measure | P2067 mass |
| Length over 2 m | measure | P2043 length |
| Lifespan over 20 years | measure | P2250 life expectancy |
| Gestation over 9 months | measure | P3063 gestation period |
| Top speed over 50 km/h | measure | P2052 speed |
| Number of legs | measure | curated |
| Native to Australia / Africa / the Arctic | place | P9714 taxon range |
| National animal of a country | achievement | reverse P1584 / curated |
| Has a sports team named after it | relation | curated |
| Domesticated | trait | P31 domesticated animal |
| Named after a person | name | P138 |

## Breeds (dogs, cats, horses)

| Fact | Kind | Wikidata |
|---|---|---|
| Breed group: herding, toy, hound, terrier, working, sporting | trait | AKC / FCI group (curated from the standards) |
| Recognised by the AKC / FCI / TICA | achievement | P13890 (done: `akc`), P528 catalog code |
| Hypoallergenic / non-shedding | trait | curated |
| Weight over 40 kg | measure | P2067 mass |
| Height over 60 cm | measure | P2048 (done: `heightCm`) |
| Litter size over 6 | measure | P7725 litter size |
| Lifespan over 12 years | measure | P2250 |
| Named after a place / a person | name | P138 named after (Dalmatian, Jack Russell) |
| Bred for hunting / herding / guarding / companionship | trait | P366 use, curated |
| Coat: curly, wire, hairless | trait | curated |
| Famous fictional dog of this breed (Scooby-Doo, Snoopy) | relation | curated |

## Food and drink

| Fact | Kind | Wikidata |
|---|---|---|
| Vegetarian / vegan / contains meat | trait | P527 has part, curated |
| Sweet or savoury / served hot or cold | trait | curated |
| Has a protected origin (PDO / AOC) | achievement | P1441 / curated |
| Main ingredient is rice / potato / cheese | relation | P186 made from material, P527 |
| Calories over 300 per serving | measure | P2045 / curated |
| Alcoholic / ABV over 40% | measure | P2665 alcohol by volume |
| Named after a person or place (Margherita, Bolognese) | name | P138 |
| Eaten with hands / chopsticks | trait | curated |
| Spicy (Scoville over a cutoff) | measure | P2658 Scoville grade |
| A national dish | achievement | reverse P5658 / curated |

## Brands and companies

| Fact | Kind | Wikidata |
|---|---|---|
| Founded by siblings / a woman / in a garage | relation | P112 founded by, curated |
| Named after its founder | relation | P138 ∩ P112 |
| Employees over 100,000 | measure | P1128 employees |
| Revenue over a cutoff | measure | P2139 total revenue |
| Owned by another company | relation | P127 owned by, P749 parent organization |
| Listed on the stock market | trait | P414 stock exchange |
| Logo features an animal / is a single letter | trait | curated |
| Industry: tech, fashion, food, cars | trait | P452 industry |
| Has a mascot | relation | P822 mascot |

## Cars and vehicles

| Fact | Kind | Wikidata |
|---|---|---|
| Electric / hybrid | trait | P516 powered by |
| Top speed over 300 km/h | measure | P2052 |
| Made by a company in its own country | relation | P176 manufacturer → P17 |
| Named after an animal or place | name | P138, derived |
| A convertible / an SUV / a supercar | trait | P31 / P279 |
| In production for 20+ years | measure | P580 / P582 |
| Starred in a film (DeLorean, Herbie) | relation | curated |

## Places (cities)

| Fact | Kind | Wikidata |
|---|---|---|
| On the coast / on a river / on an island | trait | P206 located next to body of water |
| A capital (national or regional) | trait | P1376 capital of (done: `capital`) |
| Hosted the Olympics / a World Cup final / Eurovision | achievement | reverse P276 on events, curated |
| Has a metro / an NBA team | relation | curated, reverse P115 |
| Population over a cutoff | measure | P1082 (done) |
| Area over a cutoff / denser than | measure | P2046 area |
| Elevation over 1,000 m | measure | P2044 (done: `elevation`) |
| Twinned with a famous city | relation | P190 twinned administrative body |
| Name changed in the last century | name | P1448 with dates |
| Named after a person (Washington, Saint Petersburg) | name | P138 |
| Has a UNESCO World Heritage Site | achievement | reverse P131 on P1435 heritage sites |
| Mayor is a woman (pin a date) | relation | P6 head of government + P21 |

## Countries

| Fact | Kind | Wikidata |
|---|---|---|
| Landlocked | trait | P31 landlocked country |
| Monarchy / republic | trait | P122 basic form of government |
| Drives on the left | trait | P1622 driving side |
| Flag has a star / an animal / only two colours | trait | curated / P163 flag |
| Official languages over 1 | measure | P37 (count) |
| Population over 100 million | measure | P1082 |
| Borders over 5 countries | measure | P47 shares border with (count) |
| Has won the World Cup | achievement | curated |
| Hosted the Olympics | achievement | curated |
| Currency is the euro / dollar | relation | P38 currency |
| Island nation | trait | P31 island country |
| Capital isn't its largest city | relation | P36 vs P1082 |
| Name ends in "-stan" / "-land" / contains "Republic" | name | derived |

## Geography (rivers, mountains, lakes, islands)

| Fact | Kind | Wikidata |
|---|---|---|
| Longer than 2,000 km / taller than 8,000 m | measure | P2043 / P2044 |
| Crosses 3+ countries | measure | P17 (count) |
| Flows into a sea vs a lake | relation | P403 mouth of the watercourse |
| Active volcano | trait | P31 active volcano |
| Climbed before 1950 | time | P1619 first ascent |
| Named after a person (Everest, Hudson) | name | P138 |
| On a national flag or coat of arms | achievement | curated |

## Landmarks and buildings

| Fact | Kind | Wikidata |
|---|---|---|
| Taller than 300 m | measure | P2048 |
| UNESCO World Heritage Site | achievement | P1435 heritage designation |
| Still in use for its original purpose | trait | P366 use, curated |
| Designed by a famous architect | relation | P84 architect |
| Over 500 years old | time | P571 |
| Appears on a coin or banknote | achievement | curated |
| Destroyed and rebuilt | relation | P576 / curated |

## History (wars, battles, empires, leaders)

| Fact | Kind | Wikidata |
|---|---|---|
| Ended with a treaty named after a city | relation | P1534 end cause, curated |
| More than 2 sides | measure | P710 participant (count) |
| Naval battle / siege / civil war | trait | P31 (done: `civil`) |
| Leader assassinated | trait | P1196 manner of death |
| Reigned over 40 years | measure | P580 / P582 on positions |
| Succeeded a parent | relation | P1365 replaces + P22/P25 |
| Has a numeral ("Henry VIII") | name | derived |
| Featured in a famous film | relation | reverse P921 / P144 |
| Empire larger than 10 million km² | measure | P2046 |

## Science and nature

| Fact | Kind | Wikidata |
|---|---|---|
| Chemical element: metal, gas at room temperature, radioactive | trait | P31, P515 phase of matter |
| Symbol doesn't match its English name (Fe, Au) | name | P246 element symbol, derived |
| Atomic number over 50 | measure | P1086 |
| Named after a person / place / planet | name | P138 |
| Discovered before 1800 | time | P575 time of discovery |
| Planet or moon: has rings, has an atmosphere | trait | curated |
| Moons over 10 | measure | P398 child astronomical body (count) |
| Invention: patented, named after its inventor | relation | P61 discoverer or inventor, P138 |
| Disease: caused by a virus / bacteria / vaccine exists | trait | P1478, curated |

## Art and culture

| Fact | Kind | Wikidata |
|---|---|---|
| Painting: oil on canvas / fresco / in the Louvre | trait / relation | P186 made from material, P276 location |
| Stolen at some point | trait | P1424 / curated |
| Sculpture: bronze / marble | trait | P186 |
| Larger than 2 m | measure | P2048 / P2049 |
| Artist: self-portrait famous, cut off an ear | trait | curated |
| Movement: impressionism, cubism, surrealism | trait | P135 |
| Museum: over 5 million visitors | measure | P1174 visitors per year |

## Mythology, religion and fiction

| Fact | Kind | Wikidata |
|---|---|---|
| Greek, Norse, Egyptian | trait | P1080 from narrative universe |
| God of the sea / war / love | trait | P2925 domain of saint or deity |
| Has a Roman equivalent (Zeus → Jupiter) | relation | P2924 / curated |
| A planet / weekday is named after them | relation | reverse P138 |
| Fictional character: a villain, an animal, a robot | trait | P31, curated |
| Appears in a Disney film | relation | reverse P674 |
| Voiced by a famous actor | relation | P725 voice actor |
| Has a secret identity | trait | curated |

## Holidays, events and everyday things

| Fact | Kind | Wikidata |
|---|---|---|
| A public holiday in the US / UK | achievement | P17 + P31 public holiday |
| Date moves every year | trait | P837 day in year |
| Has a traditional food | relation | curated |
| Sport played with a ball / on ice / indoors | trait | curated |
| Olympic sport | achievement | P1344 / curated |
| Board game with dice / for 2 players only | trait | P1872 minimum players, curated |
| Instrument: string, brass, percussion | trait | P1762 Hornbostel–Sachs |
| Language: uses Latin script / spoken by 100M+ | trait / measure | P282, P1098 |

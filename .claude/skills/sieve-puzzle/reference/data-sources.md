# Data sources for answer pools

Goal: a **complete, checked** list for a targeted prompt (every answer a player could type, with the facts filters need and a familiarity score), no size cap. Start with `npm run pool:new`; this file is for reading its output critically and for categories it can't model. Krillion works the same way: aggregate datasets, merge and clean into one answer set, rank by a familiarity database.

## Wikidata (the backbone, CC0)

- **Membership:** `P31` instance of a class, `P279` kinds of a class, `P106` occupation for people, `P171` parent taxon + `P105` species rank for living things. Find the classes real members use:
  `SELECT ?c ?cLabel (COUNT(?s) AS ?n) WHERE { ?s wdt:<key property> ?x ; wikibase:sitelinks ?l ; wdt:P31 ?c . FILTER(?l >= 15) SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } } GROUP BY ?c ?cLabel ORDER BY DESC(?n) LIMIT 25`
- **Coverage floor:** `minLinks` (Wikipedia editions covering an item) decides membership, not familiarity. Unbounded subclass walks (`wdt:P279*`) over big classes time out; list classes or bound the depth, and subtract deep subtrees with a config's `except`.
- **The builder** fetches each property in batches of up to 1,500 items, at most 4 queries at a time, retries 429s and timeouts with backoff, caches everything in `scripts/pools/.cache`, and sends a descriptive User-Agent over IPv4.
- **Useful properties:** P17 country · P495 origin · P27 citizenship · P19/P20 birth/death place · P569/P570 birth/death · P571/P576 founded/dissolved · P577 published · P580/P582 start/end · P1082 population · P2044 elevation · P2046 area · P625 coordinates · P2047 duration · P2437 seasons · P1113 episodes · P136 genre · P135 movement · P21 gender · P166 award · P1411 nominated · P144 based on · P155/P156 follows/followed by · P179 series · P57 director · P175 performer · P264 label · P141 IUCN status.

## Filling the gaps

Wikidata misses some members and facts (counts, awards, new items). Use open data where licensed, otherwise only to check facts; respect terms and robots.txt.

| Domain | Lists | Check against |
|---|---|---|
| TV, film | Wikidata; Wikipedia lists | infoboxes; TVmaze (CC BY-SA); Oscars database |
| Music | MusicBrainz (CC0) | Discogs dumps (CC0); chart archives |
| Theatre | Wikipedia lists | IBDB, Playbill |
| People, events | Wikidata (`P39` positions, `P31` battle/war) | Wikipedia; Britannica |
| Literature | Wikidata; Open Library (CC0) | publishers |
| Sport | openfootball, Lahman | federation records |
| Geography | GeoNames (CC BY); Natural Earth | UN and national statistics |
| Species | Catalogue of Life / GBIF; Reptile Database; IOC birds | IUCN Red List |
| Science | IUPAC, IAU | NIST; NASA |
| Art | Wikidata | Met, Rijksmuseum, Art Institute APIs (CC0) |
| Games, food | Wikidata; Wikipedia lists | MobyGames; EU eAmbrosia |

Merge extra sources through the overrides (`add`, `tags`) or the config; match on name *and* a second fact (year, country) so namesakes don't merge.

## Familiarity

- **QRank** (CC0): a year of pageviews over all Wikipedias per item, downloaded once (125 MB, reused 30 days) and looked up in one pass. Blended with a sitelinks estimate (geometric mean); unlisted items get the estimate halved. `pop` = cube root, so picks (`pop ^ 3`) follow views.
- **Plain words** (animals, foods): word-frequency lists (`wordfreq`) are the closest substitute.
- **Famous for something else** (a politician who painted): exclude in the config or damp with `popScale`.

## Aliases

Wikidata's English aliases come in automatically. Add through the overrides what players type: abbreviations (*GoT*, *NYC*), with and without "The", original-language titles, nicknames, misspellings autocorrect misses. Avoid very short aliases; autocorrect checks aliases too.

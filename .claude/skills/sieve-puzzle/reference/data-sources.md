# Data sources for answer pools

The goal is a **small, complete, checked** list for a focused prompt: every answer a player could reasonably type, with the facts the filters need and a familiarity score, and no more. Size it by difficulty (about 800 answers for easy up to 3,500 for expert, never over 5,000; see SKILL.md, "Scope"). Start every new list with `npm run pool:new <id> "<theme>"`, which finds the category, sizes it and picks the facts; the rest of this file is for reading its output critically and for categories it can't model. Krillion describes its own process the same way: "aggregating datasets (dictionaries, wiki pages, encyclopedias, whatever sources the question calls for), then merging and cleaning the result into one answer set". Its rarity comes from "a familiarity database of how often a word or name actually turns up in what people read and write", with an LLM and a manual pass where that doesn't work.

## The backbone: Wikidata

Wikidata (CC0, free to reuse) lists almost every film, show, book, person, place, species, artwork, event and organisation. Crucially, it lists them **with structured facts**: dates, countries, counts, classifications. So one source gives both the answer set and the filter tags. `scripts/pools/build.mjs` does the work:

- **Membership:** `?item wdt:P31 ?class` (instance of) for the category's classes, or an occupation (`P106`) for people, or a taxon rank and parent for species. Check which classes real members use first:
  ```sparql
  SELECT ?c ?cLabel (COUNT(?s) AS ?n) WHERE { ?s wdt:<key property> ?x ; wikibase:sitelinks ?l ; wdt:P31 ?c . FILTER(?l >= 15) SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } } GROUP BY ?c ?cLabel ORDER BY DESC(?n) LIMIT 25
  ```
- **Coverage floor:** `wikibase:sitelinks` (the number of Wikipedia language editions covering the item) decides who is in the pool at all (`minLinks`). It is *not* the familiarity score: children's shows dubbed into many languages, for example, have more editions than *Friends*.
- **Facts:** fetched per property in batches; preferred rank wins. Avoid subclass walks (`wdt:P279*`) over big classes: they time out. List the classes explicitly.
- **Speed and etiquette:** the builder fetches each property for up to 1,500 items per query (500 for slower statement queries), runs at most 4 queries at a time (Wikidata allows 5), retries with backoff on 429s and timeouts, and caches every result in `scripts/pools/.cache` (gitignored). It sends a descriptive User-Agent and prefers IPv4, because Node's IPv6 attempts can stall every request on some networks.

Useful properties: `P31` instance of · `P279` subclass of · `P17` country · `P495` country of origin · `P27` citizenship · `P19`/`P20` place of birth/death · `P569`/`P570` birth/death · `P571`/`P576` founded/dissolved · `P577` publication date · `P580`/`P582` start/end · `P1082` population · `P2044` elevation · `P2046` area · `P625` coordinates · `P2047` duration · `P2437` seasons · `P1113` episodes · `P136` genre · `P135` movement · `P106` occupation · `P21` sex or gender · `P166` award received · `P1411` nominated for · `P144` based on · `P155`/`P156` follows/followed by · `P179` part of the series · `P57` director · `P175` performer · `P264` record label · `P225` taxon name · `P105` taxon rank · `P171` parent taxon · `P141` IUCN status.

## Filling the gaps

Wikidata misses some members and some facts, especially counts (seasons, awards, members) and newer items. For each domain, add the specialist sources below. Download their data or use their API when the licence allows; otherwise use them to *check* facts. Respect each site's terms and robots.txt, prefer open licences (CC0, CC BY), and never scrape sites that forbid it.

| Domain | Complete lists | Facts to check against |
|---|---|---|
| TV | Wikidata; Wikipedia "List of … television series" pages | Wikipedia infoboxes; TVmaze API (CC BY-SA) |
| Film | Wikidata; Wikipedia lists by year | Wikipedia; Oscars.org awards database (read only) |
| Music | MusicBrainz (core data CC0, full dumps) | Discogs data dumps (CC0); official chart archives |
| Theatre | Wikipedia lists of musicals and plays | IBDB, Playbill vault (read only) |
| History: people | Wikidata (occupations, positions held `P39`) | Wikipedia; national biography dictionaries |
| History: events | Wikidata (`P31` battle, war); Wikipedia lists | Encyclopaedia Britannica (read only) |
| Literature | Wikidata; Open Library dumps (CC0) | Wikipedia; publisher pages |
| Sport | Wikidata; open sports datasets (e.g. openfootball, Lahman baseball) | Official federation records |
| Geography | Wikidata; GeoNames (CC BY); Natural Earth (public domain) | UN data, national statistics offices |
| Species | Catalogue of Life / GBIF backbone (CC BY); The Reptile Database; IOC bird list | IUCN Red List (read only) |
| Science | Wikidata; IUPAC (elements); IAU (planets, moons) | NIST; NASA fact sheets |
| Art | Wikidata (`P106` painter or sculptor; `P31` painting) | Museum collection APIs (Met, Rijksmuseum, Art Institute of Chicago: CC0) |
| Video games | Wikidata; Wikipedia lists by platform | MobyGames (read only) |
| Food | Wikidata; Wikipedia lists (cheeses, dishes) | Protected-origin registers (EU eAmbrosia) |

Merge extra sources into the pool through `<pool>.overrides.json` (`add` answers, fix `tags`), or extend the pool's config if a whole source should be joined in. Match on names *and* a second fact (year, country) so different things with the same name don't merge.

## Familiarity (the picks)

- **Default (built in): QRank**, the same idea as Krillion's familiarity database. QRank (CC0, https://qrank.toolforge.org) ranks every Wikidata item by a year of Wikipedia pageviews summed over all languages, refreshed weekly. The builder downloads the 125 MB table once (re-used for 30 days) and looks every answer up in it in one pass. There are no per-answer API calls, every answer gets a real figure, and it takes about half a minute.
  - A year over all languages avoids the biases of the alternatives: sitelinks overrate children's shows dubbed into many languages, and a few weeks of English pageviews overrate whatever is airing now.
  - Answers QRank doesn't list get an estimate from their sitelinks, fitted on the answers it does list, and halved.
  - `pop` = cube root of yearly views, so picks (`pop ^ popPower`, `popPower` 3 by default) are proportional to views.
- **Words and plain names** (animals, foods, colours): word-frequency data, such as the `wordfreq` lists, is the closest thing to Krillion's database for answers that aren't Wikipedia articles.
- **Famous for something else:** a person famous mainly for another job (a politician who painted) has huge views, but few players would type them for this prompt. Leave such people out in the pool config, as the painter config does, or lower their `pop` with an override.

## Aliases

Wikidata English aliases come in automatically. Add the ones players really type through `<pool>.overrides.json`:
- abbreviations (*GoT*, *LotR*, *NYC*);
- names with and without a leading "The";
- original-language titles (*La La Land* is fine; *Amélie* vs *Le Fabuleux Destin d'Amélie Poulain*);
- nicknames (*The Big Apple*);
- common misspellings that autocorrect wouldn't catch.

The autocorrect checks aliases too. Avoid very short aliases, which make it match wrongly.

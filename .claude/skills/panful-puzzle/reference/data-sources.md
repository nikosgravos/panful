# Data sources for answer pools

Goal: a **complete, checked** list for a targeted prompt (every answer a player could type, with the facts filters need and a familiarity score), no size cap. Start with `npm run pool:new` (Wikidata: membership and familiarity), then merge the theme's best ready-made datasets for the facts (below). Krillion works the same way: aggregate several datasets, merge and clean them into one answer set, and rank it by a familiarity database.

## Wikidata (the backbone, CC0)

- **Membership:** `P31` instance of a class, `P279` kinds of a class, `P106` occupation for people, `P171` parent taxon + `P105` species rank for living things. Find the classes real members use:
  `SELECT ?c ?cLabel (COUNT(?s) AS ?n) WHERE { ?s wdt:<key property> ?x ; wikibase:sitelinks ?l ; wdt:P31 ?c . FILTER(?l >= 15) SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } } GROUP BY ?c ?cLabel ORDER BY DESC(?n) LIMIT 25`
- **Coverage floor:** `minLinks` (Wikipedia editions covering an item) decides membership, not familiarity. Unbounded subclass walks (`wdt:P279*`) over big classes time out; list classes or bound the depth, and subtract deep subtrees with a config's `except`.
- **The builder** fetches each property in batches of up to 1,500 items, at most 4 queries at a time, retries 429s and timeouts with backoff, caches everything in `scripts/pools/.cache`, and sends a descriptive User-Agent over IPv4.
- **Useful properties:** P17 country · P495 origin · P27 citizenship · P19/P20 birth/death place · P569/P570 birth/death · P571/P576 founded/dissolved · P577 published · P580/P582 start/end · P1082 population · P2044 elevation · P2046 area · P625 coordinates · P2047 duration · P2437 seasons · P1113 episodes · P136 genre · P135 movement · P21 gender · P166 award · P1411 nominated · P144 based on · P155/P156 follows/followed by · P179 series · P57 director · P175 performer · P264 label · P141 IUCN status.

## Merging datasets (sources + combine)

Most themes already have a structured dataset holding the facts filters need. Merge it in rather than curate facts by hand. Wikidata stays the backbone for membership (every member with a Wikipedia article) and familiarity, and the datasets supply the facts.

**1. Find candidates.** Run several searches in one turn, e.g. "<theme> dataset csv", "<theme> json api", "<theme> list github", "tidytuesday <theme>". Places to look:

| Where | Examples |
|---|---|
| TidyTuesday (`rfordatascience/tidytuesday`, raw GitHub CSVs) | cheeses (cheese.com), dog breeds, volcanoes, cocktails, coffee |
| GitHub raw CSV/JSON | openfootball, Lahman (baseball), periodic-table JSON, country data |
| Open APIs (JSON) | TVmaze, MusicBrainz, Open Library, TheCocktailDB, PokéAPI, the Met / Art Institute |
| Official registers | EU eAmbrosia (PDO/PGI foods), FCI breeds, IAU, IUCN |
| Wikipedia | the theme's infobox on every article (`--infobox`); "List of …" tables (`--wikitable`) |
| Kaggle | often mirrors of the above (needs a login; prefer the original) |

**2. Probe each one** with `npm run pool:probe -- <url> --pool <id> --name <column> --aliases <col,col>`. It reports how many of the top 30, 100 and 300 answers the dataset joins, which famous answers it misses, and each field's fill rate and commonest values. Keep a source that fills a needed fact for most of the top 300. Cheese example:
- cheese.com joins 44% of the top 300, but it has milk, type (fresh, whey, blue, brined), texture and rind;
- the infobox covers 76%, with milk, country, texture and ageing;
- the Wikipedia list table joins only 30%, so it was dropped.

**3. Wire the sources in.** In the config, list them under `sources`. Each is one of:
- `csv`, `tsv`, `json` (with `path`), `jsonl`, `wikitable`, `infobox`;
- `load`, for a custom paginated API.

Joins run from strongest to weakest: a QID column, a Wikipedia title or URL column, then name against name, then name against alias. `matchKey` normalises the extra words (drop "cheese"). `agree(record, answer)` vetoes namesakes, for example on a different year. `add: true` turns unmatched records into answers, and `pop: (r) => votes` feeds familiarity.

**Wikipedia categories** (`{ categories: true }`, 50 articles per request) give fine-grained yes-only facts:
- "Santa Claus in film" and "Christmas comedy films" versus "Christmas drama films";
- "Films based on …" and "Remakes of …";
- "Films set in New York City" and "… (franchise)".

Editors curate them for each article, so they often beat Wikidata's genre and "based on" values, which are thin for older films.
Streaming categories are patchy, so check coverage first.

An id both sides hold joins exactly: `on: { tconst: 'imdb' }` matches the dataset's IMDb column to an `imdb` tag fetched from Wikidata (P345). Other ids work the same way: ISBN, MusicBrainz, ISO.

Then `combine` builds each tag from the sources, in the order written:
- `first` (the default) takes the first source with a value.
- `union` merges lists that complement each other.
- `vote` takes the value most sources agree on.
- `conflict: 'disjoint'` reports lists only when they share nothing.
- `tolerance` allows numbers to differ slightly.

`derive` computes counts and yes/no flags after the overrides. Helpers in `merge.mjs`:
- `terms(text, { cow: /cow/ })` maps free text to labels;
- `countryCodes("Greece, Cyprus")` turns names into ISO codes.

**4. Score the rules.** For each tag, compare a few source orders and modes against a few dozen answers you know, and keep the best. In the cheese list:
- Wikidata's itemised milk beat cheese.com's (which lists every milk any producer uses);
- a vote fixed the cheeses where Wikidata names one milk;
- labels that only record presence (cheese.com's "whey", "fresh", "blue") must return true or nothing. Their silence isn't a "no".

**5. Review only the disagreements.** `pool:build` writes every fact the sources disagree on to `.cache/reports/<id>.conflicts.json`, and `pool:check` lists those in the top 300 that no override settles yet. That list, plus facts no source has, is the whole manual review. For cheese it was 27 facts, instead of reading 230 cheeses.

**Licensing:** bake in facts only (tags), never descriptions or images. Credit each source with `homepage` and `license`; credits go in the built list's `source`. Respect terms and robots.txt. Every download is cached in `.cache/files` for 30 days.

## Checking facts the sources lack

| Domain | Check against |
|---|---|
| TV, film | infoboxes; TVmaze; Oscars database |
| Music | MusicBrainz (CC0); Discogs dumps (CC0); chart archives |
| Theatre | IBDB, Playbill |
| People, events | Wikipedia; Britannica |
| Literature | Open Library (CC0); publishers |
| Sport | federation records |
| Geography | GeoNames (CC BY); Natural Earth; UN and national statistics |
| Species | Catalogue of Life / GBIF; Reptile Database; IUCN Red List |
| Science | IUPAC, IAU, NIST, NASA |
| Food | EU eAmbrosia; cheese.com |

## Familiarity

- **Theme familiarity (seasonal, topical):** general fame isn't the same as fame within the theme. Eyes Wide Shut is a famous film set at Christmas, but nobody names it as a Christmas film. A `pageviews: ['202509', '202512']` source fetches each article's monthly views. Its `pop` (for example, December's excess over the autumn months, ×12), with `popFit: false` and `popWeight: 3`, makes familiarity mostly what people look up in season. The fetch is about 1 article a second, because Wikimedia rate-limits; it's cached for good.
- **Dataset signals:** a source's own popularity field (votes, followers, ratings), given as `pop: (r) => …`, is fitted onto the same scale as views and blended in. Answers only a dataset has get that signal, or the list's floor.
- **QRank** (CC0): a year of pageviews over all Wikipedias per item, downloaded once (125 MB, reused 30 days) and looked up in one pass. Blended with a sitelinks estimate (geometric mean); unlisted items get the estimate halved. `pop` = cube root, so picks (`pop ^ 3`) follow views.
- **Plain words** (animals, foods): word-frequency lists (`wordfreq`) are the closest substitute.
- **Famous for something else** (a politician who painted): exclude in the config or damp with `popScale`.

## Aliases

Wikidata's English aliases come in automatically. Add through the overrides what players type: abbreviations (*GoT*, *NYC*), with and without "The", original-language titles, nicknames, misspellings autocorrect misses. Avoid very short aliases; autocorrect checks aliases too.

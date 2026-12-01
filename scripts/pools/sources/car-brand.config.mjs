// Car brands: every automobile manufacturer or car brand on Wikidata with a Wikipedia article.
// Motorcycle-, truck-, bus-only makers, racing constructors and tuners are left out (a company
// that also makes cars, like BMW or Honda, stays). A declarative config (see declarative.mjs).

/** Named after a founder or founding family (true) or after something else (false), by Wikidata id. */
const FOUNDER_NAME = {
  Q53268: true, // Toyota: the Toyoda family (Kiichiro Toyoda)
  Q9584: true, // Honda: Soichiro Honda
  Q181642: true, // Suzuki: Michio Suzuki
  Q35996: true, // Mazda: founder Jujiro Matsuda (and the god Ahura Mazda, Mazda says)
  Q1544189: true, // Mitsuoka: Susumu Mitsuoka
  Q20165: false, // Nissan: Nihon Sangyo, "Japan Industries"
  Q172741: false, // Subaru: the Pleiades star cluster
  Q1051297: false, // Subaru Corporation
  Q36033: false, // Mitsubishi: "three diamonds"
  Q29803: false, // Isuzu: the Isuzu River
  Q27511: false, // Daihatsu: "Hatsudoki" (engine) + Osaka
  Q867667: false, // Hino: the town of Hino
  Q35919: false, // Lexus: a coined name
  Q53097: false, // Acura: a coined name
  Q29714: false, // Infiniti: a coined name
}

export default {
  id: 'car-brand',
  title: 'Car brands',
  rules:
    'A car brand: an automobile manufacturer or car brand (Wikidata classes Q786820, Q10429667 or subtypes) covered by 1+ Wikipedias, past or present. Makers only of motorcycles, trucks or buses, racing constructors and tuners are left out unless they also make cars. countries = country of the company. founded = year founded. defunct = the company or brand has ended. parent = parent company (Volkswagen Group, Stellantis…). Yes/no facts come from Wikipedia categories (see categoryTags).',
  minLinks: 1,
  // Tesla and Peugeot are filed on Wikidata as plain companies, so they're added by id.
  where: `{ ?item wdt:P31 ?via . ?via wdt:P279? wd:Q786820 . FILTER(?via NOT IN (wd:Q15081030, wd:Q2005696, wd:Q108460239, wd:Q15648574, wd:Q1422683, wd:Q17027266)) } UNION { ?item wdt:P31 ?via . ?via wdt:P279? wd:Q10429667 . } UNION { VALUES ?item { wd:Q478214 wd:Q6742 } }`,
  facts: [
    { tag: 'countries', prop: 'P17', kind: 'country' },
    { tag: 'founded', prop: 'P571', kind: 'year' },
    { tag: 'defunct', prop: 'P576', kind: 'has' },
    { tag: 'parent', prop: 'P749', kind: 'category', lowercase: false },
    { tag: 'makes', prop: 'P1056', kind: 'category' },
    { tag: 'namedAfter', prop: 'P138', kind: 'has' },
  ],
  // Yes/no facts from the answers' Wikipedia categories (see pool:probe --categories).
  categoryTags: {
    luxury: /^Luxury motor vehicle manufacturers$/,
    sports: /^Sports car manufacturers$/,
    electric: /[Ee]lectric vehicle manufacturers/,
    defunctCat: /^Defunct /,
    stellantis: /^Stellantis brands$/,
    gm: /^General Motors marques$/,
  },
  derive(t, _data, a) {
    t.defunct = !!(t.defunct || t.defunctCat)
    delete t.defunctCat
    // Named after its founder or founding family, checked by hand (Wikidata's "named after" is
    // patchy: it misses Adam Opel). Japanese makers so far; unknown elsewhere.
    if (a.id in FOUNDER_NAME) t.founderName = FOUNDER_NAME[a.id]
    return t
  },
}

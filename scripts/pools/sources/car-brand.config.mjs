// Car brands: every automobile manufacturer or car brand on Wikidata with a Wikipedia article.
// Motorcycle-, truck-, bus-only makers, racing constructors and tuners are left out (a company
// that also makes cars, like BMW or Honda, stays). A declarative config (see declarative.mjs).

/** Brands named after a person (a founder, or someone else: Tesla, Lincoln, Cadillac, Pontiac). Audi is Latin for "Horch", founder August Horch's surname. */
const PERSON_NAMED = new Set(
  ['Ford Motor Company', 'Ferrari', 'Porsche', 'Lamborghini', 'Bugatti', 'Chevrolet', 'Dodge', 'Chrysler', 'Citroën', 'Peugeot', 'Renault', 'Opel', 'Mercedes-Benz', 'Tesla', 'Lincoln Motor Company', 'Cadillac', 'Pontiac', 'Toyota', 'Honda', 'Suzuki Motor Corporation', 'Mazda', 'Maserati', 'Aston Martin Lagonda', 'Rolls-Royce Motor Cars', 'Bentley', 'McLaren Automotive', 'Škoda Auto', 'Holden', 'Buick', 'Oldsmobile', 'Tata Motors Limited', 'Mahindra & Mahindra', 'Koenigsegg', 'Pagani Automobili', 'DeLorean Motor Company', 'Studebaker', 'Duesenberg', 'Packard', 'Maybach', 'Daimler-Benz', 'Mitsuoka Motor', 'Rimac Automobili', 'Morgan Motor Company', 'Abarth', 'Lancia', 'Ferrari N.V.', 'Mercedes-Benz Group', 'Groupe PSA', 'Donkervoort', 'Rolls-Royce Limited', 'Messerschmitt', 'Audi', 'Ford of Britain', 'Bianchi Bicycles', 'Bertone', 'Abt Sportsline']
    .map((n) => n.toLowerCase()),
)
/** Brands named after a place, a word, an animal or initials. */
const THING_NAMED = new Set(
  ['BMW', 'Volkswagen', 'Jaguar Cars', 'Volvo Cars', 'Saab Automobile', 'Nissan', 'Hyundai Motor Company', 'Kia', 'Subaru', 'Mitsubishi Motors', 'Isuzu', 'Lexus', 'Acura', 'Infiniti', 'Genesis Motor', 'Jeep', 'Land Rover', 'Mini', 'Smart', 'Dacia', 'BYD Auto', 'Geely', 'Polestar', 'Rivian Automotive', 'Lucid Motors', 'Daihatsu', 'Fiat', 'SEAT', 'Lotus Cars', 'Vauxhall', 'GMC', 'Ram Trucks', 'Hummer', 'Lada', 'Maruti Suzuki', 'Alpine', 'Cupra', 'Chery', 'Great Wall Motor', 'Nio Inc.', 'XPeng', 'Hino Motors', 'Infiniti', 'DS Automobiles', 'Saturn Corporation', 'Plymouth', 'Scion', 'Hispano-Suiza', 'Trabant', 'Lynk & Co', 'General Motors', 'Volkswagen Group', 'Stellantis', 'Stellantis North America', 'Waymo', 'AvtoVAZ', 'GAZ', 'Togg', 'KG Mobility', 'DAF', 'FN Herstal', 'Dongfeng Motor Corporation', 'Changan Automobile', 'Zeekr', 'American Motors Corporation', 'Moskvitch', 'ZAZ', 'AC', 'Avia', 'Autosan']
    .map((n) => n.toLowerCase()),
)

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
  // The brand players know: "Ford Motor Company" → "Ford", "Audi AG" → "Audi", "Volvo Cars" → "Volvo",
  // "Lamborghini" stays. The full company name stays an alias. (Name facts, like one-word names,
  // then judge the name players type.)
  cleanName: (n) => {
    const brand = n.replace(/(\s+(Motor Company|Motor Corporation|Motor Co\.|Motors|Motor|Cars|Automobiles|Automobili|Automotive|Automobile|AG|S\.p\.A\.|SpA|Limited|Ltd\.?|Inc\.?|Corporation|Company|Auto|Holdings|N\.V\.))+$/, '').replace(/,$/, '').trim()
    // "General Motors" stays whole: "General" alone isn't the brand.
    return /^(General|American|British|United|National|Standard|International|Hindustan|Premier)$/.test(brand) ? n : brand
  },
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
    // Named after a person (Ford, Ferrari, Tesla, Cadillac) or after a place, word, animal or
    // initials (BMW, Jaguar, Volvo, Nissan): two named sides, checked by hand for the best known.
    const names = [a.name, ...(a.aliases ?? [])].map((n) => n.toLowerCase())
    if (names.some((n) => PERSON_NAMED.has(n))) t.personName = true
    else if (names.some((n) => THING_NAMED.has(n))) t.personName = false
    return t
  },
}

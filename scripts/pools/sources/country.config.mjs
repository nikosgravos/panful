// Countries: every present-day sovereign state on Wikidata (197), named as on English Wikipedia
// ("China", not "People's Republic of China"). A declarative config (see declarative.mjs).

// Countries whose capital is not their biggest city (city proper), and ones where it depends on the count.
const CAPITAL_NOT_LARGEST = new Set(['united states', 'canada', 'australia', 'new zealand', 'brazil', 'turkey', 'china', 'switzerland', 'morocco', 'vietnam', 'pakistan', 'kazakhstan', 'united arab emirates', 'south africa', 'philippines', 'malta', 'nigeria', 'ivory coast', 'tanzania', 'myanmar', 'bolivia', 'benin', 'sri lanka', 'belize', 'the gambia', 'burundi', 'equatorial guinea', 'liechtenstein', 'san marino', 'palau', 'federated states of micronesia', 'india', 'taiwan'])
const CAPITAL_UNSURE = new Set(['belgium', 'syria', 'cameroon', 'ecuador', 'sudan', 'eswatini', 'trinidad and tobago', 'nauru'])

// Countries that have hosted the Summer Olympics, 1896–2024 (Moscow 1980 counts for Russia; Los
// Angeles 2028 is still to come).
const SUMMER_OLYMPICS = new Set(['greece', 'france', 'united states', 'united kingdom', 'sweden', 'belgium', 'netherlands', 'germany', 'finland', 'australia', 'italy', 'japan', 'mexico', 'canada', 'russia', 'south korea', 'spain', 'china', 'brazil'])

const MONARCHIES = new Set(
  [
    // Europe
    'Andorra', 'Belgium', 'Denmark', 'Liechtenstein', 'Luxembourg', 'Monaco', 'Kingdom of the Netherlands', 'Netherlands', 'Norway', 'Spain', 'Sweden', 'United Kingdom', 'Vatican City',
    // Asia
    'Bahrain', 'Bhutan', 'Brunei', 'Cambodia', 'Japan', 'Jordan', 'Kuwait', 'Malaysia', 'Oman', 'Qatar', 'Saudi Arabia', 'Thailand', 'United Arab Emirates',
    // Africa
    'Eswatini', 'Lesotho', 'Morocco',
    // Oceania
    'Australia', 'New Zealand', 'Papua New Guinea', 'Solomon Islands', 'Tonga', 'Tuvalu',
    // The Americas
    'Antigua and Barbuda', 'The Bahamas', 'Belize', 'Canada', 'Grenada', 'Jamaica', 'Saint Kitts and Nevis', 'Saint Lucia', 'Saint Vincent and the Grenadines',
  ].map((n) => n.toLowerCase()),
)

export default {
  id: 'country',
  title: 'Countries',
  rules:
    'A country: a present-day sovereign state on Wikidata (instance of Q3624078, not dissolved), 197 in all, including partly recognised states such as Taiwan, Kosovo and Palestine. Named by English Wikipedia title. continent = continent(s) on Wikidata. population = latest figure. areaKm2 = area. drives = side of the road traffic drives on. Yes/no facts (landlocked, island, EU, monarchy) come from Wikipedia categories (see categoryTags).',
  minLinks: 1,
  names: 'wikipedia',
  where: `?item wdt:P31 wd:Q3624078 . FILTER NOT EXISTS { ?item wdt:P576 ?end }`,
  facts: [
    { tag: 'continent', prop: 'P30', kind: 'category' },
    { tag: 'population', prop: 'P1082', kind: 'number' },
    { tag: 'areaKm2', prop: 'P2046', kind: 'number' },
    { tag: 'drives', prop: 'P1622', kind: 'category' },
    { tag: 'capital', prop: 'P36', kind: 'category', lowercase: false },
    { tag: 'government', prop: 'P122', kind: 'category' },
  ],
  // Yes/no facts from the answers' Wikipedia categories (see pool:probe --categories).
  categoryTags: {
    landlocked: /^Landlocked countries$/,
    island: /^Island countries$/,
    eu: /^Member states of the European Union$/,
    nato: /^Member states of NATO$/,
    commonwealth: /^Member states of the Commonwealth of Nations$/,
    englishOfficial: /^Countries and territories where English is an official language$/,
    g20: /^G20 members$/,
  },
  derive(t, _data, a) {
    t.drivesLeft = (t.drives ?? []).some((d) => /left/.test(d))
    // Wikidata's government types miss some monarchies (Belgium) and some countries, so this is the
    // list of the 43 present-day monarchies (December 2026), including the Commonwealth realms.
    t.monarchy = MONARCHIES.has(a.name.toLowerCase())
    t.continents = [...new Set((t.continent ?? []).map((c) => c.replace(/ /g, '-')).filter((c) => c !== 'eurasia'))]
    // Is the capital the biggest city (city proper)? False where another city is bigger (New York,
    // Toronto, Sydney, São Paulo, Istanbul, Shanghai, Zürich); no value where it depends on how a city
    // is counted (Delhi or Mumbai, Brussels or Antwerp, Taipei or New Taipei).
    const name = a.name.toLowerCase()
    if (!CAPITAL_UNSURE.has(name)) t.capitalLargest = !CAPITAL_NOT_LARGEST.has(name)
    t.summerOlympics = SUMMER_OLYMPICS.has(name)
    return t
  },
}

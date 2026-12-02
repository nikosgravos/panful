// Fast-food chains: every fast-food restaurant chain on Wikidata with a Wikipedia article
// (ice-cream parlour chains such as Häagen-Dazs left out). A declarative config (see declarative.mjs).

// Chains named after a person (founders, their families, initials, fictional characters), checked
// by hand for the best-known chains. Other possessive names ("Bob's …") and the unsure ones have no value.
const NAMED_FOR_PERSON = new Set([
  "McDonald's", "Wendy's", "Carl's Jr.", "Papa John's", 'Taco Bell', 'A&W Restaurants', "Arby's", "Hardee's", "Church's Texas Chicken",
  'Popeyes', "Long John Silver's", 'Little Caesars', "Culver's", "Jimmy John's", "Zaxby's", "Dave's Hot Chicken", "Freddy's Frozen Custard & Steakburgers",
  'Tim Hortons', 'Wimpy', "Marco's Pizza", "Papa Murphy's", 'Wahlburgers', "Nathan's Famous", 'Sbarro', 'Hesburger',
])
const UNSURE = new Set(['Five Guys', "Harvey's", 'Max Hamburgers', "Captain D's", 'Bojangles', 'Del Taco'])
export default {
  id: 'fast-food',
  title: 'Fast-food chains',
  rules:
    'A fast-food chain: an instance of "fast food restaurant chain" (or a subtype) on Wikidata, covered by 1+ Wikipedias; ice-cream parlour chains are left out. countries = country of the company. founded = year founded. makes = products on Wikidata. Yes/no facts (burgers, pizza, chicken, coffee) come from Wikipedia categories (see categoryTags).',
  minLinks: 1,
  where: `?item wdt:P31 ?via . ?via wdt:P279? wd:Q18509232 . FILTER(?via NOT IN (wd:Q76220181))`,
  facts: [
    { tag: 'countries', prop: 'P17', kind: 'country' },
    { tag: 'founded', prop: 'P571', kind: 'year' },
    { tag: 'makes', prop: 'P1056', kind: 'category' },
    { tag: 'parent', prop: 'P749', kind: 'category', lowercase: false },
  ],
  // Each chain's English Wikipedia infobox ({{Infobox company}}): number of restaurants.
  sources: { infobox: { infobox: /company/ } },
  // Yes/no facts from the answers' Wikipedia categories (see pool:probe --categories).
  categoryTags: {
    usCat: /^Fast-food chains of the United States$/,
    burgers: /hamburger restaurants$/,
    chicken: /poultry restaurants$|^Chicken chains/,
    pizza: /^Pizza (franchises|chains)/,
    mexican: /Mexican restaurants$/,
    sandwiches: /sandwich restaurants$/,
    californiaOrigin: /establishments in California$/,
    coffee: /^Coffeehouse chains|^Doughnut shops|^Coffee companies|^Bakery cafés/,
  },
  derive(t, data, a) {
    // Restaurants worldwide: the infobox's num_locations ("43,477 (2024)"); overrides settle the famous ones.
    // ("4,455 (US domestic, 2018), 6,800 (global)" → the largest figure, years in brackets dropped.)
    const loc = String(data.infobox?.num_locations ?? '').replace(/\([^)]*\)/g, '')
    const nums = (loc.match(/\d{1,3}(?:,\s?\d{3})+|\d+/g) ?? []).map((x) => Number(x.replace(/[,\s]/g, '')))
    if (t.locations === undefined && nums.length) t.locations = Math.max(...nums)
    t.usOrigin = (t.countries ?? []).includes('us') || !!t.usCat
    delete t.usCat
    // A name fact: McDonald's, Wendy's, Domino's, Carl's Jr.
    t.possessiveName = /['’]/.test(a.name)
    // Named after a person, real or fictional (McDonald's, Wendy's, Taco Bell after Glen Bell, A&W
    // after Allen and Wright, Popeyes after Popeye Doyle) or after its food, a place or an idea.
    if (t.namedForPerson === undefined && !UNSURE.has(a.name) && (NAMED_FOR_PERSON.has(a.name) || !t.possessiveName)) t.namedForPerson = NAMED_FOR_PERSON.has(a.name)
    // What it mainly sells: a type with named sides ("A burger chain" / "A chicken chain").
    const FOOD = [['burgers', t.burgers], ['chicken', t.chicken], ['pizza', t.pizza], ['mexican', t.mexican], ['sandwiches', t.sandwiches], ['coffee & donuts', t.coffee]]
    const food = FOOD.find(([, yes]) => yes)
    if (food) t.food = food[0]
    return t
  },
}

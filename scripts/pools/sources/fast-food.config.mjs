// Fast-food chains: every fast-food restaurant chain on Wikidata with a Wikipedia article
// (ice-cream parlour chains such as Häagen-Dazs left out). A declarative config (see declarative.mjs).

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
  // Yes/no facts from the answers' Wikipedia categories (see pool:probe --categories).
  categoryTags: {
    usCat: /^Fast-food chains of the United States$/,
    burgers: /hamburger restaurants$/,
    chicken: /poultry restaurants$|^Chicken chains/,
    pizza: /^Pizza (franchises|chains)/,
    mexican: /Mexican restaurants$/,
    sandwiches: /sandwich restaurants$/,
    californiaOrigin: /establishments in California$/,
  },
  derive(t, _data, a) {
    t.usOrigin = (t.countries ?? []).includes('us') || !!t.usCat
    delete t.usCat
    // A name fact: McDonald's, Wendy's, Domino's, Carl's Jr.
    t.possessiveName = /['’]/.test(a.name)
    return t
  },
}

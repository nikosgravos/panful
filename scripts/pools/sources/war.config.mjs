// Wars: every war on Wikidata (any subclass of war), plus armed conflicts whose English name
// says "War" (Wikidata files the Russo-Turkish War of 1877–1878 as an armed conflict), covered
// by 3+ Wikipedias. Answers are named by their English Wikipedia titles.
import { maxOf, minOf, sparql, qid, uniq } from '../lib.mjs'

const CIVIL = 'Q8465' // civil war
const INDEPENDENCE = 'Q21994376' // war of independence
const WORLD = 'Q103495' // world war
const CONTINENT = { Q15: 'africa', Q48: 'asia', Q46: 'europe', Q49: 'north-america', Q18: 'south-america', Q538: 'oceania', Q55643: 'oceania', Q3960: 'oceania' }

export default {
  id: 'war',
  title: 'Wars',
  rules:
    'A war (any kind of war on Wikidata: civil wars, wars of independence, world wars, colonial wars …, and armed conflicts whose English name says "War"), not a battle, campaign or front. Names are English Wikipedia article titles. startYear and endYear from Wikidata (start and end time); endYear is absent while a war is ongoing. years = endYear − startYear. continents = where it was fought (from its continent, location and countries). civil = a civil war; independence = a war of independence. hyphen = its name contains a hyphen or dash (Franco-Prussian War), not counting a bracketed disambiguation or a date range.',
  minLinks: 3,
  names: 'wikipedia',
  where: [
    `?item wdt:P31/wdt:P279* wd:Q198 .`,
    `?item wdt:P31 wd:Q350604 ; rdfs:label ?warLabel . FILTER(LANG(?warLabel) = "en" && CONTAINS(?warLabel, " War")) FILTER NOT EXISTS { ?item wdt:P31/wdt:P279* wd:Q198 }`,
  ],
  props: { P31: 'item', P580: 'time', P582: 'time', P585: 'time', P30: 'item', P17: 'item', P276: 'item' },
  refs: { P276: { P30: 'item', P17: 'item' } },
  async prepare() {
    // Every class under civil war / war of independence (e.g. "Chinese Civil War" is an instance of a subclass).
    const sub = async (q) => new Set((await sparql(`SELECT ?c WHERE { ?c wdt:P279* wd:${q} }`)).map((r) => qid(r.c)))
    return { civil: await sub(CIVIL), independence: await sub(INDEPENDENCE), world: await sub(WORLD) }
  },
  map({ label, f, ref, ctx }) {
    const startYear = minOf([...f('P580'), ...f('P585')])
    if (startYear === undefined) return null
    const endYear = maxOf(f('P582'))
    const classes = f('P31')
    const countryContinents = (ids) => ids.flatMap((c) => ctx.countries.get(c)?.continents ?? [])
    const continents = uniq([
      ...f('P30').map((c) => CONTINENT[c]).filter(Boolean),
      ...countryContinents(f('P17')),
      ...f('P276').flatMap((p) => [...ref('P276', 'P30', p).map((c) => CONTINENT[c]).filter(Boolean), ...countryContinents(ref('P276', 'P17', p))]),
    ])
    // The name without a bracketed disambiguation or date ranges ("1808–1809").
    const core = label.replace(/\s*\([^()]*\)\s*$/, '').replace(/\d\s*[-‐‑–—]\s*\d/g, '')
    const tags = {
      startYear,
      ...(endYear !== undefined && endYear >= startYear ? { endYear, years: endYear - startYear } : {}),
      ...(continents.length ? { continents } : {}),
      civil: classes.some((c) => ctx.civil.has(c)),
      independence: classes.some((c) => ctx.independence.has(c)),
      world: classes.some((c) => ctx.world.has(c)),
      // A hyphen or dash in the name, as in Franco-Prussian War or Spanish–American War.
      hyphen: /[-‐‑–—]/.test(core),
    }
    return { tags, disambig: startYear }
  },
}

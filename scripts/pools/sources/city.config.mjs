// Cities: every city on Wikidata with 100,000+ people, covered by 2+ Wikipedias.
import { latest, minOf, qid, sparql } from '../lib.mjs'

export default {
  id: 'city',
  title: 'Cities',
  rules:
    'A city (not a country, region or district) with a population of 100,000 or more. country = the country it is in today (ISO code). population = the latest figure on Wikidata, city proper (not the metro area). capital = the national capital today. coastal = on a sea, ocean, bay, gulf, strait or estuary (Wikidata "located in or next to body of water"), false when it names only rivers or lakes. elevation in metres; lat = latitude (negative is south of the equator).',
  minLinks: 2,
  // Any subclass of city, or of "city of the United States" (Wikidata's US classes, e.g. "charter
  // city of California" for Los Angeles, don't all lead to city), plus big-city classes.
  where: `?item wdt:P1082 ?people . FILTER(?people >= 100000) { ?item wdt:P31/wdt:P279* wd:Q515 . } UNION { ?item wdt:P31/wdt:P279* wd:Q1093829 . } UNION { VALUES ?class { wd:Q1549591 wd:Q1637706 wd:Q5119 wd:Q200250 wd:Q748149 } ?item wdt:P31 ?class . }`,
  props: { P206: 'item', P17: 'item', P1082: 'dated', P2044: 'si', P625: 'coord', P571: 'time' },
  async prepare() {
    const rows = await sparql(`SELECT ?city WHERE { ?country wdt:P36 ?city ; wdt:P297 ?iso . }`)
    // Seas, oceans, bays, gulfs, straits and estuaries that big cities stand on (for coastal).
    const coasts = await sparql(`SELECT DISTINCT ?w WHERE { ?city wdt:P206 ?w ; wdt:P1082 ?p . FILTER(?p >= 100000) ?w wdt:P31/wdt:P279* ?c . VALUES ?c { wd:Q165 wd:Q9430 wd:Q39594 wd:Q1322134 wd:Q37901 wd:Q187223 } }`)
    return { capitals: new Set(rows.map((r) => qid(r.city))), coasts: new Set(coasts.map((r) => qid(r.w))) }
  },
  map({ id, f, ctx }) {
    const country = f('P17').map((c) => ctx.countries.get(c)).find(Boolean)
    const population = latest(f('P1082'))
    if (!country || !population || population < 100000) return null
    const coord = f('P625')[0]
    // Elevation in SI units (metres): Wikidata stores some in feet.
    const elevation = f('P2044')[0]
    const founded = minOf(f('P571'))
    const tags = {
      country: country.iso,
      continents: country.continents,
      population: Math.round(population),
      capital: ctx.capitals.has(id),
      // On the coast (by a sea, ocean, bay or gulf) or inland (only rivers and lakes); no value when
      // Wikidata names no water at all.
      ...(f('P206').length ? { coastal: f('P206').some((w) => ctx.coasts.has(w)) } : {}),
      ...(elevation !== undefined ? { elevation: Math.round(elevation) } : {}),
      ...(coord ? { lat: Math.round(coord.lat * 100) / 100 } : {}),
      ...(founded !== undefined ? { founded } : {}),
    }
    return { tags, disambig: country.iso.toUpperCase() }
  },
}

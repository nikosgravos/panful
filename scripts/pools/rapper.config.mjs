// Rappers: every person on Wikidata whose occupation is rapper, plus hip-hop groups, covered by
// 5+ Wikipedias.
import { maxOf, minOf, qid, sparql } from './lib.mjs'

const HUMAN = 'Q5'
const FEMALE = ['Q6581072', 'Q1052281']

export default {
  id: 'rapper',
  title: 'Rappers',
  rules:
    'A rapper (anyone whose occupation on Wikidata is rapper, including actors and singers who rap) or a hip-hop group. group = a group or duo, not a solo rapper. birthYear and deathYear for people; alive = no death year. bornIn = the present-day country of their birthplace (ISO code). female from sex or gender (people only). lil = the stage name starts with "Lil" (Lil Wayne, Lil\' Kim). formed = the year a group formed.',
  minLinks: 5,
  where: [
    // People who rap.
    `?item wdt:P106 wd:Q2252262 ; wdt:P31 wd:Q5 .`,
    // Groups whose genre is hip hop or a subgenre (Wu-Tang Clan, Migos, OutKast …).
    `?item wdt:P136 ?g . ?g wdt:P279* wd:Q11401 . ?item wdt:P31 ?c . ?c wdt:P279* wd:Q215380 .`,
  ],
  props: { P31: 'item', P569: 'time', P570: 'time', P571: 'time', P19: 'item', P21: 'item', P495: 'item' },
  refs: { P19: { P17: 'item' } },
  async prepare() {
    const rows = await sparql(`SELECT DISTINCT ?c WHERE { VALUES ?root { wd:Q215380 wd:Q2088357 } ?c wdt:P279* ?root }`)
    return { groups: new Set(rows.map((r) => qid(r.c))) }
  },
  map({ label, f, ref, ctx }) {
    const human = f('P31').includes(HUMAN)
    const group = !human && f('P31').some((c) => ctx.groups.has(c))
    if (!human && !group) return null
    const lil = /^lil'?\s/i.test(label)
    if (group) {
      const formed = minOf(f('P571'))
      const origin = f('P495').map((c) => ctx.countries.get(c)?.iso).find(Boolean)
      return { tags: { group: true, lil, ...(formed !== undefined ? { formed } : {}), ...(origin ? { bornIn: origin } : {}) }, disambig: formed }
    }
    const birthYear = minOf(f('P569'))
    if (birthYear === undefined) return null
    const deathYear = maxOf(f('P570'))
    const place = f('P19')[0]
    const country = place ? ref('P19', 'P17', place).map((c) => ctx.countries.get(c)).find(Boolean) : undefined
    const tags = {
      group: false,
      lil,
      birthYear,
      alive: deathYear === undefined,
      ...(deathYear !== undefined ? { deathYear } : {}),
      ...(country ? { bornIn: country.iso } : {}),
      female: f('P21').some((g) => FEMALE.includes(g)),
    }
    return { tags, disambig: birthYear }
  },
}

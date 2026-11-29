// Painters: every person on Wikidata with painter as an occupation, covered by 6+ Wikipedias.
// People famous mainly for something else (politicians, musicians, actors, writers) are left
// out unless Wikidata ties them to an art movement, so "Name a painter" stays about painters.
import { maxOf, minOf, uniq } from './lib.mjs'

const FAMOUS_ELSEWHERE = [
  'Q82955', // politician
  'Q189290', // military officer
  'Q47064', // military personnel
  'Q177220', // singer
  'Q639669', // musician
  'Q488205', // singer-songwriter
  'Q36834', // composer
  'Q33999', // actor
  'Q10800557', // film actor
  'Q2526255', // film director
  'Q36180', // writer
  'Q49757', // poet
  'Q6625963', // novelist
  'Q116', // monarch
]

export default {
  id: 'painter',
  title: 'Painters',
  rules:
    'A person known as a painter. bornIn = the present-day country of their birthplace (ISO code); continents from that. birthYear and deathYear from Wikidata (circa dates use the stated year). female from sex or gender. movements = Wikidata art movements (item ids). Living painters have no deathYear.',
  minLinks: 6,
  viewsTop: 1500,
  where: `?item wdt:P106 wd:Q1028181 ; wdt:P31 wd:Q5 .`,
  props: { P106: 'item', P135: 'item', P19: 'item', P569: 'time', P570: 'time', P21: 'item' },
  refs: { P19: { P17: 'item' } },
  map({ f, ref, ctx }) {
    const movements = uniq(f('P135'))
    if (!movements.length && f('P106').some((o) => FAMOUS_ELSEWHERE.includes(o))) return null
    const place = f('P19')[0]
    const country = place ? ref('P19', 'P17', place).map((c) => ctx.countries.get(c)).find(Boolean) : undefined
    const birthYear = minOf(f('P569'))
    const deathYear = maxOf(f('P570'))
    const tags = {
      ...(country ? { bornIn: country.iso, continents: country.continents } : {}),
      ...(birthYear !== undefined ? { birthYear } : {}),
      ...(deathYear !== undefined ? { deathYear } : {}),
      ...(birthYear !== undefined && deathYear !== undefined ? { ageAtDeath: deathYear - birthYear } : {}),
      female: f('P21').some((g) => g === 'Q6581072' || g === 'Q1052281'),
      ...(movements.length ? { movements } : {}),
    }
    return { tags, disambig: birthYear ?? country?.iso.toUpperCase() }
  },
}

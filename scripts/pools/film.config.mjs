// Films: every feature, animated and documentary film on Wikidata covered by 8+ Wikipedias.
import { maxOf, minOf, qid, sparql, uniq } from './lib.mjs'

const ANIMATED = ['Q202866', 'Q581714', 'Q1107', 'Q28968258', 'Q11425']
const DOCUMENTARY = ['Q93204', 'Q622402']
const NOT_OSCARS = ['Q19020', 'Q5612767', 'Q23905188'] // the ceremony itself, a Goya edition, "Oscar nomination"

export default {
  id: 'film',
  title: 'Films',
  rules:
    'A film released in cinemas, on TV or streaming (shorts with an article count). year = first release anywhere. countries = countries of origin. minutes = running time of the main cut. oscars = Academy Award categories won (honorary awards included). sequel = it follows an earlier film; basedOn = adapted from another work.',
  minLinks: 8,
  viewsTop: 1500,
  where: `VALUES ?class { wd:Q11424 wd:Q202866 wd:Q24869 wd:Q93204 wd:Q229390 } ?item wdt:P31 ?class .`,
  props: { P31: 'item', P136: 'item', P495: 'item', P577: 'time', P2047: 'si', P144: 'item', P155: 'item', P166: 'item', P462: 'item' },
  async prepare() {
    const rows = await sparql(`SELECT ?x WHERE { ?x wdt:P1027 wd:Q212329 }`)
    return { oscars: new Set(rows.map((r) => qid(r.x)).filter((x) => !NOT_OSCARS.includes(x))) }
  },
  map({ f, ctx }) {
    const countries = uniq(f('P495').map((c) => ctx.countries.get(c)?.iso).filter(Boolean))
    const year = minOf(f('P577'))
    const seconds = maxOf(f('P2047'))
    const kinds = [...f('P31'), ...f('P136')]
    const tags = {
      animated: kinds.some((k) => ANIMATED.includes(k)),
      documentary: kinds.some((k) => DOCUMENTARY.includes(k)),
      ...(countries.length ? { countries } : {}),
      ...(year !== undefined ? { year } : {}),
      ...(seconds ? { minutes: Math.round(seconds / 60) } : {}),
      oscars: uniq(f('P166')).filter((a) => ctx.oscars.has(a)).length,
      sequel: f('P155').length > 0,
      basedOn: f('P144').length > 0,
      blackAndWhite: f('P462').includes('Q838368'),
    }
    return { tags, disambig: year ?? countries[0]?.toUpperCase() }
  },
}

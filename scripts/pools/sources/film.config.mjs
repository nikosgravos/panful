// Films: every feature, animated and documentary film on Wikidata covered by 8+ Wikipedias.
import { maxOf, minOf, qid, sparql, uniq } from '../lib.mjs'

const ANIMATED = ['Q202866', 'Q581714', 'Q1107', 'Q28968258', 'Q11425']
const DOCUMENTARY = ['Q93204', 'Q622402']
const HYBRID = new Set(['Q25110269']) // live-action/animated film
const NOT_OSCARS = ['Q19020', 'Q5612767', 'Q23905188'] // the ceremony itself, a Goya edition, "Oscar nomination"

export default {
  id: 'film',
  title: 'Films',
  rules:
    'A film released in cinemas, on TV or streaming (shorts with an article count). year = first release anywhere. countries = countries of origin. minutes = running time of the main cut. oscars = Academy Award categories won (honorary awards included). sequel = it follows an earlier film; basedOn = adapted from another work. franchise = has a sequel or prequel, or belongs to a named media franchise (a one-off film does not; loose groupings such as the Disney Animated Canon do not count). fantastical = science fiction, fantasy or superhero (any subgenre); otherwise set in the real world. comedy and horror likewise from the genre, subgenres included.',
  minLinks: 8,
  // Feature films, animated films, anime films (Studio Ghibli and the like), TV films, documentaries, 3D films.
  where: `VALUES ?class { wd:Q11424 wd:Q202866 wd:Q20650540 wd:Q24869 wd:Q93204 wd:Q229390 } ?item wdt:P31 ?class .`,
  props: { P31: 'item', P136: 'item', P495: 'item', P577: 'time', P2047: 'si', P144: 'item', P155: 'item', P156: 'item', P8345: 'item', P166: 'item', P462: 'item' },
  async prepare() {
    const rows = await sparql(`SELECT ?x WHERE { ?x wdt:P1027 wd:Q212329 }`)
    // Genres with all their subgenres (space opera is science fiction, a slasher is horror).
    const genre = async (roots) => new Set((await sparql(`SELECT DISTINCT ?g WHERE { VALUES ?r { ${roots.map((r) => 'wd:' + r).join(' ')} } ?g wdt:P279* ?r }`)).map((r) => qid(r.g)))
    return {
      oscars: new Set(rows.map((r) => qid(r.x)).filter((x) => !NOT_OSCARS.includes(x))),
      fantastical: await genre(['Q471839', 'Q157394', 'Q1535153', 'Q24925']), // science fiction, fantasy, superhero film; science fiction
      comedy: await genre(['Q157443']),
      horror: await genre(['Q200092']),
      // Animation in any form: animated film, anime, animation as a genre, and all their subclasses
      // (stop-motion, traditional, computer-animated, adult animated …).
      // Live-action/animated hybrids (Avatar, Space Jam, Roger Rabbit) are not animated films.
      animated: new Set([...(await genre(['Q202866', 'Q20650540', 'Q11425', 'Q1107', 'Q581714']))].filter((g) => !HYBRID.has(g))),
    }
  },
  map({ f, ctx }) {
    const countries = uniq(f('P495').map((c) => ctx.countries.get(c)?.iso).filter(Boolean))
    const year = minOf(f('P577'))
    const seconds = maxOf(f('P2047'))
    const kinds = [...f('P31'), ...f('P136')]
    const tags = {
      animated: kinds.some((k) => ANIMATED.includes(k) || ctx.animated.has(k)) && !kinds.some((k) => HYBRID.has(k)),
      documentary: kinds.some((k) => DOCUMENTARY.includes(k)),
      ...(countries.length ? { countries } : {}),
      ...(year !== undefined ? { year } : {}),
      ...(seconds ? { minutes: Math.round(seconds / 60) } : {}),
      oscars: uniq(f('P166')).filter((a) => ctx.oscars.has(a)).length,
      sequel: f('P155').length > 0,
      basedOn: f('P144').length > 0,
      blackAndWhite: f('P462').includes('Q838368'),
      // Real follow-ups only: a prequel or sequel, or a named media franchise. Not 'part of the
      // series', which also lists loose groupings like the Disney Animated Canon.
      franchise: f('P8345').length + f('P155').length + f('P156').length > 0,
      fantastical: f('P136').some((g) => ctx.fantastical.has(g)),
      comedy: f('P136').some((g) => ctx.comedy.has(g)),
      horror: f('P136').some((g) => ctx.horror.has(g)),
    }
    return { tags, disambig: year ?? countries[0]?.toUpperCase() }
  },
}

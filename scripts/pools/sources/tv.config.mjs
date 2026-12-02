// TV shows: every series, miniseries and programme on Wikidata covered by 4+ Wikipedias.
import { maxOf, minOf, qid, sparql, uniq } from '../lib.mjs'

const ANIMATED_CLASSES = ['Q117467246', 'Q63952888', 'Q117467240', 'Q113671041', 'Q581714']
// Streaming services: Netflix, Prime Video, Disney+, Hulu, Apple TV+, HBO Max, Paramount+, YouTube Premium, Crunchyroll.
const STREAMING = ['Q907311', 'Q4740856', 'Q54958752', 'Q1630304', 'Q62446736', 'Q65359104', 'Q27903045', 'Q18643737', 'Q1142035']
const ANIMATED_GENRES = ['Q581714', 'Q1107', 'Q202866', 'Q28968258', 'Q20650540', 'Q11425']

export default {
  id: 'tv',
  title: 'TV shows',
  rules:
    'A TV series, miniseries or programme (talk, reality, game and news shows count; award ceremonies do not). Revivals count towards seasons and end year; films and spin-offs are separate. countries = countries of origin (co-productions list all); continents = their continents. A miniseries is 1 season unless stated. lastYear is absent while a show is running or when Wikidata has no end date. comedy = true for comedies (sitcoms, sketch and animated comedies), false for dramas, from the genres (comedy-dramas, reality, news and children\'s programmes have neither). streaming = first shown on a streaming service (Netflix, Prime Video, Disney+, Hulu, Apple TV+, HBO Max, Paramount+, YouTube Premium, Crunchyroll); false when any original broadcaster is a TV channel (shows that later moved to streaming are false).',
  minLinks: 4,
  // Wikipedia categories for 20,000 shows take over an hour to fetch, and no tag uses them.
  categories: false,
  where: `VALUES ?class { wd:Q5398426 wd:Q117467246 wd:Q63952888 wd:Q1259759 wd:Q15416 wd:Q526877 wd:Q117467240 wd:Q113671041 } ?item wdt:P31 ?class .`,
  props: { P31: 'item', P136: 'item', P449: 'item', P495: 'item', P580: 'time', P582: 'time', P577: 'time', P2437: 'quantity', P1113: 'quantity' },
  async prepare() {
    // Comedy and drama genres with all their subgenres (sitcom, sketch comedy; crime drama, medical drama).
    const sub = async (roots) => new Set((await sparql(`SELECT DISTINCT ?g WHERE { VALUES ?r { ${roots.map((r) => 'wd:' + r).join(' ')} } ?g wdt:P279* ?r }`)).map((r) => qid(r.g)))
    return { comedy: await sub(['Q40831', 'Q170238']), drama: await sub(['Q130232', 'Q1567']) }
  },
  map({ label, f, ctx }) {
    // Award ceremonies and yearly editions ("91st Academy Awards") are broadcasts, not shows.
    if (/^\d+(st|nd|rd|th) /.test(label)) return null
    const countries = uniq(f('P495').map((c) => ctx.countries.get(c)?.iso).filter(Boolean))
    const firstYear = minOf([...f('P580'), ...f('P577')])
    const lastYear = maxOf(f('P582'))
    const miniseries = f('P31').includes('Q1259759')
    // A miniseries is one season unless Wikidata says otherwise.
    const seasons = maxOf(f('P2437').map((q) => q.amount)) ?? (miniseries ? 1 : undefined)
    const episodes = maxOf(f('P1113').map((q) => q.amount))
    // A comedy (sitcoms, sketch shows) or a drama: only when the genres point one way; comedy-dramas
    // and shows with neither (reality, news, kids' shows) have no value.
    const isComedy = f('P136').some((g) => ctx.comedy.has(g))
    const isDrama = f('P136').some((g) => ctx.drama.has(g))
    const broadcasters = f('P449')
    const tags = {
      ...(isComedy !== isDrama ? { comedy: isComedy } : {}),
      // First shown on a streaming service (Netflix, Prime Video, Disney+ …) rather than a TV channel.
      ...(broadcasters.length ? { streaming: broadcasters.every((b) => STREAMING.includes(b)) } : {}),
      animated: f('P31').some((c) => ANIMATED_CLASSES.includes(c)) || f('P136').some((g) => ANIMATED_GENRES.includes(g)),
      miniseries,
      ...(countries.length ? { countries, continents: uniq(f('P495').flatMap((c) => ctx.countries.get(c)?.continents ?? [])) } : {}),
      ...(firstYear !== undefined ? { firstYear } : {}),
      ...(lastYear !== undefined ? { lastYear } : {}),
      ...(seasons !== undefined ? { seasons } : {}),
      ...(episodes !== undefined ? { episodes } : {}),
    }
    return { tags, disambig: firstYear ?? countries[0]?.toUpperCase() }
  },
}

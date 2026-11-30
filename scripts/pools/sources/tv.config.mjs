// TV shows: every series, miniseries and programme on Wikidata covered by 4+ Wikipedias.
import { maxOf, minOf, uniq } from '../lib.mjs'

const ANIMATED_CLASSES = ['Q117467246', 'Q63952888', 'Q117467240', 'Q113671041', 'Q581714']
const ANIMATED_GENRES = ['Q581714', 'Q1107', 'Q202866', 'Q28968258', 'Q20650540', 'Q11425']

export default {
  id: 'tv',
  title: 'TV shows',
  rules:
    'A TV series, miniseries or programme (talk, reality, game and news shows count; award ceremonies do not). Revivals count towards seasons and end year; films and spin-offs are separate. countries = countries of origin (co-productions list all). A miniseries is 1 season unless stated. lastYear is absent while a show is running or when Wikidata has no end date.',
  minLinks: 4,
  where: `VALUES ?class { wd:Q5398426 wd:Q117467246 wd:Q63952888 wd:Q1259759 wd:Q15416 wd:Q526877 wd:Q117467240 wd:Q113671041 } ?item wdt:P31 ?class .`,
  props: { P31: 'item', P136: 'item', P495: 'item', P580: 'time', P582: 'time', P577: 'time', P2437: 'quantity', P1113: 'quantity' },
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
    const tags = {
      animated: f('P31').some((c) => ANIMATED_CLASSES.includes(c)) || f('P136').some((g) => ANIMATED_GENRES.includes(g)),
      miniseries,
      ...(countries.length ? { countries } : {}),
      ...(firstYear !== undefined ? { firstYear } : {}),
      ...(lastYear !== undefined ? { lastYear } : {}),
      ...(seasons !== undefined ? { seasons } : {}),
      ...(episodes !== undefined ? { episodes } : {}),
    }
    return { tags, disambig: firstYear ?? countries[0]?.toUpperCase() }
  },
}

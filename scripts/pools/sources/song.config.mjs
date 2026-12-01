// Songs: every song or single on Wikidata, covered by 5+ Wikipedias.
import { labels, minOf, qid, sparql, uniq } from '../lib.mjs'

// Wikidata genre labels → a main genre, first match wins (the specific genres before pop).
const GENRES = [
  ['hip hop', /hip hop|hip-hop|rap|trap|drill/],
  ['country', /country/],
  ['latin', /reggaeton|latin|bachata|salsa|cumbia/],
  ['rock', /rock|grunge|punk|metal|britpop|new wave/],
  ['soul & r&b', /soul|r&b|rhythm and blues|funk|gospel|motown/],
  ['dance', /disco|house|electronic|dance music|edm|eurodance|techno|trance/],
  ['pop', /pop/],
]
const HUMAN = 'Q5'
const FEMALE = ['Q6581072', 'Q1052281'] // female, trans woman
const MALE = ['Q6581097', 'Q2449503'] // male, trans man
const ENGLISH = 'Q1860'
const ANTHEM = 'Q23691' // national anthem
// Where Wikidata gives no language, a song by performers all from these countries is taken as English.
const ENGLISH_SPEAKING = new Set(['us', 'gb', 'ca', 'au', 'ie', 'nz'])

export default {
  id: 'song',
  title: 'Songs',
  rules:
    'A song or single (pop, rock, rap, folk, anthems, hymns, children\'s songs …), not an album or an instrumental piece. year = first release (publication) anywhere. english = sung in English (Wikidata language of the work; where none is given, English when every performer is from the US, UK, Canada, Australia, Ireland or New Zealand). band = the original performer is a band or group (duos count); solo = by solo artists (duets and features between solo artists count as solo). Covers do not count: when the performers on Wikidata disagree, the original performer decides (fixed by hand in the overrides). Songs with no performer (traditional songs, anthems) have neither. female = true when every singer is a woman, false when every singer is a man (solo artists only; a duet of a man and a woman has neither; covers are fixed by hand like band). continents = the performers\' continents, from countries. christmas = a Christmas song (Wikidata genre Christmas music or a subgenre such as carols; famous ones missing it are fixed in the overrides). countries = the performers\' countries (citizenship for people, origin for groups), ISO codes.',
  minLinks: 5,
  // Songs, singles, and (how Wikidata files most famous songs, e.g. Bohemian Rhapsody) musical
  // compositions whose form is a song, or that have a performer (Despacito has no form). Pure
  // compositions with no performer (symphonies, sonatas) stay out.
  where: [
    `?item wdt:P31 wd:Q7366 .`,
    `?item wdt:P31 wd:Q134556 . FILTER NOT EXISTS { ?item wdt:P31 wd:Q7366 }`,
    `?item wdt:P31 wd:Q105543609 ; wdt:P7937/wdt:P279* wd:Q7366 .`,
    `?item wdt:P31 wd:Q105543609 ; wdt:P175 [] . FILTER NOT EXISTS { ?item wdt:P7937 [] }`,
  ],
  props: { P31: 'item', P577: 'time', P175: 'item', P407: 'item', P136: 'item', P2047: 'si' },
  refs: { P175: { P31: 'item', P21: 'item', P27: 'item', P495: 'item' } },
  // Wikipedia categories for 19,000 songs take over an hour to fetch; Wikidata's genres do the job.
  categories: false,
  async prepare({ facts }) {
    // Every kind of musical group: bands, boy bands, girl groups, duos, orchestras …
    const rows = await sparql(`SELECT DISTINCT ?c WHERE { VALUES ?root { wd:Q215380 wd:Q2088357 } ?c wdt:P279* ?root }`)
    // Christmas music and its subgenres (carols …), for the christmas tag.
    const xmas = await sparql(`SELECT DISTINCT ?c WHERE { ?c wdt:P279* wd:Q1443316 }`)
    // Genre names, for the main genre.
    const lab = await labels(uniq([...facts.P136.values()].flat()))
    return { groups: new Set(rows.map((r) => qid(r.c))), christmas: new Set(xmas.map((r) => qid(r.c))), genreLabel: new Map([...lab].map(([id, e]) => [id, (e.label ?? '').toLowerCase()])) }
  },
  map({ f, ref, ctx }) {
    const year = minOf(f('P577'))
    if (year === undefined) return null
    const performers = f('P175')
    const kinds = performers.map((p) => ref('P175', 'P31', p))
    // Wikidata lists cover versions as performers too (Dancing Queen: ABBA, Cher, Meryl Streep …),
    // so band/solo is only set when every performer agrees; famous mixed cases are fixed in
    // song.overrides.json with the original performer.
    const groupFlags = kinds.map((k) => k.some((c) => ctx.groups.has(c)))
    const allGroups = groupFlags.length > 0 && groupFlags.every(Boolean)
    const allHuman = kinds.length > 0 && kinds.every((k) => k.includes(HUMAN))
    const iso = (ids) => ids.map((c) => ctx.countries.get(c)?.iso).filter(Boolean)
    const countries = uniq(performers.flatMap((p) => [...iso(ref('P175', 'P27', p)), ...iso(ref('P175', 'P495', p))]))
    const languages = f('P407')
    const performerCountries = performers.map((p) => [...iso(ref('P175', 'P27', p)), ...iso(ref('P175', 'P495', p))])
    const anglophone = performerCountries.length > 0 && performerCountries.every((cs) => cs.length > 0 && cs.every((c) => ENGLISH_SPEAKING.has(c)))
    const english = languages.length ? languages.includes(ENGLISH) : anglophone ? true : undefined
    const tags = {
      year,
      ...(english !== undefined ? { english } : {}),
      ...(allGroups ? { band: true } : allHuman ? { band: false } : {}),
      // Every singer a woman (true) or every singer a man (false), so both sides are named: "Sung by
      // a woman" / "Sung by a man". A duet of a man and a woman has neither.
      ...(() => {
        if (!allHuman) return {}
        const sexes = performers.map((p) => ref('P175', 'P21', p))
        if (sexes.every((g) => g.some((x) => FEMALE.includes(x)))) return { female: true }
        if (sexes.every((g) => g.some((x) => MALE.includes(x)))) return { female: false }
        return {}
      })(),
      ...(countries.length ? { countries } : {}),
      // The performers' continents (north-america, europe …): a place fact with named sides
      // ("From North America" / "From Europe") where a single country would leave a catch-all.
      ...(countries.length ? { continents: uniq(performers.flatMap((p) => [...ref('P175', 'P27', p), ...ref('P175', 'P495', p)]).flatMap((c) => ctx.countries.get(c)?.continents ?? [])) } : {}),
      christmas: [...f('P136'), ...f('P31')].some((g) => ctx.christmas.has(g)),
    }
    // Length in minutes (the main version: the shortest recorded duration, so remixes and live cuts
    // don't count), and the main genre: facts with two named sides ("Under 4 minutes" / "4 minutes
    // or longer", "A rock song" / "A pop song").
    const seconds = f('P2047').filter((s) => s > 60 && s < 1800)
    if (seconds.length) tags.minutes = Math.round((Math.min(...seconds) / 60) * 10) / 10
    const genres = f('P136').map((g) => ctx.genreLabel.get(g)).filter(Boolean)
    const genre = GENRES.find(([, re]) => genres.some((g) => re.test(g)))
    if (genre) tags.genre = genre[0]
    // Anthems, folk songs and carols (no performer) draw pageviews from people looking them up,
    // not from players who'd type them for "Name a song": damp their picks.
    // National anthems get looked up far more than anyone would name them, so they're damped hardest.
    const popScale = f('P31').includes(ANTHEM) ? 0.5 : !performers.length ? 0.7 : year < 1900 ? 0.8 : 1
    return { tags, disambig: year, popScale }
  },
}

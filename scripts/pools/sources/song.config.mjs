// Songs: every song or single on Wikidata, covered by 5+ Wikipedias.
import { minOf, qid, sparql, uniq } from '../lib.mjs'

const HUMAN = 'Q5'
const FEMALE = ['Q6581072', 'Q1052281'] // female, trans woman
const ENGLISH = 'Q1860'
const ANTHEM = 'Q23691' // national anthem
// Where Wikidata gives no language, a song by performers all from these countries is taken as English.
const ENGLISH_SPEAKING = new Set(['us', 'gb', 'ca', 'au', 'ie', 'nz'])

export default {
  id: 'song',
  title: 'Songs',
  rules:
    'A song or single (pop, rock, rap, folk, anthems, hymns, children\'s songs …), not an album or an instrumental piece. year = first release (publication) anywhere. english = sung in English (Wikidata language of the work; where none is given, English when every performer is from the US, UK, Canada, Australia, Ireland or New Zealand). band = the original performer is a band or group (duos count); solo = by solo artists (duets and features between solo artists count as solo). Covers do not count: when the performers on Wikidata disagree, the original performer decides (fixed by hand in the overrides). Songs with no performer (traditional songs, anthems) have neither. female = every singer is a woman (solo artists only; covers are fixed by hand like band). christmas = a Christmas song (Wikidata genre Christmas music or a subgenre such as carols; famous ones missing it are fixed in the overrides). countries = the performers\' countries (citizenship for people, origin for groups), ISO codes.',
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
  props: { P31: 'item', P577: 'time', P175: 'item', P407: 'item', P136: 'item' },
  refs: { P175: { P31: 'item', P21: 'item', P27: 'item', P495: 'item' } },
  async prepare() {
    // Every kind of musical group: bands, boy bands, girl groups, duos, orchestras …
    const rows = await sparql(`SELECT DISTINCT ?c WHERE { VALUES ?root { wd:Q215380 wd:Q2088357 } ?c wdt:P279* ?root }`)
    // Christmas music and its subgenres (carols …), for the christmas tag.
    const xmas = await sparql(`SELECT DISTINCT ?c WHERE { ?c wdt:P279* wd:Q1443316 }`)
    return { groups: new Set(rows.map((r) => qid(r.c))), christmas: new Set(xmas.map((r) => qid(r.c))) }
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
      // Every singer a woman (a duet of two women counts; a man and a woman together doesn't).
      ...(allHuman ? { female: performers.every((p) => ref('P175', 'P21', p).some((g) => FEMALE.includes(g))) } : {}),
      ...(countries.length ? { countries } : {}),
      christmas: [...f('P136'), ...f('P31')].some((g) => ctx.christmas.has(g)),
    }
    // Anthems, folk songs and carols (no performer) draw pageviews from people looking them up,
    // not from players who'd type them for "Name a song": damp their picks.
    // National anthems get looked up far more than anyone would name them, so they're damped hardest.
    const popScale = f('P31').includes(ANTHEM) ? 0.5 : !performers.length ? 0.7 : year < 1900 ? 0.8 : 1
    return { tags, disambig: year, popScale }
  },
  // The song's genre, from its Wikipedia categories: a type with named sides ("A rock song" /
  // "A pop song"), first match wins (the specific genres before pop).
  derive(t, data) {
    const cats = data.wp ?? []
    const GENRES = [
      ['hip hop', /hip.hop|rap songs|trap music songs|gangsta rap|^Drill songs/i],
      ['country', /country (music )?songs$|country ballads$/i],
      ['latin', /reggaeton|latin pop songs|bachata|salsa songs|spanish-language songs/i],
      ['rock', /rock songs$|rock ballads$|grunge songs|punk|heavy metal songs|britpop/i],
      ['soul & r&b', /soul songs$|r&b songs$|rhythm and blues|funk songs$|gospel songs/i],
      ['dance', /disco songs$|house music songs|electronic songs|dance songs$|edm songs|eurodance|techno songs/i],
      ['pop', /pop songs$|pop ballads$|teen pop|synth-pop|dance-pop/i],
    ]
    const genre = GENRES.find(([, re]) => cats.some((c) => re.test(c)))
    if (genre) t.genre = genre[0]
    return t
  },
}

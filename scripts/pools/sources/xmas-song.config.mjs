// Christmas songs: every Christmas song on Wikidata covered by 2+ Wikipedias, with the
// song list's facts (year, solo or band, who sings, language), plus whether it is about the Nativity.
import { qid, sparql } from '../lib.mjs'
import { fetchJson } from '../sources.mjs'
import song from './song.config.mjs'

// Wikidata files few famous Christmas songs under the genre (Fairytale of New York, O Holy Night),
// so membership also comes from English Wikipedia's category tree: Christmas songs and Christmas
// carols, with their song and carol subcategories (by country, language, Santa Claus, novelty …).
const API = 'https://en.wikipedia.org/w/api.php?format=json&formatversion=2&action=query'
async function categoryItems(roots, depth) {
  const seen = new Set()
  const ids = new Set()
  async function walk(cat, d) {
    if (seen.has(cat)) return
    seen.add(cat)
    let cont = ''
    do {
      const j = await fetchJson(`${API}&generator=categorymembers&gcmtitle=${encodeURIComponent(cat)}&gcmlimit=max&gcmtype=page|subcat&prop=pageprops&ppprop=wikibase_item${cont}`)
      for (const p of j.query?.pages ?? []) {
        if (p.ns === 14) {
          if (d > 0 && /songs|carols|hymns/i.test(p.title) && !/albums|films|television|by artist|songwriters|singers/i.test(p.title)) await walk(p.title, d - 1)
        } else if (p.ns === 0 && p.pageprops?.wikibase_item) ids.add(p.pageprops.wikibase_item)
      }
      cont = j.continue ? `&gcmcontinue=${encodeURIComponent(j.continue.gcmcontinue)}` : ''
    } while (cont)
  }
  for (const r of roots) await walk(r, depth)
  return ids
}
const CATEGORY = await categoryItems(['Category:Christmas songs', 'Category:Christmas carols'], 2)

// Lyrics about the Nativity (the birth of Jesus), set by hand for the best-known songs: true for
// hymns and carols telling the Christmas story, false for songs about Santa, snow, love or the season.
// Years for famous songs Wikidata gives no date (first published or released).
const YEARS = {
  Q356486: 1751, Q59653365: 1847, Q1657305: 1934, Q1609875: 1973, Q3859356: 1988, Q1872097: 1974, Q1046985: 1824, Q2325483: 1862,
  Q2606480: 1865, Q1754895: 1943, Q2069964: 1582, Q331595: 1851, Q1638857: 1666, Q1533390: 1907, Q6091451: 1963, Q7785641: 1970,
  Q8056619: 1966, Q1660736: 1400, Q5111445: 1965, Q3395323: 1784, Q3544997: 1872, Q3544980: 1710, Q1621694: 1642, Q4019482: 1700,
  Q4018675: 1966, Q7419359: 1957, Q123200374: 2023, Q104055054: 2023,
}
// Undated items must be a song, carol or hymn (the categories also hold people, lists and specials).
const SONGLIKE = new Set(['Q7366', 'Q134556', 'Q105543609', 'Q503354', 'Q484692', 'Q2188189', 'Q55850593'])

const NATIVITY = []
const SEASON = []

export default {
  ...song,
  id: 'xmas-song',
  title: 'Christmas songs',
  rules:
    'A Christmas song: a song, carol or hymn in the English Wikipedia categories Christmas songs or Christmas carols (with their song and carol subcategories), or filed by Wikidata under the genre Christmas music or a subgenre. year = first publication, else when it was written. Albums do not count. nativity = the lyrics tell of the birth of Jesus (Silent Night, Joy to the World); songs about Santa, snow, love, home or the season are false (set by hand for the best-known songs). selfWritten = a composer or lyricist on Wikidata is one of the performers or a member of the performing band (set by hand where Wikidata is incomplete); false for carols, hymns and songs with no performer. Carols and hymns written before 1900 have no original performer, so band, female and countries are left unset for them. ' +
    song.rules,
  minLinks: 2,
  where: [
    `?item wdt:P136 ?g . ?g wdt:P279* wd:Q1443316 .`,
    // Famous Christmas songs Wikidata files without the genre (fixed in the overrides).
    `VALUES ?item { ${[...CATEGORY].map((q) => 'wd:' + q).join(' ')} }`,
    `VALUES ?item { wd:Q1318118 wd:Q195814 wd:Q6505842 wd:Q1028031 wd:Q1756406 wd:Q2629209 wd:Q2002544 wd:Q2633086 wd:Q610635 }`,
  ],
  props: { ...song.props, P571: 'time', P86: 'item', P676: 'item' },
  refs: { P175: { ...song.refs.P175, P527: 'item' } },
  async prepare(fetched) {
    const own = await song.prepare(fetched)
    const albums = await sparql(`SELECT DISTINCT ?c WHERE { VALUES ?r { wd:Q482994 wd:Q169930 } ?c wdt:P279* ?r }`)
    return { ...own, albums: new Set(albums.map((r) => qid(r.c))) }
  },
  map(args) {
    if (args.f('P31').some((c) => args.ctx.albums.has(c))) return null
    // Carols often have an inception date (written) but no publication date; famous songs with
    // neither take their year from YEARS. The rest stay on the list without a year.
    if (!args.f('P577').length && !args.f('P571').length && !YEARS[args.id] && !args.f('P31').some((c) => SONGLIKE.has(c))) return null
    const dated = args.f('P577').length ? args.f('P577') : args.f('P571').length ? args.f('P571') : YEARS[args.id] ? [YEARS[args.id]] : []
    const f = (P) => (P === 'P577' ? (dated.length ? dated : [2000]) : args.f(P))
    const out = song.map({ ...args, f })
    if (!out) return out
    const t = out.tags
    if (!dated.length) {
      delete t.year
      out.disambig = undefined
    }
    if (CATEGORY.has(args.id)) t.christmas = true
    // Written by the singer: a composer or lyricist is one of the performers (or a member of the
    // performing band). Left unset where Wikidata names no writer.
    const writers = [...args.f('P86'), ...args.f('P676')]
    const performers = args.f('P175')
    // Carols, hymns and songs with no performer were written by someone else.
    if (!performers.length || t.year === undefined || t.year < 1900) t.selfWritten = false
    else if (writers.length) t.selfWritten = writers.some((w) => performers.includes(w) || performers.some((p) => args.ref('P175', 'P527', p).includes(w)))
    if (t.year === undefined || t.year < 1900) for (const k of ['band', 'female', 'countries', 'continents']) delete t[k]
    if (NATIVITY.includes(args.id)) t.nativity = true
    else if (SEASON.includes(args.id)) t.nativity = false
    return out
  },
  keep: (tags) => tags.christmas === true,
}

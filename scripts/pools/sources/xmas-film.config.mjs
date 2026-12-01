// Christmas films, from three sources:
//   - Wikidata: every film with the genre "Christmas film" (Q28026639) or a subgenre, familiarity,
//     year, origin, animation, sequels, adaptations;
//   - IMDb (via TidyTuesday 2023-12-12, "holiday movies"): runtime, title type (cinema or TV film),
//     genres, rating and votes, joined exactly on the IMDb id;
//   - a Kaggle list of Christmas films (CC0): US age rating (G, PG, PG-13, R) and box office, joined by title and year.
import { maxOf, minOf, qid, sparql, uniq } from '../lib.mjs'

const ANIMATED = ['Q202866', 'Q581714', 'Q1107', 'Q28968258', 'Q11425']
const HYBRID = new Set(['Q25110269']) // live-action/animated film
const TV_FILM = ['Q506240', 'Q1366112'] // television film, television special
const MPA = { Q18665330: 'G', Q18665334: 'PG', Q18665339: 'PG-13', Q18665344: 'R' }
const near = (a, b) => a === undefined || b === undefined || Math.abs(Number(a) - Number(b)) <= 1

export default {
  id: 'xmas-film',
  title: 'Christmas films',
  rules:
    'A film Wikidata files under the genre "Christmas film" (or a subgenre), with a Wikipedia article: cinema releases, TV films and animated specials, including films set at Christmas (Die Hard, Gremlins). year = first release. animated = animation of any kind (live-action/animated hybrids are live action). tvFilm = made for television (TV film or special). minutes = running time. basedOn = adapted from another work. sequel = follows an earlier film. santa = Santa Claus is a character (Wikipedia category "Santa Claus in film"). newYork = set in New York City. streaming = a streaming-service original (Netflix, Prime Video, Disney+…). christmasTitle = the title contains "Christmas" (or Xmas). comedy = a comedy by its genre on Wikidata, IMDb or the Kaggle list (any of them). rated = US rating (G, PG, PG-13, R, or TV-G … TV-MA for TV and streaming films), from Wikidata and the Kaggle list; familyRated = G, PG, TV-G or TV-PG (family) vs PG-13, R, TV-14 or TV-MA (teen or adult).',
  minLinks: 1,
  // Only films (feature, TV, animated, short) and TV specials: the genre is also put on TV series,
  // award shows and genre items ("Christmas horror").
  where: `?item wdt:P136 ?g . ?g wdt:P279* wd:Q28026639 . ?item wdt:P31/wdt:P279* ?kind . VALUES ?kind { wd:Q11424 wd:Q506240 wd:Q1261214 wd:Q24862 }`,
  props: { P31: 'item', P136: 'item', P495: 'item', P577: 'time', P2047: 'si', P144: 'item', P155: 'item', P156: 'item', P8345: 'item', P345: 'string', P1657: 'item' },
  async prepare() {
    const genre = async (roots) => new Set((await sparql(`SELECT DISTINCT ?g WHERE { VALUES ?r { ${roots.map((r) => 'wd:' + r).join(' ')} } ?g wdt:P279* ?r }`)).map((r) => qid(r.g)))
    return {
      animated: new Set([...(await genre(['Q202866', 'Q20650540', 'Q11425', 'Q1107', 'Q581714']))].filter((g) => !HYBRID.has(g))),
      comedy: await genre(['Q157443']),
      horror: await genre(['Q200092']),
      musical: await genre(['Q842256']),
      fantastical: await genre(['Q471839', 'Q157394', 'Q1535153']),
    }
  },
  map({ f, ctx }) {
    const countries = uniq(f('P495').map((c) => ctx.countries.get(c)?.iso).filter(Boolean))
    const year = minOf(f('P577'))
    const seconds = maxOf(f('P2047'))
    const kinds = [...f('P31'), ...f('P136')]
    const tags = {
      animated: kinds.some((k) => ANIMATED.includes(k) || ctx.animated.has(k)) && !kinds.some((k) => HYBRID.has(k)),
      ...(f('P31').some((k) => TV_FILM.includes(k)) ? { tvFilm: true } : {}),
      ...(countries.length ? { countries, continents: uniq(f('P495').flatMap((c) => ctx.countries.get(c)?.continents ?? [])) } : {}),
      ...(year !== undefined ? { year } : {}),
      ...(seconds ? { minutes: Math.round(seconds / 60) } : {}),
      basedOn: f('P144').length > 0,
      sequel: f('P155').length > 0,
      franchise: f('P8345').length + f('P155').length + f('P156').length > 0,
      comedy: f('P136').some((g) => ctx.comedy.has(g)),
      horror: f('P136').some((g) => ctx.horror.has(g)),
      musical: f('P136').some((g) => ctx.musical.has(g)),
      fantastical: f('P136').some((g) => ctx.fantastical.has(g)),
      ...(f('P345')[0] ? { imdb: f('P345')[0] } : {}),
      ...(MPA[f('P1657')[0]] ? { rated: MPA[f('P1657')[0]] } : {}),
    }
    // This season's new releases get a burst of views from their launch, not from being a Christmas
    // tradition players reach for.
    return { tags, disambig: year ?? countries[0]?.toUpperCase(), popScale: year >= new Date().getFullYear() ? 0.7 : 1 }
  },
  sources: {
    // Familiarity as Christmas films: the extra English Wikipedia views each article gets as Christmas
    // nears (its last 14 days over its October daily average), scaled to a year. Films famous all year
    // but only set at Christmas (Eyes Wide Shut, Silver Linings Playbook) get little; Elf a lot
    // (700 a day in October, 14,000 in late November).
    season: {
      pageviews: 'recent',
      homepage: 'Wikimedia pageviews',
      popFit: false,
      popWeight: 3,
      pop: (days) => {
        const v = Object.entries(days).sort(([a], [b]) => a.localeCompare(b)).map(([, n]) => n)
        if (v.length < 42) return undefined
        const recent = v.slice(-14).reduce((s, n) => s + n, 0)
        const base = (v.slice(0, 28).reduce((s, n) => s + n, 0) / 28) * 14
        return 26 * Math.max(recent - base, 0.05 * recent)
      },
    },
    // Each film's English Wikipedia categories: curated per article ("Santa Claus in film",
    // "Christmas comedy films", "Films set in New York City", "Netflix original films").
    wp: { categories: true, homepage: 'English Wikipedia categories' },
    imdb: {
      csv: 'https://raw.githubusercontent.com/rfordatascience/tidytuesday/main/data/2023/2023-12-12/holiday_movies.csv',
      homepage: 'IMDb non-commercial datasets via TidyTuesday 2023-12-12',
      name: 'primary_title',
      aliases: ['original_title'],
      on: { tconst: 'imdb' },
      // Title joins (films whose IMDb id Wikidata lacks) must agree on the year: "The Grinch" 2018 isn't the 1992 short.
      agree: (r, a) => near(r.year, a.tags.year),
      pop: (r) => Number(r.num_votes),
    },
    kaggle: {
      csv: 'https://gist.githubusercontent.com/hexylena/d9b0a6cca8081cb13d163ccfd78f7bf0/raw',
      homepage: 'kaggle.com/datasets/jonbown/christmas-movies',
      license: 'CC0',
      name: 'title',
      agree: (r, a) => near(r.release_year, a.tags.year),
    },
  },
  combine: {
    minutes: { tolerance: 0.1, from: { wikidata: (t) => t.minutes, imdb: (r) => Number(r.runtime_minutes) || undefined, kaggle: (r) => Number(r.runtime) || undefined } },
    year: { from: { wikidata: (t) => t.year, imdb: (r) => Number(r.year) || undefined, kaggle: (r) => Number(r.release_year) || undefined } },
    // Made for TV: IMDb's title type is the clearest record (movie / tvMovie / video).
    // (The Kaggle list calls TV specials like Rudolph and Frosty "Movie", so it has no say here.)
    tvFilm: { from: { imdb: (r) => (r.title_type ? r.title_type !== 'movie' : undefined), wikidata: (t) => t.tvFilm } },
    animated: { mode: 'vote', from: { wikidata: (t) => t.animated, imdb: (r) => (r.genres ? /Animation/.test(r.genres) : undefined), kaggle: (r) => (r.genre ? /Animation/.test(r.genre) : undefined) } },
// Santa Claus is a character: Wikipedia's "Santa Claus in film" category (Elf, The Polar Express, Klaus; not Home Alone).
    santa: { from: { wp: (c) => c.some((x) => /^Santa Claus in film$|Films about Santa Claus/.test(x)) } },
    // Comedy as Wikipedia files it ("Christmas comedy films", comedy-drama, comedy horror); It's a
    // Wonderful Life is a drama there. Without categories, the genre labels of the other sources.
    comedy: { from: { wp: (c) => c.some((x) => /comed/i.test(x)), wikidata: (t) => (t.comedy ? true : undefined), imdb: (r) => (/Comedy/.test(r.genres ?? '') ? true : undefined), kaggle: (r) => (/Comedy/.test(r.genre ?? '') ? true : undefined) } },
    // Part of a film series: Wikidata's sequel links, or a Wikipedia "(franchise)" category.
    franchise: { mode: 'union', from: { wikidata: (t) => (t.franchise ? true : undefined), wp: (c) => (c.some((x) => / \(franchise\)$/.test(x)) ? true : undefined) } },
    // Adapted from an earlier work (book, play, story, song, earlier film): Wikidata's "based on", or a
    // Wikipedia "Films based on …" / "Remakes of …" category (The Bishop's Wife: a novel; The
    // Preacher's Wife: a remake). Either is enough.
    basedOn: { mode: 'union', from: { wikidata: (t) => (t.basedOn ? true : undefined), wp: (c) => (c.some((x) => /^Films based on |^Remakes of |^Films about .* based on |adaptations$/.test(x)) ? true : undefined) } },
    // Set in New York City (Elf, Home Alone 2, Miracle on 34th Street, Scrooged).
    newYork: { from: { wp: (c) => c.some((x) => /^Films set in New York City$|^Films set in Manhattan$/.test(x)) } },
    // Released straight to a streaming service (Netflix, Prime Video, Disney+, Apple TV+, Hulu, Max).
    streaming: { from: { wp: (c) => c.some((x) => /^(Netflix|Amazon Prime Video|Prime Video|Disney+|Apple TV+|Hulu|HBO Max|Max|Peacock|Paramount+) original films$/.test(x)) } },
    // US ratings, cinema (G, PG, PG-13, R) or TV (TV-G, TV-PG, TV-14, TV-MA) for TV and streaming films.
    rated: { from: { wikidata: (t) => t.rated, kaggle: (r) => (/^(G|PG|PG-13|R|NC-17|TV-Y7?|TV-G|TV-PG|TV-14|TV-MA)$/.test(r.rating ?? '') ? r.rating : undefined) } },
    rating: { tolerance: 0.05, from: { imdb: (r) => Number(r.average_rating) || undefined, kaggle: (r) => Number(r.imdb_rating) || undefined } },
  },
  derive(t, src, answer) {
    // Name form: the title (as players type it) has the word Christmas or Xmas in it.
    t.christmasTitle = /christmas|xmas/i.test(answer.name)
    t.tvFilm ??= false
    t.comedy ??= false
    t.basedOn ??= false
    // Films without an English article have no categories: no Santa, New York or streaming record.
    t.santa ??= false
    t.newYork ??= false
    t.streaming ??= false
    // A numbered or "Part Two" title is a sequel (The Christmas Chronicles 2), whatever the links say.
    if (/ (2|3|4|II|III|IV)$|: Part Two|: Part 2/.test(answer.name)) t.sequel = true
    t.franchise = Boolean(t.franchise || t.sequel)
    delete t.fantastical // genre labels disagree too often on what counts as fantasy
    // Family rating (G or PG) or teen/adult (PG-13 or R).
    if (t.rated) t.familyRated = ['G', 'PG', 'TV-Y', 'TV-Y7', 'TV-G', 'TV-PG'].includes(t.rated)
    delete t.imdb
    return t
  },
}

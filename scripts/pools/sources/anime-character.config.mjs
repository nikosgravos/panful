// Anime characters: the 2,000 most favourited characters on AniList (an open anime database), with
// gender, role and the anime they come from; Wikidata gives wider familiarity where it has them.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const CACHE = fileURLToPath(new URL('../.cache/files/', import.meta.url))
const QUERY = `query($p:Int){Page(page:$p,perPage:50){characters(sort:FAVOURITES_DESC){id name{full native alternative} gender age favourites dateOfBirth{month day} bloodType media(sort:POPULARITY_DESC,perPage:12){edges{characterRole node{id title{english romaji} type format popularity episodes source genres startDate{year} countryOfOrigin studios(isMain:true){nodes{name}}}}}}}}`
/** One page of AniList characters (30 requests a minute), cached on disk for good. */
async function page(p) {
  mkdirSync(CACHE, { recursive: true })
  const file = CACHE + createHash('sha1').update(QUERY + p).digest('hex')
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'))
  for (let k = 0; k < 8; k++) {
    const res = await fetch('https://graphql.anilist.co', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ query: QUERY, variables: { p } }) }).catch(() => null)
    if (res?.ok) {
      const list = (await res.json()).data.Page.characters
      writeFileSync(file, JSON.stringify(list))
      await new Promise((r) => setTimeout(r, 2200))
      return list
    }
    await new Promise((r) => setTimeout(r, 1000 * (Number(res?.headers.get('retry-after')) || 20)))
  }
  throw new Error(`AniList page ${p} failed`)
}

// Series facts, by hand for the ~120 best-known series: year of the first anime (OVA and films count),
// set in an invented world (w) or on Earth, past, present or future (e), 100+ TV episodes in all (L) or fewer (s).
const SERIES = [
  [/^(Naruto|Boruto|Road to Ninja)/i, 2002, 'w', 'L'], [/^ONE PIECE/i, 1998, 'w', 'L'], [/^Bleach/i, 2004, 'e', 'L'], [/jujutsu kaisen/i, 2020, 'e', 's'],
  [/^Dragon ?Ball/i, 1986, 'e', 'L'], [/^Death Note/i, 2006, 'e', 's'], [/Evangelion|^Evangelion/i, 1995, 'e', 's'], [/^Attack on Titan/i, 2013, 'w', 's'],
  [/^JoJo/i, 1993, 'e', 'L'], [/^Hunter x Hunter/i, 1998, 'w', 'L'], [/^My Hero Academia/i, 2016, 'e', 'L'], [/^Fullmetal Alchemist/i, 2003, 'w', 'L'],
  [/Sailor Moon/i, 1992, 'e', 'L'], [/^Chainsaw Man/i, 2022, 'e', 's'], [/^Demon Slayer/i, 2019, 'e', 's'], [/^HAIKY/i, 2014, 'e', 's'],
  [/^Code Geass/i, 2006, 'e', 's'], [/Detective Conan|^Case Closed/i, 1996, 'e', 'L'], [/^Fate/i, 2006, 'e', 'L'], [/Madoka/i, 2011, 'e', 's'],
  [/^Pok[eé]mon/i, 1997, 'w', 'L'], [/^Frieren/i, 2023, 'w', 's'], [/^Sword Art Online/i, 2012, 'e', 'L'], [/^Gintama/i, 2005, 'e', 'L'],
  [/^Re:ZERO/i, 2016, 'w', 's'], [/^Kaguya-sama/i, 2019, 'e', 's'], [/^Berserk/i, 1997, 'w', 's'], [/^Fairy Tail/i, 2009, 'w', 'L'],
  [/^SPY x FAMILY/i, 2022, 'w', 's'], [/^One-Punch/i, 2015, 'w', 's'], [/^Black Clover/i, 2017, 'w', 'L'], [/^Rurouni Kenshin/i, 1996, 'e', 'L'],
  [/^No Game/i, 2014, 'w', 's'], [/^KONOSUBA/i, 2016, 'w', 's'], [/Gundam/i, 1979, 'e', 'L'], [/^Ghost in the Shell/i, 1995, 'e', 's'],
  [/^Inu ?Yasha/i, 2000, 'e', 'L'], [/^A Certain/i, 2008, 'e', 'L'], [/^Fire Force/i, 2019, 'e', 's'], [/monogatari/i, 2009, 'e', 's'],
  [/^My Dress-Up/i, 2022, 'e', 's'], [/FRANXX/i, 2018, 'e', 's'], [/^Slam Dunk/i, 1993, 'e', 'L'], [/^Lupin/i, 1971, 'e', 'L'],
  [/^Bungo Stray/i, 2016, 'e', 's'], [/^Cowboy Bebop/i, 1998, 'e', 's'], [/^Cardcaptor/i, 1998, 'e', 's'], [/Haruhi/i, 2006, 'e', 's'],
  [/^The Apothecary/i, 2023, 'w', 's'], [/^Classroom of the Elite/i, 2017, 'e', 's'], [/^Horimiya/i, 2012, 'e', 's'], [/^Mushoku/i, 2021, 'w', 's'],
  [/^Yu Yu Hakusho/i, 1992, 'e', 'L'], [/^Hellsing/i, 2001, 'e', 's'], [/^Dr\. ?STONE/i, 2019, 'e', 's'], [/^Assassination Classroom/i, 2015, 'e', 's'],
  [/NieR/i, 2023, 'e', 's'], [/^BLUE LOCK/i, 2022, 'e', 's'], [/Danganronpa/i, 2013, 'e', 's'], [/^Vinland/i, 2019, 'e', 's'],
  [/^When They Cry|Higurashi/i, 2006, 'e', 's'], [/PSYCHO-PASS/i, 2012, 'e', 's'], [/^Yu-Gi-Oh/i, 1998, 'e', 'L'], [/^Fruits Basket/i, 2001, 'e', 's'],
  [/^Ranma/i, 1989, 'e', 'L'], [/^Final Fantasy VII/i, 2005, 'w', 's'], [/^Tokyo Ghoul/i, 2014, 'e', 's'], [/^Violet Evergarden/i, 2018, 'w', 's'],
  [/Bunny Girl/i, 2018, 'e', 's'], [/^Noragami/i, 2014, 'e', 's'], [/^Tokyo Revengers/i, 2021, 'e', 's'], [/^Rent-a-Girl/i, 2020, 'e', 's'],
  [/^Steins;?Gate/i, 2011, 'e', 's'], [/^The Future Diary/i, 2010, 'e', 's'], [/^D\.Gray/i, 2006, 'e', 'L'], [/^Solo Leveling/i, 2024, 'e', 's'],
  [/Pick Up Girls/i, 2015, 'w', 's'], [/^Akame/i, 2014, 'w', 's'], [/^Trigun/i, 1998, 'w', 's'], [/^Hajime no Ippo/i, 2000, 'e', 'L'],
  [/^A Silent Voice/i, 2016, 'e', 's'], [/^REBORN|^Katekyo/i, 2006, 'e', 'L'], [/Galactic Heroes/i, 1988, 'e', 'L'], [/Reincarnated as a Slime/i, 2018, 'w', 'L'],
  [/^Soul Eater/i, 2008, 'w', 's'], [/^Yona/i, 2014, 'w', 's'], [/BOCCHI/i, 2022, 'e', 's'], [/^K-ON/i, 2009, 'e', 's'], [/Shield Hero/i, 2019, 'w', 's'],
  [/^Food Wars/i, 2015, 'e', 's'], [/^Made in Abyss/i, 2017, 'w', 's'], [/Your lie in April/i, 2014, 'e', 's'], [/^Astro Boy/i, 1963, 'e', 'L'],
  [/^Doraemon/i, 1973, 'e', 'L'], [/Shin-?chan/i, 1992, 'e', 'L'], [/Spirited Away/i, 2001, 'w', 's'], [/My Neighbor Totoro/i, 1988, 'e', 's'],
  [/^Mob Psycho/i, 2016, 'e', 's'], [/^Parasyte/i, 2014, 'e', 's'], [/^Toradora/i, 2008, 'e', 's'], [/^Black Butler/i, 2008, 'e', 's'], [/^OVERLORD/i, 2015, 'w', 's'],
  [/^Gurren|Gurren Lagann/i, 2007, 'e', 's'], [/^Dandadan/i, 2024, 'e', 's'], [/Oshi no Ko/i, 2023, 'e', 's'], [/^Bocchi/i, 2022, 'e', 's'], [/^Cyberpunk/i, 2022, 'e', 's'],
  [/^Angel Beats/i, 2010, 'w', 's'], [/^Ouran/i, 2006, 'e', 's'], [/^Sakamoto/i, 2016, 'e', 's'], [/^Kuroko/i, 2012, 'e', 's'], [/^Death Parade/i, 2015, 'w', 's'], [/^The Seven Deadly Sins/i, 2014, 'w', 'L'],
  [/^Devil May Cry/i, 2007, 'w', 's'], [/^Lycoris/i, 2022, 'e', 's'], [/^Fist of the North/i, 1984, 'e', 'L'], [/^Nausica/i, 1984, 'w', 's'], [/^Land of the Lustrous/i, 2017, 'e', 's'],
  [/^BANANA FISH/i, 2018, 'e', 's'], [/^Devilman/i, 1972, 'e', 's'], [/^Umamusume/i, 2018, 'e', 's'], [/^Initial D/i, 1998, 'e', 's'], [/^Serial Experiments/i, 1998, 'e', 's'],
  [/Angel Next Door/i, 2023, 'e', 's'], [/^Komi Can/i, 2021, 'e', 's'], [/Tomorrow's Joe/i, 1970, 'e', 'L'], [/^Monster$/i, 2004, 'e', 's'], [/^Hyouka/i, 2012, 'e', 's'],
  [/Rose of Versailles/i, 1979, 'e', 's'], [/^The Eminence/i, 2022, 'w', 's'], [/^Call of the Night/i, 2022, 'e', 's'], [/^Blue Box/i, 2024, 'e', 's'], [/^High School DxD/i, 2012, 'e', 's'],
  [/^March comes/i, 2016, 'e', 's'], [/^BEASTARS/i, 2019, 'w', 's'], [/^Eromanga|My Little Sister/i, 2010, 'e', 's'], [/^GTO/i, 1999, 'e', 's'], [/^Blue Exorcist/i, 2011, 'e', 's'],
  [/Saiki K/i, 2016, 'e', 'L'], [/^Wandering Witch/i, 2020, 'w', 's'], [/^SK8/i, 2021, 'e', 's'], [/^Kamisama/i, 2012, 'e', 's'], [/^given/i, 2019, 'e', 's'], [/Quintuplets/i, 2019, 'e', 's'],
  [/^xxxHOLiC/i, 2005, 'e', 's'], [/^BAKI/i, 1994, 'e', 'L'], [/^Nisekoi/i, 2014, 'e', 's'], [/Euphonium/i, 2015, 'e', 's'], [/^Seraph/i, 2015, 'e', 's'], [/NAGATORO/i, 2021, 'e', 's'],
  [/^Samurai Champloo/i, 2004, 'e', 's'], [/^Persona/i, 2011, 'e', 's'], [/^Laid-Back/i, 2018, 'e', 's'], [/^Tower of God/i, 2020, 'w', 's'], [/^Blue Period/i, 2021, 'e', 's'], [/^Black Lagoon/i, 2006, 'e', 's'],
  [/^Kimi ni Todoke/i, 2009, 'e', 's'], [/Vanitas/i, 2021, 'e', 's'], [/SNAFU/i, 2013, 'e', 's'], [/^The Promised Neverland/i, 2019, 'e', 's'], [/^Hell's Paradise/i, 2023, 'e', 's'], [/^Dororo/i, 1969, 'e', 's'], [/^Princess Mononoke/i, 1997, 'e', 's'], [/^Howl/i, 2004, 'w', 's'], [/^Kiki/i, 1989, 'w', 's'],
]

/** The first age on record ("12-17" → 12: their age when introduced). */
const ageOf = (a) => (/\d+/.test(a ?? '') ? Number(/\d+/.exec(a)[0]) : undefined)
/** A fallback for the less-known series: AniList's media tags (Isekai, Medieval … / School, Urban …), else the genre. */
const TAGS = new Map()
const worldOf = (m) => {
  const tags = TAGS.get(m.id)
  if (!tags) return m.genres.includes('Fantasy') ? undefined : false
  if (tags.some((t) => /^(Isekai|Medieval|Elf|Goblin|Dragons|Kingdom Management|Fairy Tale)$/.test(t))) return true
  if (!m.genres.includes('Fantasy') || tags.some((t) => /^(School|Urban|Urban Fantasy|College|Work|Office|Rural|Historical|Samurai|Foreign|Family Life|School Club|Yakuza|Delinquents|Detective|Shrine Maiden|Youkai)$/.test(t))) return false
  return undefined
}
/** Media tags for many series, 50 a request. */
async function loadTags(ids) {
  for (let i = 0; i < ids.length; i += 50) {
    const q = `query($ids:[Int]){Page(perPage:50){media(id_in:$ids){id tags{name rank}}}}`
    const key = createHash('sha1').update(q + ids.slice(i, i + 50).join()).digest('hex')
    const file = CACHE + key
    let list = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null
    for (let k = 0; k < 8 && !list; k++) {
      const res = await fetch('https://graphql.anilist.co', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ query: q, variables: { ids: ids.slice(i, i + 50) } }) }).catch(() => null)
      if (res?.ok) (list = (await res.json()).data.Page.media), writeFileSync(file, JSON.stringify(list))
      await new Promise((r) => setTimeout(r, res?.ok ? 2200 : 1000 * (Number(res?.headers.get('retry-after')) || 20)))
    }
    for (const m of list ?? []) TAGS.set(m.id, m.tags.filter((t) => t.rank >= 60).map((t) => t.name))
  }
}
const seriesFacts = (title) => {
  const f = SERIES.find(([re]) => re.test(title))
  return f ? { seriesYear: f[1], inventedWorld: f[2] === 'w', longRunning: f[3] === 'L' } : {}
}
// AniList's favourites misses a few household names, and some exact matches need a hand.
const QIDS = { 'Gokuu Son': 'Q2142', 'Conan Edogawa': 'Q844697', 'Luffy Monkey': 'Q477948' }

export default {
  id: 'anime-character',
  title: 'Anime characters',
  rules: 'An anime character: one of the 2,000 most favourited characters on AniList who appears in a Japanese anime; characters only in manga, manhwa or games do not count. series = their best-known anime. seriesYear = the year its first anime (OVAs and films included) came out; inventedWorld = it is set in an invented world (false: on Earth, past, present or future, Japan or elsewhere); longRunning = its TV anime runs 100 episodes or more in all (every series of it together, December 2026). minor = under 18 when introduced. animeYear = the year their first anime series or film began. female = female (true) or male (false). protagonist = a main character (AniList role MAIN) in their best-known anime.',
  minLinks: 1,
  categories: false,
  where: [`?item wdt:P31 wd:Q80447738 .`, `?item wdt:P31 wd:Q87576284 .`, `VALUES ?item { wd:Q2142 wd:Q844697 }`],
  facts: [],
  props: {},
  sources: {
    anilist: {
      homepage: 'AniList',
      async load() {
        const out = []
        for (let p = 1; p <= 40; p++) {
          const list = await page(p)
          if (!list.length) break
          out.push(...list)
        }
        const ids = new Set()
        for (const c of out) for (const e of c.media.edges) if (e.node.type === 'ANIME' && !SERIES.some(([re]) => re.test(e.node.title.english ?? e.node.title.romaji))) ids.add(e.node.id)
        await loadTags([...ids].sort((a, b) => a - b))
        return out.filter((c) => c.media.edges.some((e) => e.node.type === 'ANIME' && e.node.countryOfOrigin === 'JP'))
          .map((c) => ({ ...c, full: c.name.full.trim() }))
      },
      name: 'full',
      wikidata: (r) => QIDS[r.full],
      aliases: [(r) => r.name.alternative, (r) => r.full.split(' ').reverse().join(' ')],
      add: true,
      pop: (r) => r.favourites,
      
    },
  },
  derive(t, src, a) {
    const r = src.anilist
    if (!r) return t
    // AniList's romaji (Kyoujurou Rengoku) → the usual spelling, keeping the original as an alias.
    if (!/^Q\d/.test(a.id)) {
      const simple = a.name.replace(/ou(?=[^n]|$)/g, 'o').replace(/uu/g, 'u').replace(/oo/g, 'o')
      if (simple !== a.name) (a.aliases = [a.name, ...a.aliases]), (a.name = simple)
    }
    const anime = r.media.edges.filter((e) => e.node.type === 'ANIME' && e.node.countryOfOrigin === 'JP')
    // Their home series: the most popular TV anime they're in (not a crossover special).
    const tv = anime.filter((e) => /^(TV|MOVIE|ONA|OVA)$/.test(e.node.format))
    const pick = tv.find((e) => e.characterRole === 'MAIN') ?? tv[0] ?? anime[0]
    const home = (tv[0] ?? anime[0])
    const years = (tv.length ? tv : anime).map((e) => e.node.startDate.year).filter(Boolean)
    return {
      aid: r.id, native: r.name.native, gender: r.gender, female: r.gender === 'Female' ? true : r.gender === 'Male' ? false : undefined,
      series: home.node.title.english ?? home.node.title.romaji, animeYear: Math.min(...years), protagonist: pick.characterRole === 'MAIN', homeRole: home.characterRole,
      episodes: home.node.episodes ?? undefined, source: home.node.source, genres: home.node.genres, studio: home.node.studios.nodes[0]?.name, minor: ageOf(r.age) === undefined ? undefined : ageOf(r.age) < 18, birthMonth: r.dateOfBirth?.month ?? undefined, age: r.age ?? undefined, blood: r.bloodType ?? undefined,
      seriesYear: Math.min(...years),
      longRunning: anime.filter((e) => e.node.format === 'TV' && e.node.episodes).reduce((sum, e) => sum + e.node.episodes, 0) >= 100,
      ...(worldOf(home.node) === undefined ? {} : { inventedWorld: worldOf(home.node) }),
      ...seriesFacts(home.node.title.english ?? home.node.title.romaji),
      ...t,
    }
  },
  // Name order and romanisation never decide a join (Gokuu Son ↔ Son Goku, Luffy Monkey ↔ Monkey D. Luffy).
  matchKey: (k) => {
    const w = k.replace(/ou/g, 'o').replace(/oo/g, 'o').replace(/uu/g, 'u').split(' ').filter((x) => x)
    return (w.length > 2 ? w.filter((x) => x.length > 1) : w).sort().join(' ')
  },
  keep: (t) => t.animeYear !== undefined,
  map: ({ label, aliases }) => ({ name: label, aliases, tags: {} }),
}

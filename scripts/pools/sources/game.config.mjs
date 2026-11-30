// Video games: every video game on Wikidata (any subclass of video game), covered by 5+ Wikipedias.
import { minOf, uniq } from '../lib.mjs'

// Platform → family. Each game gets the families of every platform it came out on.
const PLATFORM = {
  // Nintendo
  Q172742: 'nintendo', Q183259: 'nintendo', Q184839: 'nintendo', Q182172: 'nintendo', Q8079: 'nintendo', Q56942: 'nintendo', Q19610114: 'nintendo', Q123392577: 'nintendo', Q133498131: 'nintendo',
  Q186437: 'nintendo', Q203992: 'nintendo', Q188642: 'nintendo', Q170323: 'nintendo', Q203597: 'nintendo',
  // PlayStation
  Q10677: 'playstation', Q10680: 'playstation', Q10683: 'playstation', Q5014725: 'playstation', Q63184502: 'playstation', Q170325: 'playstation', Q188808: 'playstation',
  // Xbox
  Q132020: 'xbox', Q48263: 'xbox', Q13361286: 'xbox', Q64513817: 'xbox', Q98973368: 'xbox',
  // PC
  Q1406: 'pc', Q14116: 'pc', Q388: 'pc', Q47604: 'pc', Q900946: 'pc',
  // Phones and tablets
  Q48493: 'mobile', Q94: 'mobile',
  // Arcade cabinets
  Q192851: 'arcade',
}
const NINTENDO = 'Q8093'
const MULTIPLAYER = 'Q6895044'

export default {
  id: 'game',
  title: 'Video games',
  rules:
    'A video game (any kind on Wikidata: console, PC, mobile, arcade, browser), not a series, console or add-on. year = first release anywhere. platforms = families of the platforms it came out on (nintendo, playstation, xbox, pc, mobile, arcade). nintendo = Nintendo developed it, or published it with no PC, PlayStation or Xbox version (so ports Nintendo published, like StarCraft 64, do not count). countries = countries of origin (ISO codes), from Wikidata, else the developer\'s country. series = part of a game series. multiplayer = has a multiplayer mode.',
  minLinks: 5,
  // Direct instances, then instances of subclasses (e.g. "arcade video game"), as two queries.
  where: [`?item wdt:P31 wd:Q7889 .`, `?item wdt:P31 ?class . ?class wdt:P279+ wd:Q7889 . FILTER NOT EXISTS { ?item wdt:P31 wd:Q7889 }`],
  props: { P577: 'time', P400: 'item', P123: 'item', P178: 'item', P495: 'item', P179: 'item', P404: 'item' },
  refs: { P178: { P17: 'item' } },
  map({ f, ref, ctx }) {
    const year = minOf(f('P577'))
    if (year === undefined) return null
    const iso = (ids) => uniq(ids.map((c) => ctx.countries.get(c)?.iso).filter(Boolean))
    let countries = iso(f('P495'))
    if (!countries.length) countries = iso(f('P178').flatMap((d) => ref('P178', 'P17', d)))
    const platforms = uniq(f('P400').map((p) => PLATFORM[p]).filter(Boolean))
    // A Nintendo game: Nintendo developed it, or published it with no PC, PlayStation or Xbox
    // version. (Nintendo published ports of other companies' games, e.g. StarCraft 64; those
    // aren't what anyone means by a Nintendo game.)
    const otherConsoles = platforms.some((p) => p === 'pc' || p === 'playstation' || p === 'xbox')
    const tags = {
      year,
      platforms,
      nintendo: f('P178').includes(NINTENDO) || (f('P123').includes(NINTENDO) && !otherConsoles),
      ...(countries.length ? { countries } : {}),
      series: f('P179').length > 0,
      multiplayer: f('P404').includes(MULTIPLAYER),
    }
    return { tags, disambig: year }
  },
}

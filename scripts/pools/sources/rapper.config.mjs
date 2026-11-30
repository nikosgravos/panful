// Rappers: every person on Wikidata whose occupation is rapper, plus hip-hop groups, covered by
// 5+ Wikipedias.
import { maxOf, minOf, qid, sparql } from '../lib.mjs'

const HUMAN = 'Q5'

/** Whether a stage name shares a whole word with any birth name (ignoring Lil, Thee, Dr. …). */
const SKIP = new Set(['lil', 'thee', 'the', 'dr', 'mc', 'dj', 'young', 'big', 'yung', 'a', 'of'])
const wordsOf = (t) => String(t).normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 2 && !SKIP.has(w))
function sharesWord(stage, births) {
  const real = new Set(births.flatMap(wordsOf))
  return wordsOf(stage).some((w) => real.has(w))
}
const FEMALE = ['Q6581072', 'Q1052281']
/** Occupations: actor (film, television, stage, voice) and record producer. */
const ACTOR = ['Q33999', 'Q10800557', 'Q10798782', 'Q2259451', 'Q2405480', 'Q948329']
const PRODUCER = ['Q183945']

export default {
  id: 'rapper',
  title: 'Rappers',
  rules:
    'A rapper (anyone whose occupation on Wikidata is rapper, including actors and singers who rap) or a hip-hop group. group = a group or duo, not a solo rapper. birthYear and deathYear for people; alive = no death year. bornIn = the present-day country of their birthplace (ISO code). female from sex or gender (people only). lil = the stage name starts with "Lil" (Lil Wayne, Lil\' Kim). formed = the year a group formed. debut = the year their career started (start of work period; for groups, the year they formed if that is missing). grammy = has won at least one Grammy Award, in any category, including as part of a group (verified by hand for the best-known answers in the overrides). realName = the stage name contains a whole word of their birth name (Kanye West, Drake from Aubrey Drake Graham, J. Cole, Post Malone from Austin Post); an invented or altered name does not count (Eminem, Lil Wayne from Dwayne, Dr. Dre from Andre, Nas from Nasir). Lil, Thee, the, Dr., MC, DJ, Young and Big are ignored. actor = has acted in films or TV (occupation actor on Wikidata, verified by hand for the best-known answers). producer = also a record producer (occupation on Wikidata, verified likewise).',
  minLinks: 5,
  where: [
    // People who rap.
    `?item wdt:P106 wd:Q2252262 ; wdt:P31 wd:Q5 .`,
    // Groups whose genre is hip hop or a subgenre (Wu-Tang Clan, Migos, OutKast …).
    `?item wdt:P136 ?g . ?g wdt:P279* wd:Q11401 . ?item wdt:P31 ?c . ?c wdt:P279* wd:Q215380 .`,
  ],
  props: { P31: 'item', P569: 'time', P570: 'time', P571: 'time', P19: 'item', P21: 'item', P495: 'item', P166: 'item', P2031: 'time', P1477: 'string', P106: 'item' },
  refs: { P19: { P17: 'item' } },
  async prepare() {
    const rows = await sparql(`SELECT DISTINCT ?c WHERE { VALUES ?root { wd:Q215380 wd:Q2088357 } ?c wdt:P279* ?root }`)
    // Every Grammy Award category (Grammy Award for Best Rap Album …).
    const grammys = await sparql(`SELECT DISTINCT ?a WHERE { { ?a wdt:P31/wdt:P279* wd:Q41254 } UNION { ?a wdt:P279+ wd:Q41254 } }`)
    return { groups: new Set(rows.map((r) => qid(r.c))), grammys: new Set([...grammys.map((r) => qid(r.a)), 'Q41254']) }
  },
  map({ label, f, ref, ctx }) {
    const human = f('P31').includes(HUMAN)
    const group = !human && f('P31').some((c) => ctx.groups.has(c))
    if (!human && !group) return null
    const lil = /^lil'?\s/i.test(label)
    const grammy = f('P166').some((a) => ctx.grammys.has(a))
    const started = minOf(f('P2031'))
    const realName = f('P1477').length ? sharesWord(label, f('P1477')) : undefined
    if (group) {
      const formed = minOf(f('P571'))
      const origin = f('P495').map((c) => ctx.countries.get(c)?.iso).find(Boolean)
      const debut = started ?? formed
      // A group's name is never a person's real name.
      return { tags: { group: true, lil, grammy, realName: false, actor: false, producer: false, ...(formed !== undefined ? { formed } : {}), ...(debut !== undefined ? { debut } : {}), ...(origin ? { bornIn: origin } : {}) }, disambig: formed }
    }
    const birthYear = minOf(f('P569'))
    if (birthYear === undefined) return null
    const deathYear = maxOf(f('P570'))
    const place = f('P19')[0]
    const country = place ? ref('P19', 'P17', place).map((c) => ctx.countries.get(c)).find(Boolean) : undefined
    const tags = {
      group: false,
      lil,
      grammy,
      ...(realName !== undefined ? { realName } : {}),
      ...(started !== undefined ? { debut: started } : {}),
      birthYear,
      alive: deathYear === undefined,
      ...(deathYear !== undefined ? { deathYear } : {}),
      ...(country ? { bornIn: country.iso } : {}),
      female: f('P21').some((g) => FEMALE.includes(g)),
      actor: f('P106').some((o) => ACTOR.includes(o)),
      producer: f('P106').some((o) => PRODUCER.includes(o)),
    }
    return { tags, disambig: birthYear }
  },
}

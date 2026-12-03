// YouTubers and streamers: people (and duos) Wikidata calls a YouTuber or Twitch streamer and English
// Wikipedia files under a "… YouTubers" or "Twitch streamers" category, with their channel's subscribers.
import { labels, qid, sparql, uniq } from '../lib.mjs'

/** Plain words of a name, for comparing a screen name with a real one. */
const words = (s) => String(s ?? '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 1)

export default {
  id: 'youtuber',
  title: 'YouTubers and streamers',
  rules:
    'A YouTuber or live streamer: a person or duo Wikidata gives that occupation and Wikipedia files as a YouTuber or a Twitch or Kick streamer, covered by 3+ Wikipedias; people famous for something else who also have a channel are damped. subscriberCount = YouTube subscribers of their biggest channel (latest figure on Wikidata, checked by hand for the best-known). birthYear = year of birth. female = a woman (true) or a man (false). bornUS = born in the United States (birthplace on Wikidata, else citizenship). realName = known by a name that contains their real first or last name (Logan Paul, Emma Chamberlain, Jacksepticeye for Seán is not); false for a handle (PewDiePie, Markiplier). twitch = Wikipedia files them as a Twitch streamer.',
  minLinks: 3,
  where: [`?item wdt:P106 wd:Q17125263 . ?a schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> .`, `?item wdt:P106 wd:Q50279140 . ?a schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> .`,
    // Famous creators Wikidata gives other occupations first, and the best-known groups.
    `VALUES ?item { wd:Q16235544 wd:Q20707531 wd:Q1186979 wd:Q50825729 wd:Q16221926 wd:Q15995039 wd:Q81339539 wd:Q94322433 }`,
  ],
  facts: [
    { tag: 'birthYear', prop: 'P569', kind: 'year' },
    { tag: 'countries', prop: 'P27', kind: 'country' },
    { tag: 'bornIn', prop: 'P19', kind: 'country', via: 'P17', continents: false },
    { tag: 'gender', prop: 'P21', kind: 'category' },
    { tag: 'jobs', prop: 'P106', kind: 'category' },
    { tag: 'startYear', prop: 'P2031', kind: 'year' },
    { tag: 'birthName', prop: 'P1477', kind: 'has' },
  ],
  props: { P735: 'item', P734: 'item', P1477: 'string' },
  async prepare({ facts }) {
    const lab = await labels(uniq([...facts.P735.values(), ...facts.P734.values()].flat()))
    return { realWords: (id) => new Set([...(facts.P735.get(id) ?? []), ...(facts.P734.get(id) ?? [])].flatMap((q) => words(lab.get(q)?.label)).concat((facts.P1477.get(id) ?? []).flatMap(words))) }
  },
  sources: {
    subs: {
      async load() {
        const rows = await sparql('SELECT ?item (MAX(?s) AS ?subs) WHERE { VALUES ?o { wd:Q17125263 wd:Q50279140 } ?item wdt:P106 ?o ; p:P8687 ?st . ?st ps:P8687 ?s ; pq:P2397 ?ch . } GROUP BY ?item')
        return rows.map((r) => ({ name: qid(r.item), q: qid(r.item), subs: Number(r.subs) }))
      },
      name: 'name',
      wikidata: 'q',
      pop: (r) => r.subs,
      homepage: 'Wikidata',
    },
  },
  categoryTags: {
    ytCat: /YouTubers$|YouTube personalities|YouTube channels|YouTuber|vloggers$/i,
    twitch: /Twitch \(service\) streamers|Twitch streamers|Kick streamers|Kick \(service\)/i,
    gaming: /Gaming YouTubers|Video game (commentators|streamers)|Minecraft YouTubers|Let's Play/i,
    boxer: /boxers$/i,
    musician: /(singers|rappers|musicians)$/i,
    actor: /(film|television|stage) (actors|actresses)/i,
    politician: /politicians|pornographic|models$|comedians$/i,
  },
  derive(t, src, a, ctx) {
    if (src.subs) t.subscriberCount ??= src.subs.subs
    const g = (t.gender ?? []).join(' ')
    if (t.female === undefined && g) t.female = /female|woman/.test(g) ? true : /\bmale\b|\bman\b/.test(g) ? false : undefined
    if (t.female === undefined) delete t.female
    if (t.bornIn?.length) t.bornUS ??= t.bornIn.includes('us')
    // No recorded birthplace: citizenship.
    else if (t.countries?.length) t.bornUS ??= t.countries[0] === 'us'
    if (t.realName === undefined) {
      const real = ctx.realWords(a.id)
      // No recorded name: two or more capitalised words read as a person's name.
      if (!real.size) t.realName = /^\p{Lu}[\p{L}'’.-]+( \p{Lu}[\p{L}'’.-]+)+$/u.test(a.name)
      if (real.size) t.realName = words(a.name).some((w) => real.has(w))
    }
    t.online ??= Boolean(t.ytCat || t.twitch)
    for (const k of ['gender', 'birthName', 'ytCat', 'boxer', 'musician', 'actor', 'politician']) delete t[k]
    return t
  },
  keep: (t) => t.online,
}

// Declarative pool configs: a list of facts instead of hand-written mapping code.
//
// A config with `facts` (and no `map`) is turned into props, refs, prepare and map here, so
// `npm run pool:new` can write a working config and anyone can read or edit it:
//
//   facts: [
//     { tag: 'released', prop: 'P577', kind: 'year' },                      // earliest year
//     { tag: 'minutes', prop: 'P2047', kind: 'number', si: true, scale: 1 / 60 },  // SI units, scaled
//     { tag: 'population', prop: 'P1082', kind: 'number' },                  // latest dated figure
//     { tag: 'countries', prop: 'P495', kind: 'country' },                   // ISO codes (+ continents)
//     { tag: 'bornIn', prop: 'P19', kind: 'country', via: 'P17' },           // a place → its country
//     { tag: 'genre', prop: 'P136', kind: 'category' },                      // item values → labels
//     { tag: 'basedOn', prop: 'P144', kind: 'has' },                         // has any value (boolean)
//     { tag: 'awards', prop: 'P166', kind: 'count' },                        // how many values
//   ]
//
// Options: year { pick: 'last' } takes the latest year; number { round: 1 } keeps decimals;
// country { continents: false } skips the derived `continents` tag (or names it: 'bornOn');
// category { lowercase: false } keeps label case.

import { labels, latest, maxOf, minOf, uniq } from './lib.mjs'

export function compileDeclarative(config) {
  if (!config.facts || config.map) return config
  const props = { ...(config.props ?? {}) }
  const refs = { ...(config.refs ?? {}) }
  const want = (P, kind) => {
    // One fetch per property: item values serve every kind that needs them.
    if (!props[P] || props[P] === 'string') props[P] = kind
  }
  for (const f of config.facts) {
    if (f.kind === 'year') want(f.prop, 'time')
    else if (f.kind === 'number') want(f.prop, f.si ? 'si' : 'dated')
    else if (f.kind === 'country') {
      want(f.prop, 'item')
      if (f.via) refs[f.prop] = { ...(refs[f.prop] ?? {}), [f.via]: 'item' }
    } else if (f.kind === 'category') want(f.prop, 'item')
    else if (f.kind === 'has' || f.kind === 'count') want(f.prop, 'string')
    else throw new Error(`${config.id}: unknown fact kind "${f.kind}" for ${f.tag}`)
  }

  return {
    ...config,
    props,
    refs,
    async prepare(fetched) {
      const own = (await config.prepare?.(fetched)) ?? {}
      // Labels for every category value seen.
      const ids = uniq(config.facts.filter((f) => f.kind === 'category').flatMap((f) => [...(fetched?.facts?.[f.prop]?.values() ?? [])].flat()))
      const lab = ids.length ? await labels(ids) : new Map()
      return { ...own, valueLabel: new Map([...lab].map(([id, e]) => [id, e.label])) }
    },
    map({ label, aliases, f, ref, ctx }) {
      const tags = {}
      for (const fact of config.facts) {
        const vals = f(fact.prop)
        if (fact.kind === 'year') {
          const y = fact.pick === 'last' ? maxOf(vals) : minOf(vals)
          if (y !== undefined) tags[fact.tag] = y
        } else if (fact.kind === 'number') {
          const raw = fact.si ? maxOf(vals) : latest(vals)
          if (raw !== undefined && Number.isFinite(raw)) {
            const d = 10 ** (fact.round ?? 0)
            tags[fact.tag] = Math.round(raw * (fact.scale ?? 1) * d) / d
          }
        } else if (fact.kind === 'country') {
          const places = fact.via ? vals.flatMap((v) => ref(fact.prop, fact.via, v)) : vals
          const found = uniq(places).map((c) => ctx.countries.get(c)).filter(Boolean)
          if (found.length) {
            tags[fact.tag] = uniq(found.map((c) => c.iso))
            if (fact.continents !== false) tags[typeof fact.continents === 'string' ? fact.continents : 'continents'] = uniq(found.flatMap((c) => c.continents))
          }
        } else if (fact.kind === 'category') {
          const names = uniq(vals.map((v) => ctx.valueLabel.get(v)).filter(Boolean).map((n) => (fact.lowercase === false ? n : n.toLowerCase())))
          if (names.length) tags[fact.tag] = names
        } else if (fact.kind === 'has') tags[fact.tag] = vals.length > 0
        else if (fact.kind === 'count') tags[fact.tag] = vals.length
      }
      // Name it as Wikidata does (capitalised), or as the config's `cleanName` has it (the name players
      // know: "Ford", not "Ford Motor Company"), keeping the full name as an alias. Disambiguate
      // shared names by year, else country.
      const full = label.charAt(0).toUpperCase() + label.slice(1)
      const name = config.cleanName?.(full) || full
      const year = config.facts.find((x) => x.kind === 'year' && tags[x.tag] !== undefined)
      const country = config.facts.find((x) => x.kind === 'country' && tags[x.tag])
      return { name, ...(name !== full ? { aliases: [full, ...(aliases ?? [])] } : {}), tags, disambig: year ? tags[year.tag] : country ? String(tags[country.tag][0]).toUpperCase() : undefined }
    },
  }
}


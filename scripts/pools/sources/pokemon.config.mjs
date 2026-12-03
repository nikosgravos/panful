// Pokémon: every species (Wikidata for names and familiarity, PokéAPI for the facts).
import { parseCsv } from '../sources.mjs'

const CSV = 'https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/'
const COLORS = ['', 'black', 'blue', 'brown', 'gray', 'green', 'pink', 'purple', 'red', 'white', 'yellow']
const REGIONAL_ONLY = new Set(['Mr. Mime', 'Corsola', 'Farfetch’d', "Farfetch'd", 'Linoone', 'Qwilfish', 'Basculin'])

export default {
  id: 'pokemon',
  title: 'Pokémon',
  rules:
    'A Pokémon species in the National Pokédex (generations 1–9, #1–#1025); regional forms, Mega Evolutions and Gigantamax forms count as their species. Facts come from PokéAPI and describe the standard form in the latest games (Clefairy is Fairy-type). generation = the generation it debuted in. dualType = has two types. evolves = its standard form can still evolve into another species (Galarian Mr. Mime evolves; Mr. Mime does not). evolved = it evolves from another species. heightM / weightKg = Pokédex size. color = official Pokédex colour; warmColor = red, pink, yellow or brown (false: blue, green, purple, black, gray or white). legendary = Legendary or Mythical. stages = species in its evolution family counted along the longest line. speed, hp, attack, defense, total = base stats. mega = has a Mega Evolution. starter = a partner Pokémon of a main-series game, or one of its evolutions.',
  minLinks: 1,
  categories: false,
  where: `?item wdt:P31/wdt:P279* wd:Q3966183 .`,
  facts: [],
  props: {},
  sources: {
    pokeapi: {
      homepage: 'PokéAPI',
      license: 'BSD-3-Clause',
      async load({ text }) {
        const csv = async (f) => parseCsv(await text(`${CSV}${f}.csv`))
        const [species, pokemon, names, types, typeNames, stats] = await Promise.all(['pokemon_species', 'pokemon', 'pokemon_species_names', 'pokemon_types', 'types', 'pokemon_stats'].map(csv))
        const name = new Map(names.filter((n) => n.local_language_id === '9').map((n) => [n.pokemon_species_id, n.name]))
        const typeName = new Map(typeNames.map((t) => [t.id, t.identifier]))
        const parents = new Set(species.map((s) => s.evolves_from_species_id).filter(Boolean))
        const depth = (s) => (s.evolves_from_species_id ? 1 + depth(species.find((x) => x.id === s.evolves_from_species_id)) : 1)
        const longest = new Map()
        for (const s of species) longest.set(s.evolution_chain_id, Math.max(longest.get(s.evolution_chain_id) ?? 0, depth(s)))
        const mega = new Set(pokemon.filter((p) => /-mega(-|$)/.test(p.identifier)).map((p) => p.species_id))
        return species.map((s) => {
          const p = pokemon.find((x) => x.species_id === s.id && x.is_default === '1')
          const st = Object.fromEntries(stats.filter((x) => x.pokemon_id === p.id).map((x) => [x.stat_id, Number(x.base_stat)]))
          const ty = types.filter((x) => x.pokemon_id === p.id).sort((a, b) => a.slot - b.slot).map((x) => typeName.get(x.type_id))
          return {
            name: name.get(s.id), num: Number(s.id), generation: Number(s.generation_id), types: ty, dualType: ty.length === 2,
            evolves: parents.has(s.id), evolved: Boolean(s.evolves_from_species_id), stages: longest.get(s.evolution_chain_id),
            heightM: Number(p.height) / 10, weightKg: Number(p.weight) / 10, color: COLORS[Number(s.color_id)], shape: Number(s.shape_id),
            legendary: s.is_legendary === '1' || s.is_mythical === '1', mega: mega.has(s.id), catchRate: Number(s.capture_rate),
            hp: st[1], attack: st[2], defense: st[3], speed: st[6], total: st[1] + st[2] + st[3] + st[4] + st[5] + st[6],
          }
        })
      },
      name: 'name',
      add: true,
    },
  },
  derive(t, src, a) {
    const r = src.pokeapi
    if (!r) return t
    const { name, ...facts } = r
    void name
    // Only a regional form evolves (Galarian Mr. Mime, Hisuian Qwilfish …): the standard form doesn't.
    if (REGIONAL_ONLY.has(a.name)) facts.evolves = false
    return { ...facts, warmColor: ['red', 'pink', 'yellow', 'brown'].includes(r.color), ...t }
  },
  keep: (t) => t.generation !== undefined,
  map: ({ label, aliases }) => ({ name: label.replace(/ \(Pok[eé]mon\)$/, ''), aliases, tags: {} }),
}

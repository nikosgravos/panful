// Dinosaurs: every dinosaur genus on Wikidata with a Wikipedia article, birds left out (they're
// dinosaurs, but nobody types "House Sparrow"). Genera, because players type "Tyrannosaurus",
// not species names. Pterosaurs and sea reptiles aren't dinosaurs and aren't in.
// A declarative config (see declarative.mjs).
import { qid, sparql } from '../lib.mjs'

// Geological stages, for the period from Wikipedia's "Campanian dinosaurs"-style categories.
const CRETACEOUS = /^(Maastrichtian|Campanian|Santonian|Coniacian|Turonian|Cenomanian|Albian|Aptian|Barremian|Hauterivian|Valanginian|Berriasian) dinosaurs$|Cretaceous/
const JURASSIC = /^(Tithonian|Kimmeridgian|Oxfordian|Callovian|Bathonian|Bajocian|Aalenian|Toarcian|Pliensbachian|Sinemurian|Hettangian) dinosaurs$|Jurassic/
const TRIASSIC = /^(Rhaetian|Norian|Carnian|Ladinian|Anisian) dinosaurs$|Triassic/
/** Each geological stage's midpoint, in millions of years ago (rounded, after the ICS chart). */
const STAGE_MA = {
  Maastrichtian: 69, Campanian: 77, Santonian: 85, Coniacian: 88, Turonian: 92, Cenomanian: 97, Albian: 107, Aptian: 119, Barremian: 126, Hauterivian: 130, Valanginian: 136, Berriasian: 142,
  Tithonian: 148, Kimmeridgian: 153, Oxfordian: 159, Callovian: 164, Bathonian: 167, Bajocian: 169, Aalenian: 172, Toarcian: 179, Pliensbachian: 187, Sinemurian: 195, Hettangian: 200,
  Rhaetian: 205, Norian: 217, Carnian: 232, Ladinian: 240, Anisian: 245,
}
const REGIONS = {
  'north-america': /^Dinosaurs of (the United States|Canada|Mexico)$/,
  'south-america': /^Dinosaurs of (Argentina|Brazil|Chile|Uruguay|Bolivia|Colombia|Venezuela)$/,
  asia: /^Dinosaurs of (China|Mongolia|Japan|India|Thailand|Uzbekistan|Kazakhstan|Russia|South Korea|Laos|Kyrgyzstan)$/,
  europe: /^Dinosaurs of (the United Kingdom|France|Germany|Spain|Portugal|Romania|Belgium|Italy|Hungary|Switzerland|Austria|Croatia|the Netherlands|Sweden|Poland|Denmark)$/,
  africa: /^Dinosaurs of (Morocco|Egypt|Niger|Tanzania|South Africa|Madagascar|Algeria|Tunisia|Zimbabwe|Malawi|Lesotho|Mali|Cameroon)$/,
}

export default {
  id: 'dinosaur',
  title: 'Dinosaurs',
  rules:
    'A dinosaur: a genus in the clade Dinosauria on Wikidata, covered by 1+ Wikipedias, excluding birds (Aves). Pterosaurs (Pteranodon) and marine reptiles (Plesiosaurus) are not dinosaurs. period = the geological time period it lived in. named = year the genus was first published. Yes/no facts come from Wikipedia categories (see categoryTags).',
  minLinks: 1,
  where: `?item wdt:P105 wd:Q34740 ; wdt:P171+ wd:Q430 .`,
  except: [`?item wdt:P105 wd:Q34740 ; wdt:P171+ wd:Q5113 .`],
  facts: [
    { tag: 'period', prop: 'P2348', kind: 'category' },
    { tag: 'named', prop: 'P574', kind: 'year' },
    { tag: 'parentTaxon', prop: 'P171', kind: 'category', lowercase: false },
  ],
  // Theropods (the meat-eater group: T. rex, raptors, Spinosaurus), from the taxon tree.
  // Long-necked giants (sauropods) and armoured or horned dinosaurs (thyreophorans: Stegosaurus,
  // Ankylosaurus; ceratopsians: Triceratops), likewise.
  async prepare() {
    const genera = async (clade) => new Set((await sparql(`SELECT ?item WHERE { ?item wdt:P105 wd:Q34740 ; wdt:P171+ wd:${clade} . }`)).map((r) => qid(r.item)))
    const [theropods, sauropods, thyreophorans, ceratopsians] = await Promise.all(['Q188438', 'Q14416', 'Q823931', 'Q131381'].map(genera))
    return { theropods, sauropods, armoured: new Set([...thyreophorans, ...ceratopsians]) }
  },
  // Yes/no facts from the answers' Wikipedia categories (see pool:probe --categories).
  categoryTags: {
    cretaceousCat: CRETACEOUS,
    jurassicCat: JURASSIC,
    triassicCat: TRIASSIC,
    feathered: /^Feathered dinosaurs$/,
    apexPredator: /^Extinct apex predators$/,
    ...Object.fromEntries(Object.entries(REGIONS).map(([k, re]) => [`from_${k}`, re])),
  },
  derive(t, data, a, ctx) {
    // When it lived, in millions of years ago: the midpoint of its "Campanian dinosaurs"-style
    // stages (a number with two named sides: "Over 100 million years ago" / "100 million or fewer").
    const ages = (data.wp ?? []).map((c) => STAGE_MA[/^(\w+) dinosaurs$/.exec(c)?.[1]]).filter(Boolean)
    if (ages.length && t.millionYearsAgo === undefined) t.millionYearsAgo = Math.round(ages.reduce((s, x) => s + x, 0) / ages.length)
    const period = (t.period ?? []).join(' ')
    const era = t.cretaceousCat || /cretaceous/.test(period) ? 'cretaceous' : t.jurassicCat || /jurassic/.test(period) ? 'jurassic' : t.triassicCat || /triassic/.test(period) ? 'triassic' : undefined
    if (era) t.era = era
    // Continents from the "Dinosaurs of …" categories, else as set in the overrides.
    const fromCats = Object.keys(REGIONS).filter((k) => t[`from_${k}`])
    const found = fromCats.length ? fromCats : (t.continents ?? [])
    if (found.length) t.continents = found
    for (const k of [...Object.keys(REGIONS).map((r) => `from_${r}`), 'cretaceousCat', 'jurassicCat', 'triassicCat']) delete t[k]
    t.theropod = ctx.theropods.has(a.id)
    t.sauropod = ctx.sauropods.has(a.id)
    t.armoured = ctx.armoured.has(a.id)
    // Yes/no forms of the era and the continent, for even splits (unknown stays unknown).
    if (era) t.cretaceousEra = era === 'cretaceous'
    if (found.length) t.northAmericaOrigin = found.includes('north-america')
    // When science named it: Wikipedia's "Fossil taxa described in 1905" (T. rex) categories.
    const described = (data.wp ?? []).map((c) => /^Fossil taxa described in (\d{4})$/.exec(c)?.[1]).filter(Boolean).map(Number)
    if (described.length && t.described === undefined) t.described = Math.min(...described)
    // New World or Old World: found in the Americas, or in Europe, Asia, Africa (and Oceania);
    // no value for the few found on both sides.
    const americas = found.some((c) => /america/.test(c))
    const oldWorld = found.some((c) => !/america|antarctica/.test(c))
    if (americas !== oldWorld) t.americas = americas
    // A name fact: Stegosaurus, Spinosaurus, Brachiosaurus… but not Triceratops or Velociraptor.
    t.saurusName = /saurus$/i.test(a.name.replace(/\s*\([^()]*\)\s*$/, ''))
    return t
  },
}

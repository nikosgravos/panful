// Cheeses, from three sources:
//   - Wikidata: every cheese with a Wikipedia article (kinds and instances of cheese, and its
//     "type of cheese" class, where halloumi, cottage cheese and quark live), familiarity, and its
//     classes (blue cheese, whey cheese, cow's-milk cheese, …);
//   - cheese.com (via TidyTuesday 2024-06-04): milk, country, type (fresh, whey, blue, brined,
//     hard…), texture and rind for about 1,200 cheeses, joined by name;
//   - each cheese's English Wikipedia infobox ({{Infobox cheese}} / {{Infobox food}}): milk source,
//     country, region and town, texture, ageing, certification, joined by article.
// Facts are combined tag by tag (merge.mjs); where the sources disagree, pool:check lists it.

import { compileDeclarative } from '../declarative.mjs'
import { countryCodes, terms } from '../merge.mjs'

const base = compileDeclarative({
  id: 'cheese',
  title: 'Cheeses',
  rules: 'A cheese or named style of cheese with a Wikipedia article: kinds and instances of "cheese" (Q10943) or "type of cheese" (Q3546121) on Wikidata. Brands count (Babybel, The Laughing Cow); dishes made with cheese don\'t. milk = the animals whose milk it is made from (cow, sheep, goat, buffalo, …), from cheese.com, Wikidata and the Wikipedia infobox. fresh = sold unripened. whey = made from whey (ricotta, brunost). hard = hard or semi-hard. style = blue, bloomy, washed, fresh, stretched, brined, smoked, processed. countries = country of origin.',
  minLinks: 1,
  where: [
    `?item wdt:P279 ?via . ?via wdt:P279? wd:Q10943 .`,
    `?item wdt:P31 ?via . ?via wdt:P279? wd:Q10943 .`,
    `?item wdt:P279|wdt:P31 ?via . ?via wdt:P279? wd:Q3546121 .`,
  ],
  facts: [
    { tag: 'type', prop: 'P279', kind: 'category' }, // subclass of: cow's-milk cheese, French cheese, blue cheese, …
    { prop: 'P495', kind: 'country', tag: 'countries' }, // country of origin
    { tag: 'madeFrom', prop: 'P186', kind: 'category' }, // made from material: cow's milk, sheep milk, goat milk
    { tag: 'productCertification', prop: 'P1389', kind: 'category' }, // PDO, AOC, PGI
    { tag: 'namedAfter', prop: 'P138', kind: 'has' },
  ],
})

// Milk animals in free text ("Cows", "sheep's milk", "Ewe", "water buffalo").
const MILK = { cow: /\bcows?\b|cow's|bovine|cattle/, sheep: /sheep|\bewes?\b|ovine/, goat: /goat|caprine/, buffalo: /buffalo/, yak: /\byak/, camel: /camel/, donkey: /donkey/, reindeer: /reindeer/ }
// The same, in Wikidata's class labels.
const MILK_CLASS = { cow: /^(cow's milk|cow|cow's-milk cheese)$/, sheep: /^(sheep milk|sheep milk cheese|pecorino)$/, goat: /^(goat milk|goat cheese)$/, buffalo: /^(water buffalo milk|water buffalo|buffalo's milk-cheese)$/, yak: /^yak milk$/, donkey: /^donkey milk$/ }
const STYLE = {
  blue: /^blue cheese$/, bloomy: /^white mold-rind cheese$/, washed: /^washed-rind cheese$/,
  fresh: /^(fresh cheese|fromage frais|whey cheese|farmer cheese)$/, // not curd or acid-set cheese: Harzer and Olomouc curd ripen
  stretched: /^(pasta filata|mozzarella|provolone)$/, brined: /^brined cheese$/, smoked: /^smoked cheese$/, processed: /^(processed cheese|spread|cheese spread)$/,
}
const classes = (t, table) => Object.keys(table).filter((k) => [...(t.madeFrom ?? []), ...(t.type ?? [])].some((v) => table[k].test(v)))
// Infobox milk text often adds what's allowed elsewhere ("…; similar cheeses may contain cow"): keep the main clause.
const mainClause = (text) => text?.split(/;|\(|\bsimilar\b|\bmay\b|\boutside\b|\bimitation|\boccasionally\b|\brarely\b|\btraditionally\b/i)[0]
const typeHas = (r, re) => (r.type === undefined ? undefined : re.test(r.type))

// Named after a town, region, valley, abbey or country (Parmesan: Parma; Grana Padano: the Po plain;
// Cheddar: the village). No dataset records what a name means, so the best-known cheeses are curated;
// beyond them, a cheese whose name contains its infobox town or region, or that Wikidata says is
// named after something with a protected name, counts.
const PLACE = new Set(`Q155922 Q217525 Q131480 Q209044 Q189221 Q593675 Q193411 Q2376488 Q932214 Q940319 Q597473 Q466749 Q72305 Q249310
  Q1246024 Q776025 Q765540 Q2671520 Q775835 Q620951 Q2433798 Q2085762 Q177727 Q941068 Q1231414 Q1241190 Q727210 Q3273732 Q1056415
  Q662125 Q12901724 Q781150 Q1329765 Q681539 Q1246822 Q1591487 Q734978 Q1000176 Q952979 Q4117114 Q561194 Q520598 Q1854615 Q1245530
  Q1144668 Q883954 Q548309 Q322899 Q165855 Q1240158 Q1892828 Q174539 Q666975 Q1233145 Q1423094 Q5414737 Q944240 Q534069 Q749378
  Q1235795 Q1972540 Q774297 Q1056769 Q1095467 Q510126 Q1247472 Q2096655 Q592173 Q1231078 Q768189 Q772326 Q1887104 Q249873 Q1245627
  Q76872 Q681326 Q1025407 Q126457 Q927451 Q925437 Q614672 Q883938 Q1249286 Q652628 Q883933 Q1245441 Q6812442 Q2369860 Q659277 Q879074
  Q6931973 Q767952 Q2011347 Q1283428 Q640839 Q1237731 Q1244290 Q1249172 Q895066 Q1086855 Q770481 Q677647 Q3437219 Q425847 Q3099350
  Q678297 Q644682 Q7362740 Q1591102 Q2718594 Q5142000 Q3935153 Q3935154`.split(/\s+/))
// The best-known cheeses whose names were checked (in PLACE or not).
const NAME_CHECKED = new Set(`Q14088 Q209889 Q216781 Q549793 Q182760 Q543512 Q13221624 Q255819 Q259642 Q746471 Q1139546 Q426337 Q677640
  Q629718 Q1113301 Q1900114 Q198815 Q1570052 Q1501260 Q749121 Q698632 Q116007203 Q293037 Q687579 Q543805 Q707630 Q7220270 Q688947
  Q248149 Q534043 Q654917 Q895261 Q2303453 Q724855 Q797880 Q72447 Q1238358 Q9017517 Q532726 Q1361289 Q432440 Q5094870 Q13557581
  Q1089720 Q585246 Q655654 Q1235430 Q567516 Q176017 Q94017 Q15080546 Q536691 Q1790730 Q2164539 Q1244334 Q7919370 Q1244306 Q689879
  Q2962662 Q2632885 Q1018113 Q94606 Q5761746 Q554 Q1493849 Q1897605 Q3184038 Q2557248 Q2579432 Q5589145 Q1245576 Q4121172 Q3064619
  Q3183584 Q2928184 Q1193831 Q16359149 Q965981 Q773695 Q246291 Q360910 Q7259285 Q8079998 Q1649867 Q5331102 Q3117456 Q1811739 Q954122
  Q30899794 Q2919666 Q2561991 Q3427558 Q4808846 Q377020 Q1232535 Q879133 Q1218531 Q1089663 Q6089049 Q1068392 Q1213855 Q3965203 Q354021
  Q1434802 Q457344 Q2059353 Q1221061 Q3422607 Q3935158 Q3935156 Q3618553 Q14776091 Q19788165 Q761524`.split(/\s+/))
const nameHasPlace = (name, box) => {
  const words = (s) => (s ?? '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').split(/[^a-z]+/).filter((w) => w.length >= 4)
  const own = words(name)
  return words([box?.town, box?.region, box?.regiontown].join(' ')).some((p) => own.some((w) => w.startsWith(p.slice(0, 5))))
}

export default {
  ...base,
  sources: {
    cheesecom: {
      csv: 'https://raw.githubusercontent.com/rfordatascience/tidytuesday/main/data/2024/2024-06-04/cheeses.csv',
      homepage: 'cheese.com via TidyTuesday 2024-06-04',
      name: 'cheese',
      aliases: ['synonyms', 'alt_spellings'],
    },
    infobox: { infobox: /cheese|food|dairy/ },
  },
  // "Parmigiano Reggiano cheese" ↔ "Parmigiano-Reggiano": the word "cheese" never decides a join.
  matchKey: (k) => k.replace(/\bcheeses?\b/g, '').replace(/\s+/g, ' ').trim(),
  // Order and mode were chosen by scoring each against ~250 hand-checked cheeses (wikidata's
  // itemised "made from" is right most often; cheese.com's labels only ever say yes: a type without
  // "whey" or "fresh" isn't evidence of no).
  combine: {
    // Animals: Wikidata first; the infobox is free text, so its main clause only; cheese.com last
    // (it lists every milk any producer uses: goat and sheep mozzarella).
    // A vote: when Wikidata names one milk and both others agree on more (Mizithra: sheep and goat), they win.
    milk: { mode: 'vote', from: { wikidata: (t) => classes(t, MILK_CLASS), infobox: (b) => terms(mainClause(b.source ?? b.main_ingredient), MILK), cheesecom: (r) => terms(r.milk, MILK) } },
    countries: { conflict: 'disjoint', from: { wikidata: (t) => t.countries, infobox: (b) => countryCodes(b.country ?? b.place_of_origin), cheesecom: (r) => countryCodes(r.country) } },
    // Yes-only facts: any source saying yes counts (derive sets the rest to false).
    whey: {
      from: {
        wikidata: (t) => ((t.type ?? []).includes('whey cheese') ? true : undefined),
        cheesecom: (r) => (typeHas(r, /\bwhey\b/) ? true : undefined),
        infobox: (b) => (/whey/i.test(`${b.type ?? ''} ${b.main_ingredient ?? ''}`) ? true : undefined),
      },
    },
    blue: { from: { wikidata: (t) => (classes(t, STYLE).includes('blue') ? true : undefined), cheesecom: (r) => (typeHas(r, /blue/) ? true : undefined) } },
    brined: { from: { wikidata: (t) => (classes(t, STYLE).includes('brined') ? true : undefined), cheesecom: (r) => (typeHas(r, /brined/) ? true : undefined) } },
    fresh: {
      from: {
        wikidata: (t) => (classes(t, STYLE).includes('fresh') ? true : undefined),
        cheesecom: (r) => (typeHas(r, /\bfresh\b/) ? true : /\b(semi-)?hard\b/.test(r.type ?? '') ? false : undefined),
        infobox: (b) => (/^(none|no|fresh|not aged|unaged|unripened|0)\b/i.test(b.aging ?? '') || /^fresh\b/i.test(b.texture ?? '') ? true : /^(\d|at least|minimum|min\b|over|more than)/i.test(b.aging ?? '') && !/fresh|none|\bor\b/i.test(b.aging) ? false : undefined),
      },
    },
    hard: {
      from: {
        cheesecom: (r) => (/\b(semi-)?hard\b|\bfirm\b/.test(r.type ?? '') && !/\bsoft\b|\bfresh\b/.test(r.type ?? '') ? true : /\bsoft\b/.test(r.type ?? '') && !/\bhard\b/.test(r.type ?? '') ? false : undefined),
        infobox: (b) => (/^(semi-?)?hard|^firm|^very hard/i.test(b.texture ?? '') ? true : /^(semi-?)?soft|^fresh|^creamy|^soft-ripened|^spreadable/i.test(b.texture ?? '') ? false : undefined),
      },
    },
    style: { mode: 'union', from: { wikidata: (t) => classes(t, STYLE), cheesecom: (r) => terms(`${r.type ?? ''} ${r.rind ?? ''}`, { blue: /blue/, bloomy: /bloomy|soft-ripened/, washed: /washed|smear/, fresh: /fresh/, brined: /brined/, processed: /processed/ }) } },
  },
  derive(t, src, answer, ctx) {
    const milk = t.milk ?? []
    if (milk.length) {
      t.milkCount = milk.length
      t.cowMilkOnly = milk.length === 1 && milk[0] === 'cow'
      t.sheepGoat = milk.includes('sheep') || milk.includes('goat')
    }
    if (t.countries) {
      const byIso = new Map([...ctx.countries.values()].map((c) => [c.iso, c.continents]))
      t.continents = [...new Set(t.countries.flatMap((c) => byIso.get(c) ?? []))]
    }
    // Ripened: hard, blue, bloomy-rind and washed-rind cheeses aren't sold fresh.
    if (t.fresh === undefined && (t.hard || t.blue || (t.style ?? []).some((x) => ['bloomy', 'washed'].includes(x)))) t.fresh = false
    t.fresh ??= false // no source calls it fresh
    t.whey ??= false
    t.blue ??= false
    t.brined ??= false
    t.namedForPlace = PLACE.has(answer.id) || (!NAME_CHECKED.has(answer.id) && (nameHasPlace(answer.name, src.infobox) || Boolean(t.namedAfter || t.productCertification)))
    return t
  },
  map(input) {
    const out = base.map(input)
    // "Cheddar cheese", "Taleggio PDO" → "Cheddar", "Taleggio"; styles like "Cream cheese" keep theirs.
    const proper = /^[A-ZÀ-Ž]/.test(input.label)
    const clean = out.name.replace(/ (cheese )?(PDO|PGI)$/, '').replace(proper ? / cheese$/ : /$^/, '')
    if (clean !== out.name) return { ...out, name: clean, aliases: [out.name, ...input.aliases] }
    return out
  },
}

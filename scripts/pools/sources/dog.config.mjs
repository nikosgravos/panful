// Dog breeds: every dog breed on Wikidata covered by 2+ Wikipedias.
import { maxOf, uniq } from '../lib.mjs'

/** "Retrievers (Labrador)" → "Labrador Retriever"; "German Shepherd Dogs" → "German Shepherd Dog"; "Poodles" → "Poodle". */
function akcName(raw) {
  const FIXED = { 'Bichons Frises': 'Bichon Frisé', 'Bichons Frise': 'Bichon Frisé', 'Dogues de Bordeaux': 'Dogue de Bordeaux', 'Belgian Malinois': 'Belgian Malinois', 'Siberian Huskies': 'Siberian Husky', Newfoundlands: 'Newfoundland dog', Pomeranians: 'Pomeranian dog', 'Chinese Crested': 'Chinese Crested Dog', 'Lagotti Romagnoli': 'Lagotto Romagnolo', Borzois: 'Borzoi', 'Chinese Shar-Pei': 'Shar Pei', Xoloitzcuintli: 'Xoloitzcuintle', 'Bouviers des Flandres': 'Bouvier des Flandres' }
  // The CSV has non-breaking spaces in some names.
  raw = String(raw).replace(/\s+/g, ' ').trim()
  if (FIXED[raw]) return FIXED[raw]
  // Collies → Collie; Malinois, Pyrenees, Lhasa Apsos' kin stay as they are.
  const one = (w) => (/(ois|ees|ss|us)$/i.test(w) ? w : w.replace(/ies$/, 'ie').replace(/s$/, ''))
  const m = /^(.*?)\s*\((.*)\)\s*$/.exec(String(raw).trim())
  const [head, qualifier] = m ? [m[1], m[2]] : [String(raw).trim(), '']
  const words = head.split(/\s+/)
  words[words.length - 1] = one(words[words.length - 1])
  return [qualifier, words.join(' ')].filter(Boolean).join(' ')
}

export default {
  id: 'dog',
  title: 'Dog breeds',
  rules:
    'A dog breed (recognised or traditional). countries = countries of origin (ISO codes; a breed can have several); continents from those (Turkish breeds count as Asian; Siberian ones too, fixed in the overrides). heightCm = the tallest standard height at the withers on Wikidata, in cm. akc = recognised by the American Kennel Club (has an AKC breed page).',
  minLinks: 2,
  where: `?item wdt:P31 wd:Q39367 .`,
  props: { P495: 'item', P2048: 'si', P13890: 'string' },
  map({ label, f, ctx }) {
    const origin = f('P495').map((c) => ctx.countries.get(c)).filter(Boolean)
    const height = maxOf(f('P2048'))
    const tags = {
      // Turkish breeds come from Anatolia, so they count as Asian (Turkey itself spans both).
      ...(origin.length ? { countries: uniq(origin.map((c) => c.iso)), continents: uniq(origin.flatMap((c) => (c.iso === 'tr' ? ['asia'] : c.continents))) } : {}),
      ...(height ? { heightCm: Math.round(height * 100) } : {}),
      akc: f('P13890').length > 0,
    }
    // Wikidata labels some breeds in lower case ("dachshund"); breed names read better capitalised.
    return { name: label.charAt(0).toUpperCase() + label.slice(1), tags, disambig: origin[0]?.iso.toUpperCase() }
  },
  // The American Kennel Club's breed traits (via TidyTuesday 2022-02-01): coat, energy, shedding,
  // good with children, scored 1–5 per breed. AKC names breeds in the plural and inverted
  // ("Retrievers (Labrador)"), so they're turned into ordinary names to join.
  sources: {
    akc: {
      csv: 'https://raw.githubusercontent.com/rfordatascience/tidytuesday/master/data/2022/2022-02-01/breed_traits.csv',
      homepage: 'American Kennel Club breed traits via TidyTuesday 2022-02-01',
      name: (r) => akcName(r.Breed),
    },
  },
  combine: {
    coatLength: { from: { akc: (r) => (/^(short|medium|long)$/i.test(r['Coat Length'] ?? '') ? r['Coat Length'].toLowerCase() : undefined) } },
    energy: { from: { akc: (r) => Number(r['Energy Level']) || undefined } },
    shedding: { from: { akc: (r) => Number(r['Shedding Level']) || undefined } },
    goodWithKids: { from: { akc: (r) => Number(r['Good With Young Children']) || undefined } },
  },
  // The breed's group, from its Wikipedia categories: a type with named sides ("A herding dog" /
  // "A hound"), first match wins.
  derive(t, data) {
    // Coat as two named sides: "Short coat" / "Medium or long coat".
    if (t.coatLength) t.shortCoat = t.coatLength === 'short'
    const cats = data.wp ?? []
    // Specific groups first; "toy" last and only for Wikipedia's "Toy dogs" (not "Companion dogs",
    // which takes in Dachshunds and Beagles). Kennel clubs differ on some famous breeds, so check
    // the ones a pan relies on and settle them in the overrides.
    const GROUPS = [
      ['hound', /^Hounds$|^Scent hounds$|^Sighthounds$|hounds$/i],
      ['terrier', /^Terriers$|terriers$/i],
      ['gundog', /^Gundogs$|^Retrievers$|^Pointers$|^Spaniels$|^Setters$|^Water dogs$/],
      ['spitz', /^Spitz breeds$|^Sled dogs$/],
      ['guardian', /^Livestock guardian dogs$|^Mastiffs$|^Molossers$|^Guard dogs$|^Bulldog breeds$/],
      ['herding', /^Herding dogs$|sheepdogs?$|^Livestock herding/i],
      ['toy', /^Toy dogs$/],
    ]
    const group = GROUPS.find(([, re]) => cats.some((c) => re.test(c)))
    if (group) t.group = group[0]
    return t
  },
}

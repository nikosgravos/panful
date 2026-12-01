// Dog breeds: every dog breed on Wikidata covered by 2+ Wikipedias.
import { maxOf, uniq } from '../lib.mjs'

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
  // The breed's group, from its Wikipedia categories: a type with named sides ("A herding dog" /
  // "A hound"), first match wins.
  derive(t, data) {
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

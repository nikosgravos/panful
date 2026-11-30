// Scientists: every person on Wikidata whose occupation is a natural or formal science (or
// inventor), covered by 8+ Wikipedias. See CORE and FAMOUS_ELSEWHERE for who counts.
import { maxOf, minOf, uniq } from '../lib.mjs'

// Occupation → field. Specialisms map to their broad field so filters stay objective.
const FIELD = {
  Q901: null, // scientist (no field on its own)
  Q169470: 'physics', Q19350898: 'physics', Q16742096: 'physics', Q752129: 'physics',
  Q593644: 'chemistry', Q2919046: 'chemistry',
  Q864503: 'biology', Q3126128: 'biology', Q3779582: 'biology', Q2374149: 'biology', Q350979: 'biology', Q18805: 'biology', Q3055126: 'biology', Q6337803: 'biology', Q15839206: 'biology', Q1225716: 'biology', Q15634281: 'biology',
  Q170790: 'mathematics', Q2732142: 'mathematics', Q14565331: 'mathematics',
  Q11063: 'astronomy',
  Q520549: 'geology', Q1113838: 'geology', Q2310145: 'geology',
  Q82594: 'computing',
  Q212980: 'psychology', Q211346: 'psychology', Q3410028: 'psychology',
  Q16831721: 'biology', Q16825962: 'biology', Q1662561: 'biology', Q15839134: 'biology', Q3640160: 'biology', Q2055046: 'biology', Q10872101: 'biology', Q2114605: 'chemistry',
  Q270141: null, Q88208585: null, // polymath, natural philosopher (Benjamin Franklin, Leonardo)
  Q205375: 'invention', // inventor
}

// Fields that make someone a scientist whatever else they did (Galileo is also a politician).
const CORE = new Set(['physics', 'chemistry', 'biology', 'astronomy', 'geology', 'psychology'])

// People whose only science occupations are mathematics, computing or invention are left out
// when they're mainly known for one of these (Steve Jobs, Bill Gates, a pope who studied maths).
const FAMOUS_ELSEWHERE = [
  'Q43845', // businessperson
  'Q131524', // entrepreneur
  'Q484876', // chief executive officer
  'Q557880', // investor
  'Q12362622', // philanthropist
  'Q82955', // politician
  'Q116', // monarch
  'Q250867', // Catholic priest
  'Q11900058', // explorer
  'Q254651', // navigator
  'Q189290', // military officer
  'Q26102', // whistleblower
]
// Never scientists for this prompt, whatever their degree.
const NEVER = ['Q484188', 'Q931260', 'Q2159907'] // serial killer, murderer, criminal

// Science Nobel Prizes: physics, chemistry, physiology or medicine.
const NOBEL = { Q38104: 'physics', Q44585: 'chemistry', Q80061: 'medicine' }

export default {
  id: 'scientist',
  title: 'Scientists',
  rules:
    'A person whose occupation on Wikidata is a natural or formal science (physics, chemistry, biology, mathematics, astronomy, geology, computing, psychology) or inventor. fields = the broad fields of their occupations. nobel = won a Nobel Prize in Physics, Chemistry, or Physiology or Medicine. bornIn = the present-day country of their birthplace (ISO code); continents from that. Living people have no deathYear.',
  minLinks: 8,
  // One query per 8 occupations: all at once runs past Wikidata's time limit.
  where: Object.keys(FIELD)
    .reduce((groups, q, i) => (i % 8 ? groups[groups.length - 1].push(q) : groups.push([q]), groups), [])
    .map((g) => `VALUES ?occ { ${g.map((q) => `wd:${q}`).join(' ')} } ?item wdt:P106 ?occ ; wdt:P31 wd:Q5 .`),
  props: { P106: 'item', P166: 'item', P19: 'item', P569: 'time', P570: 'time', P21: 'item' },
  refs: { P19: { P17: 'item' } },
  map({ f, ref, ctx }) {
    const occupations = f('P106')
    const nobels = uniq(f('P166').map((p) => NOBEL[p]).filter(Boolean))
    const fields = uniq(occupations.map((o) => FIELD[o]).filter(Boolean))
    if (occupations.some((o) => NEVER.includes(o))) return null
    const core = fields.some((x) => CORE.has(x))
    if (!core && !nobels.length && occupations.some((o) => FAMOUS_ELSEWHERE.includes(o))) return null
    const place = f('P19')[0]
    const country = place ? ref('P19', 'P17', place).map((c) => ctx.countries.get(c)).find(Boolean) : undefined
    const birthYear = minOf(f('P569'))
    const deathYear = maxOf(f('P570'))
    if (birthYear === undefined) return null
    const tags = {
      fields,
      nobel: nobels.length > 0,
      ...(nobels.length ? { nobelIn: nobels } : {}),
      ...(country ? { bornIn: country.iso, continents: country.continents } : {}),
      birthYear,
      ...(deathYear !== undefined ? { deathYear, ageAtDeath: deathYear - birthYear } : {}),
      female: f('P21').some((g) => g === 'Q6581072' || g === 'Q1052281'),
    }
    return { tags, disambig: birthYear }
  },
}

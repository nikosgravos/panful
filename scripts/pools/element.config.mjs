// Chemical elements: all 118, from hydrogen to oganesson.
//
// Atomic numbers and symbols come from Wikidata; phase and radioactivity are standard chemistry,
// derived from the atomic number (Wikidata's phase data is patchy).

/** Gases at room temperature (20 °C). */
const GASES = new Set([1, 2, 7, 8, 9, 10, 17, 18, 36, 54, 86])
/** Liquids at room temperature. Caesium and gallium melt just above it, so they count as solids. */
const LIQUIDS = new Set([35, 80])

/** The symbol comes from the English name: its letters appear in the name in order, starting with the first. */
function fromName(symbol, name) {
  const s = symbol.toLowerCase(), n = name.toLowerCase()
  if (n[0] !== s[0]) return false
  let i = 1
  for (const ch of s.slice(1)) {
    i = n.indexOf(ch, i)
    if (i < 0) return false
    i++
  }
  return true
}

export default {
  id: 'element',
  title: 'Chemical elements',
  rules:
    'A chemical element, 1 to 118. z = atomic number. gas = a gas at room temperature (20 °C); mercury and bromine are liquids; elements past fermium (100) have no known phase. radioactive = has no stable isotope: technetium, promethium and everything from bismuth (83) up (bismuth only barely, found in 2003). symbolFromName = the symbol is made of letters of the English name, in order, starting with its first letter (false for the eleven Latin and German symbols Na, K, Fe, Cu, Ag, Sn, Sb, W, Au, Hg, Pb). endsIum = the English name ends in -ium (aluminium and caesium do; aluminum and cesium are aliases). discovered = year of discovery on Wikidata (missing for elements known since ancient times).',
  minLinks: 10,
  where: `?item wdt:P31 wd:Q11344 ; wdt:P1086 ?z .`,
  props: { P1086: 'quantity', P246: 'string', P575: 'time' },
  map({ label, aliases, f }) {
    const z = f('P1086')[0]?.amount
    const symbol = f('P246')[0]
    if (!z || z > 118 || !symbol) return null
    const name = label.charAt(0).toUpperCase() + label.slice(1)
    // Keep word aliases (quicksilver, wolfram, aluminum); drop symbols, "element 79", "₇₉Au", E numbers.
    const words = aliases.filter((a) => /^[a-z][a-z ]{3,}$/i.test(a) && !/^element\b/i.test(a) && !/^E\d/.test(a))
    const discovered = f('P575').length ? Math.min(...f('P575')) : undefined
    return {
      name,
      aliases: words.map((a) => a.charAt(0).toUpperCase() + a.slice(1)),
      tags: {
        z,
        symbol,
        ...(z <= 100 ? { gas: GASES.has(z), liquid: LIQUIDS.has(z) } : {}),
        radioactive: z === 43 || z === 61 || z >= 83,
        symbolFromName: fromName(symbol, name),
        endsIum: /ium$/i.test(name),
        ...(discovered !== undefined && discovered > 0 ? { discovered } : {}),
      },
      disambig: symbol,
    }
  },
}

// Greek foods: the dishes, sweets, breads, pies and cheeses of Greek (and Greek Cypriot) cuisine.
//
// Wikidata files few of them under Greek cuisine (47 items, mostly restaurants), so the list is
// curated from English Wikipedia's "List of Greek dishes" (its tables, not its navboxes) and the
// Greek appetizers / breads / cheeses / desserts / pasta / pastries / sauces / soups / stews
// categories, with general articles (Pizza, Tuna, Omelette), drinks and other countries' dishes
// left out. A few rows link to a general article for a Greek dish (Keftedakia → Köfte,
// Dolmadakia → Dolma): those keep the Greek name players type, damped where the article's
// worldwide fame overstates it.
//
// Facts: course, from the list's sections and the categories; meat, cheese, filo and oven, checked
// by hand for the dishes players name (no dataset records recipes this way).

/** Wikidata id → [course, name players type (optional), extra aliases, popScale]. */
const MEMBERS = {
  // Sweets
  Q187495: ['sweet'], Q183599: ['sweet', 'Halva', ['Halvas'], 0.6], Q586307: ['sweet', 'Loukoumades', ['Loukoumas', 'Lokma']],
  Q1704982: ['sweet', 'Kourabiedes', ['Kourabies']], Q1283052: ['sweet'], Q895009: ['sweet', 'Bougatsa', ['Mpougatsa']],
  Q2655119: ['sweet', 'Melomakarona', ['Melomakarono', 'Finikia', 'Phoenikia']], Q17023518: ['sweet', 'Tsoureki', ['Choreg']],
  Q2778090: ['sweet'], Q1072235: ['sweet'], Q3708874: ['sweet'], Q9056693: ['sweet'], Q16332019: ['sweet'], Q926500: ['sweet'],
  Q97578990: ['sweet'], Q3220047: ['sweet'], Q6926273: ['sweet'], Q20031504: ['sweet', 'Spoon sweets', ['Glyko tou koutaliou']],
  Q4700271: ['sweet'], Q25055866: ['sweet'], Q97353782: ['sweet'], Q104394526: ['sweet'], Q12879259: ['sweet', 'Copenhagen', ['Kopenhagi']],
  Q14552200: ['sweet', 'Kataifi', ['Kadaifi', 'Kadayif', 'Kantaifi']], Q182339: ['sweet', 'Loukoumi', ['Turkish delight', 'Lokum'], 0.4],
  Q7147967: ['sweet'], Q2744577: ['sweet'], Q66311565: ['sweet', 'Revani', ['Ravani']],
  // Cheeses and yogurt
  Q182760: ['cheese'], Q1361289: ['cheese'], Q532726: ['cheese'], Q94017: ['cheese'], Q1235430: ['cheese', 'Mizithra', ['Myzithra']],
  Q94606: ['cheese'], Q1232535: ['cheese'], Q540837: ['cheese'], Q3618553: ['cheese'], Q659517: ['cheese'], Q1223811: ['cheese'],
  Q1243181: ['cheese'], Q1221061: ['cheese'], Q5555631: ['cheese'], Q9017323: ['cheese'], Q8045571: ['cheese'], Q549793: ['cheese', 'Halloumi', ['Hallumi', 'Hellim']],
  Q1147190: ['cheese', 'Greek yogurt', ['Strained yogurt', 'Greek yoghurt', 'Yiaourti'], 0.8],
  // Breads
  Q211340: ['bread', 'Pita', ['Pitta', 'Pita bread']], Q1157769: ['bread'], Q16331672: ['bread', 'Lagana'], Q25042582: ['bread', 'Paximadi', ['Paximadia', 'Paximathia', 'Rusk']],
  Q85817025: ['bread', 'Zea bread'], Q108770407: ['bread'], Q903997: ['bread', 'Koulouri', ['Simit', 'Koulouri Thessalonikis'], 0.6],
  // Savoury pies
  Q1190165: ['pie'], Q3088941: ['pie', 'Tiropita', ['Tyropita', 'Cheese pie']], Q5367573: ['pie'], Q25055867: ['pie'], Q6029320: ['pie', 'Tahinopita', ['Tahini roll']],
  Q96741549: ['pie'], Q13666435: ['pie'],
  // Dips, salads and sauces
  Q836538: ['dip', 'Tzatziki', ['Tsatsiki']], Q240801: ['dip', 'Greek salad', ['Horiatiki', 'Horiatiki salata', 'Village salad']],
  Q1246721: ['dip', 'Taramasalata', ['Taramosalata', 'Tarama']], Q1753265: ['dip', 'Skordalia', ['Skorthalia']], Q762285: ['dip'], Q7809258: ['dip', 'Tirokafteri', ['Htipiti', 'Ktipiti']],
  Q18629138: ['dip'], Q115634221: ['dip', 'Fava', ['Fava Santorinis']],
  // Soups
  Q1863568: ['soup', 'Avgolemono'], Q1913489: ['soup', 'Fasolada', ['Fasoulada']], Q535064: ['soup'], Q1142836: ['soup', 'Patsas', ['Patsa'], 0.4],
  Q7254007: ['soup'], Q6349317: ['soup', 'Kakavia'], Q3556900: ['soup', 'Giouvarlakia', ['Youvarlakia', 'Yuvarlakia']], Q2118339: ['soup', 'Trahanas', ['Trachanas', 'Tarhana']],
  Q886824: ['soup', 'Black soup', ['Melas zomos']], Q1827035: ['soup', 'Fakes', ['Faki', 'Fakes soupa', 'Lentil soup'], 0.4],
  // Meze
  Q339193: ['meze', 'Dolmades', ['Dolma', 'Dolmadakia', 'Dolmathes'], 0.8], Q1244010: ['meze', 'Saganaki'], Q933433: ['meze'], Q3077413: ['meze'], Q6478911: ['meze'],
  Q60744885: ['meze'], Q14916775: ['meze', 'Florina peppers'], Q30324189: ['meze'], Q124325427: ['meze', 'Lountza', ['Loutza']], Q6350358: ['meze', 'Kalamata olives', ['Kalamata olive']],
  Q752388: ['meze', 'Keftedes', ['Keftedakia', 'Keftethes', 'Greek meatballs'], 0.5], Q16834748: ['meze', 'Papoutsakia', ['Eggplant papoutsaki']], Q12881337: ['meze'],
  // Main dishes
  Q206918: ['main', 'Moussaka', ['Mousaka', 'Musaka']], Q681596: ['main', 'Gyros', ['Gyro', 'Yiros']], Q240923: ['main', 'Souvlaki', ['Souvlakia', 'Kalamaki']], Q1542215: ['main', 'Pastitsio', ['Pastichio']],
  Q1525655: ['main', 'Giouvetsi', ['Youvetsi', 'Yiouvetsi']], Q56293139: ['main'], Q3499420: ['main', 'Stifado', ['Stifatho']], Q2696969: ['main', 'Gemista', ['Yemista', 'Stuffed tomatoes']],
  Q12885736: ['main', 'Fasolakia', ['Fasolakia ladera']], Q2924835: ['main', 'Briam', ['Briami', 'Briám']], Q1118196: ['main', 'Kontosouvli', ['Kondosouvli']], Q125582095: ['main', 'Psari plaki'],
  Q25120339: ['main', 'Paidakia', ['Lamb chops']], Q1584788: ['main', 'Soutzoukakia', ['Soutzoukakia Smyrneika', 'Smyrna meatballs']], Q7143016: ['main'],
  Q5560177: ['main', 'Gigantes plaki', ['Gigantes', 'Gigandes']], Q7573059: ['main'], Q20134: ['main', 'Horta', ['Horta vrasta']], Q7849653: ['main'], Q4950130: ['main'],
  Q12884882: ['main'], Q7571549: ['main'], Q7492817: ['main'], Q343864: ['main', 'Imam baildi', ['Imam bayildi', 'Imam Bayıldı']],
  Q25056067: ['main', 'Hilopites', ['Chylopites']], Q16329451: ['main'], Q104624537: ['main'],
}

/**
 * Recipe facts, checked by hand for the dishes players name: m = meat or fish in the classic
 * recipe; c = cheese in it (or it is a cheese); f = made with filo pastry; o = baked in the oven.
 * A dish listed here has false for each letter it lacks; dishes not listed have no value.
 */
const RECIPE = {
  Q187495: 'fo', Q183599: '', Q586307: '', Q1704982: 'o', Q1283052: 'fo', Q895009: 'fo', Q2655119: 'o', Q17023518: 'o',
  Q2778090: 'o', Q1072235: 'o', Q3708874: '', Q14552200: 'o', Q182339: '', Q66311565: 'o', Q9056693: 'o', Q926500: '', Q97578990: 'fo',
  Q182760: 'c', Q1361289: 'c', Q532726: 'c', Q94017: 'c', Q1235430: 'c', Q94606: 'c', Q1232535: 'c', Q549793: 'c', Q1147190: '',
  Q211340: '', Q903997: 'o', Q25042582: 'o', Q16331672: 'o',
  Q1190165: 'cfo', Q3088941: 'cfo', Q5367573: 'mfo', Q25055867: 'cfo',
  Q836538: '', Q240801: 'c', Q1246721: 'm', Q1753265: '', Q762285: 'c', Q7809258: 'c', Q18629138: '', Q115634221: '',
  Q1863568: 'm', Q1913489: '', Q535064: 'm', Q1142836: 'm', Q7254007: 'm', Q6349317: 'm', Q3556900: 'm', Q1827035: '',
  Q339193: '', Q1244010: 'c', Q933433: 'm', Q3077413: 'm', Q752388: 'm', Q6350358: '', Q60744885: '', Q12881337: 'co',
  Q206918: 'mco', Q681596: 'm', Q240923: 'm', Q1542215: 'mco', Q1525655: 'mco', Q56293139: 'mo', Q3499420: 'm', Q2696969: 'o',
  Q12885736: '', Q2924835: 'o', Q1118196: 'm', Q125582095: 'mo', Q25120339: 'm', Q1584788: 'mo', Q7143016: 'm', Q5560177: 'o',
  Q7573059: '', Q20134: '', Q343864: 'o', Q16834748: 'mco', Q7492817: 'm',
}

/**
 * Served hot (true) or cold / at room temperature (false), as usually eaten in Greece, checked by
 * hand. Dishes commonly eaten both ways (spanakopita, dolmades, gemista, keftedes, galaktoboureko,
 * halloumi, pita) have no value.
 */
const HOT = {
  // hot
  Q206918: true, Q681596: true, Q240923: true, Q1244010: true, Q1542215: true, Q933433: true, Q586307: true, Q895009: true,
  Q1863568: true, Q1913489: true, Q535064: true, Q3499420: true, Q56293139: true, Q1525655: true, Q1142836: true, Q3556900: true,
  Q6349317: true, Q7254007: true, Q1827035: true, Q2118339: true, Q1118196: true, Q7492817: true, Q25120339: true, Q1584788: true,
  Q7143016: true, Q3077413: true, Q12881337: true, Q16834748: true, Q7571549: true, Q125582095: true, Q5367573: true,
  // cold or room temperature
  Q187495: false, Q240801: false, Q836538: false, Q182760: false, Q1246721: false, Q1147190: false, Q183599: false, Q1704982: false,
  Q1753265: false, Q6350358: false, Q762285: false, Q532726: false, Q1361289: false, Q2655119: false, Q7809258: false, Q1235430: false,
  Q17023518: false, Q94017: false, Q1072235: false, Q6478911: false, Q9056693: false, Q94606: false, Q97578990: false, Q903997: false,
  Q2778090: false, Q182339: false, Q926500: false, Q1232535: false, Q18629138: false, Q14552200: false, Q2744577: false, Q3708874: false,
  Q20031504: false, Q115634221: false, Q16332019: false, Q66311565: false, Q4700271: false, Q25055866: false,
}

/**
 * How it's cooked, checked by hand: oven (baked), fried, grill (grilled or spit-roasted), stove
 * (stewed, boiled or simmered), none (not cooked: salads, dips, cheeses, olives). Dishes made more
 * than one way (pita, halloumi, loukaniko, melitzanosalata) have none set.
 */
const COOK = {
  oven: 'Q187495 Q206918 Q1542215 Q1190165 Q895009 Q1283052 Q1704982 Q5367573 Q2655119 Q17023518 Q3088941 Q1072235 Q9056693 Q97578990 Q903997 Q1525655 Q2778090 Q5560177 Q56293139 Q12881337 Q16834748 Q2696969 Q14552200 Q343864 Q1584788 Q25042582 Q16331672 Q13666435 Q66311565 Q2924835 Q125582095 Q16332019 Q25055866 Q25055867',
  fried: 'Q1244010 Q586307 Q752388 Q3708874 Q60744885',
  grill: 'Q681596 Q240923 Q933433 Q7492817 Q1118196 Q25120339 Q7571549',
  stove: 'Q339193 Q183599 Q1863568 Q2744577 Q1913489 Q535064 Q182339 Q926500 Q3556900 Q20031504 Q3499420 Q2118339 Q886824 Q20134 Q1827035 Q1142836 Q6349317 Q7254007 Q115634221 Q7573059 Q12885736 Q7143016',
  none: 'Q240801 Q836538 Q182760 Q1246721 Q1147190 Q1753265 Q6350358 Q762285 Q532726 Q1361289 Q7809258 Q1235430 Q94017 Q6478911 Q94606 Q1232535',
}
const COOKED = new Map(Object.entries(COOK).flatMap(([how, ids]) => ids.split(' ').map((id) => [id, how])))

export default {
  id: 'greek-dish',
  title: 'Greek foods',
  rules:
    'A dish, sweet, bread, savoury pie, dip or cheese of Greek (or Greek Cypriot) cuisine with a Wikipedia article, curated from English Wikipedia\'s List of Greek dishes and Greek cuisine categories. Drinks, plain ingredients (olive oil, filo) and dishes of other countries don\'t count; shared Ottoman-era dishes (baklava, dolmades, halva) do. course = sweet, cheese (incl. Greek yogurt), bread, pie (savoury pastry), dip (salads, dips and sauces), soup, meze or main. meat = meat or fish in the classic recipe; cheese = cheese in it, or it is a cheese; filo = made with filo pastry; oven = baked in the oven: checked by hand for the best-known dishes. hot = usually served hot (true) or cold / at room temperature (false) in Greece; dishes commonly eaten both ways have none. cook = oven, fried, grill (grilled or spit-roasted), stove (stewed, boiled, simmered) or none (not cooked); friedOrGrilled and cooked follow from it.',
  minLinks: 1,
  where: `VALUES ?item { ${Object.keys(MEMBERS).map((q) => `wd:${q}`).join(' ')} }`,
  props: {},
  categories: false,
  map({ id, label }) {
    const [course, name, aliases = [], popScale = 1] = MEMBERS[id]
    const tags = { course, sweet: course === 'sweet' }
    const r = RECIPE[id]
    if (r !== undefined) Object.assign(tags, { meat: r.includes('m'), cheese: r.includes('c'), filo: r.includes('f'), oven: r.includes('o') })
    // Sweets, breads and cheeses have no meat; cheeses are cheese.
    if (tags.meat === undefined && ['sweet', 'bread', 'cheese'].includes(course)) tags.meat = false
    if (tags.cheese === undefined && course === 'cheese') tags.cheese = true
    if (id in HOT) tags.hot = HOT[id]
    // Cooking, as yes/no facts for two-sided splits: "Fried or grilled" / "Baked or stewed".
    const how = COOKED.get(id)
    if (how) Object.assign(tags, { cook: how, friedOrGrilled: how === 'fried' || how === 'grill', cooked: how !== 'none' })
    // Sweets, breads, pies, soups and mains are all cooked, and cheeses are cured, however they're made.
    else if (['sweet', 'bread', 'pie', 'soup', 'main'].includes(course)) tags.cooked = true
    else if (course === 'cheese' && id !== 'Q549793') tags.cooked = false // halloumi is often grilled: no value
    const full = label.charAt(0).toUpperCase() + label.slice(1)
    return { name: name ?? full, aliases: name && name !== full ? [full, ...aliases] : aliases, tags, popScale }
  },
}

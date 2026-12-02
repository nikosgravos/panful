// Superheroes: every fictional character Wikidata gives the occupation "superhero" (comics, film,
// TV, animation, games) with a Wikipedia article. A declarative config (see declarative.mjs).

export default {
  id: 'superhero',
  title: 'Superheroes',
  rules:
    'A superhero: a fictional character Wikipedia files as a superhero (a "… superheroes" category: Marvel, DC and others), or with the occupation "superhero" on Wikidata, covered by 1+ Wikipedias; one answer per character, with civilian names as aliases. Villains and supporting characters are not superheroes. publisher = Marvel, DC or another. Yes/no facts come from Wikipedia categories (see categoryTags).',
  minLinks: 1,
  // Wikidata gives few heroes the occupation "superhero" (Hulk is a "scientist", Captain America a
  // "soldier"), so every Marvel and DC character is fetched and `keep` holds the superheroes.
  where: [`?item wdt:P106 wd:Q188784 .`, `?item wdt:P31 ?via . ?via wdt:P279? wd:Q188784 .`, `?item wdt:P1080 wd:Q2246088 .`, `?item wdt:P1080 wd:Q1152150 .`],
  // Teams (X-Men, Avengers, Fantastic Four) are filed as superheroes too, but aren't one hero.
  keep: (t) => !t.team && (t.heroCat || (t.jobs ?? []).includes('superhero')),
  facts: [
    { tag: 'jobs', prop: 'P106', kind: 'category' },
    { tag: 'publisher', prop: 'P123', kind: 'category' },
    { tag: 'gender', prop: 'P21', kind: 'category' },
    { tag: 'creators', prop: 'P170', kind: 'category' },
    { tag: 'memberOf', prop: 'P463', kind: 'category' },
    { tag: 'universe', prop: 'P1080', kind: 'category' },
    { tag: 'firstYear', prop: 'P571', kind: 'year' },
    { tag: 'abilities', prop: 'P2563', kind: 'category' },
  ],
  // Yes/no facts from the answers' Wikipedia categories (see pool:probe --categories).
  categoryTags: {
    heroCat: /superheroes$|^Superheroes/,
    team: /superhero teams$|^Superhero teams|teams$/,
    marvelCat: /^Marvel Comics /,
    dcCat: /^DC Comics /,
    xmen: /^X-Men members$/,
    avengers: /^Avengers \(comics\) characters$/,
    justiceLeague: /^Justice League characters$/,
    mutant: /^Marvel Comics mutants$/,
    alien: /extraterrestrial superheroes$/,
    stanLee: /^Characters created by Stan Lee$/,
    orphan: /orphans$/i,
    billionaire: /billionaires/i,
  },
  derive(t, data, a) {
    // Debut year and home team from Wikipedia categories ("Comics characters introduced in 1963",
    // "X-Men members"): facts with two named sides ("Debuted before 1970" / "1970 or later").
    const cats = data.wp ?? []
    const years = cats.map((c) => /introduced in (\d{4})$/.exec(c)?.[1]).filter(Boolean).map(Number)
    if (years.length) t.debutYear = Math.min(...years)
    const TEAMS = [['x-men', /^X-Men members$/], ['fantastic four', /^Fantastic Four characters$|Fantastic Four members/], ['justice league', /^Justice League characters$/], ['teen titans', /Teen Titans/], ['guardians of the galaxy', /Guardians of the Galaxy/], ['avengers', /^Avengers \(comics\) characters$/]]
    const team = TEAMS.find(([, re]) => cats.some((c) => re.test(c)))
    if (cats.length) t.homeTeam = team ? team[0] : 'solo'
    // Publisher: Wikipedia's "Marvel Comics …" / "DC Comics …" categories, else the fictional universe.
    const universe = (t.universe ?? []).join(' ')
    t.publisher = t.marvelCat && !t.dcCat ? 'marvel' : t.dcCat && !t.marvelCat ? 'dc' : /earth-616|marvel/.test(universe) ? 'marvel' : /dc universe|new earth|prime earth|dc multiverse/.test(universe) ? 'dc' : 'other'
    if (t.gender) t.female = t.gender.some((g) => /female|woman/.test(g))
    // A name fact: Spider-Man, Batman, Superman, Iron Man, Aquaman, Wonder Woman.
    t.manName = /(man|woman)$/i.test(a.name.replace(/\s*\([^()]*\)\s*$/, ''))
    // Superpowers (Superman, Storm, Wolverine) or only skill and gear (Batman, Iron Man, Hawkeye):
    // Wikidata's superhuman abilities, or a powers category (mutants, metahumans, magic users,
    // aliens, "… with fire abilities"). Heroes whose powers come from a suit or a ring are false;
    // the overrides settle the famous ones Wikidata gets wrong.
    const POWER_CATS = /mutants$|mutates$|metahumans$|extraterrestrial|who use magic|abilities$|telepaths$|psychics$|telekinetics$|shapeshifters$|who can |superhuman|accelerated healing|deities|demons|vampires|Asgardians|Kryptonians|Inhumans|Eternals|Amazons/
    t.powers ??= (t.abilities ?? []).length > 0 || cats.some((c) => POWER_CATS.test(c))
    delete t.abilities
    delete t.marvelCat
    delete t.dcCat
    return t
  },
}

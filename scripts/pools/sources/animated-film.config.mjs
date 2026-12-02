// Animated films: every animated feature or short film on Wikidata covered by 4+ Wikipedias,
// with the film list's facts (year, origin, running time, Oscars, sequels, adaptations, genres).
import film from './film.config.mjs'

export default {
  ...film,
  id: 'animated-film',
  title: 'Animated films',
  rules:
    'An animated film (any technique: hand-drawn, computer, stop-motion; anime films count). Live-action/animated hybrids (Space Jam, Who Framed Roger Rabbit) and TV series do not. A sequel or prequel only counts towards franchise once it has been released (announced sequels do not); prequels and spin-offs that follow an earlier film count as sequels. ' +
    film.rules,
  minLinks: 4,
  // No tag uses Wikipedia categories; fetching them for 3,600 films is slow.
  categories: false,
  where: [
    `VALUES ?class { wd:Q202866 wd:Q20650540 wd:Q29168811 wd:Q28968258 wd:Q17517379 } ?item wdt:P31 ?class .`,
    `VALUES ?g { wd:Q202866 wd:Q20650540 wd:Q1107 wd:Q11425 wd:Q28968258 wd:Q29168811 wd:Q581714 } ?item wdt:P31 wd:Q11424 ; wdt:P136 ?g .`,
  ],
  keep: (tags) => tags.animated === true && tags.documentary === false,
}

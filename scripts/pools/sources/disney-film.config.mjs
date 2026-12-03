// Disney movies: every film made by Walt Disney Pictures, Walt Disney Animation Studios or Pixar
// (and Disney's earlier banners), with the film list's facts.
import film from './film.config.mjs'

// The main character is an animal, toy, machine, monster or other non-human (checked by hand for the
// best-known films; the rest with Wikipedia's animal categories). Humans turned into animals are human.
const NONHUMAN = /^(Toy Story|Zootopia|The Lion King|Mufasa|Cars( d)?$|Ratatouille|Finding (Nemo|Dory)|WALL-E|Monsters|Lady and the Tramp|One Hundred and One Dalmatians|101 Dalmatians|102 Dalmatians|A Bug's Life|Oliver & Company|Inside Out|The Little Mermaid|Elemental|Wreck-It Ralph|Ralph Breaks|Dinosaur|The Good Dinosaur|Onward|Luca$|Chicken Little|Bolt$|The Great Mouse Detective|The Rescuers|Robin Hood$|The Nightmare Before|The Many Adventures|Winnie the Pooh|Pooh's|Piglet|The Tigger|Dumbo|Bambi|The Fox and the Hound|The Aristocats|Pinocchio|Planes|Home on the Range|A Goofy Movie|An Extremely Goofy|Maleficent|The Muppet|Muppet|Homeward Bound|Bears|Chimpanzee|The Wild$|DuckTales|Beverly Hills Chihuahua|Snow Dogs|Underdog|Air Bud|Hercules|Tinker Bell|Secret of the Wings|The Pirate Fairy|Lightyear2|G-Force|Cars)/
const HUMAN = /^(Hoppers|Brother Bear|The Emperor's New Groove|The Princess and the Frog|Turning Red|Lilo|Moana|Frozen|Tangled|Aladdin|Encanto|Beauty and the Beast|Coco|The Incredibles|Incredibles 2|Up$|Mulan|Pirates|Big Hero 6|Mary Poppins|The Hunchback|Alice|Brave|Atlantis|Sleeping Beauty|Tarzan|Pocahontas|The Jungle Book|Peter Pan|Cinderella|Snow White|The Sword in the Stone|Treasure Planet|Soul|Cruella|Meet the Robinsons|Enchanted|Raya|Elio|The Black Cauldron|Lightyear|Wish|Strange World|Fantasia2|The Chronicles of Narnia|Hocus Pocus|Honey, I|George of|Bedknobs|James and|Frankenweenie|Christopher Robin|Hexed|Percy Jackson)/
// Titles that include a character's name (first name, nickname or surname), by hand for the best-known.
const TITLE_NAME = /^(The Return of Jafar|Kronk|The Tigger|Piglet|Pooh's|Popeye|George of|The Adventures of (Ichabod|Huck)|Mickey|Doug|Leroy|Stitch|Cinderella|Teacher's2|Mighty Joe|Tarzan|The Adventures of Bullwhip2|Aladdin|Inspector Gadget|Percy Jackson|Moana|Aladdin|Finding (Nemo|Dory)|WALL-E|Coco$|The Incredibles|Incredibles 2|Mulan|Hercules|Mary Poppins|Lady and the Tramp|Lilo|Alice|Pinocchio|Tarzan|Oliver|Maleficent|Pocahontas|Cruella|Luca$|Bolt$|Raya|Elio$|Dumbo|Bambi|Peter Pan|Robin Hood|Cinderella|Snow White|Winnie the Pooh|The Many Adventures of Winnie|Mufasa|The Lion King II|Wreck-It Ralph|Ralph Breaks|Chicken Little|Christopher Robin|John Carter|Lightyear|Meet the Robinsons|A Goofy|Hannah Montana|Saving Mr|Freaky2|Tinker Bell|Pete's Dragon|Pollyanna|Old Yeller|Davy Crockett|Mars Needs2|Frankenweenie|Herbie|Return to Oz2|James and|Melody2)/

export default {
  ...film,
  id: 'disney-film',
  title: 'Disney movies',
  rules:
    'A Disney movie: a feature film made by Walt Disney Pictures (Walt Disney Productions before 1983), Walt Disney Animation Studios, Pixar or Disneytoon, covered by 3+ Wikipedias, cinema, streaming or direct-to-video. Marvel, Star Wars, 20th Century and Touchstone films do not count unless Walt Disney Pictures made them; shorts do not count. ' +
    film.rules +
    ' pixar = made by Pixar. oscarSong = won the Academy Award for Best Original Song. musical = Wikipedia files it as a musical. humanHero = its main character is a human (checked by hand for the best-known). titleName = the title is (or includes) a character’s name (checked by hand likewise).',
  minLinks: 3,
  where: [
    `VALUES ?p { wd:Q191224 wd:Q1047410 wd:Q127552 wd:Q1323594 wd:Q2069932 wd:Q7414 } ?item wdt:P272 ?p ; wdt:P31 ?c . VALUES ?c { wd:Q11424 wd:Q202866 wd:Q29168811 wd:Q24869 wd:Q506240 wd:Q93204 wd:Q229390 wd:Q20667187 wd:Q24862 }`,
    `VALUES ?p { wd:Q191224 wd:Q7414 wd:Q1323594 wd:Q180098 } ?item wdt:P750 ?p ; wdt:P31 ?c . VALUES ?c { wd:Q11424 wd:Q202866 wd:Q29168811 wd:Q24869 }`,
  ],
  categories: true,
  categoryTags: {
    disneyCat: /Walt Disney (Pictures|Animation|Productions)|Pixar|Disneytoon|DisneyToon|Disney Channel Original/i,
    shortCat: /short films?$/i,
    pixar: /Pixar animated films|^Pixar films/i,
    musical: /musical/i,
    oscarSong: /(Best Original Song Academy Award|that won the Best Original Song)/i,
    oscarWinner: /Academy Award winners|won the Best .* Academy Award|whose .* won|Academy Award/i,
    animals: /about (talking )?(animals|dogs|cats|lions|fish|mice|rats|elephants|bears|rabbits|insects|birds|deer|horses|bees|ants|dinosaurs)|talking animals|anthropomorphic|toys|sentient/i,
    princess: /princess/i,
    orphans: /orphans/i,
    remake: /remakes/i,
    fairyTale: /fairy tales|Brothers Grimm|Hans Christian Andersen|Charles Perrault/i,
    novel: /based on .*(novel|book|literature)/i,
    toronto: /^$/,
  },
  derive(t, src, a) {
    void src
    delete t.toronto
    t.humanHero ??= HUMAN.test(a.name) ? true : NONHUMAN.test(a.name) ? false : !t.animals
    t.titleName ??= TITLE_NAME.test(a.name)
    t.oscarWinner = t.oscars > 0 || Boolean(t.oscarSong)
    t.sequelOrPrequel = t.sequel
    for (const k of ['documentary', 'horror', 'comedy', 'fantastical', 'shortCat', 'princess', 'orphans', 'remake', 'fairyTale', 'novel', 'animals', 'blackAndWhite', 'sequelOrPrequel']) delete t[k]
    return t
  },
  keep: (t) => t.year !== undefined && !t.shortCat && !(t.minutes < 40) && t.disneyCat,
}

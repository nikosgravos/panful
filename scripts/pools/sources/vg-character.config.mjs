// Video game characters: every character Wikipedia files as created for video games
// ("Video game characters introduced in 1985"), with their gender, kind and debut.

// Studios by country: Wikipedia categories and games (Japan, else the West); the hand lists settle the rest.
const JAPAN = /Capcom|Nintendo|Mario|Sega\b|Sonic|Konami|Namco|SNK|Square|Final Fantasy|Resident Evil|Street Fighter|Tekken|Zelda|Pok[eé]mon|Metal Gear|Kingdom Hearts|Persona|Atlus|Castlevania|Kirby|Star Fox|Metroid|King of Fighters|Devil May Cry|Silent Hill|Danganronpa|Yakuza|Ace Attorney|Fate.stay|Mega Man|Animal Crossing|Dead or Alive|Guilty Gear|Xeno|NieR|Darkstalkers|Virtua|Soulcalibur|Type-Moon|Fire Emblem|Earthbound|Mother \(video|Donkey Kong|Punch-Out|F-Zero|Pac-Man|Higurashi|Yo-kai Watch|Umamusume|Splatoon|Bayonetta|Dark Souls|Elden Ring|Chrono/i
const WEST = /Mortal Kombat|Grand Theft Auto|Rockstar|Red Dead|Ubisoft|Assassin's Creed|Valve|Half-Life|Portal|Blizzard|Warcraft|StarCraft|Diablo|Overwatch|League of Legends|Arcane|Halo \(|Halo characters|God of War|Naughty Dog|Last of Us|Uncharted|Tomb Raider|Wolfenstein|Doom characters|BioWare|Mass Effect|Star Wars|Crash Bandicoot|Undertale|Deltarune|Call of Duty|Hitman|Minecraft|Electronic Arts|Bethesda|Fallout|Far Cry|Spyro|Rayman|Epic Games|Gears of War|LucasArts|Marvel|Max Payne|Horizon Zero|Doki Doki|Monkey Island|Duke Nukem|Life Is Strange|System Shock|Hollow Knight|Walking Dead|BioShock|Celeste|The Sims|Splinter Cell|Dishonored|Five Nights|Cuphead/i
const MADE_IN_JAPAN = new Set(['Ada Wong', 'Jill Valentine', 'Chun-Li', 'Akuma', 'Ryu', 'Solid Snake', 'Vega', 'Serena', 'Big Boss', 'Cammy White', 'Nemesis', 'Dante', '2B', 'Morrigan Aensland', 'Liquid Snake', 'Vergil', 'Nina Williams', 'Pac-Man', 'Giygas', 'Juri Han', 'Gold Ship', 'Quiet', 'The Boss', 'Anna Williams', 'Rena Ryūgū', 'Kiritsugu Emiya', 'Maya Fey', 'Voldo', 'Haru Urara', 'Jibanyan', 'Shirō Emiya', 'Saber'])
const MADE_IN_WEST = new Set(['Lara Croft', 'Arthur Morgan', 'Steve', 'Agent 47', 'John Marston', 'Kenshi', 'Furina', 'Hu Tao', 'Raiden Shogun', 'Paimon', 'Zhongli', 'Arlecchino', 'Kafka', 'Mavuika', 'Eve', 'Venti', 'Natsuki', 'Nahida', 'Yae Miko', 'March 7th', 'Firefly', 'Wanderer', 'Sayori', 'Yuri', 'Monika', 'Hornet', 'Madeline', 'Bella Goth', 'Luna Snow', 'Diddy Kong', 'King K. Rool'])
// Human-looking (androids, elves and gods included) or a creature, animal or machine: Wikipedia's
// categories, settled by hand for the best-known.
const CREATURES = new Set(['Sonic the Hedgehog', 'Yoshi', 'Bowser', 'Kirby', 'Shadow the Hedgehog', 'Miles "Tails" Prower', 'Knuckles the Echidna', 'Toad', 'Creeper', 'Pyramid Head', 'Nemesis', 'Baraka', 'Reptile', 'Blanka', 'Sans', 'Papyrus', 'GLaDOS', 'R.O.B.', 'Birdo', 'Crash Bandicoot', 'Koopa Troopa', 'Diddy Kong', 'Donkey Kong', 'King K. Rool', 'Meta Knight', 'Isabelle', 'Tom Nook', 'Flowey', 'Spyro', 'Rayman', 'Ganon', 'Pac-Man', 'Fox McCloud', 'Goro', 'Toriel', 'Dogmeat', 'Ridley', 'Wheatley', 'Arbiter', 'Navi', 'Monokuma', 'Headcrab', 'Hornet', 'K.K. Slider', 'Captain Olimar', 'Jibanyan', 'Vivi Ornitier', 'Arceus', 'Pikachu', 'Giygas', 'W. D. Gaster', 'SHODAN', 'Thrall', 'Gold Ship (horse)', 'Goomba', 'Boo', 'King Dedede', 'Falco Lombardi', 'Amy Rose', 'Rouge the Bat', 'Silver the Hedgehog', 'Metal Sonic', 'Cream the Rabbit', 'Blaze the Cat', 'Big the Cat', 'Charizard', 'Cranky Kong', 'Dixie Kong', 'Banjo', 'Kazooie', 'Conker', 'Earthworm Jim', 'Sackboy', 'Clank', 'Ratchet', 'Sly Cooper', 'Cuphead', 'Freddy Fazbear', 'Springtrap', 'Ridley', 'Wolf O\'Donnell', 'Legion', 'Garrus Vakarian', 'Moogle', 'Chocobo', 'Cactuar', 'Slime', 'Red XIII', 'Cait Sith', 'Aku Aku', 'Vault Boy!'])
const HUMANLIKE = new Set(['Mario', 'Luigi', 'Wario', 'Waluigi', 'Princess Peach', 'Princess Daisy', 'Rosalina', 'Pauline', 'Link', 'Princess Zelda', 'Albert Wesker', 'Steve', 'Kitana', 'Alcina Dimitrescu', 'Mileena', 'Dante', 'Jade', 'Jin Kazama', 'Kazuya Mishima', 'Ermac', 'Raiden', 'Dr. Eggman', 'Mega Man', 'Zero', 'Dracula', 'Alucard', 'Gold Ship', 'Haru Urara', 'Felicia', 'Yae Miko', 'Zidane Tribal', 'Kiriko', 'Kratos', 'Scorpion', 'Cortana', 'Doctor Neo Cortex', 'Vergil', 'Kirby (no)'])
// Their first game's debut year, where Wikipedia files a later redesign.

export default {
  id: 'vg-character',
  title: 'Video game characters',
  rules:
    'A character who first appeared in a video game (Wikipedia files them under "Video game characters introduced in …"), covered by 1+ Wikipedias; characters from films, comics or books who later got games (Mickey Mouse, Darth Vader) do not count; Pokémon with their own article count. debutYear = the year of their first game. female = female (false: male); characters without one (robots, creatures) have neither. originJapan = the studio that created them is Japanese (false: a Western, Chinese or Korean studio; Donkey Kong Country’s Diddy Kong is British). humanLooking = looks human (androids, elves and gods included); false for animals, creatures and machines.',
  minLinks: 1,
  where: [`?item wdt:P31 wd:Q1569167 .`, `?item wdt:P31 ?c . ?c wdt:P279 wd:Q1569167 .`, `VALUES ?item { wd:Q12389 wd:Q9351 wd:Q847571 wd:Q844940 wd:Q3178753 wd:Q2141803 wd:Q12342580 wd:Q845294 wd:Q1263559 wd:Q1753198 wd:Q877650 wd:Q1647331 wd:Q2089060 wd:Q2480066 wd:Q1154303 wd:Q2250743 wd:Q25918172 wd:Q3362536 wd:Q2037718 wd:Q1752154 wd:Q1334381 wd:Q2344718 wd:Q1744723 wd:Q1191234 wd:Q2738893 wd:Q1252891 wd:Q2283930 wd:Q2312152 wd:Q1253950 wd:Q1636903 wd:Q2720054 wd:Q2295359 wd:Q1637365 wd:Q2070694 wd:Q2822418 wd:Q1207792 wd:Q2070430 wd:Q1149899 wd:Q1260580 wd:Q11074074 wd:Q2273579 wd:Q2265281 wd:Q2295649 wd:Q2481108 wd:Q6498629 wd:Q82598 }`],
  facts: [
    { tag: 'gender', prop: 'P21', kind: 'category' },
    { tag: 'species', prop: 'P31', kind: 'category' },
    { tag: 'occupation', prop: 'P106', kind: 'category' },
    { tag: 'work', prop: 'P1441', kind: 'category', lowercase: false },
    { tag: 'creators', prop: 'P170', kind: 'category', lowercase: false },
    { tag: 'performer', prop: 'P725', kind: 'count' },
  ],
  categoryTags: {
    pokemonCat: /^Pok[eé]mon species/,
    humanNot: /anthropomorphic|fictional (robots|hedgehogs|foxes|dinosaurs|gorillas|turtles|apes|mammals|animals|lizards|dragons|monsters|demons|ghosts|aliens|rodents|reptiles)|Extraterrestrial characters|Animal characters|Fictional (cats|dogs|bears|birds|crocodilians)|artificial intelligence characters/i,
    female: /^Female characters in video games|^Female video game/,
    male: /^Male characters in video games|^Male video game/,
    villain: /villains|antagonists|bosses/i,
    sword: /swordfighters|swordsmen|swordswomen/i,
    gun: /gunfighters|shooters|soldiers|mercenaries|snipers|military/i,
    orphan: /orphans/i,
    protagonist: /protagonists/i,
    royal: /princess|princes$|royalty|kings$|queens$|monarchs/i,
    nintendoCat: /^Nintendo (protagonists|antagonists|characters)/,
    segaCat: /^Sega (protagonists|antagonists|characters)/,
    capcomCat: /^Capcom (protagonists|antagonists|characters)/,
    squareCat: /^Square Enix (protagonists|antagonists|characters)|^Final Fantasy characters/,
    sonyCat: /^Sony Interactive/,
    fighting: /fighting game|^(Street Fighter|Tekken|Mortal Kombat|Dead or Alive|Virtua Fighter|The King of Fighters|Soulcalibur|Guilty Gear) characters/i,
    smash: /^Super Smash Bros\. fighters/,
    japanese: /^Fictional Japanese people/i,
    american: /^Fictional American people|^Fictional people from .*(California|New York|United States)/i,
    humanCat: /^Fictional .* people|^Fictional (soldiers|mercenaries|police|detectives|martial artists|swordfighters|ninja|assassins|boxers)/i,
  },
  derive(t, src, a) {
    const years = (src.wp ?? []).map((c) => /^Video game characters introduced in (\d{4})$/.exec(c)?.[1]).filter(Boolean).map(Number)
    if (years.length) t.debutYear ??= Math.min(...years)
    if (t.female !== true || t.male) {
      const g = (t.gender ?? []).join(' ')
      t.female = t.male || /(^|\W)(male|man|boy)\b/.test(g) ? false : t.female || /female|woman|girl/.test(g) ? true : undefined
      if (t.female === undefined) delete t.female
    }
    delete t.male
    const text = [...(src.wp ?? []), ...(t.work ?? [])].join('|')
    const jp = JAPAN.test(text), west = WEST.test(text)
    if (t.originJapan === undefined) {
      if (MADE_IN_JAPAN.has(a.name)) t.originJapan = true
      else if (MADE_IN_WEST.has(a.name)) t.originJapan = false
      else if (jp !== west) t.originJapan = jp
    }
    const pokemon = (src.wp ?? []).some((c) => /^Pokémon introduced in generation/.test(c))
    t.humanLooking ??= HUMANLIKE.has(a.name) ? true : CREATURES.has(a.name) || pokemon ? false : !t.humanNot
    for (const k of ['humanNot', 'humanCat', 'fighting', 'smash', 'sword', 'gun', 'orphan', 'protagonist', 'nintendoCat', 'segaCat', 'capcomCat', 'squareCat', 'sonyCat', 'japanese', 'american', 'pokemonCat', 'royal', 'villain', 'species', 'creators', 'performer', 'occupation']) delete t[k]
    return t
  },
  keep: (t) => t.debutYear !== undefined,
}

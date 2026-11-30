// Bugs, the way people use the word: insects, spiders, and the other small creepy-crawlies anyone
// would call a bug (centipedes, woodlice, worms, snails, slugs, ticks, mites).
//
// Wikidata has no usable data for the facts that make bugs fun — legs, colour, whether it flies,
// whether it goes through a grub stage — and it indexes species, not the folk names players type
// ("ladybug", "June bug", "daddy longlegs"). So this pool is a curated list of the names a player
// might actually type, keyed by Wikidata id so familiarity (QRank pageviews) still comes from data.
//
// Each answer belongs to a GROUP whose biology is textbook and shared by every member (all beetles
// have six legs, hard wing cases and a grub stage); per-answer colours, size and exceptions follow.

/** Group defaults. Every tag an answer doesn't override comes from here. */
const GROUPS = {
  // Insects: six legs.
  wasp: { insect: true, legCount: 6, flies: true, pupa: true, stings: true, venom: true },
  ant: { insect: true, legCount: 6, flies: false, pupa: true, stings: true, social: true, venom: true },
  termite: { insect: true, legCount: 6, flies: false, pupa: false, social: true },
  lep: { insect: true, legCount: 6, flies: true, pupa: true, silk: true },
  // Caterpillars, grubs and maggots: larvae of insects with a pupa stage, so they never fly.
  larva: { insect: true, legCount: 6, flies: false, pupa: true },
  beetle: { insect: true, legCount: 6, flies: true, pupa: true, shell: true },
  fly: { insect: true, legCount: 6, flies: true, pupa: true },
  // Dragonflies, damselflies, mayflies: no pupa, and the young grow up underwater.
  dragonfly: { insect: true, legCount: 6, flies: true, pupa: false, water: true },
  hopper: { insect: true, legCount: 6, flies: true, pupa: false, jumps: true },
  truebug: { insect: true, legCount: 6, flies: true, pupa: false },
  lacewing: { insect: true, legCount: 6, flies: true, pupa: true },
  cockroach: { insect: true, legCount: 6, flies: true, pupa: false },
  mantis: { insect: true, legCount: 6, flies: true, pupa: false },
  phasmid: { insect: true, legCount: 6, flies: false, pupa: false },
  wingless: { insect: true, legCount: 6, flies: false, pupa: false },
  flea: { insect: true, legCount: 6, flies: false, pupa: true, jumps: true, blood: true },
  louse: { insect: true, legCount: 6, flies: false, pupa: false, blood: true },
  // Arachnids: eight legs, no metamorphosis.
  spider: { insect: false, legCount: 8, flies: false, pupa: false, silk: true, venom: true },
  scorpion: { insect: false, legCount: 8, flies: false, pupa: false, stings: true, venom: true },
  mite: { insect: false, legCount: 8, flies: false, pupa: false },
  // Many-legged and legless.
  centipede: { insect: false, legCount: 30, flies: false, pupa: false, venom: true },
  millipede: { insect: false, legCount: 100, flies: false, pupa: false },
  woodlouse: { insect: false, legCount: 14, flies: false, pupa: false },
  worm: { insect: false, legCount: 0, flies: false, pupa: false },
  snail: { insect: false, legCount: 0, flies: false, pupa: false },
}

/** Tags that default to false unless a group or an answer sets them. */
const FLAGS = ['flies', 'pupa', 'shell', 'stings', 'social', 'silk', 'glows', 'water', 'jumps', 'blood', 'venom']

// qid | name | group | colours | body length in mm | overrides (k=v;k=v) | extra aliases
const TABLE = `
Q7391|Bee|wasp|black yellow brown|12|social=true|
Q102857|Honey bee|wasp|black yellow brown|13|social=true|honeybee
Q25407|Bumblebee|wasp|black yellow|18|social=true|bumble bee,humblebee
Q1165550|Carpenter bee|wasp|black yellow|20||
Q975164|Mason bee|wasp|black blue|10||
Q7654187|Sweat bee|wasp|black green yellow|8||
Q261844|Leafcutter bee|wasp|black grey|11||leaf-cutter bee
Q9458574|Wasp|wasp|black yellow|15|social=true|
Q334422|Hornet|wasp|black yellow brown orange|25|social=true|
Q121791|Asian giant hornet|wasp|yellow brown black|45|social=true|murder hornet,japanese giant hornet
Q1466321|Yellowjacket|wasp|black yellow|13|social=true|yellow jacket
Q17152488|Paper wasp|wasp|black yellow brown|20|social=true|
Q3475240|Mud dauber|wasp|black yellow blue|25||mud wasp
Q2710050|Cicada killer|wasp|black yellow|40||cicada killer wasp
Q52707770|Tarantula hawk|wasp|black orange blue|45||
Q252363|Velvet ant|wasp|red black orange|15|flies=false|cow killer
Q615290|Sawfly|wasp|black yellow green|12|stings=false;venom=false|
Q1138186|Ichneumon wasp|wasp|black orange brown|25|stings=false|ichneumonid
Q640774|Gall wasp|wasp|black brown|4|stings=false;venom=false|
Q18389921|Fig wasp|wasp|black brown|2|stings=false;venom=false|
Q935920|Cuckoo wasp|wasp|blue green|10|stings=false|
Q1756486|Potter wasp|wasp|black yellow red|15||
Q7386|Ant|ant|black brown red|5||
Q1075697|Fire ant|ant|red brown|4||red imported fire ant
Q157875|Carpenter ant|ant|black red|10||
Q332747|Army ant|ant|black brown|10||
Q73901|Bullet ant|ant|black brown|25||
Q882257|Leafcutter ant|ant|brown red|12||leaf-cutter ant
Q1627122|Honeypot ant|ant|brown yellow|10||honey ant
Q177349|Weaver ant|ant|red orange brown|10|silk=true|
Q2000819|Trap-jaw ant|ant|brown black|10||
Q1361034|Harvester ant|ant|red brown|10||
Q1141346|Pharaoh ant|ant|yellow brown|2||
Q3912142|Odorous house ant|ant|brown black|3||sugar ant
Q546583|Termite|termite|white brown black|10||white ant
Q11946202|Butterfly|lep|white yellow orange blue black red brown|25||
Q212398|Monarch butterfly|lep|orange black white|30||monarch
Q59905|Swallowtail butterfly|lep|yellow black blue|30||swallowtail
Q96476582|Cabbage white|lep|white black|20||cabbage butterfly,cabbage white butterfly
Q158603|Painted lady|lep|orange brown black white|25||
Q7305262|Red admiral|lep|black red white|25||
Q4929472|Blue morpho|lep|blue black|35||morpho butterfly
Q158699|Peacock butterfly|lep|red blue black brown|25||european peacock
Q310832|Viceroy butterfly|lep|orange black white|25||viceroy
Q18086809|Birdwing|lep|black green yellow|40||birdwing butterfly
Q232936|Skipper butterfly|lep|brown orange|15||skipper
Q503989|Mourning cloak|lep|brown black yellow blue|30||camberwell beauty
Q161533|Common blue|lep|blue brown|15||
Q7099735|Orange tip|lep|white orange black|18||
Q2161209|Hairstreak|lep|brown blue grey|15||hairstreak butterfly
Q1725788|Moth|lep|brown grey white black|20||
Q135289|Luna moth|lep|green white|40||
Q167435|Atlas moth|lep|brown white orange|45||
Q312009|Death's-head hawkmoth|lep|brown yellow black|45||deaths head hawkmoth
Q157683|Hawk moth|lep|brown grey pink|40||sphinx moth,hawkmoth
Q369034|Hummingbird hawk-moth|lep|brown orange|25||hummingbird moth
Q25036256|Clothes moth|lep|grey brown yellow|8||
Q45532|Gypsy moth|lep|brown white grey|20||spongy moth
Q134747|Silkworm|lep|white brown|35|flies=false|silk moth,silkworm moth,bombyx mori
Q1766445|Io moth|lep|yellow brown red|30||
Q2432830|Tiger moth|lep|white orange black brown|25||
Q865651|Peppered moth|lep|white black grey|25||
Q45262|Codling moth|lep|grey brown|8||
Q844816|Bagworm moth|lep|brown black|15||bagworm
Q769234|Cinnabar moth|lep|red black grey|20||
Q136393|Emperor moth|lep|brown grey orange purple|30||
Q867682|Brimstone moth|lep|yellow brown|18||
Q902404|Hornet moth|lep|yellow black brown|25||
Q305072|Clearwing moth|lep|black yellow orange|20||
Q81825|Caterpillar|larva|green brown black yellow|35|silk=true|
Q8033869|Woolly bear|larva|black orange brown|35|silk=true|woolly bear caterpillar
Q45559|Inchworm|larva|green brown|25||looper,measuring worm
Q1333342|Webworm|larva|white brown black|25|silk=true|fall webworm
Q16253491|Armyworm|larva|green brown black|35||
Q260779|Cutworm|larva|brown grey black|35||
Q1366539|Hornworm|larva|green white black|70||tobacco hornworm,tomato hornworm
Q722651|Cabbage looper|larva|green white|30||
Q3281200|Tent caterpillar|larva|black blue orange brown|45|silk=true|
Q261025|Pine processionary|larva|brown orange white|35|silk=true|
Q261008|Oak processionary|larva|grey brown white|35|silk=true|
Q853811|Maggot|larva|white|10|legCount=0|
Q297866|Grub|larva|white brown|25||white grub
Q225965|Mealworm|larva|yellow brown|25||mealworm beetle
Q4121076|Screwworm|larva|white brown|15||screw-worm
Q5707515|Hellgrammite|larva|brown black|50|water=true|
Q22671|Beetle|beetle|black brown|15||
Q25327|Ladybug|beetle|red black orange|6||ladybird,lady beetle,ladybird beetle,ladybug beetle
Q25420|Firefly|beetle|black brown red yellow|12|glows=true|lightning bug,firefly beetle
Q3248829|Glowworm|beetle|brown black yellow|20|glows=true;flies=false|glow worm,glow-worm
Q861966|Dung beetle|beetle|black brown green|20||
Q186946|Scarab beetle|beetle|black green brown|25||scarab
Q208786|Stag beetle|beetle|black brown red|45||
Q641142|Rhinoceros beetle|beetle|black brown|45||rhino beetle
Q503799|Hercules beetle|beetle|black yellow brown|85||
Q492946|Goliath beetle|beetle|black white brown|90||goliathus
Q858284|Titan beetle|beetle|brown black|150||
Q1188718|Elephant beetle|beetle|black brown|100||
Q1713522|June bug|beetle|brown black|20||june beetle,june-bug
Q1683382|Japanese beetle|beetle|green brown orange|12||
Q156954|Colorado potato beetle|beetle|yellow black orange|10||potato beetle,colorado beetle
Q383963|Weevil|beetle|brown black grey|6||
Q217336|Boll weevil|beetle|brown grey|7||
Q28457|Click beetle|beetle|brown black|15||
Q27046|Ground beetle|beetle|black brown green|15||
Q16718297|Tiger beetle|beetle|green brown white|15||
Q205295|Longhorn beetle|beetle|brown black yellow|25||long-horned beetle
Q15221944|Bombardier beetle|beetle|black orange brown|12||
Q297115|Blister beetle|beetle|black red yellow green|15||
Q5045775|Carpet beetle|beetle|black white brown orange|4||
Q615799|Darkling beetle|beetle|black brown|20||
Q327149|Diving beetle|beetle|black brown yellow|25|water=true|great diving beetle
Q756089|Whirligig beetle|beetle|black brown|8|water=true|
Q467400|Rove beetle|beetle|black brown|10||
Q28175|Cockchafer|beetle|brown black|28||may bug,maybug,doodlebug
Q1074662|Deathwatch beetle|beetle|brown|7||
Q720458|Bark beetle|beetle|brown black|5||
Q503892|Jewel beetle|beetle|green blue red yellow|15||metallic wood-boring beetle
Q514243|Soldier beetle|beetle|red black orange yellow|12||
Q20165096|Flour beetle|beetle|brown red black|4||
Q1960177|Emerald ash borer|beetle|green|12||ash borer
Q312378|Asian long-horned beetle|beetle|black white|30||asian longhorned beetle
Q2852318|Christmas beetle|beetle|green brown yellow|25||
Q589455|Burying beetle|beetle|black orange red|25||sexton beetle
Q1386379|Water beetle|beetle|black brown|20|water=true|
Q25312|Fly|fly|black grey brown|7||
Q166111|Housefly|fly|grey black|7||house fly,common housefly
Q419148|Fruit fly|fly|brown yellow red|3||drosophila,vinegar fly
Q228241|Horsefly|fly|black brown grey|15|blood=true|horse fly
Q21214073|Deer fly|fly|yellow black brown|10|blood=true|
Q20997047|Blowfly|fly|blue green black|10||bluebottle,blow fly,greenbottle
Q27485|Botfly|fly|brown yellow black|15||bot fly,warble fly
Q205256|Tsetse fly|fly|brown grey|10|blood=true|tsetse
Q837089|Robber fly|fly|grey brown black|20|venom=true|assassin fly
Q676390|Bee fly|fly|brown yellow black|12||
Q978302|Flesh fly|fly|grey black red|12||
Q598609|Stable fly|fly|grey black|8|blood=true|
Q5136702|Cluster fly|fly|grey black brown|9||
Q17141247|Fungus gnat|fly|black grey|3||
Q7367|Mosquito|fly|brown grey black white|6|blood=true;water=true|mosquitoe,skeeter
Q2998701|Gnat|fly|black grey brown|3||
Q2234359|Midge|fly|black grey brown|3||
Q1533239|Biting midge|fly|grey black brown|2|blood=true|no-see-um,noseeum,punkie
Q1228564|Crane fly|fly|brown grey|25||mosquito hawk,leatherjacket
Q217905|Hoverfly|fly|yellow black orange|12||flower fly,syrphid fly
Q720467|Black fly|fly|black grey|4|blood=true|blackfly,buffalo gnat
Q7416192|Sandfly|fly|brown grey yellow|3|blood=true|sand fly
Q4355273|Deer botfly|fly|brown yellow|15||
Q666083|Bee louse|fly|brown black|2||
Q80066|Dragonfly|dragonfly|blue green red brown black yellow|50||darner,skimmer
Q230502|Damselfly|dragonfly|blue green black red|35||
Q174273|Mayfly|dragonfly|brown yellow white grey|15||shadfly
Q203547|Stonefly|dragonfly|brown black yellow|20||
Q18398431|Grasshopper|hopper|green brown yellow|30||
Q83931|Locust|hopper|brown yellow green|50||desert locust
Q3776776|Cricket|hopper|brown black|20||house cricket,field cricket
Q199765|Mole cricket|hopper|brown|35|jumps=false|
Q727919|Katydid|hopper|green brown|40||bush cricket,long-horned grasshopper
Q790534|Camel cricket|hopper|brown|25|flies=false|cave cricket,spider cricket
Q108911626|Jerusalem cricket|hopper|brown orange black|50|flies=false|potato bug,child of the earth
Q1065917|Weta|hopper|brown black|50|flies=false|wetapunga
Q1947892|Cicada|truebug|black green brown orange|35||
Q49664|Periodical cicada|truebug|black orange red|30||seventeen-year cicada,17-year cicada
Q183350|Aphid|truebug|green black brown pink|3||greenfly,plant louse,blackfly
Q48027530|Stink bug|truebug|brown green grey|15||stinkbug,brown marmorated stink bug
Q652142|Shield bug|truebug|green brown red|13||
Q768510|Assassin bug|truebug|black brown red|18|venom=true|
Q13381446|Kissing bug|truebug|black brown orange|20|blood=true|chagas bug
Q270322|Water strider|truebug|black brown grey|12|water=true|pond skater,water skipper
Q7973453|Water boatman|truebug|brown black yellow|10|water=true|
Q875622|Backswimmer|truebug|brown black green|12|water=true;venom=true|
Q8356884|Giant water bug|truebug|brown black|50|water=true;venom=true|toe biter,electric light bug
Q739585|Water scorpion|truebug|brown black|25|water=true|
Q244452|Leafhopper|truebug|green brown yellow blue|6|jumps=true|
Q999560|Treehopper|truebug|green brown black|8|jumps=true|thorn bug
Q137213|Froghopper|truebug|brown black green|6|jumps=true|spittlebug
Q209602|Scale insect|truebug|brown white grey|4|flies=false|scale
Q143569|Mealybug|truebug|white pink grey|4|flies=false|
Q815617|Whitefly|truebug|white yellow|2||
Q185628|Thrips|truebug|black brown yellow|2||thrip
Q10571341|Spotted lanternfly|truebug|grey red black white|25||
Q1955506|Lanternfly|truebug|brown green white|25||
Q4938480|Boxelder bug|truebug|black red orange|12||box elder bug
Q109975041|Squash bug|truebug|brown grey black|15||
Q682987|Milkweed bug|truebug|orange black red|15||
Q15707964|Wheel bug|truebug|grey brown black|30|venom=true|
Q5100294|Chinch bug|truebug|black white brown|4||
Q846666|Woolly aphid|truebug|white grey green|3|flies=false|
Q48385308|Bed bug|truebug|brown red black|5|flies=false;blood=true|bedbug
Q15712875|Lacewing|lacewing|green brown|15||green lacewing
Q231439|Antlion|lacewing|brown grey black|35||ant lion,doodlebug
Q2790845|Dobsonfly|lacewing|brown grey black|60|water=true|
Q217516|Snakefly|lacewing|brown black yellow|20||
Q205301|Scorpionfly|lacewing|black yellow brown|20||
Q184616|Caddisfly|lacewing|brown grey black|15|water=true;silk=true|sedge fly
Q1002513|Mantidfly|lacewing|brown yellow green|20||mantisfly
Q1661828|Cockroach|cockroach|brown black|25||roach
Q466194|German cockroach|cockroach|brown|15|flies=false|
Q267996|American cockroach|cockroach|brown red|40||palmetto bug
Q1073729|Madagascar hissing cockroach|cockroach|brown black|70|flies=false|hissing cockroach
Q131250|Praying mantis|mantis|green brown|60||mantis,praying mantid
Q137890|Orchid mantis|mantis|white pink green|40||
Q188029|Stick insect|phasmid|brown green|90||walking stick,stick bug,phasmid
Q282198|Leaf insect|phasmid|green brown|70||walking leaf
Q13676|Earwig|wingless|brown black red|15|flies=true|pincher bug
Q26842|Silverfish|wingless|grey brown|13||
Q1069416|Firebrat|wingless|brown grey|12||
Q190701|Springtail|wingless|grey black white purple|2|jumps=true|
Q271623|Booklouse|wingless|brown white grey|1||psocid,book louse
Q388162|Flea|flea|brown black red|2||
Q6481228|Louse|louse|brown grey white|3||lice
Q27358|Head louse|louse|grey brown white|3||head lice
Q381271|Pubic louse|louse|grey brown|2||crab louse,crabs
Q1357|Spider|spider|black brown grey|10||
Q213383|Tarantula|spider|brown black orange|70||
Q385932|Black widow|spider|black red|10||black widow spider,widow spider
Q284352|Brown recluse|spider|brown|9||brown recluse spider,recluse spider,fiddleback
Q10627|Wolf spider|spider|brown grey black|20||
Q11687|Jumping spider|spider|black brown white green|8|jumps=true|
Q5883|Orb-weaver spider|spider|brown yellow black white|15||orb weaver,orb-weaver,garden orb weaver
Q2556499|Garden spider|spider|yellow black white|20||black and yellow garden spider,writing spider
Q1591308|House spider|spider|brown grey black|10||common house spider
Q11721|Huntsman spider|spider|brown grey black|25||giant crab spider
Q5509331|Funnel-web spider|spider|black brown|25||funnel web spider
Q82544|Redback spider|spider|black red|10||redback
Q19126|Camel spider|spider|brown yellow|60|silk=false;venom=false|sun spider,solifuge,wind scorpion
Q296602|Daddy longlegs|spider|brown grey black|7|silk=false;venom=false|daddy long legs,granddaddy longlegs
Q19116|Harvestman|spider|brown grey black|7|silk=false;venom=false|harvestmen,opiliones
Q10995|Cellar spider|spider|grey brown|8||
Q2005828|Trapdoor spider|spider|brown black|25||trap-door spider
Q12023|Crab spider|spider|white yellow green brown|8||
Q2068864|Fishing spider|spider|brown grey black|25|water=true|dock spider,raft spider
Q617000|Goliath birdeater|spider|brown black|110||goliath bird-eating spider,bird-eating spider
Q119195|Water spider|spider|brown grey|12|water=true|diving bell spider
Q11710|Spitting spider|spider|brown yellow black|6||
Q261092|Golden silk orb-weaver|spider|yellow brown black|40||banana spider,golden orb weaver
Q11681|Nursery web spider|spider|brown grey|15||
Q8708|Wandering spider|spider|brown black|30||
Q312038|Brazilian wandering spider|spider|brown black red|40||banana spider
Q4661821|Sydney funnel-web spider|spider|black brown|30||sydney funnel web
Q100898|Mouse spider|spider|black red brown|25||
Q19125|Scorpion|scorpion|black brown yellow|60||
Q1142349|Emperor scorpion|scorpion|black brown|180||
Q773744|Deathstalker|scorpion|yellow brown|60||deathstalker scorpion
Q19119|Pseudoscorpion|scorpion|brown black|4|stings=false;silk=true|false scorpion
Q19135|Whip scorpion|scorpion|brown black|50|stings=false;venom=false|vinegaroon,vinegarroon
Q10304508|Tick|mite|brown black red grey|4|blood=true|
Q5250869|Deer tick|mite|brown black orange|3|blood=true|blacklegged tick,black-legged tick
Q4297977|Dog tick|mite|brown white grey|5|blood=true|american dog tick,wood tick
Q21175|Sheep tick|mite|brown black red|4|blood=true|castor bean tick
Q1948607|Lone star tick|mite|brown white|4|blood=true|
Q2441993|Mite|mite|brown red white grey|1||
Q2822634|Dust mite|mite|white brown|0.3||house dust mite
Q676204|Spider mite|mite|red green yellow|0.5|silk=true|red spider mite
Q14830884|Chigger|mite|red orange|0.3|blood=true|harvest mite,berry bug
Q500869|Scabies mite|mite|white brown|0.4||itch mite,sarcoptes
Q48564|Varroa mite|mite|brown red|1.6|blood=true|varroa
Q1272501|Red mite|mite|red brown grey|0.8|blood=true|poultry mite,chicken mite
Q5194|Tardigrade|mite|brown white grey|0.5||water bear,moss piglet
Q43447|Centipede|centipede|brown orange red yellow|40||hundred-legger
Q12899312|House centipede|centipede|grey brown yellow|30||
Q5558448|Giant centipede|centipede|red orange black brown|200|legCount=42|
Q589378|Vietnamese centipede|centipede|red orange brown|180|legCount=42|chinese red head centipede
Q2664614|Soil centipede|centipede|brown yellow|40|legCount=70|
Q167367|Millipede|millipede|black brown red|40||thousand-legger
Q15981124|Pill millipede|millipede|black grey brown|15|legCount=36|
Q1954820|Giant African millipede|millipede|black brown|280|legCount=250|giant african millipede
Q3783459|Yellow-spotted millipede|millipede|black yellow|45|legCount=60|almond-scented millipede
Q282015|Flat-backed millipede|millipede|brown black red|30|legCount=60|
Q216191|Woodlouse|woodlouse|grey brown black|12||sow bug,sowbug,woodlice,slater
Q1315837|Pill bug|woodlouse|grey black brown|12||pillbug,roly poly,roly-poly,potato bug
Q7415899|Sand flea|woodlouse|grey brown white|10||sandhopper,beach flea
Q124378|Earthworm|worm|pink brown red|120||nightcrawler,night crawler,common earthworm
Q47253|Worm|worm|pink brown|100||
Q1501422|Red wiggler|worm|red brown|80||red worm,tiger worm
Q5558459|Giant earthworm|worm|pink brown grey|1000||
Q43012|Leech|worm|black brown green red|50|blood=true|
Q30041|Medicinal leech|worm|brown green black|100|blood=true|
Q5185|Nematode|worm|white brown pink|1||roundworm,eelworm
Q1280912|Tapeworm|worm|white|2000||
Q12212063|Hookworm|worm|white red pink|10|blood=true|
Q6502673|Planarian|worm|brown black white|15||
Q5191|Velvet worm|worm|orange blue brown black|50|legCount=30|onychophoran
Q124900|Flatworm|worm|brown black white|20||
Q180148|Rotifer|worm|white brown grey|0.5||wheel animalcule
Q308841|Snail|snail|brown grey white yellow|30||
Q22019793|Garden snail|snail|brown white grey|30||brown garden snail
Q245314|Roman snail|snail|brown white grey|40||burgundy snail,edible snail
Q907757|Apple snail|snail|brown yellow black|60||mystery snail
Q26261875|Giant African land snail|snail|brown white yellow|150||giant african snail
Q1953597|Slug|snail|brown grey black orange|50||garden slug
Q806112|Banana slug|snail|yellow green brown black|180||
`

const ROWS = TABLE.trim().split('\n').map((line) => {
  const [id, name, group, colors, size, over, aliases] = line.split('|')
  const overrides = Object.fromEntries(
    (over ?? '').split(';').filter(Boolean).map((kv) => {
      const [k, v] = kv.split('=')
      return [k, v === 'true' ? true : v === 'false' ? false : Number(v)]
    }),
  )
  return { id, name, group, colors: colors.split(' ').filter(Boolean), sizeMm: Number(size), overrides, aliases: (aliases ?? '').split(',').filter(Boolean) }
})
const BY_ID = new Map(ROWS.map((r) => [r.id, r]))

export default {
  id: 'bug',
  title: 'Bugs',
  rules:
    'A bug as people use the word: any insect, spider or other small creepy-crawly, including centipedes, millipedes, woodlice, ticks, mites, worms, snails and slugs. Larval names people use on their own (caterpillar, maggot, grub, mealworm) count as answers. ' +
    'legCount = legs an adult has: 6 for insects, 8 for arachnids, 14 for woodlice, 0 for worms, snails and slugs; a caterpillar\'s six true legs count, its stubby prolegs do not; centipedes and millipedes get a typical count for the group. ' +
    'flies = the ordinary adult has wings it can fly with: worker ants and termites do not (only their queens and drones do), and the domestic silkworm moth has lost the ability; earwigs count, since they have working wings even though they rarely use them. ' +
    'colors = the colours an ordinary adult obviously shows, from black, brown, grey, white, red, orange, yellow, green, blue, purple and pink; a whole group gets the colours people picture (a beetle black or brown, a butterfly many). ' +
    'pupa = complete metamorphosis: it starts as a grub, maggot or caterpillar and changes shape in a pupa (beetles, butterflies, moths, flies, bees, wasps, ants, fleas). False means it hatches as a small version of the adult (grasshoppers, dragonflies, cockroaches, true bugs) or never metamorphoses at all (spiders, worms). ' +
    'shell = its wings are hidden under hard wing cases, which only beetles have. stings = it has a sting it can use. blood = it feeds on blood. social = it lives in a colony. silk = it spins silk at some stage. glows = it glows in the dark. water = it lives in water for part of its life. jumps = it jumps far for its size. venom = it injects venom with a bite or sting: bees, wasps, ants (all have venom glands; some spray it instead of stinging), spiders, scorpions and pseudoscorpions, centipedes, assassin and wheel bugs, giant water bugs, backswimmers, robber flies. Not venom: the saliva of blood-feeders (mosquitoes, ticks, kissing bugs), toxic hairs or sprays (caterpillars, blister and bombardier beetles), and spider look-alikes that are not true spiders (harvestmen, camel spiders, whip scorpions). sizeMm = rough typical adult body length in mm, for broad cutoffs only.',
  minLinks: 1,
  where: `VALUES ?item { ${ROWS.map((r) => `wd:${r.id}`).join(' ')} }`,
  props: {},
  map({ id, aliases }) {
    const row = BY_ID.get(id)
    if (!row) return null
    const base = GROUPS[row.group]
    if (!base) throw new Error(`${row.name}: unknown group "${row.group}"`)
    const tags = { ...Object.fromEntries(FLAGS.map((f) => [f, false])), ...base, ...row.overrides, colors: row.colors, sizeMm: row.sizeMm, group: row.group }
    return { name: row.name, aliases: [...row.aliases, ...aliases], tags }
  },
}

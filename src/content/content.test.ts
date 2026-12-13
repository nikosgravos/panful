import { describe, expect, it, vi } from 'vitest'
import { AREAS, ROUND_COUNT, matchTyped, normalize, validatePuzzle } from '../engine'
import { DAYS, POOL_IDS, PUZZLES, loadPool, loadPuzzle, nextPanAt, panDate, playableDays, todaysDay } from './index'

// Answer lists are large JSON files (the film list is 10 MB); the first one to load also pays for
// transforming them, which takes longer than vitest's 5 s default on CI runners.
vi.setConfig({ testTimeout: 60_000 })

describe.each(POOL_IDS)('pool %s', (poolId) => {
  it('has unique ids and unique names, most familiar first', async () => {
    const pool = await loadPool(poolId)
    // Open lists aim for 80+ answers (the list build warns below that); closed sets such as the
    // countries of the Americas or today's monarchies simply have fewer members.
    expect(pool.length).toBeGreaterThanOrEqual(30)
    expect(new Set(pool.map((a) => a.id)).size).toBe(pool.length)
    const names = pool.map((a) => normalize(a.name))
    expect(new Set(names).size).toBe(names.length)
    for (let i = 1; i < pool.length; i++) expect(pool[i - 1].pop ?? 0).toBeGreaterThanOrEqual(pool[i].pop ?? 0)
  })

  it('resolves a typed name to the most familiar answer with that name', async () => {
    const pool = await loadPool(poolId)
    const top = pool[0]
    expect(matchTyped(pool, top.name.toUpperCase())?.answer).toBe(top)
  })
})

// Every list in the repo, used by a puzzle yet or not: whatever a future pan picks, each of its
// answers can be typed by its name (in any case) and by each alias that isn't another answer's name.
describe.each(POOL_IDS)('typing every answer in the %s list', (poolId) => {
  it('reaches it by name and alias', async () => {
    const pool = await loadPool(poolId)
    const names = new Map<string, string>()
    for (const a of pool) {
      const key = normalize(a.name)
      expect(key, `${a.id} "${a.name}" has nothing typeable`).not.toBe('')
      expect(names.get(key), `"${a.name}" reads the same as another answer's name`).toBeUndefined()
      names.set(key, a.id)
    }
    const bad: string[] = []
    for (const a of pool) {
      for (const typed of [a.name, a.name.toLowerCase(), a.name.toUpperCase()]) if (matchTyped(pool, typed)?.answer !== a) bad.push(typed)
      for (const al of a.aliases) {
        const owner = names.get(normalize(al))
        if ((owner ?? a.id) !== a.id) continue // another answer's name wins, by design
        if (matchTyped(pool, al)?.answer.id !== a.id && !pool.some((b) => b !== a && b.aliases.some((x) => normalize(x) === normalize(al)) && pool.indexOf(b) < pool.indexOf(a))) bad.push(`alias ${al} of ${a.name}`)
      }
    }
    expect(bad.slice(0, 20), `${bad.length} answers can't be typed`).toEqual([])
  })
})

// Each round's design, pinned: some vein answers, and the sieve (1–5) that catches key decoys,
// keyed by the round's permanent id (so moving it to another day doesn't break it). A pool rebuild
// that changes these fails here.
const PINS: Record<string, { gold: string[]; out: Record<number, string[]> }> = {
  'baby-little-lasting': { gold: ['Pacifier', 'Rattle', 'Baby monitor'], out: { 1: ['Stroller', 'Car seat'], 2: ['Baby bottle', 'Bib'], 3: ['Onesie', 'Teddy bear'], 4: ['Nappy', 'Booties'], 5: ['Baby wipes', 'Baby powder'] } },
  'crisps-tortilla': { gold: ['Doritos', 'Tostitos', 'Santitas'], out: { 1: ['Pringles'], 2: ['Walkers', 'Takis'], 3: ['Cheetos', 'Funyuns'], 4: ["Lay's", 'Ruffles'], 5: ['Fritos', 'Bugles'] } },
  'festival-old-campouts': { gold: ['Sziget', 'Roskilde', 'Pukkelpop'], out: { 1: ['Tomorrowland', 'Woodstock'], 2: ['Coachella', 'Bonnaroo'], 3: ['Glastonbury'], 4: ['Lollapalooza', 'SXSW'], 5: ['Burning Man'] } },
  'africacity-north-coast': { gold: ['Tunis', 'Algiers', 'Rabat'], out: { 1: ['Lagos', 'Casablanca'], 2: ['Cape Town', 'Nairobi'], 3: ['Kinshasa', 'Accra'], 4: ['Cairo', 'Khartoum'], 5: ['Mogadishu'] } },
  'doctor-modern-scientists': { gold: ['Sheldon Cooper', 'Senku', 'Dr. Krieger'], out: { 1: ['Dr. House', 'Doctor Strange'], 2: ['Doctor Who', 'Dr. Frankenstein'], 3: ['Dr. Evil', 'Doctor Doom'], 4: ['Doc Brown', 'Indiana Jones'], 5: ['Bruce Banner', 'Ross Geller'] } },
  'bug-flying-pests': { gold: ['Cockroach', 'Grasshopper', 'Moth'], out: { 1: ['Bee', 'Wasp'], 2: ['Butterfly', 'Fly'], 3: ['Ladybird', 'Spider'], 4: ['Mosquito', 'Flea'], 5: ['Ant', 'Termite'] } },
  'vehicle-open-air': { gold: ['Bicycle', 'Scooter', 'Hot air balloon'], out: { 1: ['Train', 'Bus'], 2: ['Car', 'Truck'], 3: ['Helicopter', 'Submarine'], 4: ['Canoe', 'Kayak'], 5: ['Motorcycle', 'Moped'] } },
  'appliance-hot-handheld': { gold: ['Hair dryer', 'Iron', 'Hair straightener'], out: { 1: ['Microwave', 'Toaster'], 2: ['Fridge', 'Washing machine'], 3: ['TV', 'Vacuum cleaner'], 4: ['Blender', 'Lamp'], 5: ['Kettle', 'Coffee machine'] } },
  'cheese-holes': { gold: ['Swiss cheese', 'Emmental', 'Jarlsberg'], out: { 1: ['Feta', 'Halloumi'], 2: ['Mozzarella', 'Parmesan'], 3: ['Cream cheese', 'Paneer'], 4: ['Brie', 'Camembert'], 5: ['Cheddar', 'Gouda'] } },
  'capital-landlocked-euro': { gold: ['Vienna', 'Luxembourg', 'Bratislava'], out: { 1: ['London', 'Dublin'], 2: ['Paris', 'Rome'], 3: ['Cairo', 'Bangkok'], 4: ['Madrid', 'Lisbon'], 5: ['Prague', 'Bern'] } },
  'furniture-doors': { gold: ['Wardrobe', 'Cupboard', 'Cabinet'], out: { 1: ['Bed', 'Sofa'], 2: ['Chair', 'Stool'], 3: ['Coffee table', 'Chest of drawers'], 4: ['Table', 'Desk'], 5: ['Bookcase', 'Shelf'] } },
  'bird-farm-flightless': { gold: ['Chicken', 'Ostrich', 'Turkey'], out: { 1: ['Robin', 'Sparrow'], 2: ['Eagle', 'Owl'], 3: ['Penguin', 'Duck'], 4: ['Pigeon', 'Flamingo'], 5: ['Parrot', 'Cockatoo'] } },
  'dessert-fried': { gold: ['Doughnut', 'Churros', 'Cannoli'], out: { 1: ['Chocolate cake', 'Brownie'], 2: ['Cheesecake', 'Apple pie'], 3: ['Ice cream', 'Crème brûlée'], 4: ['Cookie', 'Cupcake'], 5: ['Pancake', 'Waffle'] } },
  'band-girl-groups': { gold: ['Spice Girls', 'Blackpink', 'Little Mix'], out: { 1: ['The Beatles', 'The Rolling Stones'], 2: ['Nirvana', 'Metallica'], 3: ['Queen', 'Coldplay'], 4: ['ABBA', 'Daft Punk'], 5: ['One Direction', 'BTS'] } },
  'language-semitic': { gold: ['Hebrew', 'Amharic', 'Aramaic'], out: { 1: ['English', 'Arabic'], 2: ['German', 'Italian'], 3: ['Japanese', 'Greek'], 4: ['Hindi', 'Persian'], 5: ['Tamil', 'Yiddish'] } },
  'sandwich-meat-cheese-roll': { gold: ['Submarine sandwich', 'Panini', 'Meatball sub'], out: { 1: ['BLT', 'Club sandwich'], 2: ['Grilled cheese', 'Peanut butter and jelly'], 3: ['Ham sandwich', 'Reuben'], 4: ['Bánh mì', 'Gyro'], 5: ['Philly cheesesteak', 'Cuban sandwich'] } },
  'clothing-pairs': { gold: ['Trousers', 'Shorts', 'Gloves'], out: { 1: ['Dress', 'Tie'], 2: ['T-shirt', 'Coat'], 3: ['Shoes', 'Socks'], 4: ['Hat', 'Scarf'], 5: ['Jeans'] } },
  'tree-evergreen-fruit': { gold: ['Coconut palm', 'Orange tree', 'Mango tree'], out: { 1: ['Maple', 'Birch'], 2: ['Pine', 'Redwood'], 3: ['Oak', 'Apple tree'], 4: ['Palm tree', 'Eucalyptus'], 5: ['Olive tree', 'Avocado tree'] } },
  'sitcom-workplace': { gold: ['Futurama', 'Ted Lasso', 'Abbott Elementary'], out: { 1: ['The Office', 'The Big Bang Theory'], 2: ['Friends', 'Seinfeld'], 3: ['The Simpsons', 'Family Guy'], 4: ['South Park', 'New Girl'], 5: ['Brooklyn Nine-Nine'] } },
  'island-italian': { gold: ['Sardinia', 'Capri', 'Elba'], out: { 1: ['Iceland', 'Madagascar'], 2: ['Ireland', 'Malta'], 3: ['Bali', 'Hawaii'], 4: ['Crete', 'Corsica'], 5: ['Sicily', 'Stromboli'] } },
  'toy-us-brands': { gold: ['Play-Doh', 'Slinky', 'Hot Wheels'], out: { 1: ['Teddy bear', 'Barbie'], 2: ['Ball', 'Kite'], 3: ['Lego', 'Jigsaw puzzle'], 4: ['Yo-yo', 'Toy car'], 5: ["Rubik's Cube", 'Tamagotchi'] } },
  'breakfast-fryup': { gold: ['Fried egg', 'Hash browns', 'Full English'], out: { 1: ['Cereal', 'Croissant'], 2: ['Pancakes', 'Omelette'], 3: ['Toast'], 4: ['Scrambled eggs', 'Baked beans'], 5: ['Bacon', 'Sausage'] } },
  'dinosaur-flying': { gold: ['Pterodactyl', 'Pteranodon', 'Quetzalcoatlus'], out: { 1: ['T. rex', 'Velociraptor'], 2: ['Triceratops'], 3: ['Stegosaurus', 'Ankylosaurus'], 4: ['Brachiosaurus', 'Diplodocus'], 5: ['Parasaurolophus', 'Iguanodon'] } },
  'athlete-french-football': { gold: ['Kylian Mbappé', 'Zinedine Zidane', 'Thierry Henry'], out: { 1: ['Usain Bolt', 'Michael Jordan'], 2: ['Tiger Woods', 'Lewis Hamilton'], 3: ['Cristiano Ronaldo', 'Wayne Rooney'], 4: ['Pelé', 'Eusébio'], 5: ['David Beckham', 'Diego Maradona'] } },
  'holiday-indian-one-day': { gold: ['Holi', 'Dussehra', 'Guru Nanak Jayanti'], out: { 1: ['Diwali', 'Hanukkah'], 2: ['Christmas', 'Halloween'], 3: ['Easter', 'Good Friday'], 4: ['Eid al-Fitr', 'Raksha Bandhan'], 5: ['Eid al-Adha', 'Yom Kippur'] } },
  'xmassong-crooners': { gold: ["It's Beginning to Look a Lot Like Christmas", "Rockin' Around the Christmas Tree", 'A Holly Jolly Christmas'], out: { 1: ['Silent Night', 'Deck the Halls'], 2: ['All I Want for Christmas Is You', 'Rudolph the Red-Nosed Reindeer'], 3: ['Jingle Bells', 'Frosty the Snowman'], 4: ['Last Christmas', 'Do They Know It\'s Christmas?'], 5: ['White Christmas', 'Blue Christmas'] } },
  'solarsystem-moonless-sights': { gold: ['Venus', 'Mercury', "Halley's Comet"], out: { 1: ['Sun', 'Earth'], 2: ['Jupiter', 'Saturn'], 3: ['Moon'], 4: ['International Space Station', 'Satellite'], 5: ['Mars'] } },
  'cartoon-hanna-barbera-humans': { gold: ['Fred Flintstone', 'Shaggy', 'Velma'], out: { 1: ['Bugs Bunny', 'Scooby-Doo'], 2: ['Homer Simpson', 'Peter Griffin'], 3: ['Winnie the Pooh', 'Goku'], 4: ['Mickey Mouse', 'SpongeBob SquarePants'], 5: ['Popeye', 'Elsa'] } },
  'spice-asian-curry-spices': { gold: ['Cumin', 'Turmeric', 'Galangal'], out: { 1: ['Black pepper', 'Basil'], 2: ['Thyme', 'Paprika'], 3: ['Cinnamon', 'Ginger'], 4: ['Coriander', 'Curry powder'], 5: ['Chilli powder', 'Mustard seed'] } },
  'pokemon-tall-flyers': { gold: ['Dragonite', 'Pidgeot', 'Golbat'], out: { 1: ['Charmander', 'Eevee'], 2: ['Pikachu', 'Lucario'], 3: ['Snorlax', 'Gengar'], 4: ['Charizard'], 5: ['Gyarados', 'Salamence'] } },
  'fruit-tropical-stones': { gold: ['Mango', 'Coconut', 'Avocado'], out: { 1: ['Grape', 'Watermelon'], 2: ['Strawberry', 'Cherry'], 3: ['Orange', 'Lemon'], 4: ['Apple', 'Banana'], 5: ['Peach', 'Plum'] } },
  'sport-water-solo': { gold: ['Swimming', 'Surfing', 'Diving'], out: { 1: ['Cricket'], 2: ['Football', 'Basketball'], 3: ['Tennis', 'Golf'], 4: ['Boxing', 'Judo'], 5: ['Athletics', 'Cycling'] } },
  'instrument-orchestra-wood': { gold: ['Harp', 'Xylophone', 'Bassoon'], out: { 1: ['Piano'], 2: ['Guitar', 'Drums'], 3: ['Flute', 'Trumpet'], 4: ['Violin', 'Cello'], 5: ['Clarinet', 'Oboe'] } },
  'country-big-g20': { gold: ['Australia', 'Brazil', 'Mexico'], out: { 3: ['Egypt'], 2: ['Japan', 'Germany'], 4: ['China', 'India'], 5: ['United States', 'Canada'] } },
  'flower-orange-americas': { gold: ['Marigold', 'Zinnia', 'Nasturtium'], out: { 1: ['Sunflower', 'Daisy'], 2: ['Rose', 'Hibiscus'], 3: ['Lily'], 4: ['Tulip', 'Dahlia'], 5: ['Poppy', 'Gerbera'] } },
  'drink-plain-fruit': { gold: ['Orange juice', 'Lemonade', 'Apple juice'], out: { 1: ['Milk', 'Hot chocolate'], 2: ['Coca-Cola', 'Pepsi'], 3: ['Smoothie', 'Iced tea'], 4: ['Lipton', 'Capri-Sun'], 5: ['Coffee', 'Tea'] } },
  'animal-big-sea-hunters': { gold: ['Dolphin', 'Shark', 'Whale'], out: { 1: ['Dog', 'Cat'], 2: ['Horse', 'Cow'], 3: ['Lion', 'Elephant'], 4: ['Crab', 'Lobster'], 5: ['Octopus', 'Jellyfish'] } },
  'boardgame-ancient-asia': { gold: ['Snakes and Ladders', 'Backgammon', 'Royal Game of Ur'], out: { 1: ['Monopoly', 'Uno'], 2: ['Jenga', 'Connect Four'], 3: ['Scrabble', 'Battleship'], 4: ['Checkers', 'Mancala'], 5: ['Chess', 'Go'] } },
  'villain-singing-sorcerers': { gold: ['Bowser', 'Dr. Facilier', 'King Magnifico'], out: { 1: ['Syndrome', 'Lotso'], 2: ['Maleficent', 'Cruella de Vil'], 3: ['Scar', 'Captain Hook'], 4: ['Ursula', 'Fairy Godmother'], 5: ['Jafar', 'Kaa'] } },
  'country-green-crowds': { gold: ['Nigeria', 'Iran', 'Ethiopia'], out: { 1: ['France', 'Germany'], 2: ['United States', 'Japan'], 3: ['Argentina', 'Egypt'], 4: ['India', 'South Africa'], 5: ['Morocco', 'Saudi Arabia'] } },
  'sport-solo-judged': { gold: ['Gymnastics', 'Surfing', 'Skateboarding'], out: { 1: ['Baseball', 'American football'], 2: ['Football', 'Basketball'], 3: ['Tennis', 'Badminton'], 4: ['Golf', 'Archery'], 5: ['Swimming', 'Running'] } },
  'kitchen-old-handheld': { gold: ['Cup', 'Mug', 'Glass'], out: { 1: ['Knife', 'Fork'], 2: ['Oven', 'Microwave'], 3: ['Fridge', 'Blender'], 4: ['Pan', 'Pot'], 5: ['Plate', 'Bowl'] } },
  'carbrand-animal-luxury': { gold: ['Ferrari', 'Jaguar', 'Shelby'], out: { 1: ['Ford', 'BMW'], 2: ['Toyota', 'Honda'], 3: ['Tesla', 'Volkswagen'], 4: ['Mercedes-Benz', 'Land Rover'], 5: ['Lamborghini', 'Porsche'] } },
  'instrument-modern-acoustic': { gold: ['Ukulele', 'Accordion', 'Steel drum'], out: { 1: ['Violin', 'Flute'], 2: ['Piano', 'Guitar'], 3: ['Drums', 'Drum machine'], 4: ['Saxophone', 'Harmonica'], 5: ['Bass guitar', 'Keyboard'] } },
  'vegetable-green-americas': { gold: ['Green beans', 'Butter beans', 'Marrow'], out: { 1: ['Broccoli', 'Cabbage'], 2: ['Carrot', 'Lettuce'], 3: ['Potato', 'Sweet potato'], 4: ['Tomato', 'Corn'], 5: ['Pepper', 'Zucchini'] } },
  'superhero-early-avengers': { gold: ['Hulk', 'Black Widow', 'Hawkeye'], out: { 1: ['Batman', 'Superman'], 2: ['Iron Man', 'Thor'], 3: ['Black Panther', 'Wolverine'], 4: ['Groot', 'Daredevil'], 5: ['Spider-Man', 'Captain America'] } },
  'drink-brown-bottles': { gold: ['Coca-Cola', 'Pepsi', 'Iced tea'], out: { 1: ['Water', 'Orange juice'], 2: ['Coffee', 'Latte'], 3: ['Tea', 'Green tea'], 4: ['Chai', 'Bubble tea'], 5: ['Red Bull', 'Mountain Dew'] } },
  'country-crown-kingdoms': { gold: ['Sweden', 'Norway', 'Denmark'], out: { 1: ['United States', 'France'], 2: ['Greece', 'Portugal'], 3: ['Canada', 'Australia'], 4: ['Italy', 'Argentina'], 5: ['Spain', 'Saudi Arabia'] } },
  'vgchar-talking-heroes': { gold: ['Ryu', 'Solid Snake', 'Mega Man'], out: { 1: ['Pikachu', 'Lara Croft'], 2: ['Mario', 'Link'], 3: ['Sonic', 'Bowser'], 4: ['Princess Peach', 'Zelda'], 5: ['Ganondorf', 'Scorpion'] } },
  'animal-wild-omnivore-birds': { gold: ['Duck', 'Flamingo', 'Peacock'], out: { 1: ['Dog', 'Cat'], 2: ['Lion', 'Elephant'], 3: ['Monkey', 'Dolphin'], 4: ['Penguin', 'Eagle'], 5: ['Chicken', 'Ostrich'] } },
  'sport-snow-ice': { gold: ['Ice hockey', 'Skiing', 'Snowboarding'], out: { 1: ['Football', 'Baseball'], 2: ['Tennis', 'Golf'], 3: ['Basketball', 'Volleyball'], 4: ['Boxing', 'Wrestling'], 5: ['Swimming', 'Running'] } },
  'country-mainland-crowds': { gold: ['Turkey', 'South Korea', 'Thailand'], out: { 1: ['United States', 'China'], 2: ['Greece', 'Portugal'], 3: ['France', 'Germany'], 4: ['United Kingdom', 'Kenya'], 5: ['Japan'] } },
  'superhero-flying-humans': { gold: ['Doctor Strange', 'Green Lantern', 'Shazam'], out: { 1: ['Spider-Man', 'Batman'], 2: ['Storm', 'Star-Lord'], 3: ['Superman', 'Wonder Woman'], 4: ['Iron Man', 'Falcon'], 5: ['Captain Marvel', 'Scarlet Witch'] } },
  'vegetable-onion-family': { gold: ['Onion', 'Garlic', 'Shallot'], out: { 1: ['Lettuce', 'Spinach'], 2: ['Potato', 'Tomato'], 3: ['Broccoli', 'Cucumber'], 4: ['Carrot', 'Beetroot'], 5: ['Radish', 'Ginger'] } },
  'boardgame-american-teams': { gold: ['Pictionary', 'Dungeons & Dragons', 'Cranium'], out: { 1: ['Chess', 'Checkers'], 2: ['Battleship', 'Connect Four'], 3: ['Scrabble', 'Uno'], 4: ['Monopoly'], 5: ['Yahtzee', 'Boggle'] } },
  'instrument-european-metal': { gold: ['Flute', 'Saxophone', 'Harmonica'], out: { 1: ['Piano', 'Drums'], 2: ['Guitar', 'Bass guitar'], 3: ['Tambourine', 'Cymbals'], 4: ['Violin', 'Clarinet'], 5: ['Trumpet', 'Trombone'] } },
  'carbrand-f1-founders': { gold: ['Mercedes-Benz', 'Audi', 'Porsche'], out: { 1: ['Tesla', 'Rivian'], 2: ['BMW', 'Volkswagen'], 3: ['Toyota', 'Ford'], 4: ['Ferrari', 'Lamborghini'], 5: ['Rolls-Royce', 'Bentley'] } },
  'villain-doomed-henchmen': { gold: ['Gaston', 'Lord Farquaad', 'Shan Yu'], out: { 1: ['Scar', 'Jafar'], 2: ['Cruella de Vil', 'Captain Hook'], 3: ['Ursula', 'Maleficent'], 4: ['Mother Gothel', 'Syndrome'], 5: ['Frollo', 'Clayton'] } },
  'vgchar-armed-nintendo-heroes': { gold: ['Link', 'Samus', 'Fox McCloud'], out: { 1: ['Master Chief', 'Kratos'], 2: ['Lara Croft', 'Crash Bandicoot'], 3: ['Sonic', 'Pac-Man'], 4: ['Mario', 'Pikachu'], 5: ['Ganondorf', 'Diddy Kong'] } },
  'kitchen-plastic-blades': { gold: ['Blender', 'Food processor', 'Hand blender'], out: { 1: ['Knife', 'Fork'], 2: ['Pan', 'Pot'], 3: ['Oven', 'Kettle'], 4: ['Fridge', 'Microwave'], 5: ['Coffee maker', 'Air fryer'] } },
  'office-sticky': { gold: ['Sticky notes', 'Sticky tape', 'Glue stick'], out: { 1: ['Pen', 'Highlighter'], 2: ['Stapler', 'Paper clip'], 3: ['Ruler', 'Calculator'], 4: ['Pencil', 'Paper'], 5: ['Envelope', 'Glue'] } },
  'fairytale-disney': { gold: ['Cinderella', 'Rapunzel', 'Beauty and the Beast'], out: { 1: ['Jack and the Beanstalk', 'The Three Little Pigs'], 2: ['Little Red Riding Hood', 'Hansel and Gretel'], 3: ['Rumpelstiltskin', 'The Princess and the Pea'], 4: ['Snow White', 'Sleeping Beauty'], 5: ['The Little Mermaid', 'The Snow Queen'] } },
  'bread-european-loaves': { gold: ['Ciabatta', 'Rye bread', 'Pumpernickel'], out: { 1: ['Tortilla', 'Chapati'], 2: ['Banana bread', 'Soda bread'], 3: ['Brioche', 'Panettone'], 4: ['Sourdough', 'Naan'], 5: ['Baguette', 'Focaccia'] } },
  'alien-green-cartoons': { gold: ['Kang and Kodos', 'Toy Story aliens', 'Zim'], out: { 1: ['Superman', 'Chewbacca'], 2: ['Yoda', 'Grogu'], 3: ['E.T.', 'Stitch'], 4: ['Predator', 'Alf'], 5: ['Optimus Prime', 'Megamind'] } },
  'animal-black-white': { gold: ['Penguin', 'Skunk', 'Badger'], out: { 1: ['Dog', 'Cat'], 2: ['Elephant', 'Zebra'], 3: ['Dolphin', 'Shark'], 4: ['Snake', 'Seal'], 5: ['Lion', 'Tiger'] } },
  'office-paper': { gold: ['Paper', 'Notebook', 'Envelope'], out: { 1: ['Pen', 'Pencil'], 2: ['Paper clip', 'Sticky notes'], 3: ['Calculator', 'Printer'], 4: ['Stapler', 'Folder'], 5: ['Sticky tape', 'Glue'] } },
  'genre-club': { gold: ['EDM', 'Techno', 'House'], out: { 1: ['Rock', 'Heavy metal'], 2: ['Jazz', 'Classical'], 3: ['Pop', 'R&B'], 4: ['Hip hop', 'Trap'], 5: ['K-pop', 'Reggaeton'] } },
  'country-asian-islands': { gold: ['Japan', 'Indonesia', 'Philippines'], out: { 1: ['France', 'Germany'], 2: ['United Kingdom', 'India'], 3: ['Norway', 'Iceland'], 4: ['United States', 'China'], 5: ['Madagascar'] } },
  'bread-eggy': { gold: ['Brioche', 'Cinnamon roll', 'Scone'], out: { 1: ['Tortilla', 'Cornbread'], 2: ['Naan', 'Pita'], 3: ['Banana bread', 'Hamburger bun'], 4: ['Baguette', 'Sourdough'], 5: ['Challah', 'Panettone'] } },
  'fairytale-numbered-animals': { gold: ['The Three Little Pigs', 'Three Billy Goats Gruff', 'The Wolf and the Seven Young Goats'], out: { 1: ['Snow White', 'Sleeping Beauty'], 2: ['Cinderella', 'The Frog Prince'], 3: ['Jack and the Beanstalk', 'Rumpelstiltskin'], 4: ['Little Red Riding Hood', 'Goldilocks and the Three Bears'], 5: ['The Ugly Duckling', 'The Tortoise and the Hare'] } },
  'pizza-styles': { gold: ['Neapolitan', 'Chicago deep dish', 'New York-style'], out: { 1: ['Pepperoni', 'Hawaiian'], 2: ['Cheese pizza', 'BBQ chicken'], 3: ['Four cheese', 'Marinara'], 4: ['Margherita', 'Napoletana'], 5: ['Sicilian', 'Detroit-style'] } },
  'tool-oldhand': { gold: ['Saw', 'Pliers', 'Chisel'], out: { 1: ['Shovel', 'Chainsaw'], 2: ['Tape measure', 'Axe'], 3: ['Hammer', 'Mallet'], 4: ['Drill', 'Jigsaw'], 5: ['Screwdriver', 'Wrench'] } },
  'superherofilm-dcone': { gold: ['Batman', 'Superman', 'Catwoman'], out: { 1: ['Avengers: Endgame', 'Avengers: Infinity War'], 2: ['The Avengers', 'Guardians of the Galaxy'], 3: ['Iron Man', 'Spider-Man'], 4: ['The Dark Knight', 'The Dark Knight Rises'], 5: ['Batman Begins', 'Man of Steel'] } },
  'watersport-poolteam': { gold: ['Water polo', 'Artistic swimming', 'Synchronised diving'], out: { 1: ['Surfing', 'Sailing'], 2: ['Water skiing', 'Wakeboarding'], 3: ['Swimming', 'Diving'], 4: ['White-water rafting', 'Dragon boat racing'], 5: ['Rowing'] } },
  'monarchy-micro': { gold: ['Liechtenstein', 'Vatican City', 'Andorra'], out: { 1: ['Japan', 'Saudi Arabia'], 2: ['United Kingdom', 'Spain'], 3: ['Sweden', 'Denmark'], 4: ['Norway'], 5: ['Monaco'] } },
  'icecream-chocchunks': { gold: ['Cookies and cream', 'Cookie dough', 'Chocolate chip'], out: { 1: ['Strawberry', 'Neapolitan'], 2: ['Pistachio', 'Rocky road'], 3: ['Vanilla', 'Salted caramel'], 4: ['Chocolate', 'Stracciatella'], 5: ['Mint chocolate chip'] } },
  'nintendo-together': { gold: ['Super Smash Bros. Ultimate', 'Wii Sports', 'Splatoon'], out: { 1: ['Super Mario Bros.', 'Pokémon Red and Blue'], 2: ['Super Mario 64', 'The Legend of Zelda: Ocarina of Time'], 3: ['Mario Kart 8', 'Super Mario Odyssey'], 4: ['The Legend of Zelda: Breath of the Wild', 'The Legend of Zelda: Tears of the Kingdom'], 5: ['Animal Crossing: New Horizons', 'Pokémon Scarlet and Violet'] } },
  'cat-americas': { gold: ['Cougar', 'Sphynx', 'Munchkin'], out: { 1: ['Cheetah', 'Leopard'], 2: ['Lion', 'Tiger'], 3: ['Persian', 'Maine Coon'], 4: ['House cat', 'British Shorthair'], 5: ['Siamese', 'Tabby'] } },
  'americas-starflag': { gold: ['Chile', 'Venezuela', 'Paraguay'], out: { 1: ['United States', 'Canada'], 2: ['Brazil', 'Jamaica'], 3: ['Colombia', 'Ecuador'], 4: ['Argentina', 'Peru'], 5: ['Cuba', 'Panama'] } },
  'monster-undead': { gold: ['Freddy Krueger', 'Bride of Frankenstein', 'La Llorona'], out: { 1: ['Werewolf', 'Witch'], 2: ['Vampire', 'Zombie'], 3: ['Ghost', 'Mummy'], 4: ['Frankenstein\'s monster', 'Headless Horseman'], 5: ['Jason Voorhees'] } },
  'dance-solostage': { gold: ['Flamenco', 'Belly dance', 'Highland dance'], out: { 1: ['Waltz', 'Tango'], 2: ['Macarena', 'Gangnam Style'], 3: ['Hip hop', 'Breakdancing'], 4: ['Ballet', 'Contemporary'], 5: ['Tap dance', 'Modern dance'] } },
  'myth-planetarmed': { gold: ['Jupiter', 'Mars', 'Neptune'], out: { 1: ['Athena', 'Aphrodite'], 2: ['Hades', 'Anubis'], 3: ['Zeus', 'Poseidon'], 4: ['Thor', 'Odin'], 5: ['Shiva', 'Vishnu'] } },
  'dog-bigplain': { gold: ['Rottweiler', 'Great Dane', 'Dalmatian'], out: { 1: ['French Bulldog', 'Chihuahua'], 2: ['Labrador Retriever', 'Golden Retriever'], 3: ['Poodle', 'Bulldog'], 4: ['German Shepherd', 'Siberian Husky'], 5: ['Border Collie', 'Saint Bernard'] } },
  'disneyfilm-pixaroscar': { gold: ['Finding Nemo', 'Monsters, Inc.', 'Up'], out: { 1: ['Frozen', 'Aladdin'], 2: ['Peter Pan', 'The Jungle Book'], 3: ['Inside Out', 'Coco'], 4: ['The Lion King', 'Lilo & Stitch'], 5: ['Toy Story', 'Cars'] } },
  'cardgame-usatricks': { gold: ['Bridge', 'Hearts', 'Spades'], out: { 1: ['Uno', 'Go Fish'], 2: ['Magic: The Gathering', 'Pokémon cards'], 3: ['Rummy', 'Crazy Eights'], 4: ['Solitaire', 'Blackjack'], 5: ['Poker', 'Gin rummy'] } },
  'chocolate-oldplain': { gold: ['Toblerone', 'Milka', 'Butterfinger'], out: { 1: ['Snickers', 'Twix'], 2: ['Kit Kat', 'Dairy Milk'], 3: ['Bounty', 'Aero'], 4: ['Hershey\'s', 'Mounds'], 5: ['Crunchie', 'Flake'] } },
  'aimsport-pub': { gold: ['Pool', 'Snooker', 'Billiards'], out: { 1: ['Basketball', 'Curling'], 2: ['Archery', 'Golf'], 3: ['Mini golf', 'Horseshoes'], 4: ['Darts', 'Axe throwing'], 5: ['Bowling', 'Candlepin bowling'] } },
  'bag-travel': { gold: ['Duffel bag', 'Garment bag', 'Trolley bag'], out: { 1: ['Handbag', 'Tote bag'], 2: ['Sleeping bag', 'Tea bag'], 3: ['Backpack', 'Suitcase'], 4: ['Plastic bag', 'Paper bag'], 5: ['Bin bag', 'Gym bag'] } },
  'duo-notusa': { gold: ['Wallace and Gromit', 'Asterix and Obelix', 'Goku and Vegeta'], out: { 1: ['Woody and Buzz', 'SpongeBob and Patrick'], 2: ['Tom and Jerry', 'Batman and Robin'], 3: ['Sherlock Holmes and Dr. Watson', 'Romeo and Juliet'], 4: ['Mario and Luigi'], 5: ['Tintin and Snowy'] } },
  'nodice-oldfamily': { gold: ['Dominoes', 'Chinese checkers', 'Pick-up sticks'], out: { 1: ['Chess', 'Checkers'], 2: ['Jenga', 'Twister'], 3: ['Candy Land', 'Operation'], 4: ['Uno', 'Sorry!'], 5: ['Scrabble', 'The Game of Life'] } },
  'currency-weight': { gold: ['Pound', 'Peso', 'Lira'], out: { 1: ['Drachma', 'Deutsche Mark'], 2: ['Euro', 'Ruble'], 3: ['Franc', 'Real'], 4: ['Colón'], 5: ['Dollar', 'Yen'] } },
  'fried-plaindeep': { gold: ['French fries', 'Potato chips', 'Falafel'], out: { 1: ['Fried chicken', 'Chicken nuggets'], 2: ['Doughnut', 'Onion rings'], 3: ['Fish and chips', 'Tempura'], 4: ['Churros', 'Samosa'], 5: ['Fried egg', 'Fried rice'] } },
  'seaanimal-smallfish': { gold: ['Seahorse', 'Clownfish', 'Barracuda'], out: { 1: ['Sea turtle', 'Blue whale'], 2: ['Shark', 'Dolphin'], 3: ['Octopus', 'Crab'], 4: ['Jellyfish', 'Stingray'], 5: ['Starfish', 'Penguin'] } },
  'uniform-outdoor': { gold: ['Postman', 'Sailor', 'Jockey'], out: { 1: ['Nurse', 'Doctor'], 2: ['Police officer', 'Security guard'], 3: ['Pilot', 'Chef'], 4: ['Firefighter', 'Sheriff'], 5: ['Soldier', 'Marine'] } },
  'rabbitbearfox-toons': { gold: ['Roger Rabbit', 'Buster Bunny', 'Usagi Yojimbo'], out: { 1: ['Winnie the Pooh', 'Paddington'], 2: ['Po', 'Judy Hopps'], 3: ['Yogi Bear', 'Tails'], 4: ['Bugs Bunny', 'Thumper'], 5: ['Easter Bunny', 'Harvey'] } },
  'coffeetea-milky': { gold: ['Latte', 'Flat white', 'Iced coffee'], out: { 1: ['Green tea', 'Black tea'], 2: ['Earl Grey', 'Chamomile'], 3: ['Espresso', 'Americano'], 4: ['Mocha', 'Frappuccino'], 5: ['Cappuccino', 'Macchiato'] } },
  'fastener-building': { gold: ['Screw', 'Nail', 'Nut and bolt'], out: { 1: ['Velcro', 'Shoelace'], 2: ['Zip', 'Safety pin'], 3: ['Button', 'Lid'], 4: ['Padlock'], 5: ['Buckle', 'Hook and eye'] } },
  'gamegirl-weapon': { gold: ['Kitana', 'Amy Rose', 'Mileena'], out: { 1: ['Princess Peach', 'Princess Zelda'], 2: ['Chun-Li', 'Ms. Pac-Man'], 3: ['Ellie', 'Aloy'], 4: ['Lara Croft'], 5: ['Jill Valentine', 'Ada Wong'] } },
  'athletics-newfield': { gold: ['Javelin', 'Decathlon', 'Heptathlon'], out: { 1: ['100 metres', 'Hurdles'], 2: ['Marathon', 'Race walk'], 3: ['Long jump', 'High jump'], 4: ['Hammer throw', 'Standing long jump'], 5: ['Pentathlon'] } },
  'empire-asia': { gold: ['Mughal Empire', 'Tokugawa shogunate', 'Safavid Empire'], out: { 1: ['Roman Empire', 'Mongol Empire'], 2: ['Ottoman Empire', 'Byzantine Empire'], 3: ['British Empire', 'Spanish Empire'], 4: ['Russian Empire', 'Austro-Hungarian Empire'], 5: ['Qing dynasty'] } },
  'salad-cooked': { gold: ['Potato salad', 'Pasta salad', 'Niçoise salad'], out: { 1: ['Caesar salad', 'Greek salad'], 2: ['Coleslaw', 'Waldorf salad'], 3: ['Fruit salad', 'Som tam'], 4: ['Tabbouleh', 'Fattoush'], 5: ['Garden salad', 'Seaweed salad'] } },
  'prickly-eaten': { gold: ['Pineapple', 'Pufferfish', 'Durian'], out: { 1: ['Hedgehog', 'Thistle'], 2: ['Cactus', 'Rose'], 3: ['Needle', 'Barbed wire'], 4: ['Porcupine', 'Echidna'], 5: ['Sea urchin', 'Dragon fruit'] } },
  'heroteam-nopowers': { gold: ['Mystery Inc.', 'Suicide Squad', 'Gatchaman'], out: { 1: ['Teenage Mutant Ninja Turtles', 'Power Rangers'], 2: ['Avengers', 'X-Men'], 3: ['Justice League', 'Teen Titans'], 4: ['Thunderbirds', 'Fellowship of the Ring'], 5: ['Three Musketeers', 'Magnificent Seven'] } },
  'strategygame-usawar': { gold: ['Command & Conquer', 'Warcraft', 'Heroes of Might and Magic'], out: { 1: ['Chess', 'Risk'], 2: ['Civilization', 'Age of Empires'], 3: ['The Sims', 'Plants vs. Zombies'], 4: ['StarCraft', 'Warhammer 40,000'], 5: ['XCOM', 'Advance Wars'] } },
  'philosopher-ancient': { gold: ['Sun Tzu', 'Avicenna', 'Zhuangzi'], out: { 1: ['Friedrich Nietzsche', 'René Descartes'], 2: ['Plato', 'Aristotle'], 3: ['Pythagoras', 'Lao Tzu'], 4: ['Socrates', 'Hypatia'], 5: ['Diogenes', 'Epicurus'] } },
  'rice-spicymeat': { gold: ['Biryani', 'Jambalaya', 'Nasi goreng'], out: { 1: ['Fried rice', 'Sushi'], 2: ['Risotto', 'Arancini'], 3: ['Rice pudding', 'Mango sticky rice'], 4: ['Rice and beans', 'Pilaf'], 5: ['Paella', 'Arroz con pollo'] } },
  'light-coolout': { gold: ['Moon', 'Firefly', 'Lighthouse'], out: { 1: ['Candle', 'Torch'], 2: ['Sun', 'Light bulb'], 3: ['Stars', 'Lightning'], 4: ['TV', 'Fairy lights'], 5: ['Traffic light', 'Neon sign'] } },
  'flag-europe': { gold: ['Hammer and sickle', 'Map', 'Crown'], out: { 1: ['Star', 'Stripes'], 2: ['Crescent', 'Sun'], 3: ['Maple leaf', 'Circle'], 4: ['Dragon', 'Lion'], 5: ['Wheel', 'Sword'] } },
  'league-solo': { gold: ['Formula 1', 'Tour de France', 'Kentucky Derby'], out: { 1: ['NFL', 'NBA'], 2: ['FIFA World Cup', 'Champions League'], 3: ['Premier League', 'La Liga'], 4: ['Super Bowl', 'Rugby World Cup'], 5: ['Six Nations', 'The Ashes'] } },
  'martialarts-hkcomedy': { gold: ['Drunken Master', 'Snake in the Eagle\'s Shadow', 'Wing Chun'], out: { 1: ['Kung Fu Panda', 'The Karate Kid'], 2: ['Kill Bill', 'Rush Hour'], 3: ['Enter the Dragon', 'Shaolin Soccer'], 4: ['Kung Fu Hustle', 'Ip Man'], 5: ['Fist of Fury', 'Once Upon a Time in China'] } },
  'takeaway-noodles': { gold: ['Pad thai', 'Ramen', 'Chow mein'], out: { 1: ['Fried chicken'], 2: ['Sushi'], 3: ['Pizza'], 4: ['Chicken curry'], 5: ['Fried rice'] } },
  'shoe-slipons': { gold: ['Slippers', 'Crocs', 'Loafers'], out: { 1: ['Boots'], 2: ['Trainers'], 3: ['High heels'], 4: ['Flip-flops'], 5: ['Sandals'] } },
  'farm-small-meat': { gold: ['Goat', 'Rabbit', 'Calf'], out: { 1: ['Chicken'], 2: ['Horse'], 3: ['Cow'], 4: ['Sheep'], 5: ['Turkey'] } },
  'wintersport-flat-snow': { gold: ['Cross-country skiing', 'Biathlon', 'Ski mountaineering'], out: { 1: ['Skiing'], 2: ['Ice hockey'], 3: ['Figure skating'], 4: ['Ice skating'], 5: ['Speed skating'] } },
  'scientist-nobel-europe': { gold: ['Alexander Fleming', 'Francis Crick', 'Ivan Pavlov'], out: { 1: ['Albert Einstein'], 2: ['Charles Darwin'], 3: ['Marie Curie'], 4: ['Thomas Edison'], 5: ['Alan Turing'] } },
  'partygame-kids-knockout': { gold: ['Musical chairs', 'Musical statues', 'Simon says'], out: { 1: ['Twister'], 2: ['Charades'], 3: ['Truth or dare'], 4: ['Pin the tail on the donkey'], 5: ['Pass the parcel'] } },
  'cereal-kelloggs-not-corn': { gold: ['Rice Krispies', 'Special K', 'Bran Flakes'], out: { 1: ['Cornflakes'], 2: ['Coco Pops'], 3: ['Weetabix'], 4: ['Granola'], 5: ['Cheerios'] } },
  'simpsons-shopkeepers': { gold: ['Ned Flanders', 'Apu', 'Comic Book Guy'], out: { 1: ['Marge Simpson'], 2: ['Homer Simpson'], 3: ['Milhouse Van Houten'], 4: ['Bart Simpson'], 5: ['Mr. Burns'] } },
  'eurocity-coast-outside-eu': { gold: ['Istanbul', 'Edinburgh', 'Bergen'], out: { 1: ['London'], 2: ['Madrid'], 3: ['Florence'], 4: ['Venice'], 5: ['Manchester'] } },
  'classical-sung-before-1810': { gold: ['The Magic Flute', 'Requiem', 'The Marriage of Figaro'], out: { 1: ['The Four Seasons'], 2: ['Für Elise'], 3: ['Swan Lake'], 4: ['The Nutcracker'], 5: ['Carmen'] } },
  'bodydoes-on-purpose': { gold: ['Burp', 'Pee', 'Poop'], out: { 1: ['Sneeze'], 2: ['Breathe'], 3: ['Fart'], 4: ['Hiccup'], 5: ['Cough'] } },
  'subject-languages': { gold: ['French', 'Spanish', 'German'], out: { 1: ['English'], 2: ['Maths'], 3: ['Chemistry'], 4: ['Biology'], 5: ['Drama'] } },
  'footballer-wc-barca': { gold: ['Ronaldo Nazário', 'Thierry Henry', 'Carles Puyol'], out: { 1: ['David Beckham'], 2: ['Cristiano Ronaldo'], 3: ['Lionel Messi'], 4: ['Pelé'], 5: ['Diego Maradona'] } },
  'romcom-nyc-originals': { gold: ['Hitch', '13 Going on 30', 'Friends with Benefits'], out: { 1: ['When Harry Met Sally'], 2: ['Love Actually'], 3: ['Crazy Rich Asians'], 5: ['The Holiday'] } },
  'asiacity-inland-renamed': { gold: ['Ho Chi Minh City', 'Guangzhou', 'Nanjing'], out: { 1: ['Tokyo'], 2: ['Dubai'], 3: ['Beijing'], 4: ['Shanghai'] } },
  'cookie-sandwich': { gold: ['Custard cream', 'Bourbon', 'Macaron'], out: { 1: ['Chocolate chip cookie'], 2: ['Jammie Dodger'], 3: ['Ginger nut'], 4: ['Hobnob'], 5: ['Digestive'] } },
  'mobilegame-console-ports': { gold: ['Fortnite', 'PUBG Mobile', 'Genshin Impact'], out: { 1: ['Angry Birds'], 2: ['Subway Surfers'], 3: ['Pokémon Go'], 4: ['Candy Crush'], 5: ['Roblox'] } },
  'hat-tall-party': { gold: ['Party hat', 'Witch\'s hat', 'Dunce cap'], out: { 1: ['Baseball cap'], 2: ['Beanie'], 3: ['Bucket hat'], 4: ['Bowler hat'], 5: ['Top hat'] } },
  'beatles-early-duets': { gold: ['I Want to Hold Your Hand', 'Love Me Do', 'From Me to You'], out: { 1: ['Here Comes the Sun'], 2: ['Let It Be'], 3: ['Hey Jude'] } },
  'rock-modern-metals': { gold: ['Uranium', 'Lithium', 'Titanium'], out: { 1: ['Gold'], 2: ['Iron'], 3: ['Coal'], 4: ['Tin'], 5: ['Nickel'] } },
  'bathroom-big-movable': { gold: ['Towel', 'Bath mat', 'Shower curtain'], out: { 1: ['Toilet'], 2: ['Toothpaste'], 3: ['Toothbrush'], 4: ['Razor'], 5: ['Soap'] } },
  'app-social-not-meta': { gold: ['Snapchat', 'X', 'Pinterest'], out: { 1: ['WhatsApp'], 3: ['Google Maps'], 4: ['YouTube'], 5: ['Instagram'] } },
  'taylorsong-1989-misses': { gold: ['Style', 'Wildest Dreams', 'Out of the Woods'], out: { 1: ['Cruel Summer'], 2: ['Shake It Off'], 3: ['Love Story'], 4: ['Lover'], 5: ['I Knew You Were Trouble'] } },
  'fightgame-sf-grapplers': { gold: ['Zangief', 'M. Bison', 'E. Honda'], out: { 1: ['Ryu'], 2: ['Scorpion'], 3: ['Sub-Zero'], 4: ['Chun-Li'], 5: ['Guile'] } },
  'martialart-americas-belts': { gold: ['Capoeira', 'Kempo', 'Choi Kwang Do'], out: { 1: ['Boxing'], 2: ['Karate'], 3: ['Muay Thai'], 4: ['Kung fu'], 5: ['Krav Maga'] } },
  'africananimal-horned-grazers': { gold: ['Hippo', 'Warthog', 'Buffalo'], out: { 1: ['Lion'], 2: ['Zebra'], 3: ['Giraffe'], 4: ['Rhino'], 5: ['Elephant'] } },
  'greenfood-cooked-leaves': { gold: ['Kale', 'Cabbage', 'Brussels sprouts'], out: { 1: ['Peas'], 2: ['Cucumber'], 3: ['Broccoli'], 4: ['Spinach'], 5: ['Lettuce'] } },
  'kidsshow-classic-animal-names': { gold: ['Barney', 'Pingu', 'Mister Rogers\' Neighborhood'], out: { 1: ['Peppa Pig'], 3: ['Teletubbies'], 4: ['Sesame Street'], 5: ['Blue\'s Clues'] } },
  'airline-old-us-no-place': { gold: ['Delta', 'Southwest', 'TWA'], out: { 1: ['Ryanair'], 2: ['British Airways'], 3: ['Qantas'], 4: ['American Airlines'], 5: ['United Airlines'] } },
  'historicwoman-single-british': { gold: ['Jane Austen', 'Emily Brontë', 'Grace Darling'], out: { 1: ['Cleopatra'], 2: ['Rosa Parks'], 3: ['Marie Curie'], 4: ['Joan of Arc'], 5: ['Florence Nightingale'] } },
  'protein-cold-dairy': { gold: ['Greek yogurt', 'Milk', 'Protein shake'], out: { 1: ['Eggs'], 2: ['Chicken'], 3: ['Fish'], 4: ['Beans'], 5: ['Tofu'] } },
  'karaoke-foreign-band-hits': { gold: ['Bohemian Rhapsody', 'Dancing Queen', 'Hey Jude'], out: { 1: ['Mr. Brightside'], 2: ['Don\'t Stop Believin\''], 3: ['I Will Always Love You'], 4: ['I Will Survive'], 5: ['Livin\' on a Prayer'] } },
  'pairs-handheld-matching': { gold: ['Scissors', 'Dice', 'Salt and pepper'], out: { 1: ['Shoes'], 2: ['Socks'], 4: ['Earrings'], 5: ['Eyes'] } },
  'puzzle-old-off-paper': { gold: ['Riddle', 'Tangram', 'Anagram'], out: { 1: ['Jigsaw'], 2: ['Sudoku'], 3: ['Crossword'], 4: ['Tetris'], 5: ['Maze'] } },
  'stadium-old-olympic-europe': { gold: ['Lord\'s', 'Olympiastadion', 'Panathenaic Stadium'], out: { 1: ['Wembley'], 2: ['Anfield'], 3: ['Old Trafford'], 4: ['Wimbledon'], 5: ['MCG'] } },
  'trophy-player-prizes': { gold: ['Ballon d\'Or', 'Green Jacket', 'Golden Boot'], out: { 1: ['World Cup'], 2: ['Stanley Cup'], 3: ['Champions League'], 4: ['Lombardi Trophy'], 5: ['Premier League trophy'] } },
  'fictionalplace-old-otherworlds': { gold: ['Oz', 'Asgard', 'Tatooine'], out: { 1: ['Hogwarts'], 2: ['Narnia'], 3: ['Gotham City'], 4: ['Atlantis'], 5: ['Camelot'] } },
  'aussie-big-placental': { gold: ['Dingo', 'Saltwater crocodile', 'Camel'], out: { 1: ['Koala'], 2: ['Kangaroo'], 3: ['Emu'] } },
  'gamecompany-old-independents': { gold: ['Capcom', 'Square Enix', 'Bandai Namco'], out: { 1: ['Nintendo'], 2: ['Rockstar'], 3: ['EA'], 4: ['Ubisoft'] } },
  'boat-ancient-paddled': { gold: ['Rowing boat', 'Coracle', 'Dugout'], out: { 1: ['Yacht'], 2: ['Canoe'], 3: ['Sailboat'], 5: ['Raft'] } },
  'streetfood-fried-veggie': { gold: ['Churros', 'Falafel', 'Chips'], out: { 1: ['Hot dog'], 2: ['Taco'], 3: ['Kebab'], 4: ['Crêpe'], 5: ['Pretzel'] } },
  'animallogo-named-colourful': { gold: ['Red Bull', 'Penguin Books', 'Firefox'], out: { 1: ['Ferrari'], 2: ['Jaguar'], 3: ['Puma'], 4: ['Lamborghini'], 5: ['Lacoste'] } },
  'hairstyle-loose-midlength': { gold: ['Fringe', 'Perm', 'The Rachel'], out: { 1: ['Ponytail'], 2: ['Mohawk'], 3: ['Dreadlocks'], 4: ['Afro'], 5: ['Bob'] } },
  'tennis-young-women-no-no1': { gold: ['Emma Raducanu', 'Coco Gauff', 'Jessica Pegula'], out: { 1: ['Rafael Nadal'], 2: ['Roger Federer'], 3: ['Carlos Alcaraz'], 4: ['Iga Świątek'], 5: ['Naomi Osaka'] } },
  'lotr-hobbit-new-villains': { gold: ['Smaug', 'Azog', 'Bolg'], out: { 1: ['Frodo Baggins'], 2: ['Gandalf'], 3: ['Arwen'], 4: ['Galadriel'], 5: ['Saruman'] } },
  'corndish-cornmeal': { gold: ['Cornbread', 'Grits', 'Corn dog'], out: { 1: ['Tortilla'], 2: ['Corn on the cob'], 3: ['Cornflakes'], 4: ['Tamale'], 5: ['Popcorn'] } },
  'bodypart-joints': { gold: ['Elbow', 'Shoulder', 'Neck'], out: { 1: ['Eye'], 2: ['Leg'], 3: ['Finger'], 4: ['Hand'], 5: ['Arm'] } },
  'seat-wheels': { gold: ['Office chair', 'Wheelchair', 'Swivel chair'], out: { 1: ['Sofa'], 2: ['Ottoman'], 3: ['Stool'], 4: ['Saddle'], 5: ['Armchair'] } },
  'ukcity-olduni': { gold: ['Oxford', 'Cambridge', 'St Andrews'], out: { 1: ['Manchester'], 2: ['London'], 3: ['Birmingham'], 4: ['Bristol'], 5: ['Bath'] } },
  'queen-ballads': { gold: ['Who Wants to Live Forever', 'Save Me', 'Play the Game'], out: { 1: ['Bohemian Rhapsody'], 2: ['We Will Rock You'], 3: ['Don\'t Stop Me Now'], 4: ['Another One Bites the Dust'], 5: ['A Kind of Magic'] } },
  'fabric-sporty': { gold: ['Polyester', 'Nylon', 'Fleece'], out: { 1: ['Silk'], 2: ['Wool'], 3: ['Denim'], 4: ['Linen'], 5: ['Cotton'] } },
  'basketball-olympians': { gold: ['Larry Bird', 'Scottie Pippen', 'Bill Russell'], out: { 1: ['Michael Jordan'], 2: ['LeBron James'], 3: ['Kareem Abdul-Jabbar'], 5: ['Charles Barkley'] } },
  'polar-arctic': { gold: ['Arctic fox', 'Arctic hare', 'Arctic ground squirrel'], out: { 1: ['Penguin'], 2: ['Walrus'], 3: ['Polar bear'], 4: ['Snowy owl'], 5: ['Musk ox'] } },
  'ship-navy': { gold: ['HMS Bounty', 'Endeavour', 'HMS Terror'], out: { 1: ['Titanic'], 2: ['Mayflower'], 3: ['HMS Victory'], 4: ['Bismarck'], 5: ['Endurance'] } },
  'arcade-shooters': { gold: ['Defender', 'Robotron: 2084', 'Berzerk'], out: { 2: ['Pac-Man'], 3: ['Space Invaders'] } },
  'abba-upbeat': { gold: ['Money, Money, Money', 'Super Trouper', 'SOS'], out: { 1: ['Waterloo'], 2: ['Dancing Queen'], 3: ['Take a Chance on Me'], 4: ['Mamma Mia'], 5: ['Knowing Me, Knowing You'] } },
  'action-sequels': { gold: ['The Terminator', 'Mad Max', 'Predator'], out: { 1: ['The Matrix'], 2: ['Die Hard'], 3: ['John Wick'], 4: ['Commando'], 5: ['Lethal Weapon'] } },
  'pastry-british': { gold: ['Sausage roll', 'Pasty', 'Beef Wellington'], out: { 1: ['Eclair'], 2: ['Croissant'], 3: ['Doughnut'], 4: ['Baklava'], 5: ['Samosa'] } },
  'mariochar-heroes': { gold: ['Princess Daisy', 'Rosalina', 'Dr. Mario'], out: { 1: ['Mario'], 2: ['Luigi'], 3: ['Donkey Kong'], 4: ['Waluigi'], 5: ['Wario'] } },
  'desert-salt': { gold: ['Thar', 'Simpson Desert', 'Danakil'], out: { 1: ['Gobi'], 2: ['Sahara'], 3: ['Mojave'], 4: ['Namib'], 5: ['Great Victoria Desert'] } },
  'whale-sharks': { gold: ['Hammerhead shark', 'Tiger shark', 'Bull shark'], out: { 1: ['Blue whale'], 2: ['Killer whale'], 3: ['Great white shark'], 4: ['Beluga'], 5: ['Basking shark'] } },
  'painting-modern': { gold: ['The Persistence of Memory', 'American Gothic', 'Water Lilies'], out: { 1: ['Mona Lisa'], 2: ['The Scream'], 3: ['Guernica'], 4: ['The Starry Night'], 5: ['Impression, Sunrise'] } },
  'guitarist-singers': { gold: ['Prince', 'Stevie Ray Vaughan', 'John Lee Hooker'], out: { 1: ['Slash'], 2: ['Eric Clapton'], 3: ['Jimi Hendrix'], 4: ['B.B. King'], 5: ['Chuck Berry'] } },
  'camping-navigation': { gold: ['Compass', 'Map', 'GPS'], out: { 1: ['Tent'], 2: ['Matches'], 3: ['First aid kit'], 4: ['Pocket knife'], 5: ['Bug spray'] } },
  'golfer-number1': { gold: ['Ernie Els', 'Luke Donald', 'Lorena Ochoa'], out: { 1: ['Jack Nicklaus'], 2: ['Tiger Woods'], 3: ['Scottie Scheffler'], 4: ['Bryson DeChambeau'], 5: ['Justin Rose'] } },
  'curedmeat-notpork': { gold: ['Jerky', 'Pastrami', 'Corned beef'], out: { 1: ['Bacon'], 2: ['Ham'], 3: ['Salami'], 4: ['Pepperoni'], 5: ['Hot dog'] } },
  'natpark-usa': { gold: ['Everglades', 'Glacier National Park', 'Great Smoky Mountains'], out: { 1: ['Yellowstone'], 2: ['Grand Canyon'], 3: ['Yosemite'], 4: ['Masai Mara'], 5: ['Lake District'] } },
  'boxer-heavies': { gold: ['Evander Holyfield', 'Lennox Lewis', 'Riddick Bowe'], out: { 1: ['Mike Tyson'], 2: ['Muhammad Ali'], 3: ['Floyd Mayweather'], 4: ['Anthony Joshua'], 5: ['Joe Frazier'] } },
  'fashion-heritage': { gold: ['Burberry', 'Levi\'s', 'Hermès'], out: { 1: ['Nike'], 2: ['Gucci'], 3: ['Chanel'], 5: ['Prada'] } },
  'tvdog-golden': { gold: ['Odie', 'Shadow', 'Bruiser Woods'], out: { 1: ['Snoopy'], 2: ['Scooby-Doo'], 3: ['Gromit'], 4: ['Brian Griffin'], 5: ['Slinky Dog'] } },
  'oldtech-phoneline': { gold: ['Rotary phone', 'Payphone', 'Dial-up modem'], out: { 1: ['VHS'], 3: ['Fax machine'], 5: ['VCR'] } },
  'dj-usa': { gold: ['Marshmello', 'Skrillex', 'Diplo'], out: { 1: ['David Guetta'], 2: ['Avicii'], 3: ['Daft Punk'], 4: ['Grandmaster Flash'], 5: ['Calvin Harris'] } },
  'sacity-high': { gold: ['La Paz', 'Cusco', 'Sucre'], out: { 1: ['Rio de Janeiro'], 2: ['Buenos Aires'], 3: ['Lima'], 4: ['Bogotá'], 5: ['Quito'] } },
  'racinggame-japan': { gold: ['F-Zero', 'Ridge Racer', 'Wave Race'], out: { 1: ['Gran Turismo'], 2: ['Mario Kart'], 3: ['Burnout'], 4: ['Out Run'], 5: ['Pole Position'] } },
  'nut-american': { gold: ['Pecan', 'Hickory nut', 'Black walnut'], out: { 1: ['Peanut'], 2: ['Almond'], 3: ['Walnut'], 4: ['Chestnut'], 5: ['Macadamia'] } },
  'f1driver-ferrari': { gold: ['Alain Prost', 'Niki Lauda', 'Nigel Mansell'], out: { 1: ['Kimi Räikkönen'], 2: ['Max Verstappen'], 3: ['Lewis Hamilton'], 5: ['Ayrton Senna'] } },
  'reality-judged': { gold: ['The Great British Bake Off', 'The Voice', 'MasterChef'], out: { 1: ['Keeping Up with the Kardashians'], 2: ['Big Brother'], 3: ['The X Factor'], 4: ['The Traitors'], 5: ['Strictly Come Dancing'] } },
  'spread-cupboard': { gold: ['Marmite', 'Vegemite', 'Bovril'], out: { 1: ['Hummus'], 2: ['Jam'], 3: ['Peanut butter'], 4: ['Mayonnaise'], 5: ['Butter'] } },
  'ancient-violent': { gold: ['Archimedes', 'Mark Antony', 'Spartacus'], out: { 1: ['Alexander the Great'], 2: ['Julius Caesar'], 3: ['Cleopatra'], 4: ['Marcus Aurelius'], 5: ['Nero'] } },
  'babyanimal-water': { gold: ['Tadpole', 'Alevin', 'Spat'], out: { 1: ['Calf'], 2: ['Kitten'], 3: ['Cub'], 4: ['Joey'], 5: ['Caterpillar'] } },
  'swing-heavy': { gold: ['Axe', 'Sledgehammer', 'Pickaxe'], out: { 1: ['Tennis racket'], 2: ['Baseball bat'], 3: ['Sword'], 4: ['Lasso'], 5: ['Skipping rope'] } },
  'sportsgame-classics': { gold: ['Tony Hawk\'s Pro Skater', 'Pro Evolution Soccer', 'NBA Jam'], out: { 1: ['Wii Sports'], 2: ['FIFA'], 3: ['NBA 2K'], 4: ['Madden NFL'], 5: ['Football Manager'] } },
  'tower-tallest': { gold: ['Chrysler Building', 'Twin Towers', 'Woolworth Building'], out: { 1: ['Burj Khalifa'], 2: ['Leaning Tower of Pisa'], 3: ['Eiffel Tower'], 4: ['The Shard'], 5: ['Burj Al Arab'] } },
  'detective-amateur': { gold: ['Batman', 'Velma Dinkley', 'Jim Rockford'], out: { 1: ['Sherlock Holmes'], 2: ['Inspector Gadget'], 3: ['Columbo'], 4: ['Nancy Drew'], 5: ['Scooby-Doo'] } },
  'opera-tragic': { gold: ['The Ring Cycle', 'Götterdämmerung', 'The Queen of Spades'], out: { 1: ['Madama Butterfly'], 2: ['The Magic Flute'], 3: ['Carmen'], 4: ['The Valkyrie'], 5: ['Tristan und Isolde'] } },
  'disaster-ground': { gold: ['Avalanche', 'Landslide', 'Mudslide'], out: { 1: ['Volcanic eruption'], 2: ['Hurricane'], 3: ['Earthquake'], 4: ['Tsunami'], 5: ['Flood'] } },
  'explorer-namesakes': { gold: ['James Cook', 'Francis Drake', 'Amerigo Vespucci'], out: { 1: ['Christopher Columbus'], 2: ['Roald Amundsen'], 3: ['Ferdinand Magellan'], 4: ['Ernest Shackleton'], 5: ['Jacques Cousteau'] } },
  'bridge-footbridge': { gold: ['Charles Bridge', 'Pont du Gard', 'Ponte Sant\'Angelo'], out: { 1: ['Golden Gate Bridge'], 2: ['London Bridge'], 3: ['Tower Bridge'], 4: ['Ponte Vecchio'], 5: ['Bridge of Sighs'] } },
  'elvis-films': { gold: ['Return to Sender', 'Viva Las Vegas', 'King Creole'], out: { 1: ['Hound Dog'], 2: ['Heartbreak Hotel'], 3: ['Jailhouse Rock'], 4: ['Can\'t Help Falling in Love'], 5: ['A Little Less Conversation'] } },
  'horrorgame-british': { gold: ['Until Dawn', 'The Dark Pictures Anthology', 'The Texas Chain Saw Massacre'], out: { 1: ['Resident Evil'], 2: ['Five Nights at Freddy\'s'], 3: ['Silent Hill'], 4: ['Dead by Daylight'], 5: ['Alien: Isolation'] } },
  'berry-black': { gold: ['Blackcurrant', 'Elderberry', 'Mulberry'], out: { 1: ['Cranberry'], 2: ['Strawberry'], 3: ['Blueberry'], 4: ['Raspberry'], 5: ['Blackberry'] } },
  'position-scorers': { gold: ['Striker', 'Winger', 'Batsman'], out: { 1: ['Pitcher'], 2: ['Goalkeeper'], 3: ['Defender'], 4: ['Midfielder'], 5: ['Running back'] } },
  'robot-tv': { gold: ['Dalek', 'Data', 'K-9'], out: { 1: ['WALL-E'], 2: ['R2-D2'], 3: ['Optimus Prime'], 4: ['C-3PO'], 5: ['The Terminator'] } },
  'openworld-shooters': { gold: ['Fallout', 'Far Cry', 'Just Cause'], out: { 1: ['The Legend of Zelda: Breath of the Wild'], 2: ['Grand Theft Auto'], 3: ['Minecraft'], 4: ['The Elder Scrolls V: Skyrim'], 5: ['Red Dead Redemption'] } },
  'monarch-slain': { gold: ['Richard the Lionheart', 'Macbeth', 'Harold Godwinson'], out: { 1: ['Queen Victoria'], 2: ['Elizabeth II'], 3: ['Cleopatra'], 4: ['Henry VIII'], 5: ['Alexander the Great'] } },
  'japanbrand-old-electronics': { gold: ['Panasonic', 'Nikon', 'Toshiba'], out: { 1: ['Sony'], 2: ['Toyota'], 3: ['Nissan'], 4: ['Nintendo'], 5: ['Canon'] } },
  'gameseries-old-filmed': { gold: ['Street Fighter', 'Resident Evil', 'Mortal Kombat'], out: { 1: ['Minecraft'], 2: ['Super Mario'], 3: ['The Legend of Zelda'], 4: ['Pokémon'], 5: ['Tetris'] } },
  'mjsong-dangerous-misses': { gold: ['Heal the World', 'Remember the Time', 'Will You Be There'], out: { 1: ['Thriller'], 2: ['Man in the Mirror'], 3: ['Billie Jean'], 4: ['Smooth Criminal'], 5: ['Earth Song'] } },
  'author-modern-initials': { gold: ['F. Scott Fitzgerald', 'George R.R. Martin', 'J.D. Salinger'], out: { 1: ['William Shakespeare'], 2: ['J.K. Rowling'], 3: ['Stephen King'], 4: ['Ernest Hemingway'], 5: ['Dan Brown'] } },
  'timetravel-modern-original-machines': { gold: ['12 Monkeys', 'Steins;Gate', 'Star Trek: First Contact'], out: { 1: ['Groundhog Day'], 2: ['Back to the Future'], 3: ['Doctor Who'], 4: ['Looper'], 5: ['Avengers: Endgame'] } },
  'pasta-plain-ribbons': { gold: ['Fettuccine', 'Linguine', 'Tagliatelle'], out: { 1: ['Lasagne'], 2: ['Macaroni'], 3: ['Spaghetti'], 4: ['Tortellini'], 5: ['Fettuccine Alfredo'] } },
  'room-storage-updown': { gold: ['Attic', 'Basement', 'Closet'], out: { 1: ['Kitchen'], 2: ['Living room'], 3: ['Garage'], 4: ['Bedroom'], 5: ['Hallway'] } },
  'weather-brief-harmless': { gold: ['Thunder', 'Rainbow', 'Ball lightning'], out: { 1: ['Rain'], 2: ['Tornado'], 3: ['Fog'], 4: ['Sun'], 5: ['Wind'] } },
  'river-capital-crossers': { gold: ['Mekong', 'Tigris', 'Paraná'], out: { 1: ['Mississippi'], 2: ['Nile'], 3: ['Ganges'], 4: ['Danube'], 5: ['Congo'] } },
  'composer-russian-no-ballet': { gold: ['Rachmaninoff', 'Shostakovich', 'Rimsky-Korsakov'], out: { 1: ['Mozart'], 2: ['Bach'], 3: ['John Williams'], 4: ['Beethoven'], 5: ['Tchaikovsky'] } },
  'candy-us-rainbow': { gold: ['M&M\'s', 'Sour Patch Kids', 'Nerds'], out: { 1: ['Lollipop'], 2: ['Cotton candy'], 3: ['Gummy bears'], 4: ['Haribo'], 5: ['Skittles'] } },
  'starwars-good-survivors': { gold: ['C-3PO', 'The Mandalorian', 'Lando Calrissian'], out: { 1: ['Darth Vader'], 2: ['Luke Skywalker'], 3: ['Chewbacca'], 4: ['R2-D2'], 5: ['Rey'] } },
  'fish-dangerous-tropical': { gold: ['Piranha', 'Stingray', 'Stonefish'], out: { 1: ['Goldfish'], 2: ['Salmon'], 3: ['Great white shark'], 4: ['Seahorse'], 5: ['Shark'] } },
  'footballclub-old-london': { gold: ['Tottenham', 'West Ham', 'Fulham'], out: { 1: ['Manchester United'], 2: ['Real Madrid'], 3: ['Barcelona'], 4: ['Manchester City'], 5: ['Newcastle United'] } },
  'painter-italian-long-lives': { gold: ['Botticelli', 'Titian', 'Giotto'], out: { 1: ['Leonardo da Vinci'], 2: ['Van Gogh'], 3: ['Monet'], 4: ['Rembrandt'], 5: ['Raphael'] } },
  'container-open-carriers': { gold: ['Bucket', 'Vase', 'Suitcase'], out: { 1: ['Bottle'], 2: ['Jar'], 3: ['Box'], 4: ['Crate'], 5: ['Basket'] } },
  'console-nintendo-cartridge': { gold: ['Nintendo 64', 'NES', 'Super Nintendo'], out: { 1: ['Nintendo Switch'], 2: ['Xbox'], 3: ['PlayStation 5'], 4: ['Game Boy'], 5: ['Sega Genesis'] } },
  'soup-smooth-european-veg': { gold: ['Leek and potato soup', 'Pea soup', 'Carrot and coriander soup'], out: { 1: ['Tomato soup'], 2: ['Chicken noodle soup'], 3: ['Miso soup'], 4: ['Chicken soup'], 5: ['French onion soup'] } },
  'uscity-named-capitals': { gold: ['Austin', 'Nashville', 'Columbus'], out: { 1: ['Los Angeles'], 2: ['New York'], 3: ['Miami'], 4: ['Boston'], 5: ['Washington, D.C.'] } },
  'element-jewellery-metals': { gold: ['Platinum', 'Titanium', 'Palladium'], out: { 1: ['Oxygen'], 2: ['Iron'], 3: ['Uranium'], 4: ['Aluminium'], 5: ['Zinc'] } },
  'fastfood-red-one-word': { gold: ['Domino\'s', 'Chipotle', 'Arby\'s'], out: { 1: ['McDonald\'s'], 2: ['Subway'], 3: ['KFC'], 4: ['Nando\'s'], 5: ['Pizza Hut'] } },
  'nurseryrhyme-falling-down': { gold: ['London Bridge Is Falling Down', 'Ring a Ring o\' Roses', 'Rock-a-bye Baby'], out: { 1: ['Humpty Dumpty'], 2: ['Twinkle Twinkle Little Star'], 3: ['Hickory Dickory Dock'], 4: ['The Wheels on the Bus'], 5: ['Head, Shoulders, Knees and Toes'] } },
  'harrypotter-surviving-villains': { gold: ['Dolores Umbridge', 'Lucius Malfoy', 'Barty Crouch Jr.'], out: { 1: ['Albus Dumbledore'], 2: ['Harry Potter'], 3: ['Hermione Granger'], 4: ['Hagrid'] } },
  'reptile-giant-snakes': { gold: ['King Cobra', 'Black Mamba', 'Reticulated Python'], out: { 1: ['Snake'], 2: ['Crocodile'], 3: ['Rattlesnake'], 4: ['Viper'], 5: ['Cobra'] } },
  'mountain-holy-snowless': { gold: ['Mount Sinai', 'Mount Roraima', 'Mount Tai'], out: { 1: ['Kilimanjaro'], 2: ['Mount Everest'], 3: ['Mont Blanc'], 4: ['Mount Rushmore'], 5: ['Mount Cook'] } },
  'playground-running-no-it': { gold: ['Musical Chairs', 'Red Rover', 'Capture the Flag'], out: { 1: ['Rock Paper Scissors'], 2: ['Hopscotch'], 3: ['Tag'], 4: ['Duck Duck Goose'], 5: ['Dodgeball'] } },
  'sportgear-ride-no-wheels': { gold: ['Skis', 'Surfboard', 'Snowboard'], out: { 1: ['Baseball Bat'], 2: ['Football'], 3: ['Tennis Racket'], 4: ['Helmet'], 5: ['Skateboard'] } },
  'cake-british-named': { gold: ['Swiss Roll', 'Battenberg', 'Madeira Cake'], out: { 1: ['Chocolate Cake'], 2: ['Carrot Cake'], 3: ['Cheesecake'], 4: ['Fruitcake'], 5: ['Lemon Drizzle'] } },
  'invention-home-appliances': { gold: ['Refrigerator', 'Microwave', 'Dishwasher'], out: { 1: ['Wheel'], 2: ['Light Bulb'], 3: ['Internet'], 4: ['Washing Machine'], 5: ['Computer'] } },
  'anime-original-japan': { gold: ['Neon Genesis Evangelion', 'Samurai Champloo', 'Perfect Blue'], out: { 1: ['Naruto'], 2: ['Attack on Titan'], 3: ['Spirited Away'], 4: ['Fullmetal Alchemist'], 5: ['Cowboy Bebop'] } },
  'tableware-personal-soft': { gold: ['Napkin', 'Chopsticks', 'Placemat'], out: { 1: ['Plate'], 2: ['Spoon'], 3: ['Fork'], 4: ['Salt Shaker'], 5: ['Tablecloth'] } },
  'gameshow-physical-solo': { gold: ['Wipeout', 'Fear Factor', 'Takeshi\'s Castle'], out: { 1: ['Wheel of Fortune'], 2: ['Family Feud'], 3: ['Who Wants to Be a Millionaire?'], 4: ['Countdown'], 5: ['Jeopardy!'] } },
  'primate-gripping-tails': { gold: ['Spider Monkey', 'Howler Monkey', 'Woolly Monkey'], out: { 1: ['Gorilla'], 2: ['Lemur'], 3: ['Mandrill'], 4: ['Baboon'], 5: ['Monkey'] } },
  'musical-british-book-shows': { gold: ['Six', 'Matilda', 'Blood Brothers'], out: { 1: ['Hamilton'], 2: ['Grease'], 3: ['The Lion King'], 4: ['Wicked'], 5: ['Mamma Mia!'] } },
  'usstate-landlocked-west': { gold: ['Nevada', 'New Mexico', 'Wyoming'], out: { 1: ['New York'], 2: ['Texas'], 3: ['California'], 4: ['Alaska'], 5: ['Hawaii'] } },
  'disneysong-sidekick-princess': { gold: ['Be Our Guest', 'Beauty and the Beast', 'Friend Like Me'], out: { 1: ['Hakuna Matata'], 2: ['Let It Go'], 3: ['A Whole New World'], 4: ['Under the Sea'], 5: ['Heigh-Ho'] } },
  'landmark-outdoor-america': { gold: ['Golden Gate Bridge', 'Grand Canyon', 'Mount Rushmore'], out: { 1: ['Eiffel Tower'], 2: ['Colosseum'], 3: ['Tower Bridge'], 4: ['Statue of Liberty'], 5: ['Great Wall of China'] } },
  'cleaning-kitchen-cupboard': { gold: ['Vinegar', 'Baking Soda', 'Lemon Juice'], out: { 1: ['Mop'], 2: ['Duster'], 3: ['Fairy Liquid'], 4: ['Bleach'], 5: ['Sponge'] } },
  'exercise-kit-cardio': { gold: ['Skipping', 'Cycling', 'Rowing'], out: { 1: ['Plank'], 2: ['Push-up'], 3: ['Squat'], 4: ['Bench Press'], 5: ['Pull-up'] } },
  'minecraft-uncraftable-loot': { gold: ['Elytra', 'Trident', 'Egg'], out: { 1: ['TNT'], 2: ['Dirt'], 3: ['Diamond'], 4: ['Diamond Sword'], 5: ['Bow'] } },
  'job-desk-graduates': { gold: ['Vet', 'Accountant', 'Scientist'], out: { 1: ['Teacher'], 2: ['Doctor'], 3: ['Pilot'], 4: ['Chef'], 5: ['Electrician'] } },
  'sauce-hot-homemade': { gold: ['Hollandaise', 'Bolognese', 'Béchamel'], out: { 1: ['BBQ Sauce'], 2: ['Mustard'], 3: ['Ketchup'], 4: ['Pesto'], 5: ['Gravy'] } },
  'gemstone-cloudy-quartz': { gold: ['Onyx', 'Rose Quartz', 'Agate'], out: { 1: ['Sapphire'], 2: ['Diamond'], 3: ['Amethyst'], 4: ['Pearl'], 5: ['Jade'] } },
  'casino-solo-number-luck': { gold: ['Keno', 'Lottery', 'Scratch Card'], out: { 1: ['Poker'], 2: ['Blackjack'], 3: ['Roulette'], 4: ['Slot Machine'], 5: ['Bingo'] } },
  'water-warm-gulfs': { gold: ['Persian Gulf', 'Chesapeake Bay', 'Gulf of Aden'], out: { 1: ['Pacific Ocean'], 2: ['Lake Superior'], 3: ['Dead Sea'], 4: ['Black Sea'], 5: ['Red Sea'] } },
  'proteam-northeast-champs': { gold: ['New York Yankees', 'Boston Celtics', 'New York Knicks'], out: { 1: ['Chicago Bulls'], 2: ['Dallas Cowboys'], 3: ['Los Angeles Lakers'], 4: ['New England Patriots'], 5: ['Boston Red Sox'] } },
  'scifi-space-robots-aliens': { gold: ['Alien', 'The Empire Strikes Back', 'Aliens'], out: { 1: ['Jurassic Park'], 2: ['Back to the Future'], 3: ['The Matrix'], 4: ['Star Wars'], 5: ['Interstellar'] } },
  'singer-soul-players': { gold: ['Stevie Wonder', 'Aretha Franklin', 'Ray Charles'], out: { 2: ['Beyoncé'], 3: ['Elton John'], 4: ['Michael Jackson'], 5: ['Bob Dylan'] } },
  'jewellery-royal-rank': { gold: ['Tiara', 'Crown', 'Diadem'], out: { 1: ['Necklace'], 2: ['Bracelet'], 3: ['Earrings'], 4: ['Engagement Ring'], 5: ['Ring'] } },
  'cocktail-fizzy-citrus-abroad': { gold: ['Mimosa', 'Paloma', 'Snowball'], out: { 1: ['Martini'], 2: ['Piña Colada'], 3: ['Margarita'], 4: ['Mojito'], 5: ['Cuba Libre'] } },
  'horror-demon-house': { gold: ['The Conjuring', 'Paranormal Activity', 'Insidious'], out: { 1: ['The Exorcist'], 2: ['Halloween'], 3: ['Get Out'], 4: ['A Nightmare on Elm Street'], 5: ['Night of the Living Dead'] } },
  'rapper-group-actors': { gold: ['Tupac', 'Ice Cube', 'Will Smith'], out: { 1: ['Lil Wayne'], 3: ['Jay-Z'], 4: ['Snoop Dogg'], 5: ['Eminem'] } },
  'bookseries-women-mysteries': { gold: ['Nancy Drew', 'Hercule Poirot', 'The Famous Five'], out: { 1: ['Harry Potter'], 2: ['The Hunger Games'], 3: ['Goosebumps'], 4: ['Sherlock Holmes'], 5: ['Peter Rabbit'] } },
  'houseplant-shady-toxic': { gold: ['ZZ Plant', 'Ivy', 'Lucky Bamboo'], out: { 1: ['Spider Plant'], 2: ['Monstera'], 3: ['Aloe Vera'], 4: ['Snake Plant'], 5: ['Peace Lily'] } },
  'shooter-alien-campaigns': { gold: ['Destiny', 'Crysis', 'Resistance'], out: { 1: ['Fortnite'], 2: ['Call of Duty'], 3: ['Doom'], 4: ['Halo'], 5: ['Half-Life'] } },
  'cartoon-disneyone': { gold: ['Mickey Mouse', 'Goofy', 'Minnie Mouse'], out: { 1: ['Homer Simpson'], 2: ['Tom'], 3: ['Bugs Bunny'], 4: ['SpongeBob SquarePants'], 5: ['Donald Duck'] } },
  'appetizer-battered': { gold: ['Onion rings', 'Onion bhaji', 'Tempura'], out: { 1: ['Spring rolls'], 2: ['Bruschetta'], 3: ['Chicken wings'], 4: ['Garlic bread'], 5: ['Nachos'] } },
  'bird-brown': { gold: ['Parrot', 'Hummingbird', 'Macaw'], out: { 1: ['Penguin'], 2: ['Eagle'], 3: ['Ostrich'], 4: ['Pigeon'], 5: ['Chicken'] } },
  'castle-hilltop': { gold: ['Bran Castle', 'Himeji Castle', 'Dunnottar Castle'], out: { 1: ['Buckingham Palace'], 2: ['Versailles'], 3: ['Alhambra'], 4: ['Windsor Castle'], 5: ['Neuschwanstein'] } },
  'mathematician-philosophers': { gold: ['René Descartes', 'Bertrand Russell', 'Henri Poincaré'], out: { 1: ['Pythagoras'], 2: ['Isaac Newton'], 3: ['Alan Turing'], 4: ['Ada Lovelace'], 5: ['Pierre de Fermat'] } },
  'pet-rodents': { gold: ['Hamster', 'Guinea pig', 'Mouse'], out: { 1: ['Goldfish'], 4: ['Lizard'] } },
  'cheese-fresh': { gold: ['Cream cheese', 'Cottage cheese', 'Goat cheese'], out: { 1: ['Cheddar'], 2: ['Brie'], 3: ['Mozzarella'], 4: ['Halloumi'], 5: ['Feta'] } },
  'footballer-mids': { gold: ['Steven Gerrard', 'Kevin De Bruyne', 'Paul Pogba'], out: { 1: ['Lionel Messi'], 2: ['Pelé'], 3: ['Erling Haaland'], 4: ['David Beckham'], 5: ['Frank Lampard'] } },
  'f2p-finland': { gold: ['Clash Royale', 'Brawl Stars', 'Stumble Guys'], out: { 1: ['Roblox'], 2: ['Fortnite'], 3: ['Valorant'], 5: ['Among Us'] } },
  'album-notitle': { gold: ['Born in the U.S.A.', 'Bat Out of Hell', 'Doggystyle'], out: { 1: ['Abbey Road'], 2: ['Thriller'], 3: ['Back to Black'], 4: ['Purple Rain'], 5: ['Ziggy Stardust'] } },
  'italiandish-tomato': { gold: ['Bruschetta', 'Minestrone', 'Penne arrabbiata'], out: { 1: ['Pizza margherita'], 2: ['Lasagne'], 3: ['Tiramisu'], 4: ['Gelato'], 5: ['Gnocchi'] } },
  'musical-filmed': { gold: ['Wicked', 'Rent', 'Matilda'], out: { 1: ['Grease'], 2: ['The Lion King'], 4: ['Hamilton'] } },
  'lake-deepfresh': { gold: ['Lake Titicaca', 'Lake Tahoe', 'Crater Lake'], out: { 1: ['Lake Superior'], 2: ['Loch Ness'], 3: ['Great Salt Lake'], 4: ['Lake Ontario'], 5: ['Dead Sea'] } },
  'author-pennames': { gold: ['George Orwell', 'Lewis Carroll', 'Lee Child'], out: { 1: ['Stephen King'], 2: ['William Shakespeare'], 3: ['J.K. Rowling'], 4: ['J.R.R. Tolkien'], 5: ['Roald Dahl'] } },
  'tvdrama-ukcrime': { gold: ['Sherlock', 'Broadchurch', 'Happy Valley'], out: { 1: ['Breaking Bad'], 3: ['Grey\'s Anatomy'], 4: ['The Wire'], 5: ['Peaky Blinders'] } },
  'seat-plain': { gold: ['Deckchair', 'High chair', 'Bar stool'], out: { 1: ['Recliner'], 2: ['Sofa'], 3: ['Armchair'], 4: ['Rocking chair'], 5: ['Stool'] } },
  'disneyfilm-princess': { gold: ['Aladdin', 'The Little Mermaid', 'Mulan'], out: { 1: ['Frozen'], 2: ['Toy Story'], 3: ['Beauty and the Beast'], 4: ['The Lion King'], 5: ['Peter Pan'] } },
  'battle-long': { gold: ['Verdun', 'The Alamo', 'Dien Bien Phu'], out: { 1: ['Gettysburg'], 2: ['Hastings'], 3: ['Waterloo'], 4: ['Somme'], 5: ['Stalingrad'] } },
  'rpg-japanaction': { gold: ['Dark Souls', 'Kingdom Hearts', 'Ni no Kuni'], out: { 2: ['The Elder Scrolls V: Skyrim'], 3: ['Final Fantasy VII'], 4: ['Pokémon Red and Blue'], 5: ['Diablo'] } },
  'wrestler-families': { gold: ['Bret Hart', 'Eddie Guerrero', 'Yokozuna'], out: { 1: ['The Rock'], 2: ['Sting'], 3: ['Randy Savage'], 4: ['The Undertaker'], 5: ['Roman Reigns'] } },
  'f1driver-champs': { gold: ['Kimi Räikkönen', 'Lando Norris', 'Jenson Button'], out: { 1: ['Michael Schumacher'], 2: ['Max Verstappen'], 3: ['Lewis Hamilton'], 5: ['Charles Leclerc'] } },
  'band-70s': { gold: ['Queen', 'U2', 'AC/DC'], out: { 1: ['One Direction'], 2: ['Nirvana'], 3: ['The Beatles'], 4: ['Coldplay'], 5: ['ABBA'] } },
  'mexicanfood-drinks': { gold: ['Margarita', 'Tequila', 'Mezcal'], out: { 1: ['Tacos'], 2: ['Burrito'], 3: ['Churros'], 4: ['Guacamole'], 5: ['Mole'] } },
  'novel-narrators': { gold: ['Jane Eyre', 'Frankenstein', 'Black Beauty'], out: { 1: ['To Kill a Mockingbird'], 2: ['1984'], 3: ['Pride and Prejudice'], 4: ['Oliver Twist'], 5: ['Dracula'] } },
  'volcano-quiet': { gold: ['Mount Pinatubo', 'Taupo', 'Novarupta'], out: { 1: ['Mount Etna'], 2: ['Mount Fuji'], 3: ['Vesuvius'], 4: ['Yellowstone'], 5: ['Mount Rainier'] } },
  'cat-fluffy': { gold: ['Persian', 'Snow leopard', 'Maine Coon'], out: { 1: ['Cheetah'], 2: ['Lion'], 3: ['Tiger'], 4: ['Siamese'], 5: ['Cougar'] } },
  'museum-london': { gold: ['Madame Tussauds', 'Tate Modern', 'Victoria and Albert Museum'], out: { 1: ['Louvre'], 2: ['Metropolitan Museum of Art'], 3: ['Smithsonian'], 4: ['Natural History Museum'], 5: ['Science Museum'] } },
  'tennis-legends': { gold: ['Steffi Graf', 'Björn Borg', 'Margaret Court'], out: { 1: ['Novak Djokovic'], 2: ['Andy Murray'], 3: ['Serena Williams'], 4: ['Rafael Nadal'], 5: ['Roger Federer'] } },
  'platformer-odd2d': { gold: ['Hollow Knight', 'Cuphead', 'Ori and the Blind Forest'], out: { 1: ['Super Mario 64'], 2: ['Super Mario Bros.'], 3: ['Crash Bandicoot'], 4: ['Celeste'], 5: ['Rayman'] } },
  'countrysinger-talent': { gold: ['Morgan Wallen', 'Scotty McCreery', 'Gabby Barrett'], out: { 1: ['Dolly Parton'], 2: ['Shania Twain'], 3: ['Taylor Swift'], 4: ['Luke Combs'], 5: ['Miranda Lambert'] } },
  'rapper-women': { gold: ['Nicki Minaj', 'Cardi B', 'Queen Latifah'], out: { 1: ['Eminem'], 2: ['Travis Scott'], 3: ['Drake'], 4: ['The Notorious B.I.G.'], 5: ['Kanye West'] } },
  'kidsbook-chapter': { gold: ['Charlie and the Chocolate Factory', 'James and the Giant Peach', 'Charlotte\'s Web'], out: { 1: ['The Cat in the Hat'], 2: ['The Very Hungry Caterpillar'], 3: ['Matilda'], 4: ['The Tale of Peter Rabbit'], 5: ['Winnie-the-Pooh'] } },
  'capital-southern': { gold: ['Brasília', 'Canberra', 'Pretoria'], out: { 1: ['London'], 2: ['Madrid'], 3: ['Cairo'], 4: ['Washington DC'], 5: ['New Delhi'] } },
  'sportsfilm-oscar': { gold: ['Ford v Ferrari', 'F1', 'King Richard'], out: { 1: ['Space Jam'], 2: ['Rocky'], 3: ['Rush'], 4: ['Raging Bull'], 5: ['Million Dollar Baby'] } },
  'indiandish-pulses': { gold: ['Chana masala', 'Rajma', 'Shami kebab'], out: { 1: ['Naan'], 2: ['Chicken tikka masala'], 3: ['Samosa'], 4: ['Rogan josh'], 5: ['Dal'] } },
  'pokemon-loners': { gold: ['Mewtwo', 'Mew', 'Ditto'], out: { 1: ['Pikachu'], 2: ['Charmander'], 3: ['Eevee'], 5: ['Articuno'] } },
  'themepark-disneyusa': { gold: ['EPCOT', 'Disney\'s Hollywood Studios', 'Disney\'s Animal Kingdom'], out: { 1: ['Disneyland Paris'], 2: ['Disneyland'], 3: ['Universal Studios Hollywood'], 4: ['Magic Kingdom'], 5: ['SeaWorld'] } },
  'sea-freezing': { gold: ['Caspian Sea', 'Baltic Sea', 'Sea of Azov'], out: { 1: ['Pacific Ocean'], 2: ['Caribbean Sea'], 3: ['Mediterranean Sea'], 4: ['Black Sea'], 5: ['Aegean Sea'] } },
  'singer-canada': { gold: ['Justin Bieber', 'The Weeknd', 'Michael Bublé'], out: { 1: ['Taylor Swift'], 2: ['Michael Jackson'], 3: ['Ed Sheeran'], 4: ['Harry Styles'], 5: ['Usher'] } },
  'baseballer-mvps': { gold: ['Yogi Berra', 'Willie McCovey', 'Harmon Killebrew'], out: { 1: ['Babe Ruth'], 2: ['Derek Jeter'], 3: ['Shohei Ohtani'], 4: ['Nolan Ryan'], 5: ['Cy Young'] } },
  'soup-clear': { gold: ['Gazpacho', 'Vegetable soup', 'Borscht'], out: { 1: ['Tomato soup'], 2: ['Chicken soup'], 3: ['Ramen'], 4: ['Chicken noodle soup'], 5: ['Minestrone'] } },
  'filmanimal-classic': { gold: ['Mickey Mouse', 'Winnie the Pooh', 'Shere Khan'], out: { 1: ['Nemo'], 2: ['Simba'], 3: ['Baloo'], 4: ['Dumbo'], 5: ['Bambi'] } },
  'material-grey': { gold: ['Stone', 'Concrete', 'Granite'], out: { 1: ['Wood'], 2: ['Steel'], 3: ['Wool'], 4: ['Glass'], 5: ['Brick'] } },
  'filmtheme-heroes': { gold: ['E.T.', 'Superman', 'Batman'], out: { 1: ['Harry Potter'], 2: ['Rocky'], 3: ['James Bond'], 4: ['Star Wars'], 5: ['Jaws'] } },
  'basketball-forwards': { gold: ['Scottie Pippen', 'Paul Pierce', 'Blake Griffin'], out: { 1: ['Michael Jordan'], 2: ['Shaquille O\'Neal'], 5: ['Dennis Rodman'] } },
  'fish-freshwater': { gold: ['Trout', 'Catfish', 'Carp'], out: { 1: ['Clownfish'], 2: ['Tuna'], 3: ['Salmon'], 4: ['Goldfish'], 5: ['Piranha'] } },
  'sitcom-noemmy': { gold: ['Family Guy', 'South Park', 'Futurama'], out: { 1: ['The Office'], 2: ['Seinfeld'], 3: ['Brooklyn Nine-Nine'], 4: ['Friends'], 5: ['The Simpsons'] } },
  'hatchar-red': { gold: ['Paddington', 'Ash Ketchum', 'Waldo'], out: { 1: ['Indiana Jones'], 2: ['Mad Hatter'], 3: ['Mario'], 4: ['Willy Wonka'], 5: ['Link'] } },
  'indie-gentle': { gold: ['Untitled Goose Game', 'Flappy Bird', 'Goat Simulator'], out: { 1: ['Stardew Valley'], 2: ['Hollow Knight'], 3: ['Minecraft'], 4: ['Balatro'], 5: ['Limbo'] } },
  'dynasty-overthrown': { gold: ['Plantagenet', 'Safavid', 'Timurid'], out: { 1: ['Ming'], 3: ['Stuart'], 4: ['Tokugawa'], 5: ['Ptolemaic'] } },
}

describe.each(PUZZLES.filter((p) => PINS[p.id]).map((p) => [p.id, p] as const))('puzzle %s plays as designed', (id, puzzle) => {
  const pin = PINS[id]
  it('has the intended vein answers and decoys', async () => {
    const ctx = await loadPuzzle(puzzle)
    const id = (name: string) => ctx.pool.find((a) => a.name === name)?.id ?? `missing: ${name}`
    for (const g of pin.gold) expect(ctx.vein, g).toContain(id(g))
    for (const [k, names] of Object.entries(pin.out)) {
      for (const n of names) {
        expect(ctx.survivors[Number(k) - 1], `${n} reaches sieve ${k}`).toContain(id(n))
        expect(ctx.survivors[Number(k)], `${n} is caught at sieve ${k}`).not.toContain(id(n))
      }
    }
  })
})

describe('days', () => {
  it('are numbered by date from #1', () => {
    expect(DAYS.map((d) => d.number)).toEqual(DAYS.map((_, i) => i + 1))
    expect([...DAYS.map((d) => d.date)].sort()).toEqual(DAYS.map((d) => d.date))
  })

  it.each(DAYS.map((d) => [d.date, d] as const))('%s has five rounds from five different areas, never getting easier', (_, day) => {
    expect(day.rounds.map((r) => r.round)).toEqual([1, 2, 3, 4, 5].slice(0, ROUND_COUNT))
    for (const r of day.rounds) expect(Object.keys(AREAS)).toContain(r.area)
    expect(new Set(day.rounds.map((r) => r.area)).size).toBe(ROUND_COUNT)
    const level = (d?: string) => ['easy', 'medium', 'hard'].indexOf(d ?? 'medium')
    for (let i = 1; i < ROUND_COUNT; i++) expect(level(day.rounds[i - 1].difficulty)).toBeLessThanOrEqual(level(day.rounds[i].difficulty))
  })
})

describe('rounds', () => {
  it.each(PUZZLES.map((p) => [p.id, p] as const))('%s has rules short enough to read in a glance', (_, p) => {
    for (const f of p.filters) expect(f.rule.length, f.rule).toBeLessThanOrEqual(30)
  })

  it.each(PUZZLES.map((p) => [p.date, p] as const))('%s is valid', async (_, puzzle) => {
    const ctx = await loadPuzzle(puzzle)
    expect(validatePuzzle(puzzle, ctx.pool)).toEqual([])
    expect(ctx.vein.length).toBeGreaterThanOrEqual(3)
  })

  it("picks today's day by New York's date, and never a future one", () => {
    const first = DAYS[0]
    const [y, m, d] = first.date.split('-').map(Number)
    const day = Date.UTC(y, m - 1, d, 17) // noon in New York
    expect(panDate(day)).toBe(first.date)
    expect(todaysDay(day).id).toBe(first.id)
    expect(playableDays(day).map((p) => p.id)).toEqual([first.id])
    expect(playableDays(day + 365 * 86400000).length).toBe(DAYS.length)
  })
})

describe('pan day (midnight in New York, for everyone)', () => {
  const utc = (s: string) => Date.parse(s)
  it('uses the New York date, whatever the player’s time zone', () => {
    expect(panDate(utc('2026-11-30T04:59:59Z'))).toBe('2026-11-29') // 23:59:59 in New York
    expect(panDate(utc('2026-11-30T05:00:00Z'))).toBe('2026-11-30') // midnight in New York
    expect(panDate(utc('2026-07-01T03:59:59Z'))).toBe('2026-06-30') // summer: UTC−4
  })

  it('counts down to the next New York midnight, across daylight saving', () => {
    expect(nextPanAt(utc('2026-11-29T22:40:00Z'))).toBe(utc('2026-11-30T05:00:00Z'))
    expect(nextPanAt(utc('2026-07-01T12:00:00Z'))).toBe(utc('2026-07-02T04:00:00Z'))
    expect(nextPanAt(utc('2026-03-08T12:00:00Z'))).toBe(utc('2026-03-09T04:00:00Z')) // clocks went forward that night
    expect(nextPanAt(utc('2026-11-01T02:00:00Z'))).toBe(utc('2026-11-01T04:00:00Z')) // the day the clocks go back
  })
})

describe('every puzzle has a vein', () => {
  it.each(PUZZLES.map((p) => [p.id, p] as const))('%s', (_, p) => {
    expect(p.vein?.trim().length).toBeGreaterThan(5)
  })
})

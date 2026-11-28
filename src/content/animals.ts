import { makeAnswer, type Answer } from '../engine'

// Answer pool for "Name an animal".
//
// Tag conventions:
// - legs:    limbs used to stand and walk. Wings, arms and flippers don't count, so primates
//            are two-legged (two arms, two legs) and seals have none.
// - regions: native wild range. Domestic and feral populations don't count. 'ocean' = marine.
//            North America includes Central America; Madagascar counts as Africa.
// - diet:    the usual classification. 'herbivore' means it essentially eats no animals
//            (insects count as meat). Rare or incidental exceptions are marked // verify.
// - massKg:  typical adult mass, not the record.
// - letters: derived from the name by the engine.
//
// Borderline tags carry a `// verify` comment.

export type Region = 'africa' | 'asia' | 'europe' | 'north-america' | 'south-america' | 'oceania' | 'antarctica' | 'ocean'
export type Diet = 'herbivore' | 'carnivore' | 'omnivore'

interface AnimalSpec {
  id: string
  name: string
  aliases?: string[]
  legs: number
  regions: Region[]
  diet: Diet
  massKg: number
}

const EVERY_CONTINENT: Region[] = ['africa', 'asia', 'europe', 'north-america', 'south-america', 'oceania']

const ANIMALS: AnimalSpec[] = [
  // verify: diet. Aardvarks eat ants and termites; insect-eaters count as meat-eaters.
  { id: 'aardvark', name: 'Aardvark', legs: 4, regions: ['africa'], diet: 'carnivore', massKg: 60 },
  { id: 'alligator', name: 'Alligator', aliases: ['gator'], legs: 4, regions: ['north-america', 'asia'], diet: 'carnivore', massKg: 360 },
  // verify: massKg. "Antelope" spans the 5 kg dik-dik to the 900 kg eland; tagged at a typical impala-sized antelope.
  { id: 'antelope', name: 'Antelope', legs: 4, regions: ['africa', 'asia'], diet: 'herbivore', massKg: 70 },
  { id: 'armadillo', name: 'Armadillo', legs: 4, regions: ['north-america', 'south-america'], diet: 'omnivore', massKg: 5 },
  // verify: regions. Africa counts through the honey badger (ratel).
  { id: 'badger', name: 'Badger', aliases: ['honey badger'], legs: 4, regions: ['europe', 'asia', 'north-america', 'africa'], diet: 'omnivore', massKg: 12 },
  // verify: legs (two legs plus wings) and diet (most bats eat insects, fruit bats eat fruit).
  { id: 'bat', name: 'Bat', legs: 2, regions: EVERY_CONTINENT, diet: 'omnivore', massKg: 0.02 },
  // No wild bears in Africa since the Atlas bear died out. verify: massKg is a generic midpoint (sun bear 50 kg to polar bear 700 kg).
  { id: 'bear', name: 'Bear', legs: 4, regions: ['north-america', 'south-america', 'europe', 'asia'], diet: 'omnivore', massKg: 300 },
  { id: 'beaver', name: 'Beaver', legs: 4, regions: ['north-america', 'europe', 'asia'], diet: 'herbivore', massKg: 25 },
  { id: 'bison', name: 'Bison', legs: 4, regions: ['north-america', 'europe'], diet: 'herbivore', massKg: 700 },
  // verify: regions. The only wild camel is the Bactrian of China and Mongolia; Africa's dromedaries are domestic.
  { id: 'camel', name: 'Camel', legs: 4, regions: ['asia'], diet: 'herbivore', massKg: 500 },
  // verify: regions. Domestic; wildcats are a separate species.
  { id: 'cat', name: 'Cat', aliases: ['kitten'], legs: 4, regions: [], diet: 'carnivore', massKg: 4.5 },
  { id: 'cheetah', name: 'Cheetah', legs: 4, regions: ['africa', 'asia'], diet: 'carnivore', massKg: 50 },
  // verify: legs (primates counted as two legs and two arms).
  { id: 'chimpanzee', name: 'Chimpanzee', aliases: ['chimp'], legs: 2, regions: ['africa'], diet: 'omnivore', massKg: 50 },
  { id: 'cobra', name: 'Cobra', legs: 0, regions: ['africa', 'asia'], diet: 'carnivore', massKg: 3 },
  // verify: massKg. Big Nile and saltwater males pass 500 kg; tagged at a typical adult.
  { id: 'crocodile', name: 'Crocodile', aliases: ['croc'], legs: 4, regions: ['africa', 'asia', 'oceania', 'north-america', 'south-america'], diet: 'carnivore', massKg: 450 },
  // verify: regions. Africa counts only through the Barbary red deer of Algeria and Tunisia.
  { id: 'deer', name: 'Deer', legs: 4, regions: ['north-america', 'south-america', 'europe', 'asia', 'africa'], diet: 'herbivore', massKg: 100 },
  // verify: regions. Domestic; the African wild dog is a separate species.
  { id: 'dog', name: 'Dog', aliases: ['puppy'], legs: 4, regions: [], diet: 'omnivore', massKg: 25 },
  { id: 'dolphin', name: 'Dolphin', legs: 0, regions: ['ocean'], diet: 'carnivore', massKg: 150 },
  { id: 'eagle', name: 'Eagle', legs: 2, regions: EVERY_CONTINENT, diet: 'carnivore', massKg: 5 },
  { id: 'elephant', name: 'Elephant', legs: 4, regions: ['africa', 'asia'], diet: 'herbivore', massKg: 4000 },
  // verify: diet. Flamingos filter algae and brine shrimp.
  { id: 'flamingo', name: 'Flamingo', legs: 2, regions: ['africa', 'asia', 'europe', 'north-america', 'south-america'], diet: 'omnivore', massKg: 3 },
  { id: 'fox', name: 'Fox', legs: 4, regions: ['africa', 'asia', 'europe', 'north-america', 'south-america'], diet: 'omnivore', massKg: 6 },
  { id: 'gazelle', name: 'Gazelle', legs: 4, regions: ['africa', 'asia'], diet: 'herbivore', massKg: 30 },
  { id: 'gecko', name: 'Gecko', legs: 4, regions: EVERY_CONTINENT, diet: 'carnivore', massKg: 0.05 },
  { id: 'giraffe', name: 'Giraffe', legs: 4, regions: ['africa'], diet: 'herbivore', massKg: 1000 },
  // verify: regions. Wild goats range from Turkey to Pakistan; Africa's ibexes are not counted as goats.
  { id: 'goat', name: 'Goat', legs: 4, regions: ['asia', 'europe'], diet: 'herbivore', massKg: 50 },
  // verify: legs (primate) and diet (mostly plants; some gorillas eat ants and termites).
  { id: 'gorilla', name: 'Gorilla', legs: 2, regions: ['africa'], diet: 'herbivore', massKg: 160 },
  // verify: diet. Mostly insects, some fruit.
  { id: 'hedgehog', name: 'Hedgehog', legs: 4, regions: ['africa', 'asia', 'europe'], diet: 'omnivore', massKg: 0.7 },
  // verify: diet. Hippos graze, but have been seen scavenging meat.
  { id: 'hippopotamus', name: 'Hippopotamus', aliases: ['hippo'], legs: 4, regions: ['africa'], diet: 'herbivore', massKg: 1500 },
  // verify: regions. The only truly wild horse is Przewalski's horse; mustangs are feral.
  { id: 'horse', name: 'Horse', aliases: ['pony'], legs: 4, regions: ['asia'], diet: 'herbivore', massKg: 500 },
  { id: 'hyena', name: 'Hyena', aliases: ['hyaena'], legs: 4, regions: ['africa', 'asia'], diet: 'carnivore', massKg: 60 },
  { id: 'iguana', name: 'Iguana', legs: 4, regions: ['north-america', 'south-america'], diet: 'herbivore', massKg: 4 },
  { id: 'jackal', name: 'Jackal', legs: 4, regions: ['africa', 'asia', 'europe'], diet: 'omnivore', massKg: 10 },
  { id: 'jaguar', name: 'Jaguar', legs: 4, regions: ['north-america', 'south-america'], diet: 'carnivore', massKg: 90 },
  // verify: legs. Kangaroos hop on two hind legs; the forelimbs count as arms.
  { id: 'kangaroo', name: 'Kangaroo', aliases: ['roo'], legs: 2, regions: ['oceania'], diet: 'herbivore', massKg: 55 },
  { id: 'koala', name: 'Koala', legs: 4, regions: ['oceania'], diet: 'herbivore', massKg: 10 },
  // verify: legs (primate), regions (Madagascar counted as Africa), diet (ring-tailed lemurs eat some insects).
  { id: 'lemur', name: 'Lemur', legs: 2, regions: ['africa'], diet: 'omnivore', massKg: 2.5 },
  { id: 'leopard', name: 'Leopard', legs: 4, regions: ['africa', 'asia'], diet: 'carnivore', massKg: 60 },
  { id: 'lion', name: 'Lion', legs: 4, regions: ['africa', 'asia'], diet: 'carnivore', massKg: 190 },
  { id: 'meerkat', name: 'Meerkat', legs: 4, regions: ['africa'], diet: 'omnivore', massKg: 0.7 },
  // verify: legs (primate).
  { id: 'monkey', name: 'Monkey', legs: 2, regions: ['africa', 'asia', 'north-america', 'south-america'], diet: 'omnivore', massKg: 8 },
  { id: 'moose', name: 'Moose', legs: 4, regions: ['north-america', 'europe', 'asia'], diet: 'herbivore', massKg: 500 },
  { id: 'okapi', name: 'Okapi', legs: 4, regions: ['africa'], diet: 'herbivore', massKg: 250 },
  // verify: legs (primate) and diet (mostly fruit; also insects and eggs).
  { id: 'orangutan', name: 'Orangutan', aliases: ['orang-utan'], legs: 2, regions: ['asia'], diet: 'omnivore', massKg: 75 },
  { id: 'ostrich', name: 'Ostrich', legs: 2, regions: ['africa'], diet: 'omnivore', massKg: 105 },
  { id: 'otter', name: 'Otter', legs: 4, regions: ['africa', 'asia', 'europe', 'north-america', 'south-america'], diet: 'carnivore', massKg: 10 },
  { id: 'owl', name: 'Owl', legs: 2, regions: EVERY_CONTINENT, diet: 'carnivore', massKg: 1 },
  // verify: diet. Giant pandas eat almost only bamboo but occasionally take small animals.
  { id: 'panda', name: 'Panda', aliases: ['giant panda'], legs: 4, regions: ['asia'], diet: 'herbivore', massKg: 100 },
  // verify: diet. Pangolins eat ants and termites; insect-eaters count as meat-eaters.
  { id: 'pangolin', name: 'Pangolin', legs: 4, regions: ['africa', 'asia'], diet: 'carnivore', massKg: 12 },
  // Africa counts through the African penguin of the Cape coast.
  { id: 'penguin', name: 'Penguin', legs: 2, regions: ['antarctica', 'oceania', 'south-america', 'africa'], diet: 'carnivore', massKg: 5 },
  // verify: regions. Africa counts through the riverine rabbit and North Africa's wild European rabbits.
  { id: 'rabbit', name: 'Rabbit', aliases: ['bunny'], legs: 4, regions: ['africa', 'europe', 'asia', 'north-america', 'south-america'], diet: 'herbivore', massKg: 2 },
  { id: 'raccoon', name: 'Raccoon', legs: 4, regions: ['north-america'], diet: 'omnivore', massKg: 7 },
  { id: 'rhinoceros', name: 'Rhinoceros', aliases: ['rhino'], legs: 4, regions: ['africa', 'asia'], diet: 'herbivore', massKg: 1500 },
  // verify: legs (flippers, not legs). Africa counts through the Cape fur seal.
  { id: 'seal', name: 'Seal', legs: 0, regions: ['ocean', 'africa', 'antarctica', 'europe', 'north-america', 'south-america', 'oceania', 'asia'], diet: 'carnivore', massKg: 100 },
  { id: 'sloth', name: 'Sloth', legs: 4, regions: ['north-america', 'south-america'], diet: 'herbivore', massKg: 5 },
  { id: 'tiger', name: 'Tiger', legs: 4, regions: ['asia'], diet: 'carnivore', massKg: 200 },
  // verify: diet (some tortoises eat carrion) and massKg (giant tortoises pass 250 kg; tagged at a typical tortoise).
  { id: 'tortoise', name: 'Tortoise', legs: 4, regions: ['africa', 'asia', 'europe', 'north-america', 'south-america'], diet: 'herbivore', massKg: 40 },
  // verify: legs (flippers, not legs).
  { id: 'walrus', name: 'Walrus', legs: 0, regions: ['ocean'], diet: 'carnivore', massKg: 1000 },
  // verify: diet. Mostly grass and roots, sometimes carrion.
  { id: 'warthog', name: 'Warthog', legs: 4, regions: ['africa'], diet: 'omnivore', massKg: 75 },
  { id: 'wildebeest', name: 'Wildebeest', aliases: ['gnu'], legs: 4, regions: ['africa'], diet: 'herbivore', massKg: 200 },
  // verify: regions. Africa counts through the Ethiopian wolf and the African golden wolf.
  { id: 'wolf', name: 'Wolf', legs: 4, regions: ['north-america', 'europe', 'asia', 'africa'], diet: 'carnivore', massKg: 40 },
  { id: 'wombat', name: 'Wombat', legs: 4, regions: ['oceania'], diet: 'herbivore', massKg: 30 },
  // verify: massKg. Wild bulls reach 1,000 kg; domestic yaks are much lighter.
  { id: 'yak', name: 'Yak', legs: 4, regions: ['asia'], diet: 'herbivore', massKg: 500 },
  { id: 'zebra', name: 'Zebra', legs: 4, regions: ['africa'], diet: 'herbivore', massKg: 350 },
]

export const ANIMAL_POOL: readonly Answer[] = ANIMALS.map(({ id, name, aliases, ...tags }) => makeAnswer({ id, name, aliases, tags }))

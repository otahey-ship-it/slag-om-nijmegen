// Spelbalans: alles wat met kosten, HP en schade te maken heeft staat hier.
// speed = tiles per seconde, range/sight = tiles, time = seconden.

export const START = { gold: 2000, wood: 1000 };

export const UNITS = {
  // Ridders
  peasant: { name: 'Boer', hp: 30, armor: 0, dmg: 3, range: 1, sight: 4, speed: 2.2, cd: 1.2, cost: { gold: 400, wood: 0 }, time: 10, food: 1, worker: true, sprite: 'peasant', voice: 'human', ability: 'kruitvat' },
  footman: { name: 'Voetsoldaat', hp: 60, armor: 2, dmg: 8, range: 1, sight: 4, speed: 2.2, cd: 1.0, cost: { gold: 600, wood: 0 }, time: 12, food: 1, sprite: 'footman', voice: 'human' },
  archer:  { name: 'Boogschutter', hp: 40, armor: 0, dmg: 6, range: 4.5, sight: 6, speed: 2.2, cd: 1.4, cost: { gold: 500, wood: 50 }, time: 12, food: 1, ranged: 'arrow', req: 'lumbermill', sprite: 'archer', voice: 'human' },
  crossbow: { name: 'Kruisboogschutter', hp: 45, armor: 1, dmg: 11, range: 5.5, sight: 7, speed: 2.0, cd: 2.2, cost: { gold: 600, wood: 100 }, time: 14, food: 1, ranged: 'arrow', pierce: 3, req: 'lumbermill', sprite: 'crossbow', voice: 'human' },
  halberd:  { name: 'Hellebaardier', hp: 80, armor: 3, dmg: 10, range: 1, sight: 4, speed: 2.0, cd: 1.2, cost: { gold: 650, wood: 50 }, time: 14, food: 1, vsBig: 1.8, sprite: 'halberd', voice: 'human' },
  knight:  { name: 'Ridder te paard', hp: 100, armor: 4, dmg: 10, range: 1, sight: 5, speed: 3.2, cd: 1.1, cost: { gold: 800, wood: 100 }, time: 16, food: 1, req: 'lumbermill', sprite: 'knight', voice: 'human' },
  hero:    { name: 'Heer Bommel', hp: 240, armor: 5, dmg: 14, range: 1, sight: 6, speed: 3.0, cd: 1.0, food: 0, sprite: 'hero', hero: true, voice: 'hero', ability: 'beukslag' },
  // Vrienden van heer Bommel (helden)
  knekkenbreut: { name: 'Heer Knekkenbreut', hp: 280, armor: 4, dmg: 16, range: 1, sight: 6, speed: 2.8, cd: 1.1, food: 0, sprite: 'knekkenbreut', hero: true, voice: 'knekkenbreut', ability: 'schoenen' },
  arend:        { name: 'De Arend', hp: 160, armor: 2, dmg: 11, range: 4, sight: 9, speed: 3.2, cd: 1.0, food: 0, ranged: 'knife', sprite: 'arend', hero: true, voice: 'arend', ability: 'verkenning' },
  koen:         { name: 'Koen uit Aalten', hp: 250, armor: 5, dmg: 13, range: 1, sight: 6, speed: 3.4, cd: 1.0, food: 0, sprite: 'koen', hero: true, voice: 'koen', ability: 'volgmij' },
  professor:    { name: 'The Wizard of Oss', hp: 150, armor: 1, dmg: 12, range: 5, sight: 7, speed: 2.6, cd: 1.6, food: 0, ranged: 'magic', sprite: 'professor', hero: true, voice: 'professor', ability: 'vuurbal' },
  wilbo:        { name: 'Wilbo', hp: 300, armor: 3, dmg: 12, range: 1, sight: 6, speed: 2.8, cd: 1.0, food: 0, sprite: 'wilbo', hero: true, voice: 'wilbo', ability: 'kamelen' },
  priest:       { name: 'Priester', hp: 45, armor: 0, dmg: 5, range: 4, sight: 6, speed: 2.2, cd: 1.6, cost: { gold: 500, wood: 100 }, time: 14, food: 1, ranged: 'holy', heal: { amount: 8, cd: 1.5, range: 4 }, sprite: 'priest', voice: 'priest', ability: 'heilig' },
  anselm:       { name: 'Broeder Anselm', hp: 180, armor: 2, dmg: 5, range: 4, sight: 6, speed: 1.7, cd: 1.6, food: 0, ranged: 'holy', heal: { amount: 10, cd: 1.4, range: 4 }, sprite: 'anselm', voice: 'priest', ability: 'heilig', vip: true },
  catapult:     { name: 'Blijde', hp: 110, armor: 0, dmg: 45, range: 7, sight: 6, speed: 1.4, cd: 4.5, cost: { gold: 900, wood: 300 }, time: 22, food: 1, ranged: 'boulder', siege: 2.5, splash: 1.1, minRange: 2, req: 'lumbermill', sprite: 'catapult', voice: 'catapult' },
  kees:         { name: 'Kees', hp: 40, armor: 0, dmg: 0, range: 1, sight: 9, speed: 3.8, cd: 1, food: 0, passive: true, stealth: true, sprite: 'kees', voice: 'kees' },
  schoenen:     { name: 'Verloren schoenen', hp: 1, armor: 99, dmg: 0, range: 1, sight: 0, speed: 0, cd: 1, food: 0, passive: true, scale: 1.4, sprite: 'schoenen', voice: 'karavaan' },
  karavaan:     { name: 'Lastkameel', hp: 170, armor: 2, dmg: 0, range: 1, sight: 4, speed: 1.4, cd: 1, food: 0, passive: true, big: true, sprite: 'karavaan', voice: 'karavaan' },
  camel:        { name: 'Kamelenruiter', hp: 90, armor: 2, dmg: 10, range: 1, sight: 5, speed: 3.4, cd: 1.1, food: 0, sprite: 'camel', voice: 'camel' },
  // Orks
  peon:    { name: 'Peon', hp: 30, armor: 0, dmg: 3, range: 1, sight: 4, speed: 2.2, cd: 1.2, cost: { gold: 400, wood: 0 }, time: 10, food: 1, worker: true, sprite: 'peon', voice: 'orc' },
  grunt:   { name: 'Grunt', hp: 65, armor: 2, dmg: 8, range: 1, sight: 4, speed: 2.2, cd: 1.0, cost: { gold: 600, wood: 0 }, time: 12, food: 1, sprite: 'grunt', voice: 'orc' },
  spear:   { name: 'Speerwerper', hp: 40, armor: 0, dmg: 6, range: 4, sight: 6, speed: 2.2, cd: 1.5, cost: { gold: 500, wood: 50 }, time: 12, food: 1, ranged: 'spear', sprite: 'spear', voice: 'orc' },
  wolf:    { name: 'Wolfrijder', hp: 95, armor: 3, dmg: 10, range: 1, sight: 5, speed: 3.4, cd: 1.1, cost: { gold: 800, wood: 100 }, time: 16, food: 1, big: true, sprite: 'wolf', voice: 'orc' },
  berserker: { name: 'Berserker', hp: 55, armor: 0, dmg: 12, range: 1, sight: 5, speed: 2.8, cd: 0.8, cost: { gold: 650, wood: 0 }, time: 13, food: 1, sprite: 'berserker', voice: 'orc' },
  troll:   { name: 'Bergtrol', hp: 220, armor: 3, dmg: 18, range: 1, sight: 5, speed: 1.6, cd: 1.8, cost: { gold: 1000, wood: 100 }, time: 20, food: 2, siege: 1.5, big: true, scale: 1.35, sprite: 'troll', voice: 'orc' },
  ram:     { name: 'Stormram', hp: 200, armor: 5, dmg: 40, range: 1, sight: 4, speed: 1.3, cd: 3.0, cost: { gold: 900, wood: 300 }, time: 22, food: 1, siege: 2.5, onlyBuildings: true, big: true, sprite: 'ram', voice: 'orc' },
  // Eindbazen
  grutsnor: { name: 'Grutsnor de Brandstichter', hp: 260, armor: 3, dmg: 14, range: 1, sight: 6, speed: 2.4, cd: 1.0, food: 0, big: true, scale: 1.3, boss: ['fire', 'warcry'], sprite: 'grutsnor', voice: 'orc' },
  krakgrom: { name: 'Krakgrom de Bergbaas', hp: 420, armor: 4, dmg: 17, range: 1, sight: 6, speed: 1.8, cd: 1.6, food: 0, big: true, scale: 1.55, siege: 1.5, boss: ['stomp'], sprite: 'krakgrom', voice: 'orc' },
  zwartveer: { name: 'Zwartveer de Geestenroeper', hp: 300, armor: 1, dmg: 12, range: 6, sight: 7, speed: 2.0, cd: 1.8, food: 0, ranged: 'bolt', big: true, scale: 1.3, summon: { kind: 'spiritwolf', count: 2, cd: 24, life: 25 }, boss: ['chain', 'heal'], sprite: 'zwartveer', voice: 'orc' },
  huilbek: { name: 'Huilbek de Wolvenkoning', hp: 380, armor: 3, dmg: 14, range: 1, sight: 7, speed: 3.6, cd: 1.0, food: 0, big: true, scale: 1.35, boss: ['howl', 'stomp'], sprite: 'huilbek', voice: 'orc' },
  ijzerbuik: { name: 'Brugwachter IJzerbuik', hp: 520, armor: 7, dmg: 17, range: 1, sight: 6, speed: 1.8, cd: 1.5, food: 0, big: true, scale: 1.5, boss: ['stomp', 'call'], call: { at: 0.5, kinds: ['grunt', 'grunt', 'berserker', 'spear'] }, sprite: 'ijzerbuik', voice: 'orc' },
  shaman:  { name: 'Shamaan', hp: 90, armor: 1, dmg: 11, range: 5, sight: 7, speed: 2.0, cd: 2.0, food: 1, ranged: 'bolt', summon: { kind: 'spiritwolf', count: 2, cd: 26, life: 30 }, sprite: 'shaman', voice: 'orc' },
  spiritwolf: { name: 'Geestwolf', hp: 55, armor: 1, dmg: 7, range: 1, sight: 6, speed: 3.4, cd: 1.0, food: 0, summoned: true, big: true, sprite: 'spiritwolf', voice: 'orc' },
  grauwoog: { name: 'Grauwoog de Speurder', hp: 300, armor: 2, dmg: 14, range: 1, sight: 8, speed: 3.0, cd: 0.9, food: 0, big: true, scale: 1.25, boss: ['howl'], sprite: 'grauwoog', voice: 'orc' },
  plannen:      { name: 'Krijgsplannen van Gorbak', hp: 1, armor: 99, dmg: 0, range: 1, sight: 0, speed: 0, cd: 1, food: 0, passive: true, scale: 1.3, sprite: 'plannen', voice: 'karavaan' },
  kruitstapel:  { name: 'Kruitmagazijn', hp: 1, armor: 99, dmg: 0, range: 1, sight: 0, speed: 0, cd: 1, food: 0, passive: true, scale: 1.5, sprite: 'kruitstapel', voice: 'karavaan' },
  orccatapult: { name: 'Ork-blijde', hp: 170, armor: 1, dmg: 26, range: 7, sight: 7, speed: 0, cd: 5, food: 0, ranged: 'boulder', siege: 2, splash: 1.1, minRange: 2, big: true, sprite: 'orccatapult', voice: 'orc' },
  bonkbaard: { name: 'Bonkbaard de Blijdemeester', hp: 420, armor: 4, dmg: 16, range: 5, sight: 7, speed: 1.9, cd: 2.2, food: 0, ranged: 'boulder', splash: 1, big: true, scale: 1.4, boss: ['warcry', 'call'], call: { at: 0.5, kinds: ['grunt', 'berserker', 'grunt'] }, sprite: 'bonkbaard', voice: 'orc' },
  steenhart: { name: 'Steenhart de Golem', hp: 650, armor: 8, dmg: 22, range: 1, sight: 7, speed: 1.5, cd: 1.8, food: 0, big: true, scale: 1.6, boss: ['stomp', 'call'], call: { at: 0.5, kinds: ['spiritwolf', 'spiritwolf', 'spiritwolf'] }, sprite: 'steenhart', voice: 'orc' },
  vuurschaal: { name: 'Vuurschaal', hp: 1, armor: 99, dmg: 0, range: 1, sight: 0, speed: 0, cd: 1, food: 0, passive: true, scale: 2, sprite: 'vuurschaal', voice: 'karavaan' },
  sluipvoet: { name: 'Sluipvoet de Schoenendief', hp: 360, armor: 2, dmg: 13, range: 1, sight: 7, speed: 3.5, cd: 0.8, food: 0, big: true, scale: 1.15, boss: ['warcry'], sprite: 'sluipvoet', voice: 'orc' },
  grijpgraag: { name: 'Grijpgraag de Struikrover', hp: 440, armor: 3, dmg: 15, range: 1, sight: 7, speed: 2.9, cd: 0.9, food: 0, big: true, scale: 1.35, boss: ['warcry', 'call'], call: { at: 0.5, kinds: ['wolf', 'berserker', 'wolf'] }, sprite: 'grijpgraag', voice: 'orc' },
  gorbak:  { name: 'Gorbak Schedelbreker', hp: 600, armor: 6, dmg: 18, range: 1, sight: 6, speed: 2.4, cd: 1.2, food: 0, big: true, scale: 1.35, boss: ['stomp', 'warcry', 'call'], call: { at: 0.25, kinds: ['grunt', 'grunt', 'berserker'] }, sprite: 'gorbak', hero: true, voice: 'orc' },
};

export const BUILDINGS = {
  // Ridders
  townhall:   { name: 'Raadhuis', size: 4, hp: 1200, armor: 5, cost: { gold: 1200, wood: 800 }, time: 60, food: 4, trains: ['peasant'], dropoff: ['gold', 'wood'], sight: 6 },
  farm:       { name: 'Boerderij', size: 2, hp: 400, armor: 2, cost: { gold: 500, wood: 250 }, time: 20, food: 4, sight: 3 },
  barracks:   { name: 'Kazerne', size: 3, hp: 800, armor: 3, cost: { gold: 700, wood: 450 }, time: 30, trains: ['footman', 'archer', 'crossbow', 'halberd', 'knight', 'catapult'], sight: 4 },
  church:     { name: 'Kerk van Zyfflich', size: 3, hp: 1000, armor: 5, cost: { gold: 0, wood: 0 }, time: 1, trains: ['priest'], sight: 5 },
  dock:       { name: 'Veersteiger', size: 2, hp: 1, armor: 99, cost: { gold: 0, wood: 0 }, time: 1, sight: 0, neutral: true },
  lumbermill: { name: 'Houtzagerij', size: 3, hp: 600, armor: 2, cost: { gold: 600, wood: 450 }, time: 25, dropoff: ['wood'], sight: 4 },
  blacksmith: { name: 'Smederij', size: 3, hp: 700, armor: 4, cost: { gold: 700, wood: 400 }, time: 35, req: 'barracks', research: ['melee', 'armor', 'ranged'], sight: 4 },
  tower:      { name: 'Wachttoren', size: 2, hp: 500, armor: 5, cost: { gold: 550, wood: 200 }, time: 25, req: 'barracks', attack: { dmg: 7, range: 6, cd: 1.6, ranged: 'arrow' }, sight: 7 },
  // Orks
  greathall:   { name: 'Burcht op het Valkhof', size: 4, cost: { gold: 1200, wood: 800 }, time: 60, hp: 2200, armor: 6, trains: ['peon'], dropoff: ['gold', 'wood'], food: 6, sight: 6 },
  pigfarm:     { name: 'Varkenskot', size: 2, cost: { gold: 500, wood: 250 }, time: 20, hp: 400, armor: 2, food: 4, sight: 3 },
  orcbarracks: { name: 'Ork-kazerne', size: 3, cost: { gold: 700, wood: 450 }, time: 30, hp: 800, armor: 3, trains: ['grunt', 'spear', 'wolf', 'berserker', 'troll', 'ram'], sight: 4 },
  orctower:    { name: 'Ork-uitkijk', size: 2, cost: { gold: 550, wood: 200 }, time: 25, hp: 500, armor: 5, attack: { dmg: 7, range: 6, cd: 1.6, ranged: 'spear' }, sight: 7 },
  // Neutraal
  goldmine:    { name: 'Goudmijn', size: 3, cost: { gold: 0, wood: 0 }, time: 1, hp: 1, armor: 99, sight: 0, neutral: true },
};

// Helden: wie je kiest aan het begin. De anderen komen tijdens het spel te hulp.
export const HEROES = [
  { id: 'bommel', unit: 'hero', name: 'Heer Bommel de Beuker', from: 'Wyler', bonus: '+500 goud bij de start', portrait: 'bommel' },
  { id: 'knekkenbreut', unit: 'knekkenbreut', name: 'Heer Knekkenbreut', from: 'de Ooijpolder', bonus: 'Boeren hakken 30% sneller hout', portrait: 'knekkenbreut' },
  { id: 'arend', unit: 'arend', name: 'De Arend', from: 'Nijmegen', bonus: 'Begint met de stad deels verkend', portrait: 'arend' },
  { id: 'koen', unit: 'koen', name: 'Koen uit Aalten', from: 'Aalten', bonus: 'Ridders te paard 25% goedkoper', portrait: 'ridder' },
  { id: 'professor', unit: 'professor', name: 'The Wizard of Oss', from: 'Beuningen', bonus: 'Wachttorens doen 50% meer schade', portrait: 'professor' },
  { id: 'wilbo', unit: 'wilbo', name: 'Wilbo', from: 'Dubai', bonus: 'Elke seconde 1 goud uit het buitenland', portrait: 'wilbo' },
];

// Vaardigheden (knop Q). cd = afkoeltijd in seconden.
export const ABILITIES = {
  beukslag:   { name: 'Beukslag', cd: 18, dmg: 30, radius: 2.2, text: 'Raakt alle vijanden om hem heen.' },
  schoenen:   { name: 'Gevechtsschoenen', cd: 25, dur: 10, speed: 1.7, dmgMul: 1.5, text: 'Tijdelijk veel sneller en sterker.' },
  rookbom:    { name: 'Rookbom', cd: 30, dur: 5, radius: 3, text: 'Een wolk rook: de orks raken je kwijt en zien een paar seconden niets.' },
  verkenning: { name: 'Verkenning', cd: 60, dur: 15, text: 'Onthult de stad Nijmegen.' },
  volgmij:    { name: 'Volg mij!', cd: 30, dur: 10, radius: 6, speed: 1.3, dmgMul: 1.3, text: 'Eigen troepen om Koen heen worden sneller en sterker.' },
  vuurbal:    { name: 'Vuurbal', cd: 15, dmg: 40, radius: 1.8, range: 8, target: true, text: 'Een vuurbal op een plek naar keuze.' },
  heilig:     { name: 'Heilig licht', cd: 20, radius: 4, heal: 40, dmg: 30, text: 'Geneest eigen troepen; doet geesten en shamanen extra pijn.' },
  kruitvat:   { name: 'Kruitvat', cd: 6, target: true, range: 2, dmg: 140, radius: 2, fuse: 5, cost: { gold: 150, wood: 0 }, text: 'Zet een kruitvat neer dat na 5 s ontploft. Kost 150 goud.' },
  kamelen:    { name: 'Kamelenruiters', cd: 90, count: 3, text: 'Drie kamelenruiters uit Dubai komen te hulp.' },
};

export const HERO_BONUS = { bommelGold: 500, woodTime: 0.7, knightDiscount: 0.75, towerDmg: 1.5, wilboGold: 1 };

// Na hoeveel seconden de eerste vriend komt helpen en daarna steeds weer een
export const FRIENDS = { first: 75, every: 90 };

// Missie 1: Wyler in nood (tijden in seconden vanaf de start)
export const MISSION1 = {
  start: { gold: 1800, wood: 900 },
  spawn: [47, 47],
  waves: [
    { at: 150, units: ['grunt', 'grunt'] },
    { at: 300, units: ['grunt', 'berserker', 'grunt'] },
    { at: 450, units: ['grunt', 'grunt', 'berserker', 'grunt', 'grutsnor'], burn: 8, friend: 25 },
  ],
};

// Moeilijkheidsgraden
export const DIFFICULTY = {
  easy:   { name: 'Schildknaap', text: 'Orks zwakker, kleinere golven, extra goud', orcHp: 0.75, orcDmg: 0.75, waveMul: 0.7, gold: 800, income: 0.75, bossExtra: false, rank: 1 },
  normal: { name: 'Ridder', text: 'Zoals het spel bedoeld is', orcHp: 1, orcDmg: 1, waveMul: 1, gold: 0, income: 1, bossExtra: false, rank: 2 },
  hard:   { name: 'Heer van Wyler', text: 'Sterkere orks, grotere golven, zwaardere bazen', orcHp: 1.25, orcDmg: 1.2, waveMul: 1.35, gold: -300, income: 1.3, bossExtra: true, rank: 3 },
};

// Kees zit in elke missie verstopt. Wie hem vindt, krijgt een voorwerp dat je de hele campagne houdt.
export const KEES = {
  wyler:       { at: [91, 87], item: 'muis',       where: 'in een hooiberg' },
  duivelsberg: { at: [40, 26], item: 'verrekijker', where: 'in een holle boom' },
  zyfflich:    { at: [93, 12], item: 'wijwater',   where: 'bij de klokkentoren' },
  ooijpolder:  { at: [40, 7],  item: 'lantaarn',   where: 'in een roeiboot' },
  waalbrug:    { at: [16, 5],  item: 'kruitkist',  where: 'onder de brug' },
  nijmegen:    { at: [12, 22], item: 'halsband',   where: 'op het dak van de Stevenskerk' },
};
export const ITEMS = {
  muis:        { name: 'Gouden muis', text: '+300 startgoud in elke missie' },
  verrekijker: { name: 'Verrekijker', text: 'Je helden zien 2 vakjes verder' },
  wijwater:    { name: 'Wijwatervaatje', text: 'Priesters genezen 50% meer' },
  lantaarn:    { name: 'Kattenlantaarn', text: 'Je ziet \'s nachts verder' },
  kruitkist:   { name: 'Kruitkist', text: 'Je eerste kruitvat in elke missie is gratis' },
  halsband:    { name: 'Kees\' halsband', text: 'Je helden genezen langzaam vanzelf' },
};

// Wapens uit de wapenkast in de burcht (voor heer Bommel)
export const WEAPONS = {
  hamer: { name: 'Beukhamer', text: 'Beukslag doet 50% meer schade en raakt verder' },
  zwaard: { name: 'Zwaard', text: 'Bommel slaat een kwart sneller' },
  bijl:  { name: 'Strijdbijl', text: 'Dubbele schade tegen gebouwen' },
};

// Bonussen uit de burcht, alleen voor de volgende missie
export const BURCHT = { cafeine: { speed: 1.2, dur: 180 }, gepompt: 1.25, goldMax: 400 };

// Aanvallen van eindbazen (cd = afkoeltijd)
export const BOSS = {
  stomp:  { cd: 11, radius: 2.2, dmg: 18, push: 1.6, text: 'GRONDSLAG!' },
  warcry: { cd: 20, radius: 6, dur: 7, speed: 1.25, dmg: 1.2, text: 'WAAAGH!' },
  howl:   { cd: 20, radius: 8, dur: 7, speed: 1.3, dmg: 1.25, text: 'AWOEEE!' },
  chain:  { cd: 9, dmg: 15, jumps: 3, range: 6 },
  heal:   { cd: 9, amount: 20, radius: 5 },
};

// Missie 2: De Duivelsberg
export const MISSION2 = { start: { gold: 2200, wood: 1200 }, waveEvery: 110, firstWave: 160, waveSize: [2, 3, 3, 4, 4, 5], hillRange: 1 };
// Missie 3: De kerk van Zyfflich
export const MISSION3 = { start: { gold: 2400, wood: 1400 }, chaseEvery: 60, chaseFirst: 45 };
// Missie 4: Nacht over de Ooijpolder
export const MISSION4 = { hold: 160, dawnAt: 75, nightSight: 0.6, nightWolfDmg: 1.3, dawnOrcDmg: 0.8, needAtDock: 3 };
// Missie 5: De Waalbrug
export const MISSION5 = { start: { gold: 2600, wood: 1600 }, reinforceEvery: 100, reinforceFirst: 70, reinforceStart: 2, garrisonEvery: 90, towerHp: 800, wilboAt: 240 };

// Vriendenmissie van Knekkenbreut: De schoenendief.
// pairs = verloren schoenen om te vinden (elk met gold erin). flee = zo dichtbij kun je komen voor Sluipvoet naar de volgende schuilplek rent.
// reward = de gevechtsschoenen van Knekkenbreut duren in de grote slag langer (dur, seconden) en slaan harder (dmg).
export const SCHOENENDIEF = { start: { gold: 2400, wood: 0 }, pairs: 6, gold: 200, flee: 7, hurt: 0.25, revive: 25, campFirst: 60, campEvery: 75, reward: { dur: 6, dmg: 0.3 } };

// Vriendenmissie van de Arend: Schaduw over Nijmegen. Sluipen door de stad bij nacht.
// see = hoe dichtbij een ork de Arend opmerkt (tiles); still = factor als hij stilstaat; fire = factor bij een vuurkorf;
// boss = factor voor Grauwoog (die ruikt je); notice = hoe snel een ork je opmerkt; lose = na zoveel seconden uit zicht zijn ze je kwijt.
// fuse = lont van het kruitmagazijn. reward: in de grote slag laadt Verkenning sneller op (cd) en gooit de Arend harder (dmg).
// grace = zo lang na een rookbom of na 'kwijt' merken ze je niet op; cough = zo lang staan orks in de rook te hoesten; hp = levens van de Arend in deze missie.
export const SCHADUW = { see: 3.0, still: 0.6, fire: 1.8, boss: 1.6, notice: 1.0, lose: 5, light: 3, fuse: 6, bossStab: 13, grace: 5, cough: 3, hp: 220, blast: { radius: 3.2, dmg: 750 }, hunters: 2, reward: { cd: 0.5, dmg: 1.5 } };

// Vriendenmissie van Koen: De band van Aalten. Vier ork-blijdes bestoken Wyler.
// shellEvery = elke blijde gooit om de zoveel seconden een steen op Wyler (shellDmg schade). captureR = zo ver moeten de orks
// weg zijn voor je een blijde kunt veroveren. reward = Volg mij! duurt in de grote slag langer (dur) en reikt verder (radius).
export const BAND = { start: { gold: 400, wood: 300 }, firstShell: 25, shellEvery: 10, shellDmg: 40, captureR: 4, counter: ['grunt', 'berserker', 'spear'], revive: 25, reward: { dur: 6, radius: 3 } };

// Vriendenmissie van The Wizard of Oss: De toverproef. Vier vuurschalen op de Duivelsberg, in de volgorde van het raadsel.
// cd = herlaadtijd van de vuurbal in deze missie. golemMagic = extra schade van de Wizard tegen de golem.
// raidEvery = om de zoveel seconden komen er orks uit het noorden. reward = vuurbal in de grote slag (cd-factor, schade-factor).
export const PROEF = { cd: 9, golemMagic: 2.5, golemGuard: ['spiritwolf', 'spiritwolf'], wizHp: 1.4, raidFirst: 90, raidEvery: 90, revive: 25, reward: { cd: 0.66, dmg: 1.5 } };

// Vriendenmissie van Wilbo: De karavaan uit Dubai.
// need = hoeveel lastkamelen er minstens in Wyler moeten aankomen. escort = afstand waarbinnen de karavaan een begeleider wil zien.
// raidEvery = om de zoveel seconden komen er rovers op de karavaan af. reward = extra kamelenruiters in de grote slag.
// Het rovershol langs de weg stuurt elke campEvery seconden rovers, zolang het staat.
export const KARAVAAN = { carts: 4, need: 2, escort: 7, danger: 6, raidFirst: 60, raidEvery: 80, campFirst: 80, campEvery: 60, wilboHp: 1.5, revive: 25, reward: 2 };

// Impact in gevechten: hoe hard het scherm schudt (in schermpixels) per gebeurtenis,
// hoe lang een gebouw instort (seconden) en hoeveel stof snelle ruiters opwerpen.
export const IMPACT = { bomb: 7, bigBomb: 14, blast: 4, siege: 3, collapse: 3, stomp: 9, bossDie: 10, max: 16, collapseTime: 1.1, dust: 9 };

// Zoomen met het muiswiel of + en -: kleinste en grootste zoom, en de stap per wieltik.
export const ZOOM = { min: 0.6, max: 1.6, step: 1.12 };

// Sfeer per missie: kleurtint (tint = [r, g, b, sterkte], mengwijze blend), donkere randen (vignette 0..1),
// drijvende mist (mist 0..1), wolkenschaduwen (clouds) en rondzwevende as of vonken (embers).
export const ATMOS = {
  default:     { tint: [255, 214, 160, 0.08], blend: 'soft-light', vignette: 0.28, mist: 0, clouds: true, embers: 0 },
  wyler:       { tint: [255, 196, 140, 0.16], blend: 'soft-light', vignette: 0.3, mist: 0.18, clouds: true, embers: 0 },
  duivelsberg: { tint: [200, 235, 190, 0.12], blend: 'soft-light', vignette: 0.25, mist: 0, clouds: true, embers: 0 },
  zyfflich:    { tint: [150, 165, 190, 0.18], blend: 'multiply', vignette: 0.32, mist: 0.22, clouds: true, embers: 0 },
  ooijpolder:  { tint: [140, 170, 230, 0.12], blend: 'soft-light', vignette: 0.4, mist: 0.35, clouds: false, embers: 0 },
  waalbrug:    { tint: [255, 170, 90, 0.2], blend: 'soft-light', vignette: 0.32, mist: 0.1, clouds: true, embers: 0 },
  nijmegen:    { tint: [255, 100, 60, 0.18], blend: 'soft-light', vignette: 0.38, mist: 0, clouds: true, embers: 0.6 },
  karavaan:    { tint: [255, 220, 130, 0.16], blend: 'soft-light', vignette: 0.25, mist: 0, clouds: true, embers: 0 },
  schoenendief:{ tint: [210, 240, 200, 0.12], blend: 'soft-light', vignette: 0.25, mist: 0.15, clouds: true, embers: 0 },
  band:        { tint: [220, 160, 120, 0.16], blend: 'soft-light', vignette: 0.34, mist: 0.12, clouds: true, embers: 0.35 },
  toverproef:  { tint: [170, 130, 255, 0.16], blend: 'soft-light', vignette: 0.36, mist: 0.28, clouds: false, embers: 0 },
  schaduw:     { tint: [120, 150, 230, 0.1], blend: 'soft-light', vignette: 0.42, mist: 0.18, clouds: false, embers: 0 },
};

// Repareren: een boer herstelt zoveel keer sneller dan bouwen. Brand kost HP per seconde.
export const REPAIR = { speed: 1.5, burn: 6 };

// Upgrades in de smederij: twee niveaus per soort. bonus = per niveau.
export const UPGRADES = {
  melee:  { name: 'Zwaarden', bonus: 2, time: 40, cost: [{ gold: 600, wood: 200 }, { gold: 1000, wood: 400 }], text: 'Voetvolk, hellebaardiers en ridders doen +2 schade per niveau.' },
  armor:  { name: 'Pantser', bonus: 1, time: 40, cost: [{ gold: 600, wood: 300 }, { gold: 1000, wood: 500 }], text: 'Al je soldaten krijgen +1 pantser per niveau.' },
  ranged: { name: 'Pijlen', bonus: 2, time: 40, cost: [{ gold: 500, wood: 300 }, { gold: 900, wood: 500 }], text: 'Boogschutters, kruisbogen en torens doen +2 schade per niveau.' },
};

export const BUILD_MENU = ['farm', 'barracks', 'lumbermill', 'blacksmith', 'tower', 'townhall'];

export const GATHER = { goldTime: 3.0, woodTime: 5.0, carry: 100, treeWood: 200, mineGold: 60000 };

export const MAX_SELECT = 15;

export const VOICES = {
  human: { select: ['Jao?', 'Tot uw dienst!', 'Wat moet er gebeuren?', 'Zeg het maar, heer.'],
           order: ['Jao, ik gao al!', 'Komt goed!', 'Op weg!', 'Ten strijde!'],
           annoyed: ['Ik heb ook nog een leven, hè.', 'Nog één keer en ik ga terug naar Wyler.', 'Ja-ha, ik hoor je wel!'] },
  hero:  { select: ['Heer Bommel, tot uw dienst.', 'Wie durft?', 'Voor Wyler!'],
           order: ['Wijkt, orks!', 'Ik beuk ze terug over de Waal!', 'Vooruit!'],
           annoyed: ['Ik ben een heer, geen knecht.', 'Mijn beukhamer wordt ongeduldig.'] },
  knekkenbreut: { select: ['Knekkenbreut hier. Waar moet er gebeukt worden?', 'Even mijn veters strikken.', 'Uit de polder, klaar voor de strijd.'],
                  order: ['Ik loop het wel even, op mijn wandelschoenen.', 'Knekken breken!', 'Achter mij aan!'],
                  annoyed: ['Ik heb negentien paar schoenen en geen geduld.', 'Mijn schoenen gaan niet vanzelf.'] },
  arend:        { select: ['...ja?', 'Niemand heeft mij gezien.', 'Sst.'],
                  order: ['Onzichtbaar onderweg.', 'Als een schaduw.', 'Ik ben er al.'],
                  annoyed: ['Je verraadt mijn positie!', 'Een spion klik je niet zomaar aan.'] },
  koen:         { select: ['Koen, op uw bevel. Of eigenlijk: op het mijne.', 'Easy Company, verzamelen!', 'Aalten staat paraat.'],
                  order: ['Volg mij!', 'Hier leid ik, mannen!', 'Currahee!'],
                  annoyed: ['Ik ben hier eigenlijk de leider, hè.', 'Captain Winters zou dit nooit pikken.'] },
  professor:    { select: ['Hm? Ik was net iets aan het uitrekenen.', 'Correctie: ik ben altijd beschikbaar.', 'Beuningen groet u.'],
                  order: ['Logisch.', 'Zoals ik al zei...', 'Volgens mijn berekeningen, ja.'],
                  annoyed: ['Dat had je in één klik kunnen doen.', 'Ik zal het je nog één keer uitleggen.'] },
  wilbo:        { select: ['Hallo schat!', 'Wilbo is in the house!', 'Ik kom net terug uit Dubai, hoor.'],
                  order: ['Met plezier, lieverd!', 'Ik ga, maar wel met stijl.', 'Opzij, ik kom eraan!'],
                  annoyed: ['Nou zeg, mijn sjaal kreukt!', 'Doe eens rustig, schat.'] },
  priest:       { select: ['Vrede zij met u.', 'De heer is mijn herder... en u mijn aanvoerder.', 'Ja, mijn zoon?'], order: ['Ik ga, met Gods zegen.', 'Zo zij het.', 'Ik bid onderweg.'], annoyed: ['Geduld is ook een deugd, hè.'] },
  catapult:     { select: ['De blijde staat klaar.', 'Steen erin?'], order: ['Wielen smeren!', 'Langzaam maar zeker.'], annoyed: ['Duw zelf maar eens zo\'n ding.'] },
  karavaan:     { select: ['*snuift*', 'Hmpf.', '*kauwt op een dadel*'], order: ['*sjokt*', '*blaat*'], annoyed: ['*spuugt*'] },
  camel:        { select: ['Salaam!', 'Klaar voor de woestijn... eh, de polder.'], order: ['Yalla!', 'Op naar Nijmegen!'], annoyed: ['Mijn kameel spuugt zo.'] },
  orc:   { select: ['Wat?', 'Grom.'], order: ['Grom!'], annoyed: ['Grrr!'] },
};

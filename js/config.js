// Spelbalans: alles wat met kosten, HP en schade te maken heeft staat hier.
// speed = tiles per seconde, range/sight = tiles, time = seconden.

export const START = { gold: 2000, wood: 1000 };

export const UNITS = {
  // Ridders
  peasant: { name: 'Boer', hp: 30, armor: 0, dmg: 3, range: 1, sight: 4, speed: 2.2, cd: 1.2, cost: { gold: 400, wood: 0 }, time: 10, food: 1, worker: true, sprite: 'peasant', voice: 'human' },
  footman: { name: 'Voetsoldaat', hp: 60, armor: 2, dmg: 8, range: 1, sight: 4, speed: 2.2, cd: 1.0, cost: { gold: 600, wood: 0 }, time: 12, food: 1, sprite: 'footman', voice: 'human' },
  archer:  { name: 'Boogschutter', hp: 40, armor: 0, dmg: 6, range: 4.5, sight: 6, speed: 2.2, cd: 1.4, cost: { gold: 500, wood: 50 }, time: 12, food: 1, ranged: 'arrow', req: 'lumbermill', sprite: 'archer', voice: 'human' },
  knight:  { name: 'Ridder te paard', hp: 100, armor: 4, dmg: 10, range: 1, sight: 5, speed: 3.2, cd: 1.1, cost: { gold: 800, wood: 100 }, time: 16, food: 1, req: 'lumbermill', sprite: 'knight', voice: 'human' },
  hero:    { name: 'Heer Bommel', hp: 240, armor: 5, dmg: 14, range: 1, sight: 6, speed: 3.0, cd: 1.0, food: 0, sprite: 'hero', hero: true, voice: 'hero', ability: 'beukslag' },
  // Vrienden van heer Bommel (helden)
  knekkenbreut: { name: 'Heer Knekkenbreut', hp: 280, armor: 4, dmg: 16, range: 1, sight: 6, speed: 2.8, cd: 1.1, food: 0, sprite: 'knekkenbreut', hero: true, voice: 'knekkenbreut', ability: 'schoenen' },
  arend:        { name: 'De Arend', hp: 160, armor: 2, dmg: 11, range: 4, sight: 9, speed: 3.2, cd: 1.0, food: 0, ranged: 'knife', sprite: 'arend', hero: true, voice: 'arend', ability: 'verkenning' },
  koen:         { name: 'Koen uit Aalten', hp: 250, armor: 5, dmg: 13, range: 1, sight: 6, speed: 3.4, cd: 1.0, food: 0, sprite: 'koen', hero: true, voice: 'koen', ability: 'volgmij' },
  professor:    { name: 'De professor', hp: 150, armor: 1, dmg: 12, range: 5, sight: 7, speed: 2.6, cd: 1.6, food: 0, ranged: 'magic', sprite: 'professor', hero: true, voice: 'professor', ability: 'vuurbal' },
  wilbo:        { name: 'Wilbo', hp: 300, armor: 3, dmg: 12, range: 1, sight: 6, speed: 2.8, cd: 1.0, food: 0, sprite: 'wilbo', hero: true, voice: 'wilbo', ability: 'kamelen' },
  camel:        { name: 'Kamelenruiter', hp: 90, armor: 2, dmg: 10, range: 1, sight: 5, speed: 3.4, cd: 1.1, food: 0, sprite: 'camel', voice: 'camel' },
  // Orks
  peon:    { name: 'Peon', hp: 30, armor: 0, dmg: 3, range: 1, sight: 4, speed: 2.2, cd: 1.2, cost: { gold: 400, wood: 0 }, time: 10, food: 1, worker: true, sprite: 'peon', voice: 'orc' },
  grunt:   { name: 'Grunt', hp: 65, armor: 2, dmg: 8, range: 1, sight: 4, speed: 2.2, cd: 1.0, cost: { gold: 600, wood: 0 }, time: 12, food: 1, sprite: 'grunt', voice: 'orc' },
  spear:   { name: 'Speerwerper', hp: 40, armor: 0, dmg: 6, range: 4, sight: 6, speed: 2.2, cd: 1.5, cost: { gold: 500, wood: 50 }, time: 12, food: 1, ranged: 'spear', sprite: 'spear', voice: 'orc' },
  wolf:    { name: 'Wolfrijder', hp: 95, armor: 3, dmg: 10, range: 1, sight: 5, speed: 3.4, cd: 1.1, cost: { gold: 800, wood: 100 }, time: 16, food: 1, sprite: 'wolf', voice: 'orc' },
  gorbak:  { name: 'Gorbak Schedelbreker', hp: 420, armor: 6, dmg: 18, range: 1, sight: 6, speed: 2.4, cd: 1.2, food: 0, sprite: 'gorbak', hero: true, voice: 'orc' },
};

export const BUILDINGS = {
  // Ridders
  townhall:   { name: 'Raadhuis', size: 4, hp: 1200, armor: 5, cost: { gold: 1200, wood: 800 }, time: 60, food: 4, trains: ['peasant'], dropoff: ['gold', 'wood'], sight: 6 },
  farm:       { name: 'Boerderij', size: 2, hp: 400, armor: 2, cost: { gold: 500, wood: 250 }, time: 20, food: 4, sight: 3 },
  barracks:   { name: 'Kazerne', size: 3, hp: 800, armor: 3, cost: { gold: 700, wood: 450 }, time: 30, trains: ['footman', 'archer', 'knight'], sight: 4 },
  lumbermill: { name: 'Houtzagerij', size: 3, hp: 600, armor: 2, cost: { gold: 600, wood: 450 }, time: 25, dropoff: ['wood'], sight: 4 },
  tower:      { name: 'Wachttoren', size: 2, hp: 500, armor: 5, cost: { gold: 550, wood: 200 }, time: 25, req: 'barracks', attack: { dmg: 7, range: 6, cd: 1.6, ranged: 'arrow' }, sight: 7 },
  // Orks
  greathall:   { name: 'Burcht op het Valkhof', size: 4, cost: { gold: 1200, wood: 800 }, time: 60, hp: 2200, armor: 6, trains: ['peon'], dropoff: ['gold', 'wood'], food: 6, sight: 6 },
  pigfarm:     { name: 'Varkenskot', size: 2, cost: { gold: 500, wood: 250 }, time: 20, hp: 400, armor: 2, food: 4, sight: 3 },
  orcbarracks: { name: 'Ork-kazerne', size: 3, cost: { gold: 700, wood: 450 }, time: 30, hp: 800, armor: 3, trains: ['grunt', 'spear', 'wolf'], sight: 4 },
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
  { id: 'professor', unit: 'professor', name: 'De professor', from: 'Beuningen', bonus: 'Wachttorens doen 50% meer schade', portrait: 'professor' },
  { id: 'wilbo', unit: 'wilbo', name: 'Wilbo', from: 'Dubai', bonus: 'Elke seconde 1 goud uit het buitenland', portrait: 'wilbo' },
];

// Vaardigheden (knop Q). cd = afkoeltijd in seconden.
export const ABILITIES = {
  beukslag:   { name: 'Beukslag', cd: 18, dmg: 30, radius: 2.2, text: 'Raakt alle vijanden om hem heen.' },
  schoenen:   { name: 'Gevechtsschoenen', cd: 25, dur: 10, speed: 1.7, dmgMul: 1.5, text: 'Tijdelijk veel sneller en sterker.' },
  verkenning: { name: 'Verkenning', cd: 60, dur: 15, text: 'Onthult de stad Nijmegen.' },
  volgmij:    { name: 'Volg mij!', cd: 30, dur: 10, radius: 6, speed: 1.3, dmgMul: 1.3, text: 'Eigen troepen om Koen heen worden sneller en sterker.' },
  vuurbal:    { name: 'Vuurbal', cd: 15, dmg: 40, radius: 1.8, range: 8, target: true, text: 'Een vuurbal op een plek naar keuze.' },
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
    { at: 300, units: ['grunt', 'grunt', 'grunt'] },
    { at: 450, units: ['grunt', 'grunt', 'grunt', 'grunt', 'grunt'], burn: 8, friend: 25 },
  ],
};

// Repareren: een boer herstelt zoveel keer sneller dan bouwen. Brand kost HP per seconde.
export const REPAIR = { speed: 1.5, burn: 6 };

export const BUILD_MENU = ['farm', 'barracks', 'lumbermill', 'tower', 'townhall'];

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
  camel:        { select: ['Salaam!', 'Klaar voor de woestijn... eh, de polder.'], order: ['Yalla!', 'Op naar Nijmegen!'], annoyed: ['Mijn kameel spuugt zo.'] },
  orc:   { select: ['Wat?', 'Grom.'], order: ['Grom!'], annoyed: ['Grrr!'] },
};

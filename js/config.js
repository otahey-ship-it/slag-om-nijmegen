// Spelbalans: alles wat met kosten, HP en schade te maken heeft staat hier.
// speed = tiles per seconde, range/sight = tiles, time = seconden.

export const START = { gold: 2000, wood: 1000 };

export const UNITS = {
  // Ridders
  peasant: { name: 'Boer', hp: 30, armor: 0, dmg: 3, range: 1, sight: 4, speed: 2.2, cd: 1.2, cost: { gold: 400, wood: 0 }, time: 10, food: 1, worker: true, sprite: 'peasant', voice: 'human' },
  footman: { name: 'Voetsoldaat', hp: 60, armor: 2, dmg: 8, range: 1, sight: 4, speed: 2.2, cd: 1.0, cost: { gold: 600, wood: 0 }, time: 12, food: 1, sprite: 'footman', voice: 'human' },
  archer:  { name: 'Boogschutter', hp: 40, armor: 0, dmg: 6, range: 4.5, sight: 6, speed: 2.2, cd: 1.4, cost: { gold: 500, wood: 50 }, time: 12, food: 1, ranged: 'arrow', req: 'lumbermill', sprite: 'archer', voice: 'human' },
  knight:  { name: 'Ridder te paard', hp: 100, armor: 4, dmg: 10, range: 1, sight: 5, speed: 3.2, cd: 1.1, cost: { gold: 800, wood: 100 }, time: 16, food: 1, req: 'lumbermill', sprite: 'knight', voice: 'human' },
  hero:    { name: 'Heer Bommel', hp: 240, armor: 5, dmg: 14, range: 1, sight: 6, speed: 3.0, cd: 1.0, food: 0, sprite: 'hero', hero: true, voice: 'hero' },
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

export const BUILD_MENU = ['farm', 'barracks', 'lumbermill', 'tower', 'townhall'];

export const GATHER = { goldTime: 3.0, woodTime: 5.0, carry: 100, treeWood: 200, mineGold: 30000 };

export const MAX_SELECT = 15;

export const VOICES = {
  human: { select: ['Jao?', 'Tot uw dienst!', 'Wat moet er gebeuren?', 'Zeg het maar, heer.'],
           order: ['Jao, ik gao al!', 'Komt goed!', 'Op weg!', 'Ten strijde!'],
           annoyed: ['Ik heb ook nog een leven, hè.', 'Nog één keer en ik ga terug naar Wyler.', 'Ja-ha, ik hoor je wel!'] },
  hero:  { select: ['Heer Bommel, tot uw dienst.', 'Wie durft?', 'Voor Wyler!'],
           order: ['Wijkt, orks!', 'Ik beuk ze terug over de Waal!', 'Vooruit!'],
           annoyed: ['Ik ben een heer, geen knecht.', 'Mijn beukhamer wordt ongeduldig.'] },
  orc:   { select: ['Wat?', 'Grom.'], order: ['Grom!'], annoyed: ['Grrr!'] },
};

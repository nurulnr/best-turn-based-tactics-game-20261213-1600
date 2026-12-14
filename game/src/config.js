// Emberfall Tactics — static design data: layout, classes, terrain, chapters.
// Everything here is plain data; world.js turns it into a live battle.

export const VIEW = { w: 1280, h: 720 };
export const BOARD = { x: 22, y: 92, cols: 14, rows: 9, tile: 64 };
BOARD.w = BOARD.cols * BOARD.tile;
BOARD.h = BOARD.rows * BOARD.tile;
export const PANEL = { x: BOARD.x + BOARD.w + 18, y: 92, w: 1280 - (BOARD.x + BOARD.w + 18) - 22, h: BOARD.h };

export const PALETTE = {
  ink: '#f3e9d2', dim: '#c9b896', faint: '#8d7c5f',
  gold: '#e8b64c', goldBright: '#ffd977',
  panel: '#241a12', panelEdge: '#4a3520', panelInner: '#2e2115',
  player: '#2e7fa8', playerDark: '#1c5570', playerTrim: '#bfe6f5',
  enemy: '#b0402f', enemyDark: '#77271c', enemyTrim: '#f6c9a8',
  move: 'rgba(64,156,255,0.34)', moveEdge: 'rgba(140,205,255,0.9)',
  attack: 'rgba(255,74,52,0.36)', attackEdge: 'rgba(255,140,110,0.95)',
  heal: 'rgba(84,220,140,0.34)', healEdge: 'rgba(150,255,190,0.95)',
  good: '#7fe08a', bad: '#ff7a5c',
};

// Five classes a side. Range is [min, max] in Manhattan tiles.
export const CLASSES = {
  blade:  { label: 'Blade',  hp: 27, atk: 10, def: 4, move: 4, range: [1, 1], hit: 92, crit: 8,
            blurb: 'Front-line sword. Holds a fort or forest like a wall.' },
  archer: { label: 'Archer', hp: 19, atk: 9,  def: 1, move: 4, range: [2, 3], hit: 88, crit: 14,
            blurb: 'Long bow, dead zone up close. Hills stretch the shot.' },
  rider:  { label: 'Rider',  hp: 25, atk: 10, def: 2, move: 6, range: [1, 1], hit: 90, crit: 10,
            blurb: 'Fast lance. May move again after striking (Canto).' },
  mage:   { label: 'Mage',   hp: 17, atk: 12, def: 0, move: 4, range: [1, 2], hit: 86, crit: 12,
            blurb: 'Ember magic splashes every foe beside the target.' },
  cleric: { label: 'Cleric', hp: 20, atk: 6,  def: 2, move: 4, range: [1, 2], hit: 90, crit: 4,
            blurb: 'Mends an ally for 11 HP instead of attacking.' },
};

// Terrain keyed by the map characters below.
// cost: movement points to enter (99 = impassable). def/hit: bonuses for the
// unit standing on it. heal: HP restored at the start of its side's phase.
export const TERRAIN = {
  '.': { name: 'Meadow', cost: 1, def: 0, hit: 0,  heal: 0, note: 'Open ground.' },
  '=': { name: 'Road',   cost: 1, def: 0, hit: 0,  heal: 0, note: 'Fast going, no cover.' },
  'F': { name: 'Forest', cost: 2, def: 2, hit: -18, heal: 0, note: '+2 DEF, foes hit -18%.' },
  'H': { name: 'Hill',   cost: 2, def: 1, hit: -8, heal: 0, note: '+1 DEF, +10% hit, +1 range for bow & magic.' },
  '~': { name: 'River',  cost: 99, def: 0, hit: 0, heal: 0, note: 'Impassable. Use the bridge.' },
  'B': { name: 'Bridge', cost: 1, def: 0, hit: 0,  heal: 0, note: 'The only way across — hold it.' },
  'T': { name: 'Fort',   cost: 2, def: 3, hit: -12, heal: 4, note: '+3 DEF, foes hit -12%, heals 4/turn.' },
  'R': { name: 'Ruin',   cost: 2, def: 2, hit: -10, heal: 0, note: 'Broken walls: +2 DEF, foes hit -10%.' },
};

// The Ashen Company (player) — same five souls across the campaign.
export const HEROES = [
  { id: 'wren',  name: 'Wren',  cls: 'blade' },
  { id: 'sable', name: 'Sable', cls: 'archer' },
  { id: 'orin',  name: 'Orin',  cls: 'rider' },
  { id: 'mira',  name: 'Mira',  cls: 'mage' },
  { id: 'tomas', name: 'Tomas', cls: 'cleric' },
];

// Three chapters. Enemy rows: [name, class, x, y, statBonus, isBoss].
// reinforcements arrive at the start of that enemy phase.
export const CHAPTERS = [
  {
    title: 'Chapter I — The Ford at Dusk',
    objective: 'Rout the Thornbound raiders',
    intro: 'Raiders hold the far bank. Cross the bridge, use the woods, and drive them off before dark.',
    map: [
      '....FF...~~...',
      '..F....H.~~.F.',
      '.....F...~~...',
      '.==......~~..T',
      '...==BBBBB==..',
      '..F...==..~~..',
      '....H....~~.F.',
      '.F......F~~...',
      '....FF....~~..',
    ],
    heroes: [[1, 4], [0, 3], [1, 6], [0, 5], [2, 4]],
    enemies: [
      ['Garr', 'blade', 10, 4, 0], ['Vess', 'archer', 12, 2, 0],
      ['Pike', 'rider', 11, 6, 0], ['Holt', 'blade', 12, 5, 0],
      ['Nyx', 'mage', 13, 3, 0], ['Sella', 'cleric', 13, 6, 0],
    ],
    reinforcements: [],
  },
  {
    title: 'Chapter II — Ashes of the Old Road',
    objective: 'Rout the ambush — more lurk in the ruins',
    intro: 'The old road runs through a burned village. Ruins give cover; the fort is worth a detour.',
    map: [
      '.FF....R....F.',
      '...==....==...',
      '.R.==.FF.==.R.',
      '...==....==...',
      'H..=====T===.H',
      '...==.FF.==...',
      '.F.==....==.F.',
      '...==.RR.==...',
      '.FF....R....F.',
    ],
    heroes: [[6, 8], [5, 7], [7, 8], [6, 7], [8, 8]],
    enemies: [
      ['Garr', 'blade', 6, 1, 1], ['Vess', 'archer', 3, 2, 1],
      ['Pike', 'rider', 10, 2, 1], ['Nyx', 'mage', 7, 0, 1],
      ['Holt', 'blade', 9, 4, 1], ['Sella', 'cleric', 6, 0, 1],
      ['Rook', 'archer', 11, 5, 1],
    ],
    reinforcements: [
      { turn: 4, units: [['Ash', 'rider', 1, 0, 1], ['Ember', 'mage', 12, 0, 1]] },
    ],
  },
  {
    title: 'Chapter III — The Thornbound Crown',
    objective: 'Defeat Malachar and rout his guard',
    intro: 'Malachar waits on the fort hill, ringed by the river. Break his guard, then bring him down.',
    map: [
      'F...~~....~~.F',
      '....~~.HH.~~..',
      '.F..~~.HT.~~.F',
      '....BB....BB..',
      '..F....FF....F',
      '....H......H..',
      '.FF...==...FF.',
      '.....====.....',
      '..F...==...F..',
    ],
    heroes: [[6, 8], [5, 7], [7, 8], [4, 8], [8, 8]],
    enemies: [
      ['Malachar', 'mage', 8, 2, 5, true], ['Garr', 'blade', 6, 3, 2],
      ['Holt', 'blade', 8, 3, 2], ['Vess', 'archer', 6, 1, 2],
      ['Rook', 'archer', 9, 1, 2], ['Pike', 'rider', 3, 4, 2],
      ['Ash', 'rider', 10, 4, 2], ['Sella', 'cleric', 7, 1, 2],
    ],
    reinforcements: [
      { turn: 5, units: [['Ember', 'mage', 0, 0, 2], ['Thorn', 'blade', 13, 0, 2]] },
    ],
  },
];

export const CONTROLS = [
  ['Mouse', 'Select a unit, click a blue tile to move, click a red foe to strike'],
  ['Arrows / WASD', 'Move the tile cursor'],
  ['Enter', 'Select / confirm at the cursor'],
  ['Tab', 'Cycle to the next ready unit'],
  ['Space', 'End your phase'],
  ['Esc', 'Cancel selection / close a panel'],
  ['H', 'Help   ·   P pause   ·   R restart chapter   ·   M mute'],
];

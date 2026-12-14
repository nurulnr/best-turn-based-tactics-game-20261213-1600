// Staged scenes for screenshots (?shot=cover|title|enemy|victory&seed=n).
// Each one builds a genuine battle state through the game's own functions,
// then poses units mid-fight so the still frame shows the systems at work.
import { attackTiles, forecast, key, scoreBattle, sideUnits } from './world.js';
import { tileCenter } from './render.js';

function place(unit, x, y, hp = null) {
  unit.x = x; unit.y = y; unit.px = x; unit.py = y;
  if (hp !== null) unit.hp = hp;
}
const byName = (state, name) => state.units.find(u => u.name === name);

function sparkle(G, unit, color, count = 12) {
  const c = tileCenter(unit.px, unit.py);
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2;
    G.particles.push({
      x: c.x + Math.cos(ang) * (14 + (i % 3) * 9),
      y: c.y - 20 + Math.sin(ang) * (12 + (i % 4) * 7),
      vx: 0, vy: 0, r: 2.4 + (i % 3), color, age: 0.15, life: 1,
    });
  }
}

export function stageShot(G, name, api) {
  if (name === 'title') {
    G.screen = 'title';
    return;
  }

  if (name === 'victory') {
    api.startChapter(0, null);
    const state = G.battle;
    state.turn = 6;
    state.kills = 6;
    state.damageDealt = 148;
    state.damageTaken = 41;
    for (const foe of sideUnits(state, 'enemy')) foe.alive = false;
    const spots = [[9, 4, 19], [8, 3, 15], [11, 5, 22], [9, 6, 12], [8, 5, 17]];
    sideUnits(state, 'player').forEach((u, i) => place(u, ...spots[i]));
    state.over = 'win';
    G.finalScore = scoreBattle(state);
    G.banner = null;
    G.screen = 'end';
    return;
  }

  if (name === 'enemy') {
    api.startChapter(2, api.chapterSelectCarry(2));
    const state = G.battle;
    state.turn = 4;
    state.phase = 'enemy';
    // The company has crossed both bridges and is pressing the fort hill.
    place(byName(state, 'Wren'), 8, 4, 21);
    place(byName(state, 'Sable'), 5, 5, 14);
    place(byName(state, 'Orin'), 6, 4, 18);
    place(byName(state, 'Mira'), 7, 5, 13);
    place(byName(state, 'Tomas'), 7, 6, 16);
    place(byName(state, 'Garr'), 6, 3, 12);
    place(byName(state, 'Holt'), 8, 3, 17);
    const boss = byName(state, 'Malachar');
    place(boss, 8, 2, 26);
    byName(state, 'Vess').acted = true;
    byName(state, 'Pike').acted = true;
    state.log = [
      'Orin strikes Holt for 7.',
      'Mira\'s ember splashes Garr and Holt.',
      'The Thornbound answers — Malachar raises his staff…',
    ];
    G.ui.activeEnemy = boss;
    G.ui.inspected = boss;
    G.ui.attackTiles = attackTiles(state, boss, boss.x, boss.y);
    G.ui.forecast = {
      attacker: boss, defender: byName(state, 'Wren'),
      data: forecast(state, boss, byName(state, 'Wren'), boss.x, boss.y),
    };
    sparkle(G, boss, '#ff9a4d', 16);
    G.banner = { text: 'ENEMY PHASE', sub: 'Malachar, the Thornbound Crown, strikes!',
      color: '#ff9a7a', until: 5600, total: 1600 };
    return;
  }

  // cover / play: mid-battle at the ford, Wren selected with her move range,
  // a gold path across the bridge, and a forecast against Garr.
  api.startChapter(0, null);
  const state = G.battle;
  state.turn = 3;
  place(byName(state, 'Wren'), 5, 4, 22);
  place(byName(state, 'Sable'), 4, 3, 16);
  place(byName(state, 'Orin'), 4, 6, 20);
  place(byName(state, 'Mira'), 3, 5, 17);
  place(byName(state, 'Tomas'), 4, 4, 18);
  place(byName(state, 'Garr'), 8, 4, 18);
  place(byName(state, 'Vess'), 11, 2, 19);
  place(byName(state, 'Pike'), 10, 6, 21);
  place(byName(state, 'Holt'), 11, 5, 27);
  place(byName(state, 'Nyx'), 12, 3, 13);
  place(byName(state, 'Sella'), 12, 6, 20);
  byName(state, 'Sable').acted = true;
  state.log = [
    'Sable shoots Nyx for 6 — forest cover blunted it.',
    'Pike counters Orin for 4.',
    'Wren: the bridge is open. Garr holds the far end.',
  ];
  const wren = byName(state, 'Wren');
  const garr = byName(state, 'Garr');
  api.selectUnit(wren);
  G.ui.hover = { x: 7, y: 4 };
  const node = G.ui.moveTiles.get(key(7, 4));
  if (node) G.ui.pathPreview = node.path;
  G.ui.forecast = {
    attacker: wren, defender: garr,
    data: forecast(state, wren, garr, 7, 4),
  };
  G.ui.inspected = garr;
  // An arrow already in flight and embers over Mira sell the motion.
  const sable = tileCenter(4, 3), nyx = tileCenter(12, 3);
  G.projectiles.push({
    x0: sable.x + 16, y0: sable.y - 28, x1: nyx.x, y1: nyx.y - 26,
    t: 0.45, dur: 1, arc: 52, kind: 'arrow',
  });
  sparkle(G, byName(state, 'Mira'), '#ffb59a', 10);
  G.floaters.push({ x: nyx.x, y: nyx.y - 52, str: '-6', color: '#ff8a70', size: 26, age: 0.3, life: 1.15 });
  G.banner = null;
}

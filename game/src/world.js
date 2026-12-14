// Battle state and rules: movement, ranges, forecasts, and the enemy brain.
// Pure logic only — main.js animates what this file decides.
import { BOARD, CHAPTERS, CLASSES, HEROES, TERRAIN } from './config.js';
import { makeRng } from './random.js';

export const key = (x, y) => x + ',' + y;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const inBoard = (x, y) => x >= 0 && y >= 0 && x < BOARD.cols && y < BOARD.rows;

let nextId = 1;
function makeUnit(name, cls, side, x, y, bonus = 0, boss = false) {
  const base = CLASSES[cls];
  const hp = base.hp + bonus * 2 + (boss ? 10 : 0);
  return {
    id: nextId++, name, cls, side, x, y, boss,
    level: 1 + bonus, maxHp: hp, hp,
    atk: base.atk + bonus, def: base.def + Math.floor(bonus / 2),
    move: base.move, range: base.range.slice(), hit: base.hit, crit: base.crit,
    acted: false, alive: true, px: x, py: y, // px/py: animated draw position
    flash: 0, lungeX: 0, lungeY: 0,
  };
}

// carry: { heroId: {hp, levelBonus} } from the previous chapter, or null.
export function createBattle(chapterIdx, seed, carry = null) {
  const ch = CHAPTERS[chapterIdx];
  const rng = makeRng(seed);
  const units = [];
  ch.heroes.forEach(([x, y], i) => {
    const hero = HEROES[i];
    const kept = carry && carry[hero.id];
    const u = makeUnit(hero.name, hero.cls, 'player', x, y, kept ? kept.levelBonus : 0);
    u.heroId = hero.id;
    if (kept) u.hp = Math.max(6, Math.min(u.maxHp, kept.hp + 8)); // rested between chapters
    units.push(u);
  });
  for (const [name, cls, x, y, bonus, boss] of ch.enemies) {
    units.push(makeUnit(name, cls, 'enemy', x, y, bonus, !!boss));
  }
  return {
    chapterIdx, chapter: ch, seed, rng, units,
    turn: 1, phase: 'player', over: null, // over: 'win' | 'lose'
    log: [ch.intro], damageDealt: 0, damageTaken: 0, kills: 0,
    reinforcements: ch.reinforcements.map(r => ({ ...r, arrived: false })),
  };
}

export const tileAt = (state, x, y) => TERRAIN[state.chapter.map[y][x]];
export const tileChar = (state, x, y) => state.chapter.map[y][x];
export const unitAt = (state, x, y) =>
  state.units.find(u => u.alive && u.x === x && u.y === y) || null;
export const sideUnits = (state, side) => state.units.filter(u => u.alive && u.side === side);

function rangeFrom(state, unit, x, y) {
  // Hills stretch bows and magic by one tile.
  const bonus = (unit.cls === 'archer' || unit.cls === 'mage') && tileChar(state, x, y) === 'H' ? 1 : 0;
  return [unit.range[0], unit.range[1] + bonus];
}

// Dijkstra over terrain costs. Foes block the way entirely; allies can be
// passed through but not stopped on. Returns Map key -> {x, y, cost, path}.
export function reachable(state, unit, movePoints = unit.move) {
  const best = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] };
  best.set(key(unit.x, unit.y), start);
  const queue = [start];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    if (cur.cost > best.get(key(cur.x, cur.y)).cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBoard(nx, ny)) continue;
      const step = tileAt(state, nx, ny).cost;
      if (step >= 99) continue;
      const occupant = unitAt(state, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = cur.cost + step;
      if (cost > movePoints) continue;
      const k = key(nx, ny);
      if (best.has(k) && best.get(k).cost <= cost) continue;
      const node = { x: nx, y: ny, cost, path: [...cur.path, { x: nx, y: ny }] };
      best.set(k, node);
      queue.push(node);
    }
  }
  // Stopping on an ally's tile is not allowed.
  for (const [k, node] of best) {
    const occupant = unitAt(state, node.x, node.y);
    if (occupant && occupant !== unit) best.delete(k);
  }
  return best;
}

// Tiles a unit could strike from (x, y), and who stands in them.
export function attackTiles(state, unit, x, y) {
  const [lo, hi] = rangeFrom(state, unit, x, y);
  const tiles = [];
  for (let ty = 0; ty < BOARD.rows; ty++) {
    for (let tx = 0; tx < BOARD.cols; tx++) {
      const d = Math.abs(tx - x) + Math.abs(ty - y);
      if (d >= lo && d <= hi) tiles.push({ x: tx, y: ty });
    }
  }
  return tiles;
}

export function targetsFrom(state, unit, x, y) {
  const [lo, hi] = rangeFrom(state, unit, x, y);
  return sideUnits(state, unit.side === 'player' ? 'enemy' : 'player')
    .filter(t => { const d = dist({ x, y }, t); return d >= lo && d <= hi; });
}

export function healTargetsFrom(state, unit, x, y) {
  if (unit.cls !== 'cleric') return [];
  return sideUnits(state, unit.side)
    .filter(t => t !== unit && t.hp < t.maxHp && dist({ x, y }, t) >= 1 && dist({ x, y }, t) <= 2);
}

function strikeStats(state, attacker, defender, fromX, fromY) {
  const ground = tileAt(state, defender.x, defender.y);
  const highGround = tileChar(state, fromX, fromY) === 'H' ? 10 : 0;
  const dmg = Math.max(1, attacker.atk - defender.def - ground.def);
  const hit = Math.max(35, Math.min(100, attacker.hit + highGround + ground.hit));
  return { dmg, hit, crit: attacker.crit, lethal: dmg >= defender.hp };
}

// What the forecast panel shows before the player commits.
export function forecast(state, attacker, defender, fromX, fromY) {
  const mine = strikeStats(state, attacker, defender, fromX, fromY);
  const [lo, hi] = rangeFrom(state, defender, defender.x, defender.y);
  const d = dist({ x: fromX, y: fromY }, defender);
  let counter = null;
  if (d >= lo && d <= hi && defender.cls !== 'cleric') {
    counter = strikeStats(state, defender, attacker, defender.x, defender.y);
    // The counter strikes the attacker's tile, so swap the ground bonus in.
    const myGround = tileAt(state, fromX, fromY);
    counter.dmg = Math.max(1, defender.atk - attacker.def - myGround.def);
    const counterHigh = tileChar(state, defender.x, defender.y) === 'H' ? 10 : 0;
    counter.hit = Math.max(35, Math.min(100, defender.hit + counterHigh + myGround.hit));
    counter.lethal = counter.dmg >= attacker.hp;
  }
  const splash = attacker.cls === 'mage'
    ? sideUnits(state, defender.side).filter(t => t !== defender && dist(t, defender) === 1)
    : [];
  return { mine, counter, splash };
}

// One strike, rolled. Returns {hit, crit, dmg} and applies the damage.
export function resolveStrike(state, attacker, defender, fromX, fromY) {
  const stats = strikeStats(state, attacker, defender, fromX, fromY);
  if (!state.rng.chance(stats.hit)) return { hit: false, crit: false, dmg: 0 };
  const crit = state.rng.chance(stats.crit);
  const dmg = crit ? Math.round(stats.dmg * 1.5) : stats.dmg;
  defender.hp = Math.max(0, defender.hp - dmg);
  if (defender.hp === 0) defender.alive = false;
  if (attacker.side === 'player') state.damageDealt += dmg; else state.damageTaken += dmg;
  return { hit: true, crit, dmg };
}

export function checkEnd(state) {
  if (sideUnits(state, 'enemy').length === 0) state.over = 'win';
  else if (sideUnits(state, 'player').length === 0) state.over = 'lose';
  return state.over;
}

export function scoreBattle(state) {
  const standing = sideUnits(state, 'player').length;
  const points = Math.max(0, 1200 - (state.turn - 1) * 90 + standing * 160
    + state.kills * 60 - state.damageTaken * 4);
  const rank = points >= 1700 ? 'S' : points >= 1350 ? 'A' : points >= 950 ? 'B' : 'C';
  return { points, rank, standing };
}

// --- Enemy brain -------------------------------------------------------------
// For one enemy, search every tile it can reach and every action from there,
// scoring expected damage, kills, healing, cover, and how exposed the tile is
// to the player's next phase. Aggression beats caution, but not suicide.
export function planEnemy(state, unit) {
  const spots = reachable(state, unit);
  let best = null;
  const consider = (plan) => { if (!best || plan.score > best.score) best = plan; };

  for (const spot of spots.values()) {
    const ground = tileAt(state, spot.x, spot.y);
    const cover = ground.def * 2.2 + (ground.hit ? -ground.hit / 9 : 0) + ground.heal;
    // Danger: player units that could reach and hit this tile next phase.
    let danger = 0;
    for (const foe of sideUnits(state, 'player')) {
      const reach = foe.move + foe.range[1];
      if (dist(foe, spot) <= reach) danger += Math.max(1, foe.atk - unit.def - ground.def) * 0.55;
    }
    const safety = -danger * (unit.hp <= unit.maxHp * 0.35 ? 1.15 : 0.7);

    for (const target of targetsFrom(state, unit, spot.x, spot.y)) {
      if (unit.cls === 'cleric' && sideUnits(state, 'enemy').some(u => u.hp < u.maxHp * 0.6)) continue;
      const f = forecast(state, unit, target, spot.x, spot.y);
      let score = f.mine.dmg * (f.mine.hit / 100) * 3;
      if (f.mine.lethal) score += 26;
      if (target.cls === 'cleric' || target.cls === 'mage') score += 5; // hunt the fragile
      if (f.counter) score -= f.counter.dmg * (f.counter.hit / 100) * 2.1;
      if (f.counter && f.counter.lethal) score -= 30;
      score += f.splash.length * 7 + cover + safety;
      consider({ path: spot.path, dest: spot, target, heal: null, score });
    }
    for (const ally of healTargetsFrom(state, unit, spot.x, spot.y)) {
      const missing = ally.maxHp - ally.hp;
      consider({ path: spot.path, dest: spot, target: null, heal: ally,
                 score: Math.min(11, missing) * 2.6 + cover + safety });
    }
    // No action from here: value closing the distance, preferring cover.
    const nearest = Math.min(...sideUnits(state, 'player').map(p => dist(p, spot)));
    consider({ path: spot.path, dest: spot, target: null, heal: null,
               score: -nearest * 2.4 + cover + safety * 0.5 });
  }
  return best;
}

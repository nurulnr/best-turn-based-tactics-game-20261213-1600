// Emberfall Tactics — game flow: screens, selection, combat animation,
// phase changes, and the render loop. Rules live in world.js, drawing in
// render.js, sound in sound.js, raw input in input.js.
import { BOARD, CHAPTERS, CLASSES, HEROES } from './config.js';
import {
  attackTiles, checkEnd, createBattle, forecast, healTargetsFrom, key,
  planEnemy, reachable, resolveStrike, scoreBattle, sideUnits, targetsFrom,
  tileAt, unitAt,
} from './world.js';
import { draw, tileCenter } from './render.js';
import { attachInput, tileAtPoint } from './input.js';
import { isMuted, sfx, startMusic, toggleMute } from './sound.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');
const seedParam = Number(params.get('seed')) || 20261214;

const G = {
  screen: 'title', battle: null, buttons: [], mouse: null, busy: false,
  banner: null, floaters: [], particles: [], projectiles: [], shake: 0,
  muted: false, finalScore: null, carry: null, carryAtStart: null,
  returnScreen: 'title', shotMode: !!shotMode,
  ui: freshUi(),
};

function freshUi() {
  return {
    selected: null, inspected: null, activeEnemy: null,
    moveTiles: null, attackTiles: null, healTiles: null,
    hover: null, cursor: { x: 1, y: 4 }, showCursor: false,
    pathPreview: null, forecast: null, movedFrom: null, canUndo: false,
    canto: false,
  };
}

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, G.shotMode ? 0 : ms));
const log = (line) => { G.battle.log.push(line); if (G.battle.log.length > 30) G.battle.log.shift(); };

function showBanner(text, sub, color, ms = 1500) {
  G.banner = { text, sub, color, until: performance.now() + ms, total: ms };
}

function floater(unit, str, color, size = 26) {
  const c = tileCenter(unit.px, unit.py);
  G.floaters.push({ x: c.x, y: c.y - 48, str, color, size, age: 0, life: 1.15 });
}

function burst(unit, color, count = 16, speed = 90) {
  const c = tileCenter(unit.px, unit.py);
  for (let i = 0; i < count; i++) {
    const ang = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.85);
    G.particles.push({
      x: c.x, y: c.y - 18, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v - 55,
      r: 2 + Math.random() * 3.4, color, age: 0, life: 0.55 + Math.random() * 0.5,
    });
  }
}

// --- Chapter setup -------------------------------------------------------------
function startChapter(idx, carry) {
  G.carryAtStart = carry;
  G.battle = createBattle(idx, seedParam + idx * 7919, carry);
  G.ui = freshUi();
  G.floaters = []; G.particles = []; G.projectiles = [];
  G.finalScore = null;
  G.busy = false;
  G.screen = 'battle';
  const first = sideUnits(G.battle, 'player')[0];
  G.ui.cursor = { x: first.x, y: first.y };
  showBanner(G.battle.chapter.title.split('—')[1].trim().toUpperCase(),
    G.battle.chapter.objective, '#ffd977', 1900);
  if (!G.shotMode) { startMusic(); sfx.horn(false); }
}

function carryFromBattle() {
  const carry = {};
  for (const u of G.battle.units.filter(u => u.side === 'player')) {
    carry[u.heroId] = { hp: u.alive ? u.hp : 4, levelBonus: G.battle.chapterIdx + 1 };
  }
  return carry;
}

function chapterSelectCarry(idx) {
  if (idx === 0) return null;
  const carry = {};
  for (const hero of HEROES) carry[hero.id] = { hp: 999, levelBonus: idx };
  return carry;
}

// --- Selection -------------------------------------------------------------------
function clearOverlays() {
  G.ui.moveTiles = null; G.ui.attackTiles = null; G.ui.healTiles = null;
  G.ui.pathPreview = null; G.ui.forecast = null;
}

function showActionTiles(unit) {
  G.ui.attackTiles = attackTiles(G.battle, unit, unit.x, unit.y);
  const heals = healTargetsFrom(G.battle, unit, unit.x, unit.y);
  G.ui.healTiles = heals.length ? heals.map(u => ({ x: u.x, y: u.y })) : null;
}

function selectUnit(unit, { canto = false } = {}) {
  const ui = G.ui;
  ui.selected = unit;
  ui.inspected = unit;
  ui.movedFrom = null;
  ui.canUndo = false;
  ui.canto = canto;
  ui.forecast = null;
  ui.moveTiles = reachable(G.battle, unit, canto ? 3 : unit.move);
  ui.pathPreview = null;
  if (canto) { ui.attackTiles = null; ui.healTiles = null; }
  else showActionTiles(unit);
  ui.cursor = { x: unit.x, y: unit.y };
  if (!G.shotMode) sfx.select();
}

function deselect() {
  G.ui.selected = null;
  G.ui.canUndo = false;
  G.ui.canto = false;
  clearOverlays();
}

function nextReadyUnit(after = null) {
  const ready = sideUnits(G.battle, 'player').filter(u => !u.acted);
  if (!ready.length) return null;
  if (!after) return ready[0];
  const idx = ready.findIndex(u => u.id > after.id);
  return ready[idx === -1 ? 0 : idx];
}

function finishUnit(unit) {
  unit.acted = true;
  deselect();
  if (checkEnd(G.battle)) return endBattle();
  const next = nextReadyUnit(unit);
  if (next) selectUnit(next);
  else log('Everyone has acted — end the phase when ready.');
}

// --- Animation ---------------------------------------------------------------------
async function animatePath(unit, path) {
  if (!path || path.length < 2) return;
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1], to = path[i];
    const steps = G.shotMode ? 1 : 7;
    for (let s = 1; s <= steps; s++) {
      unit.px = from.x + (to.x - from.x) * (s / steps);
      unit.py = from.y + (to.y - from.y) * (s / steps);
      await sleep(16);
    }
    sfx.move();
  }
  unit.x = path[path.length - 1].x;
  unit.y = path[path.length - 1].y;
  unit.px = unit.x; unit.py = unit.y;
}

async function moveSelectedTo(node) {
  const unit = G.ui.selected;
  G.busy = true;
  const origin = { x: unit.x, y: unit.y };
  clearOverlays();
  await animatePath(unit, node.path);
  G.busy = false;
  if (G.ui.canto) { log(`${unit.name} canters clear.`); finishUnit(unit); return; }
  G.ui.movedFrom = origin;
  G.ui.canUndo = true;
  showActionTiles(unit);
  const targets = targetsFrom(G.battle, unit, unit.x, unit.y);
  const heals = healTargetsFrom(G.battle, unit, unit.x, unit.y);
  if (!targets.length && !heals.length) {
    await sleep(180);
    finishUnit(unit);
  } else {
    log(`${unit.name}: choose a target, or Wait.`);
  }
}

async function undoMove() {
  const unit = G.ui.selected;
  if (!unit || !G.ui.movedFrom) return;
  G.busy = true;
  const dest = G.ui.movedFrom;
  clearOverlays();
  await animatePath(unit, [{ x: unit.x, y: unit.y }, dest]);
  G.busy = false;
  selectUnit(unit);
  sfx.cancel();
}

// --- Combat --------------------------------------------------------------------------
async function strikeVisual(attacker, defender) {
  const d = Math.abs(attacker.x - defender.x) + Math.abs(attacker.y - defender.y);
  if (attacker.cls === 'archer' || attacker.cls === 'mage' || d > 1) {
    const a = tileCenter(attacker.px, attacker.py);
    const b = tileCenter(defender.px, defender.py);
    G.projectiles.push({
      x0: a.x + 14, y0: a.y - 26, x1: b.x, y1: b.y - 24, t: 0,
      dur: 0.34, arc: attacker.cls === 'archer' ? 46 : 12,
      kind: attacker.cls === 'archer' ? 'arrow' : 'ember',
    });
    if (attacker.cls === 'archer') sfx.bow(); else sfx.magic();
    await sleep(330);
  } else {
    attacker.lungeX = Math.sign(defender.x - attacker.x) * 13 || 8;
    sfx.sword();
    await sleep(150);
    attacker.lungeX = 0;
  }
}

async function applyStrike(attacker, defender, fromX, fromY) {
  await strikeVisual(attacker, defender);
  const result = resolveStrike(G.battle, attacker, defender, fromX, fromY);
  if (!result.hit) {
    floater(defender, 'MISS', '#d9ecf5', 22);
    log(`${attacker.name}'s strike misses ${defender.name} — ${tileAt(G.battle, defender.x, defender.y).name.toLowerCase()} cover.`);
    sfx.miss();
    await sleep(420);
    return result;
  }
  defender.flash = 0.9;
  burst(defender, attacker.cls === 'mage' ? '#ff9a4d' : '#e0523a', result.crit ? 26 : 15);
  floater(defender, result.crit ? `CRIT ${result.dmg}!` : `-${result.dmg}`,
    result.crit ? '#ffd977' : '#ff8a70', result.crit ? 32 : 27);
  if (result.crit) G.shake = 7;
  sfx.hurt();
  log(`${attacker.name} hits ${defender.name} for ${result.dmg}${result.crit ? ' (critical!)' : ''}.`);
  if (!defender.alive) {
    burst(defender, '#f3e9d2', 30, 120);
    floater(defender, 'FALLEN', '#ffffff', 24);
    log(defender.boss ? `${defender.name} has fallen!` : `${defender.name} is routed from the field.`);
    if (attacker.side === 'player') G.battle.kills++;
    sfx.fall();
  }
  await sleep(520);
  return result;
}

async function executeAttack(attacker, defender) {
  G.busy = true;
  const fromX = attacker.x, fromY = attacker.y;
  clearOverlays();
  G.ui.inspected = defender;
  const result = await applyStrike(attacker, defender, fromX, fromY);

  // Ember splash: foes beside a mage's target burn too.
  if (attacker.cls === 'mage' && result.hit) {
    const splash = sideUnits(G.battle, defender.side)
      .filter(u => u !== defender && Math.abs(u.x - defender.x) + Math.abs(u.y - defender.y) === 1);
    for (const victim of splash) {
      const dmg = Math.max(1, Math.ceil(result.dmg * 0.4));
      victim.hp = Math.max(0, victim.hp - dmg);
      victim.flash = 0.8;
      burst(victim, '#ff9a4d', 12);
      floater(victim, `-${dmg} splash`, '#ffb59a', 20);
      if (attacker.side === 'player') G.battle.damageDealt += dmg; else G.battle.damageTaken += dmg;
      if (victim.hp === 0 && victim.alive) {
        victim.alive = false;
        log(`${victim.name} is routed by the splash.`);
        if (attacker.side === 'player') G.battle.kills++;
      }
    }
    if (splash.length) await sleep(420);
  }

  // Counterattack, if the defender still stands and can reach.
  if (defender.alive && defender.cls !== 'cleric' && !checkEnd(G.battle)) {
    const reach = targetsFrom(G.battle, defender, defender.x, defender.y);
    if (reach.includes(attacker)) {
      log(`${defender.name} counters!`);
      await sleep(220);
      await applyStrike(defender, attacker, defender.x, defender.y);
    }
  }
  G.busy = false;
  if (checkEnd(G.battle)) return endBattle();
  if (attacker.side === 'player') {
    if (attacker.cls === 'rider' && attacker.alive && !G.ui.canto) {
      log(`${attacker.name} may move again (Canto) — or Wait.`);
      attacker.acted = true; // the strike is spent; Canto is movement only
      selectUnit(attacker, { canto: true });
    } else {
      finishUnit(attacker);
    }
  }
}

async function executeHeal(cleric, ally) {
  G.busy = true;
  clearOverlays();
  const a = tileCenter(cleric.px, cleric.py);
  const b = tileCenter(ally.px, ally.py);
  G.projectiles.push({ x0: a.x + 12, y0: a.y - 30, x1: b.x, y1: b.y - 26, t: 0, dur: 0.4, arc: 26, kind: 'heal' });
  sfx.heal();
  await sleep(400);
  const amount = Math.min(11, ally.maxHp - ally.hp);
  ally.hp += amount;
  burst(ally, '#8cf0a8', 18, 60);
  floater(ally, `+${amount}`, '#8cf0a8', 27);
  log(`${cleric.name} mends ${ally.name} for ${amount} HP.`);
  await sleep(460);
  G.busy = false;
  if (cleric.side === 'player') finishUnit(cleric);
}

// --- Phases ----------------------------------------------------------------------------
function endBattle() {
  const state = G.battle;
  G.finalScore = scoreBattle(state);
  deselect();
  G.ui.activeEnemy = null;
  showBanner(state.over === 'win' ? 'VICTORY' : 'DEFEAT',
    state.over === 'win' ? 'The field is yours.' : 'The company is routed.',
    state.over === 'win' ? '#ffd977' : '#ff7a5c', 1700);
  if (state.over === 'win') sfx.victory(); else sfx.defeat();
  setTimeout(() => { if (G.battle === state) G.screen = 'end'; }, G.shotMode ? 0 : 1750);
}

function spawnReinforcements() {
  const state = G.battle;
  for (const wave of state.reinforcements) {
    if (wave.arrived || state.turn < wave.turn) continue;
    wave.arrived = true;
    const names = [];
    for (const [name, cls, x, y, bonus] of wave.units) {
      let spot = { x, y };
      if (unitAt(state, x, y)) {
        outer: for (let r = 1; r < 4; r++) {
          for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx >= 0 && ny >= 0 && nx < BOARD.cols && ny < BOARD.rows &&
                !unitAt(state, nx, ny) && tileAt(state, nx, ny).cost < 99) {
              spot = { x: nx, y: ny }; break outer;
            }
          }
        }
      }
      const fresh = createBattle(state.chapterIdx, 1, null).units
        .find(u => u.side === 'enemy');
      Object.assign(fresh, {
        name, cls, x: spot.x, y: spot.y, px: spot.x, py: spot.y, acted: false, alive: true,
      });
      const base = CLASSES[cls];
      fresh.maxHp = fresh.hp = base.hp + bonus * 2;
      fresh.atk = base.atk + bonus;
      fresh.def = base.def + Math.floor(bonus / 2);
      fresh.move = base.move; fresh.range = base.range.slice();
      fresh.hit = base.hit; fresh.crit = base.crit; fresh.level = 1 + bonus;
      state.units.push(fresh);
      names.push(name);
      burst(fresh, '#cf6a4f', 14, 70);
    }
    log(`Reinforcements! ${names.join(' and ')} enter the field.`);
    showBanner('REINFORCEMENTS', `${names.join(' and ')} join the Thornbound.`, '#ff9a7a', 1500);
  }
}

async function enemyPhase() {
  const state = G.battle;
  G.busy = true;
  deselect();
  state.phase = 'enemy';
  showBanner('ENEMY PHASE', 'The Thornbound moves…', '#ff9a7a', 1300);
  sfx.horn(true);
  await sleep(1250);
  spawnReinforcements();
  await sleep(500);

  for (const unit of sideUnits(state, 'enemy')) {
    if (!unit.alive || checkEnd(state)) break;
    G.ui.activeEnemy = unit;
    G.ui.inspected = unit;
    await sleep(300);
    const plan = planEnemy(state, unit);
    if (plan && plan.path.length > 1) await animatePath(unit, plan.path);
    if (plan && plan.heal && plan.heal.alive) {
      await executeHeal(unit, plan.heal);
    } else if (plan && plan.target && plan.target.alive) {
      await executeAttack(unit, plan.target);
    }
    unit.acted = true;
    await sleep(240);
  }
  G.ui.activeEnemy = null;
  if (checkEnd(state)) { G.busy = false; return endBattle(); }

  // New player phase: fort healing, acted flags reset.
  state.turn++;
  state.phase = 'player';
  for (const unit of state.units) {
    if (!unit.alive) continue;
    unit.acted = false;
    const heal = tileAt(state, unit.x, unit.y).heal;
    if (heal && unit.hp < unit.maxHp) {
      const amount = Math.min(heal, unit.maxHp - unit.hp);
      unit.hp += amount;
      if (unit.side === 'player') {
        floater(unit, `+${amount} fort`, '#8cf0a8', 19);
        log(`${unit.name} recovers ${amount} HP on the fort.`);
      }
    }
  }
  G.busy = false;
  showBanner(`TURN ${state.turn}`, 'Your phase — the company awaits orders.', '#bfe6f5', 1200);
  sfx.horn(false);
  const first = nextReadyUnit();
  if (first) selectUnit(first);
}

function endPlayerPhase() {
  if (G.busy || G.battle.phase !== 'player') return;
  sfx.confirm();
  enemyPhase();
}

// --- Tile clicks -------------------------------------------------------------------------
function clickTile(tile) {
  const state = G.battle, ui = G.ui;
  if (!state || G.busy || state.phase !== 'player' || state.over) return;
  ui.cursor = tile;
  const clicked = unitAt(state, tile.x, tile.y);
  const selected = ui.selected;

  if (selected) {
    // Confirm or switch a forecast target (never during Canto: move only).
    if (!ui.canto && clicked && clicked.side === 'enemy' &&
        targetsFrom(state, selected, selected.x, selected.y).includes(clicked)) {
      if (ui.forecast && ui.forecast.defender === clicked) {
        ui.forecast = null;
        executeAttack(selected, clicked);
      } else {
        ui.forecast = {
          attacker: selected, defender: clicked,
          data: forecast(state, selected, clicked, selected.x, selected.y),
        };
        ui.inspected = clicked;
        sfx.select();
      }
      return;
    }
    // Mend an ally.
    if (!ui.canto && clicked && clicked.side === 'player' && clicked !== selected &&
        healTargetsFrom(state, selected, selected.x, selected.y).includes(clicked)) {
      executeHeal(selected, clicked);
      return;
    }
    // Move.
    if (ui.moveTiles && ui.moveTiles.has(key(tile.x, tile.y)) && !clicked) {
      const node = ui.moveTiles.get(key(tile.x, tile.y));
      if (node.path.length > 1) { moveSelectedTo(node); return; }
    }
    if (clicked === selected) {
      // Clicking yourself after moving = Wait; before moving = keep selected.
      if (ui.movedFrom || ui.canto) finishUnit(selected);
      return;
    }
  }

  if (clicked && clicked.side === 'player' && !clicked.acted) {
    selectUnit(clicked);
  } else if (clicked) {
    deselect();
    ui.inspected = clicked;
    sfx.select();
  } else {
    deselect();
    ui.inspected = null;
  }
}

// --- Buttons & keys ------------------------------------------------------------------------
function onButton(id) {
  if (id === 'start') { sfx.confirm(); startChapter(0, null); }
  else if (id.startsWith('chapter')) {
    const idx = Number(id.slice(7));
    sfx.confirm(); startChapter(idx, chapterSelectCarry(idx));
  }
  else if (id === 'help') { G.returnScreen = G.screen; G.screen = 'help'; sfx.select(); }
  else if (id === 'closeHelp') { G.screen = G.returnScreen === 'help' ? 'title' : G.returnScreen; sfx.cancel(); }
  else if (id === 'endPhase') endPlayerPhase();
  else if (id === 'wait') { if (G.ui.selected && !G.busy) { sfx.confirm(); finishUnit(G.ui.selected); } }
  else if (id === 'undo') { if (!G.busy) undoMove(); }
  else if (id === 'pause') { if (G.screen === 'battle') { G.screen = 'pause'; sfx.select(); } }
  else if (id === 'resume') { G.screen = 'battle'; sfx.confirm(); }
  else if (id === 'restart') { sfx.confirm(); startChapter(G.battle.chapterIdx, G.carryAtStart); }
  else if (id === 'nextChapter') { sfx.confirm(); startChapter(G.battle.chapterIdx + 1, carryFromBattle()); }
  else if (id === 'toTitle') { G.screen = 'title'; G.battle = null; sfx.cancel(); }
  else if (id === 'mute') { G.muted = toggleMute(); }
}

function onClick(point) {
  if (!G.shotMode) startMusic();
  for (const b of G.buttons) {
    if (point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h) {
      onButton(b.id);
      return;
    }
  }
  if (G.screen !== 'battle') return;
  const tile = tileAtPoint(point);
  if (tile) clickTile(tile);
}

function onHover(point) {
  G.mouse = point;
  if (!point || G.screen !== 'battle' || !G.battle) { G.ui.hover = null; return; }
  const tile = tileAtPoint(point);
  G.ui.hover = tile;
  if (tile) G.ui.showCursor = false;
  const ui = G.ui;
  if (tile && ui.selected && ui.moveTiles && ui.moveTiles.has(key(tile.x, tile.y))) {
    ui.pathPreview = ui.moveTiles.get(key(tile.x, tile.y)).path;
  } else {
    ui.pathPreview = null;
  }
  if (tile && !ui.selected) {
    const u = unitAt(G.battle, tile.x, tile.y);
    if (u) ui.inspected = u;
  }
}

function onKey(keyName) {
  const k = keyName.toLowerCase();
  if (k === 'm') { G.muted = toggleMute(); return true; }
  if (G.screen === 'help') {
    if (k === 'escape' || k === 'h') { onButton('closeHelp'); return true; }
    return false;
  }
  if (G.screen === 'title') {
    if (k === 'enter' || k === ' ') { onButton('start'); return true; }
    if (k === 'h') { onButton('help'); return true; }
    return false;
  }
  if (G.screen === 'end') {
    if (k === 'enter') {
      const win = G.battle.over === 'win';
      onButton(win && G.battle.chapterIdx < CHAPTERS.length - 1 ? 'nextChapter' : win ? 'start' : 'restart');
      return true;
    }
    return false;
  }
  // battle / pause
  if (k === 'h') { onButton('help'); return true; }
  if (k === 'p') { onButton(G.screen === 'pause' ? 'resume' : 'pause'); return true; }
  if (k === 'r') { onButton('restart'); return true; }
  if (G.screen === 'pause') {
    if (k === 'escape') { onButton('resume'); return true; }
    return false;
  }
  const ui = G.ui;
  const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
                  arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (moves[k]) {
    ui.showCursor = true;
    ui.cursor = {
      x: Math.max(0, Math.min(BOARD.cols - 1, ui.cursor.x + moves[k][0])),
      y: Math.max(0, Math.min(BOARD.rows - 1, ui.cursor.y + moves[k][1])),
    };
    if (ui.selected && ui.moveTiles && ui.moveTiles.has(key(ui.cursor.x, ui.cursor.y))) {
      ui.pathPreview = ui.moveTiles.get(key(ui.cursor.x, ui.cursor.y)).path;
    } else ui.pathPreview = null;
    return true;
  }
  if (k === 'enter') { clickTile({ ...ui.cursor }); return true; }
  if (k === 'tab') {
    const next = nextReadyUnit(ui.selected);
    if (next && !G.busy && G.battle.phase === 'player') selectUnit(next);
    return true;
  }
  if (k === ' ') { endPlayerPhase(); return true; }
  if (k === 'escape') {
    if (ui.forecast) { ui.forecast = null; sfx.cancel(); }
    else if (ui.canUndo) undoMove();
    else deselect();
    return true;
  }
  return false;
}

attachInput(canvas, { onClick, onHover, onKey });

// --- Render loop ----------------------------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!G.shotMode) {
    for (const f of G.floaters) f.age += dt;
    G.floaters = G.floaters.filter(f => f.age < f.life);
    for (const p of G.particles) {
      p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 190 * dt;
    }
    G.particles = G.particles.filter(p => p.age < p.life);
    for (const s of G.projectiles) s.t += dt / s.dur;
    G.projectiles = G.projectiles.filter(s => s.t < 1.05);
    if (G.battle) for (const u of G.battle.units) u.flash = Math.max(0, u.flash - dt * 2.4);
    G.shake = Math.max(0, G.shake - dt * 26);
  }
  draw(ctx, G, G.shotMode ? 5000 : now);
  requestAnimationFrame(frame);
}

// Staged screenshot scenes (?shot=cover|title|enemy|victory&seed=n) build a
// real mid-battle state through the same functions play uses.
if (shotMode) {
  stageShot(G, shotMode, { startChapter, selectUnit, chapterSelectCarry, showBanner });
} else {
  G.screen = 'title';
}
G.muted = isMuted();
requestAnimationFrame(frame);

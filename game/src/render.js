// Everything the player sees: terrain art, unit figures, overlays, panels,
// title and end screens. Draws from game state; never changes rules state
// (it only records where the clickable buttons landed this frame).
import { BOARD, CHAPTERS, CLASSES, CONTROLS, PALETTE, PANEL, TERRAIN, VIEW } from './config.js';
import { sideUnits, tileAt, tileChar } from './world.js';

const P = PALETTE;
const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const tileCenter = (x, y) => ({
  x: BOARD.x + x * BOARD.tile + BOARD.tile / 2,
  y: BOARD.y + y * BOARD.tile + BOARD.tile / 2,
});

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, { size = 16, color = P.ink, align = 'left', weight = 600, font = FONT } = {}) {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function wrap(ctx, str, x, y, maxW, lineH, opts = {}) {
  const words = String(str).split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    ctx.font = `${opts.weight || 500} ${opts.size || 14}px ${FONT}`;
    if (ctx.measureText(trial).width > maxW && line) {
      text(ctx, line, x, yy, opts); line = word; yy += lineH;
    } else line = trial;
  }
  if (line) text(ctx, line, x, yy, opts);
  return yy + lineH;
}

function button(ctx, G, id, x, y, w, h, label, { enabled = true, primary = false, size = 16 } = {}) {
  const hover = G.mouse && G.mouse.x >= x && G.mouse.x <= x + w && G.mouse.y >= y && G.mouse.y <= y + h;
  rr(ctx, x, y, w, h, 9);
  ctx.fillStyle = !enabled ? '#3a2d1e' : primary ? (hover ? '#c98f2e' : '#a8741f') : (hover ? '#4a3520' : '#38281a');
  ctx.fill();
  ctx.strokeStyle = primary ? P.gold : P.panelEdge;
  ctx.lineWidth = primary ? 2 : 1.5;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1,
    { size, align: 'center', weight: 800, color: enabled ? (primary ? '#fff6dd' : P.ink) : P.faint });
  if (enabled) G.buttons.push({ id, x, y, w, h });
}

// --- Terrain -----------------------------------------------------------------
function drawTile(ctx, state, x, y, time) {
  const px = BOARD.x + x * BOARD.tile, py = BOARD.y + y * BOARD.tile, t = BOARD.tile;
  const ch = tileChar(state, x, y);
  const h = state.rng.hash(x, y, state.chapterIdx * 7 + 3);
  const checker = (x + y) % 2 === 0;
  let base = checker ? '#5d7a3a' : '#557136';
  if (ch === '~') base = '#2c5f7c';
  if (ch === '=') base = checker ? '#9a7c4e' : '#93764a';
  if (ch === 'B') base = '#7c5a36';
  if (ch === 'T') base = '#6e6a5e';
  if (ch === 'R') base = checker ? '#6b6248' : '#645c44';
  if (ch === 'H') base = checker ? '#7a7c3e' : '#72753a';
  ctx.fillStyle = base;
  ctx.fillRect(px, py, t, t);
  // Speckle so flat tiles still read as ground.
  ctx.fillStyle = 'rgba(0,0,0,0.10)';
  for (let i = 0; i < 4; i++) {
    const sx = px + 6 + state.rng.hash(x, y, i * 13 + 1) * (t - 12);
    const sy = py + 6 + state.rng.hash(x, y, i * 29 + 5) * (t - 12);
    ctx.fillRect(sx, sy, 3, 2);
  }
  if (ch === '.') {
    ctx.strokeStyle = 'rgba(190,220,130,0.5)'; ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) {
      const gx = px + 10 + state.rng.hash(x, y, i * 7 + 2) * (t - 20);
      const gy = py + t - 8 - state.rng.hash(x, y, i * 11 + 4) * 14;
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 2, gy - 6);
      ctx.moveTo(gx + 3, gy); ctx.lineTo(gx + 5, gy - 7); ctx.stroke();
    }
    if (h > 0.86) { // a lone wildflower patch
      ctx.fillStyle = '#e8d06a';
      ctx.beginPath(); ctx.arc(px + 18 + h * 20, py + 16, 2.4, 0, 7); ctx.arc(px + 26 + h * 20, py + 22, 2, 0, 7); ctx.fill();
    }
  } else if (ch === 'F') {
    const trees = [[20, 40, 1], [42, 34, 0.85], [31, 50, 0.7]];
    for (const [ox, oy, s] of trees) {
      const cx = px + ox, cy = py + oy;
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ctx.ellipse(cx, cy + 4, 13 * s, 4.5 * s, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#5a4028'; ctx.fillRect(cx - 2 * s, cy - 8 * s, 4 * s, 10 * s);
      for (let tier = 0; tier < 3; tier++) {
        const w = (15 - tier * 3.6) * s, top = cy - (14 + tier * 10) * s;
        ctx.fillStyle = tier === 2 ? '#2f5d33' : '#274f2c';
        ctx.beginPath();
        ctx.moveTo(cx - w, top + 13 * s); ctx.lineTo(cx, top); ctx.lineTo(cx + w, top + 13 * s);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = 'rgba(160,220,150,0.35)';
      ctx.beginPath(); ctx.moveTo(cx, cy - 34 * s); ctx.lineTo(cx + 5 * s, cy - 22 * s); ctx.lineTo(cx, cy - 22 * s); ctx.fill();
    }
  } else if (ch === 'H') {
    ctx.fillStyle = '#8a8548';
    ctx.beginPath(); ctx.ellipse(px + 32, py + 44, 26, 15, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#97904f';
    ctx.beginPath(); ctx.ellipse(px + 32, py + 40, 18, 11, 0, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = 'rgba(60,55,25,0.55)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(px + 32, py + 46, 24, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    ctx.fillStyle = '#6e6a5e';
    ctx.beginPath(); ctx.moveTo(px + 44, py + 52); ctx.lineTo(px + 52, py + 40); ctx.lineTo(px + 58, py + 52); ctx.closePath(); ctx.fill();
  } else if (ch === '~') {
    const grad = ctx.createLinearGradient(px, py, px, py + t);
    grad.addColorStop(0, '#33708f'); grad.addColorStop(1, '#26536e');
    ctx.fillStyle = grad; ctx.fillRect(px, py, t, t);
    ctx.strokeStyle = 'rgba(190,230,250,0.55)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 14 + i * 18 + Math.sin(time / 700 + x * 1.3 + i * 2) * 2;
      ctx.beginPath();
      ctx.moveTo(px + 6, wy);
      ctx.quadraticCurveTo(px + 20, wy - 5, px + 34, wy);
      ctx.quadraticCurveTo(px + 46, wy + 5, px + 58, wy);
      ctx.stroke();
    }
  } else if (ch === 'B') {
    ctx.fillStyle = '#2c5f7c'; ctx.fillRect(px, py, t, t);
    ctx.fillStyle = '#8a653c'; ctx.fillRect(px, py + 8, t, t - 16);
    ctx.strokeStyle = 'rgba(60,38,18,0.8)'; ctx.lineWidth = 2;
    for (let i = 1; i < 5; i++) {
      ctx.beginPath(); ctx.moveTo(px + i * 13, py + 8); ctx.lineTo(px + i * 13, py + t - 8); ctx.stroke();
    }
    ctx.fillStyle = '#6e4f2c';
    ctx.fillRect(px, py + 4, t, 6); ctx.fillRect(px, py + t - 10, t, 6);
  } else if (ch === '=') {
    ctx.fillStyle = 'rgba(255,240,200,0.16)';
    ctx.beginPath(); ctx.ellipse(px + 32, py + 32, 26, 12, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(90,65,35,0.5)';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(px + 12 + state.rng.hash(x, y, i * 17) * 40, py + 14 + state.rng.hash(x, y, i * 23) * 36, 2.6, 0, 7);
      ctx.fill();
    }
  } else if (ch === 'T') {
    ctx.fillStyle = '#7d7868'; ctx.fillRect(px + 7, py + 14, t - 14, t - 14);
    ctx.fillStyle = '#8d8878'; ctx.fillRect(px + 7, py + 14, t - 14, 10);
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 8 + i * 13, py + 6, 8, 10);
    ctx.strokeStyle = 'rgba(40,38,30,0.6)'; ctx.lineWidth = 1.6;
    ctx.strokeRect(px + 7, py + 14, t - 14, t - 14);
    ctx.beginPath(); ctx.moveTo(px + 7, py + 34); ctx.lineTo(px + t - 7, py + 34); ctx.stroke();
    ctx.fillStyle = '#3a2c1c';
    ctx.beginPath(); ctx.arc(px + 32, py + 52, 8, Math.PI, 0); ctx.fillRect(px + 24, py + 52, 16, 6); ctx.fill();
    ctx.fillStyle = P.gold;
    ctx.beginPath(); ctx.moveTo(px + 32, py + 2); ctx.lineTo(px + 44, py + 7); ctx.lineTo(px + 32, py + 12); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#4a3520'; ctx.beginPath(); ctx.moveTo(px + 32, py + 2); ctx.lineTo(px + 32, py + 16); ctx.stroke();
  } else if (ch === 'R') {
    ctx.fillStyle = '#7a7260';
    ctx.fillRect(px + 8, py + 26, 20, 30); ctx.fillRect(px + 36, py + 36, 18, 20);
    ctx.fillStyle = '#8a8270';
    ctx.fillRect(px + 8, py + 26, 20, 6); ctx.fillRect(px + 36, py + 36, 18, 5);
    ctx.beginPath(); ctx.moveTo(px + 8, py + 26); ctx.lineTo(px + 18, py + 16); ctx.lineTo(px + 28, py + 26); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(45,40,30,0.65)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(px + 12, py + 40); ctx.lineTo(px + 24, py + 40);
    ctx.moveTo(px + 40, py + 47); ctx.lineTo(px + 50, py + 47); ctx.stroke();
    ctx.fillStyle = '#4c4436';
    ctx.fillRect(px + 14, py + 44, 8, 12);
  }
  ctx.strokeStyle = 'rgba(20,26,12,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, t - 1, t - 1);
}

// --- Unit figures --------------------------------------------------------------
// One figure painter for board, panel portrait and title roster. (cx, feetY)
// is the ground point; s scales a 64px tile figure.
export function drawFigure(ctx, unit, cx, feetY, s, time) {
  const player = unit.side === 'player';
  const main = player ? P.player : P.enemy;
  const dark = player ? P.playerDark : P.enemyDark;
  const trim = player ? P.playerTrim : P.enemyTrim;
  const skin = player ? '#eec39a' : '#d9a37e';
  const bob = Math.sin(time / 480 + unit.id * 1.7) * 1.1 * s;
  ctx.save();
  ctx.translate(cx + (unit.lungeX || 0) * s, feetY + bob);
  ctx.scale(s * (unit.boss ? 1.14 : 1), s * (unit.boss ? 1.14 : 1));
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(0, 2, 17, 5, 0, 0, 7); ctx.fill();

  if (unit.cls === 'rider') {
    // Horse: body, neck and head, legs, tail, saddle.
    ctx.strokeStyle = player ? '#6e4f30' : '#4c3423'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (const [lx, ly] of [[-11, -2], [-6, 0], [8, 0], [13, -2]]) {
      ctx.beginPath(); ctx.moveTo(lx, -13); ctx.lineTo(lx + (ly ? 2 : -1), ly); ctx.stroke();
    }
    ctx.fillStyle = player ? '#8a653c' : '#5f4230';
    ctx.beginPath(); ctx.ellipse(0, -17, 18, 9.5, 0, 0, 7); ctx.fill();
    ctx.beginPath(); // neck + head
    ctx.moveTo(11, -22); ctx.lineTo(21, -34); ctx.lineTo(28, -31); ctx.lineTo(24, -24); ctx.lineTo(16, -14);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3c2a18';
    ctx.beginPath(); ctx.moveTo(19, -35); ctx.lineTo(22, -40); ctx.lineTo(24, -34); ctx.closePath(); ctx.fill(); // ear
    ctx.strokeStyle = '#3c2a18'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-17, -20); ctx.quadraticCurveTo(-24, -12, -21, -3); ctx.stroke(); // tail
    ctx.fillStyle = dark; ctx.fillRect(-8, -27, 15, 7); // saddle blanket
    ctx.fillStyle = trim; ctx.fillRect(-8, -21.5, 15, 2);
  }

  const hipY = unit.cls === 'rider' ? -24 : 0;
  // Cloak / robe body.
  ctx.fillStyle = main;
  ctx.beginPath();
  ctx.moveTo(-11, hipY);
  ctx.quadraticCurveTo(-13, hipY - 22, -7, hipY - 30);
  ctx.lineTo(7, hipY - 30);
  ctx.quadraticCurveTo(13, hipY - 22, 11, hipY);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(2, hipY); ctx.quadraticCurveTo(4, hipY - 16, 7, hipY - 30);
  ctx.lineTo(11, hipY); ctx.closePath(); ctx.fill();
  ctx.fillStyle = trim; ctx.fillRect(-8, hipY - 17, 16, 3); // belt / sash
  if (unit.cls === 'cleric') { ctx.fillStyle = '#f3e9d2'; ctx.fillRect(-3, hipY - 30, 6, 13); }
  if (unit.cls === 'blade') { // breastplate
    ctx.fillStyle = '#aeb8bf';
    ctx.beginPath(); ctx.moveTo(-7, hipY - 30); ctx.lineTo(7, hipY - 30);
    ctx.lineTo(5, hipY - 18); ctx.lineTo(-5, hipY - 18); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8d979f'; ctx.fillRect(-1, hipY - 30, 2, 12);
  }

  // Head.
  const headY = hipY - 38;
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(0, headY, 7.5, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath(); ctx.arc(-2.6, headY + 0.5, 1.05, 0, 7); ctx.arc(2.6, headY + 0.5, 1.05, 0, 7); ctx.fill();

  // Class headgear + weapon: the silhouette tells the class at a glance.
  ctx.lineCap = 'round';
  if (unit.cls === 'blade') {
    ctx.fillStyle = '#9aa4ab';
    ctx.beginPath(); ctx.arc(0, headY - 1, 8.4, Math.PI, 0); ctx.fill();
    ctx.fillRect(-8.4, headY - 2, 16.8, 3);
    ctx.fillStyle = player ? P.gold : '#5c1f16';
    ctx.beginPath(); ctx.moveTo(-2, headY - 9); ctx.quadraticCurveTo(4, headY - 16, 9, headY - 11);
    ctx.quadraticCurveTo(3, headY - 8, -2, headY - 6); ctx.fill(); // plume
    // Shield on the left arm.
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.moveTo(-19, hipY - 26); ctx.lineTo(-9, hipY - 26); ctx.lineTo(-10, hipY - 10);
    ctx.quadraticCurveTo(-14, hipY - 5, -18, hipY - 10); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = trim; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = trim; ctx.beginPath(); ctx.arc(-14, hipY - 18, 2.4, 0, 7); ctx.fill();
    // Sword raised on the right.
    ctx.strokeStyle = '#dfe6ea'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(11, hipY - 20); ctx.lineTo(22, hipY - 38); ctx.stroke();
    ctx.strokeStyle = P.gold; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(8, hipY - 24); ctx.lineTo(14, hipY - 17); ctx.stroke();
  } else if (unit.cls === 'archer') {
    ctx.fillStyle = player ? '#2f5d33' : '#4a2c20';
    ctx.beginPath(); ctx.arc(0, headY - 1, 8.6, Math.PI * 0.95, Math.PI * 2.05);
    ctx.quadraticCurveTo(0, headY - 14, -8.6, headY - 1); ctx.fill(); // hood
    ctx.beginPath(); ctx.moveTo(-8, headY - 4); ctx.lineTo(-12, hipY - 16); ctx.lineTo(-4, hipY - 20); ctx.closePath(); ctx.fill();
    // Bow held forward.
    ctx.strokeStyle = '#7c5a36'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(13, hipY - 22, 15, -Math.PI * 0.62, Math.PI * 0.62); ctx.stroke();
    ctx.strokeStyle = 'rgba(243,233,210,0.85)'; ctx.lineWidth = 1.2;
    const bx = 13 + 15 * Math.cos(Math.PI * 0.62), by = 15 * Math.sin(Math.PI * 0.62);
    ctx.beginPath(); ctx.moveTo(bx, hipY - 22 - by); ctx.lineTo(bx, hipY - 22 + by); ctx.stroke();
    ctx.strokeStyle = '#dfe6ea'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(4, hipY - 22); ctx.lineTo(24, hipY - 22); ctx.stroke();
    ctx.fillStyle = trim;
    ctx.beginPath(); ctx.moveTo(24, hipY - 25); ctx.lineTo(29, hipY - 22); ctx.lineTo(24, hipY - 19); ctx.closePath(); ctx.fill();
  } else if (unit.cls === 'rider') {
    ctx.fillStyle = '#9aa4ab';
    ctx.beginPath(); ctx.arc(0, headY - 1, 8.2, Math.PI, 0); ctx.fill();
    ctx.fillStyle = trim; ctx.fillRect(-8.2, headY - 2.5, 16.4, 2.6);
    ctx.strokeStyle = '#7c5a36'; ctx.lineWidth = 3; // lance couched forward
    ctx.beginPath(); ctx.moveTo(6, hipY - 14); ctx.lineTo(30, hipY - 24); ctx.stroke();
    ctx.fillStyle = '#dfe6ea';
    ctx.beginPath(); ctx.moveTo(30, hipY - 27); ctx.lineTo(37, hipY - 25); ctx.lineTo(30, hipY - 21); ctx.closePath(); ctx.fill();
    ctx.fillStyle = main; // pennant
    ctx.beginPath(); ctx.moveTo(24, hipY - 22); ctx.lineTo(15, hipY - 18); ctx.lineTo(24, hipY - 15); ctx.closePath(); ctx.fill();
  } else if (unit.cls === 'mage') {
    ctx.fillStyle = player ? '#4b3a78' : '#571f2e';
    ctx.beginPath(); ctx.moveTo(-11, headY - 4); ctx.lineTo(11, headY - 4); ctx.lineTo(3, headY - 26);
    ctx.quadraticCurveTo(0, headY - 30, -3, headY - 24); ctx.closePath(); ctx.fill(); // pointed hat
    ctx.fillRect(-12, headY - 6, 24, 3.4);
    ctx.fillStyle = P.gold; ctx.beginPath(); ctx.arc(3, headY - 25, 2.2, 0, 7); ctx.fill();
    ctx.strokeStyle = '#5a4028'; ctx.lineWidth = 3; // staff
    ctx.beginPath(); ctx.moveTo(13, hipY - 2); ctx.lineTo(16, hipY - 40); ctx.stroke();
    const glow = 0.65 + Math.sin(time / 260 + unit.id) * 0.3;
    ctx.fillStyle = `rgba(255,140,60,${glow})`;
    ctx.beginPath(); ctx.arc(16.5, hipY - 44, 6.5, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd977';
    ctx.beginPath(); ctx.arc(16.5, hipY - 44, 3.2, 0, 7); ctx.fill();
  } else if (unit.cls === 'cleric') {
    ctx.strokeStyle = P.gold; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(0, headY - 4, 7.6, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke(); // circlet
    ctx.fillStyle = '#f3e9d2';
    ctx.beginPath(); ctx.arc(0, headY - 11, 2.4, 0, 7); ctx.fill();
    ctx.strokeStyle = '#7c5a36'; ctx.lineWidth = 3; // mending staff
    ctx.beginPath(); ctx.moveTo(13, hipY - 2); ctx.lineTo(15, hipY - 38); ctx.stroke();
    ctx.strokeStyle = '#a8f0b8'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(15, hipY - 47); ctx.lineTo(15, hipY - 35);
    ctx.moveTo(9.5, hipY - 42); ctx.lineTo(20.5, hipY - 42); ctx.stroke();
  }
  if (unit.boss) { // crown of thorns
    ctx.strokeStyle = '#2c1c10'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(0, headY - 6, 8, Math.PI * 1.02, Math.PI * 1.98); ctx.stroke();
    ctx.fillStyle = '#2c1c10';
    for (let i = 0; i < 5; i++) {
      const a = Math.PI * (1.1 + i * 0.2);
      const sx = Math.cos(a) * 8, sy = headY - 6 + Math.sin(a) * 8;
      ctx.beginPath(); ctx.moveTo(sx - 1.6, sy); ctx.lineTo(sx + Math.cos(a) * 6, sy + Math.sin(a) * 6);
      ctx.lineTo(sx + 1.6, sy); ctx.closePath(); ctx.fill();
    }
  }
  if (unit.flash > 0) {
    ctx.globalAlpha = Math.min(0.75, unit.flash);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(0, hipY - 22, 15, 26, 0, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawUnitOnBoard(ctx, G, unit, time) {
  const c = tileCenter(unit.px, unit.py);
  const feetY = c.y + 24;
  const ui = G.ui;
  if (ui.selected === unit || ui.activeEnemy === unit) {
    ctx.strokeStyle = P.goldBright; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(c.x, feetY + 2, 24 + Math.sin(time / 200) * 2, 8, 0, 0, 7); ctx.stroke();
  } else if (unit.side === 'player' && !unit.acted && G.battle.phase === 'player') {
    ctx.strokeStyle = 'rgba(255,217,119,0.4)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(c.x, feetY + 2, 21, 7, 0, 0, 7); ctx.stroke();
  }
  drawFigure(ctx, unit, c.x, feetY, 1, time);
  if (unit.acted && unit.side === 'player') {
    ctx.fillStyle = 'rgba(30,30,40,0.34)';
    ctx.fillRect(c.x - 26, c.y - 34, 52, 62);
    text(ctx, 'done', c.x, c.y + 34, { size: 11, align: 'center', color: P.dim, weight: 700 });
  }
  // HP bar with the number, readable at thumbnail size.
  const bw = 46, bx = c.x - bw / 2, by = c.y - 42;
  ctx.fillStyle = 'rgba(12,10,8,0.78)';
  rr(ctx, bx - 2, by - 2, bw + 4, 11, 4); ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.55 ? '#69c24a' : frac > 0.28 ? '#e8b64c' : '#e0523a';
  if (frac > 0) { rr(ctx, bx, by, Math.max(4, bw * frac), 7, 3); ctx.fill(); }
  text(ctx, `${unit.hp}`, c.x, by + 4, { size: 10, align: 'center', weight: 900, color: '#ffffff' });
  // Class initial chip.
  ctx.fillStyle = unit.side === 'player' ? P.playerDark : P.enemyDark;
  ctx.beginPath(); ctx.arc(c.x - 24, c.y + 22, 9, 0, 7); ctx.fill();
  ctx.strokeStyle = P.gold; ctx.lineWidth = 1.4; ctx.stroke();
  text(ctx, CLASSES[unit.cls].label[0], c.x - 24, c.y + 23, { size: 11, align: 'center', weight: 900 });
  if (unit.boss) {
    ctx.fillStyle = 'rgba(40,8,8,0.85)';
    rr(ctx, c.x - 44, by - 20, 88, 15, 5); ctx.fill();
    text(ctx, '★ MALACHAR', c.x, by - 12, { size: 10.5, align: 'center', weight: 900, color: '#ffb59a' });
  }
}

// --- Board + overlays ----------------------------------------------------------
function overlayTiles(ctx, tiles, fill, edge) {
  for (const t of tiles) {
    const px = BOARD.x + t.x * BOARD.tile, py = BOARD.y + t.y * BOARD.tile;
    ctx.fillStyle = fill;
    ctx.fillRect(px + 1.5, py + 1.5, BOARD.tile - 3, BOARD.tile - 3);
    ctx.strokeStyle = edge; ctx.lineWidth = 1.6;
    ctx.strokeRect(px + 2, py + 2, BOARD.tile - 4, BOARD.tile - 4);
  }
}

function drawBoard(ctx, G, time) {
  const state = G.battle, ui = G.ui;
  ctx.save();
  if (G.shake > 0) ctx.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);
  // Frame.
  ctx.fillStyle = '#171008';
  rr(ctx, BOARD.x - 8, BOARD.y - 8, BOARD.w + 16, BOARD.h + 16, 12); ctx.fill();
  ctx.strokeStyle = P.panelEdge; ctx.lineWidth = 2; ctx.stroke();

  for (let y = 0; y < BOARD.rows; y++)
    for (let x = 0; x < BOARD.cols; x++) drawTile(ctx, state, x, y, time);

  if (ui.moveTiles) overlayTiles(ctx, [...ui.moveTiles.values()], P.move, P.moveEdge);
  if (ui.attackTiles) overlayTiles(ctx, ui.attackTiles, P.attack, P.attackEdge);
  if (ui.healTiles) overlayTiles(ctx, ui.healTiles, P.heal, P.healEdge);

  // Path preview: dotted gold route with an arrowhead at the destination.
  if (ui.pathPreview && ui.pathPreview.length > 1) {
    ctx.strokeStyle = P.goldBright; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.setLineDash([1, 11]);
    ctx.beginPath();
    ui.pathPreview.forEach((p, i) => {
      const c = tileCenter(p.x, p.y);
      if (i === 0) ctx.moveTo(c.x, c.y); else ctx.lineTo(c.x, c.y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    const last = ui.pathPreview[ui.pathPreview.length - 1];
    const prev = ui.pathPreview[ui.pathPreview.length - 2];
    const c = tileCenter(last.x, last.y);
    const ang = Math.atan2(last.y - prev.y, last.x - prev.x);
    ctx.fillStyle = P.goldBright;
    ctx.beginPath();
    ctx.moveTo(c.x + Math.cos(ang) * 13, c.y + Math.sin(ang) * 13);
    ctx.lineTo(c.x + Math.cos(ang + 2.5) * 10, c.y + Math.sin(ang + 2.5) * 10);
    ctx.lineTo(c.x + Math.cos(ang - 2.5) * 10, c.y + Math.sin(ang - 2.5) * 10);
    ctx.closePath(); ctx.fill();
  }

  // Hover + keyboard cursor.
  const mark = ui.showCursor ? ui.cursor : ui.hover;
  if (mark && state.phase === 'player') {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6;
    ctx.strokeRect(BOARD.x + mark.x * BOARD.tile + 2, BOARD.y + mark.y * BOARD.tile + 2,
      BOARD.tile - 4, BOARD.tile - 4);
  }

  const sorted = state.units.filter(u => u.alive).sort((a, b) => a.py - b.py);
  for (const unit of sorted) drawUnitOnBoard(ctx, G, unit, time);

  // Projectiles in flight.
  for (const shot of G.projectiles) {
    const t = Math.min(1, shot.t);
    const x = shot.x0 + (shot.x1 - shot.x0) * t;
    const y = shot.y0 + (shot.y1 - shot.y0) * t - Math.sin(t * Math.PI) * shot.arc;
    ctx.save(); ctx.translate(x, y);
    ctx.rotate(Math.atan2(shot.y1 - shot.y0, shot.x1 - shot.x0));
    if (shot.kind === 'arrow') {
      ctx.strokeStyle = '#f3e9d2'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(11, 0); ctx.stroke();
      ctx.fillStyle = '#dfe6ea';
      ctx.beginPath(); ctx.moveTo(11, -3.4); ctx.lineTo(17, 0); ctx.lineTo(11, 3.4); ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = shot.kind === 'heal' ? 'rgba(140,255,180,0.9)' : 'rgba(255,150,60,0.95)';
      ctx.beginPath(); ctx.arc(0, 0, 7, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff3c9';
      ctx.beginPath(); ctx.arc(0, 0, 3.4, 0, 7); ctx.fill();
    }
    ctx.restore();
  }

  for (const p of G.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;

  for (const f of G.floaters) {
    const rise = f.age * 42;
    ctx.globalAlpha = Math.max(0, 1 - f.age / f.life);
    ctx.font = `900 ${f.size}px ${FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(20,12,6,0.85)';
    ctx.strokeText(f.str, f.x, f.y - rise);
    ctx.fillStyle = f.color;
    ctx.fillText(f.str, f.x, f.y - rise);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawTopBar(ctx, G) {
  const state = G.battle;
  ctx.fillStyle = '#1b120a';
  ctx.fillRect(0, 0, VIEW.w, 80);
  ctx.fillStyle = P.panelEdge; ctx.fillRect(0, 80, VIEW.w, 2);
  text(ctx, 'EMBERFALL TACTICS', 24, 26, { size: 21, weight: 900, color: P.goldBright });
  text(ctx, state.chapter.title, 24, 54, { size: 15, color: P.dim, weight: 700 });

  // Turn + phase pill.
  const playerPhase = state.phase === 'player';
  rr(ctx, 468, 14, 252, 52, 12);
  ctx.fillStyle = playerPhase ? '#173d52' : '#521f16'; ctx.fill();
  ctx.strokeStyle = playerPhase ? '#4fa8cf' : '#cf6a4f'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, `TURN ${state.turn}`, 594, 30, { size: 15, align: 'center', weight: 900, color: P.dim });
  text(ctx, playerPhase ? 'YOUR PHASE' : 'ENEMY PHASE', 594, 53,
    { size: 21, align: 'center', weight: 900, color: playerPhase ? '#bfe6f5' : '#ffb59a' });

  // Turn order strip: your company, then the enemy force. Acted = dimmed.
  const mine = sideUnits(state, 'player');
  const foes = sideUnits(state, 'enemy');
  text(ctx, 'TURN ORDER', 748, 18, { size: 11, weight: 900, color: P.faint });
  let cx = 762;
  const chip = (unit) => {
    const active = G.ui.selected === unit || G.ui.activeEnemy === unit;
    ctx.beginPath(); ctx.arc(cx, 48, 15, 0, 7);
    ctx.fillStyle = unit.acted ? '#3a2d1e' : (unit.side === 'player' ? P.player : P.enemy);
    ctx.fill();
    ctx.strokeStyle = active ? P.goldBright : P.panelEdge;
    ctx.lineWidth = active ? 3 : 1.6; ctx.stroke();
    text(ctx, CLASSES[unit.cls].label[0], cx, 49,
      { size: 14, align: 'center', weight: 900, color: unit.acted ? P.faint : '#ffffff' });
    if (unit.boss) text(ctx, '★', cx + 12, 34, { size: 12, align: 'center', color: P.goldBright, weight: 900 });
    cx += 34;
  };
  mine.forEach(chip);
  text(ctx, '▶', cx - 4, 48, { size: 15, align: 'center', color: P.gold, weight: 900 });
  cx += 16;
  foes.forEach(chip);
}

// --- Side panel ------------------------------------------------------------------
function panelBox(ctx, x, y, w, h) {
  rr(ctx, x, y, w, h, 11);
  ctx.fillStyle = P.panel; ctx.fill();
  ctx.strokeStyle = P.panelEdge; ctx.lineWidth = 1.6; ctx.stroke();
}

function statLine(ctx, label, value, x, y, w) {
  text(ctx, label, x, y, { size: 12.5, color: P.faint, weight: 900 });
  text(ctx, value, x + w, y, { size: 15, align: 'right', weight: 800 });
}

function drawUnitCard(ctx, G, unit, x, y, w, time) {
  // Portrait.
  rr(ctx, x, y, 86, 118, 9);
  const grad = ctx.createLinearGradient(x, y, x, y + 118);
  grad.addColorStop(0, unit.side === 'player' ? '#274b5e' : '#5e2a22');
  grad.addColorStop(1, '#1b120a');
  ctx.fillStyle = grad; ctx.fill();
  ctx.strokeStyle = P.panelEdge; ctx.stroke();
  ctx.save();
  rr(ctx, x, y, 86, 118, 9); ctx.clip();
  drawFigure(ctx, unit, x + 43, y + 112, 1.55, time);
  ctx.restore();
  const tx = x + 98;
  text(ctx, unit.name + (unit.boss ? ' ★' : ''), tx, y + 14, { size: 23, weight: 900 });
  text(ctx, `${CLASSES[unit.cls].label} · Lv ${unit.level} · ${unit.side === 'player' ? 'Ashen Company' : 'Thornbound'}`,
    tx, y + 38, { size: 13.5, color: P.dim, weight: 700 });
  // HP bar.
  const bw = w - 98;
  rr(ctx, tx, y + 52, bw, 17, 6); ctx.fillStyle = '#171008'; ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.55 ? '#69c24a' : frac > 0.28 ? '#e8b64c' : '#e0523a';
  if (frac > 0) { rr(ctx, tx + 2, y + 54, Math.max(6, (bw - 4) * frac), 13, 5); ctx.fill(); }
  text(ctx, `HP ${unit.hp} / ${unit.maxHp}`, tx + bw / 2, y + 61,
    { size: 13, align: 'center', weight: 900, color: '#ffffff' });
  const colW = (w - 98 - 14) / 2;
  statLine(ctx, 'ATK', unit.atk, tx, y + 88, colW);
  statLine(ctx, 'DEF', unit.def, tx + colW + 14, y + 88, colW);
  statLine(ctx, 'MOVE', unit.move, tx, y + 110, colW);
  statLine(ctx, 'RANGE', unit.range[0] === unit.range[1] ? unit.range[0] : `${unit.range[0]}–${unit.range[1]}`,
    tx + colW + 14, y + 110, colW);
  wrap(ctx, CLASSES[unit.cls].blurb, x, y + 138, w, 17, { size: 13.5, color: P.dim });
}

function drawForecast(ctx, G, x, y, w) {
  const f = G.ui.forecast;
  const { attacker, defender, data } = f;
  text(ctx, '⚔  DAMAGE FORECAST', x, y + 6, { size: 14, weight: 900, color: P.goldBright });
  const row = (unit, stats, yy, label) => {
    text(ctx, `${unit.name} (${CLASSES[unit.cls].label})`, x, yy, { size: 16.5, weight: 900 });
    text(ctx, label, x + w, yy, { size: 12, align: 'right', color: P.faint, weight: 900 });
    if (!stats) {
      text(ctx, 'cannot counter', x, yy + 24, { size: 14.5, color: P.dim });
      return;
    }
    text(ctx, `${stats.dmg} dmg`, x, yy + 24, { size: 19, weight: 900, color: P.bad });
    text(ctx, `${stats.hit}% hit`, x + 96, yy + 24, { size: 15.5, weight: 800 });
    text(ctx, `${stats.crit}% crit`, x + 172, yy + 24, { size: 15.5, weight: 800, color: P.gold });
    if (stats.lethal) text(ctx, 'LETHAL!', x + w, yy + 24, { size: 15, align: 'right', weight: 900, color: P.bad });
    text(ctx, `HP ${unit === attacker ? defender.hp : attacker.hp} → ${Math.max(0, (unit === attacker ? defender.hp : attacker.hp) - stats.dmg)}`,
      x, yy + 46, { size: 13.5, color: P.dim, weight: 700 });
  };
  row(attacker, data.mine, y + 34, 'STRIKES');
  ctx.strokeStyle = P.panelEdge; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(x, y + 96); ctx.lineTo(x + w, y + 96); ctx.stroke();
  row(defender, data.counter, y + 116, 'COUNTERS');
  let yy = y + 184;
  if (data.splash.length) {
    text(ctx, `Ember splash: ${data.splash.map(u => u.name).join(', ')} take ${Math.ceil(data.mine.dmg * 0.4)}`,
      x, yy, { size: 13.5, color: '#ffb59a', weight: 800 });
    yy += 20;
  }
  text(ctx, attacker.side === 'player'
      ? 'Click the foe again (or Enter) to strike'
      : 'The Thornbound strikes — hold the line!',
    x, yy, { size: 13, color: P.gold, weight: 800 });
}

function drawPanel(ctx, G, time) {
  const state = G.battle, ui = G.ui;
  const x = PANEL.x, w = PANEL.w;
  let y = PANEL.y;

  panelBox(ctx, x, y, w, 58);
  text(ctx, 'OBJECTIVE', x + 14, y + 16, { size: 11.5, weight: 900, color: P.faint });
  wrap(ctx, state.chapter.objective, x + 14, y + 37, w - 28, 17, { size: 15.5, weight: 800 });
  const foesLeft = sideUnits(state, 'enemy').length;
  text(ctx, `${foesLeft} foes left`, x + w - 14, y + 16,
    { size: 12.5, align: 'right', weight: 900, color: P.bad });
  y += 66;

  panelBox(ctx, x, y, w, 232);
  if (ui.forecast) {
    drawForecast(ctx, G, x + 14, y + 12, w - 28);
  } else if (ui.inspected) {
    drawUnitCard(ctx, G, ui.inspected, x + 14, y + 14, w - 28, time);
  } else {
    text(ctx, 'Your move, commander.', x + 14, y + 30, { size: 19, weight: 900 });
    wrap(ctx, 'Click a blue unit to see where it can move (blue) and strike (red). ' +
      'Forests, hills, ruins and forts blunt enemy blows — end your move on cover when you can.',
      x + 14, y + 62, w - 28, 19, { size: 14.5, color: P.dim });
    wrap(ctx, 'Archers cannot shoot point-blank. Riders may move again after striking. ' +
      'Mira\'s ember magic splashes foes beside her target, and Tomas mends allies instead of attacking.',
      x + 14, y + 128, w - 28, 19, { size: 14.5, color: P.dim });
  }
  y += 240;

  // Terrain readout for the hovered / cursor tile.
  panelBox(ctx, x, y, w, 62);
  const mark = ui.showCursor ? ui.cursor : (ui.hover || (ui.selected && { x: ui.selected.x, y: ui.selected.y }));
  if (mark) {
    const t = tileAt(state, mark.x, mark.y);
    text(ctx, t.name, x + 14, y + 18, { size: 16, weight: 900, color: P.goldBright });
    text(ctx, `move cost ${t.cost >= 99 ? '—' : t.cost}`, x + w - 14, y + 18,
      { size: 12.5, align: 'right', color: P.dim, weight: 800 });
    text(ctx, t.note, x + 14, y + 42, { size: 13.5, color: P.dim, weight: 600 });
  }
  y += 70;

  panelBox(ctx, x, y, w, 84);
  text(ctx, 'BATTLE LOG', x + 14, y + 15, { size: 11, weight: 900, color: P.faint });
  state.log.slice(-3).forEach((line, i) => {
    let shown = '• ' + line;
    ctx.font = `600 12.5px ${FONT}`;
    while (ctx.measureText(shown).width > w - 28 && shown.length > 8) {
      shown = shown.slice(0, -2).trimEnd() + '…';
    }
    text(ctx, shown, x + 14, y + 36 + i * 17, { size: 12.5, color: i === 2 ? P.ink : P.dim, weight: 600 });
  });
  y += 92;

  const myPhase = state.phase === 'player' && !G.busy;
  button(ctx, G, 'endPhase', x, y, w, 46,
    state.phase === 'player' ? 'END PHASE  (Space)' : 'ENEMY PHASE…',
    { primary: true, enabled: myPhase, size: 17 });
  y += 54;
  const bw = (w - 16) / 3;
  button(ctx, G, 'wait', x, y, bw, 38, 'Wait', { enabled: myPhase && !!ui.selected, size: 14.5 });
  button(ctx, G, 'undo', x + bw + 8, y, bw, 38, 'Undo move', { enabled: myPhase && !!ui.canUndo, size: 14.5 });
  button(ctx, G, 'help', x + (bw + 8) * 2, y, bw, 38, 'Help (H)', { size: 14.5 });
  y += 46;
  button(ctx, G, 'pause', x, y, bw, 38, 'Pause (P)', { size: 14.5 });
  button(ctx, G, 'restart', x + bw + 8, y, bw, 38, 'Restart (R)', { size: 14.5 });
  button(ctx, G, 'mute', x + (bw + 8) * 2, y, bw, 38, G.muted ? 'Unmute (M)' : 'Mute (M)', { size: 14.5 });
}

function drawBanner(ctx, G, time) {
  const b = G.banner;
  if (!b || time > b.until) return;
  const remain = b.until - time;
  const alpha = Math.min(1, remain / 350, (b.total - remain) / 220 + 0.2);
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  const cx = BOARD.x + BOARD.w / 2, cy = BOARD.y + BOARD.h - 96;
  ctx.fillStyle = 'rgba(16,10,6,0.82)';
  rr(ctx, cx - 290, cy - 44, 580, 88, 14); ctx.fill();
  ctx.strokeStyle = b.color; ctx.lineWidth = 2.4; ctx.stroke();
  text(ctx, b.text, cx, cy - 12, { size: 34, align: 'center', weight: 900, color: b.color });
  if (b.sub) text(ctx, b.sub, cx, cy + 22, { size: 16, align: 'center', color: P.ink, weight: 700 });
  ctx.restore();
}

// --- Full screens ----------------------------------------------------------------
function duskBackdrop(ctx, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  grad.addColorStop(0, '#241832');
  grad.addColorStop(0.45, '#5e2f35');
  grad.addColorStop(0.72, '#a85a33');
  grad.addColorStop(1, '#2c1c10');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Low sun + drifting embers.
  ctx.fillStyle = 'rgba(255,190,90,0.9)';
  ctx.beginPath(); ctx.arc(1010, 300, 62, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,220,150,0.35)';
  ctx.beginPath(); ctx.arc(1010, 300, 92, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffd977';
  for (let i = 0; i < 46; i++) {
    const ex = (i * 173 + time / (26 + (i % 5) * 9)) % VIEW.w;
    const ey = VIEW.h - ((i * 97 + time / (14 + (i % 4) * 6)) % VIEW.h);
    ctx.globalAlpha = 0.25 + (i % 4) * 0.16;
    ctx.beginPath(); ctx.arc(ex, ey, 1.6 + (i % 3), 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Mountain silhouettes.
  ctx.fillStyle = '#33203a';
  ctx.beginPath(); ctx.moveTo(0, 430);
  for (const [mx, my] of [[140, 300], [300, 410], [470, 270], [650, 400], [820, 320], [1010, 420], [1160, 310], [1280, 400]]) {
    ctx.lineTo(mx, my);
  }
  ctx.lineTo(VIEW.w, VIEW.h); ctx.lineTo(0, VIEW.h); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#1d120a';
  ctx.beginPath(); ctx.moveTo(0, 540);
  for (const [mx, my] of [[200, 480], [430, 545], [700, 475], [950, 550], [1280, 490]]) ctx.lineTo(mx, my);
  ctx.lineTo(VIEW.w, VIEW.h); ctx.lineTo(0, VIEW.h); ctx.closePath(); ctx.fill();
}

const rosterUnit = (cls, side, id) => ({ cls, side, id, boss: false, lungeX: 0, flash: 0 });

function drawTitle(ctx, G, time) {
  duskBackdrop(ctx, time);
  text(ctx, 'EMBERFALL', VIEW.w / 2, 108, { size: 92, align: 'center', weight: 900, color: '#fff3d9' });
  text(ctx, 'T A C T I C S', VIEW.w / 2, 172, { size: 40, align: 'center', weight: 900, color: P.goldBright });
  text(ctx, 'Five souls of the Ashen Company against the Thornbound — a three-chapter turn-based campaign.',
    VIEW.w / 2, 214, { size: 18, align: 'center', color: '#f0dcbb', weight: 700 });

  // The company, facing the foe.
  const heroes = ['blade', 'archer', 'rider', 'mage', 'cleric'];
  const names = ['Wren · Blade', 'Sable · Archer', 'Orin · Rider', 'Mira · Mage', 'Tomas · Cleric'];
  heroes.forEach((cls, i) => {
    const cx = 268 + i * 128;
    drawFigure(ctx, rosterUnit(cls, 'player', i + 1), cx, 392, 1.7, time);
    text(ctx, names[i], cx, 420, { size: 14.5, align: 'center', weight: 800, color: '#d9ecf5' });
  });
  text(ctx, 'VS', 928, 352, { size: 30, align: 'center', weight: 900, color: P.goldBright });
  ['blade', 'mage', 'rider'].forEach((cls, i) => {
    const cx = 1006 + i * 104;
    drawFigure(ctx, { ...rosterUnit(cls, 'enemy', i + 11), boss: i === 1 }, cx, 392, 1.7, time);
  });
  text(ctx, 'The Thornbound', 1110, 420, { size: 14.5, align: 'center', weight: 800, color: '#f6c9a8' });

  button(ctx, G, 'start', VIEW.w / 2 - 190, 452, 380, 58, '▶  BEGIN THE CAMPAIGN', { primary: true, size: 20 });
  CHAPTERS.forEach((ch, i) => {
    button(ctx, G, 'chapter' + i, 236 + i * 276, 528, 260, 48,
      ch.title.replace('Chapter ', 'Ch. '), { size: 14.5 });
  });
  button(ctx, G, 'help', VIEW.w / 2 - 130, 592, 260, 46, 'How to play (H)', { size: 16 });
  text(ctx, 'Mouse + keyboard · blue = move · red = strike · green = mend · terrain is armour',
    VIEW.w / 2, 674, { size: 15, align: 'center', color: '#e8d5ae', weight: 700 });
}

function drawHelp(ctx, G) {
  ctx.fillStyle = 'rgba(10,6,4,0.78)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const x = 150, y = 54, w = VIEW.w - 300, h = VIEW.h - 108;
  panelBox(ctx, x, y, w, h);
  text(ctx, 'HOW TO PLAY', x + w / 2, y + 38, { size: 34, align: 'center', weight: 900, color: P.goldBright });
  let yy = y + 84;
  yy = wrap(ctx, 'Each phase, every unit may move once and act once: strike, mend, or wait. Select a unit ' +
    'to see its blue move range and red strike range; click a tile to move, then a foe to see the ' +
    'damage forecast before you commit. Foes counter when you stand in their range.',
    x + 36, yy, w - 72, 21, { size: 15.5, color: P.ink }) + 8;
  yy = wrap(ctx, 'Positioning is armour: forests, ruins, hills and forts cut the damage and hit chance of ' +
    'anyone attacking you there, and forts mend 4 HP a turn. Hills stretch bows and magic by a tile. ' +
    'Riders may move again after striking (Canto); ember magic splashes foes beside the target; ' +
    'archers cannot shoot point-blank, so screen them with your Blade.',
    x + 36, yy, w - 72, 21, { size: 15.5, color: P.dim }) + 14;

  const colW = (w - 72 - 30) / 2;
  text(ctx, 'THE COMPANY', x + 36, yy, { size: 15, weight: 900, color: P.goldBright });
  text(ctx, 'CONTROLS', x + 36 + colW + 30, yy, { size: 15, weight: 900, color: P.goldBright });
  yy += 24;
  Object.values(CLASSES).forEach((c, i) => {
    text(ctx, `${c.label} — HP ${c.hp} · ATK ${c.atk} · DEF ${c.def} · MOVE ${c.move} · RNG ${c.range[0]}${c.range[1] !== c.range[0] ? '–' + c.range[1] : ''}`,
      x + 36, yy + i * 34, { size: 14.5, weight: 800 });
    text(ctx, c.blurb, x + 36, yy + i * 34 + 16, { size: 12.5, color: P.dim, weight: 600 });
  });
  CONTROLS.forEach(([k, v], i) => {
    text(ctx, k, x + 36 + colW + 30, yy + i * 34, { size: 14.5, weight: 900, color: P.gold });
    wrap(ctx, v, x + 36 + colW + 30, yy + i * 34 + 16, colW, 15, { size: 12.5, color: P.dim });
  });
  yy += 5 * 34 + 22;
  const terrainLine = Object.entries(TERRAIN)
    .filter(([ch]) => ch !== '.')
    .map(([, t]) => `${t.name}: ${t.note}`).join('   ');
  wrap(ctx, terrainLine, x + 36, yy, w - 72, 19, { size: 13, color: P.dim });
  button(ctx, G, 'closeHelp', x + w / 2 - 110, y + h - 64, 220, 46, 'Back (Esc)', { primary: true, size: 16 });
}

function drawPause(ctx, G) {
  ctx.fillStyle = 'rgba(10,6,4,0.72)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const x = VIEW.w / 2 - 210, y = 190, w = 420;
  panelBox(ctx, x, y, w, 330);
  text(ctx, 'PAUSED', VIEW.w / 2, y + 52, { size: 40, align: 'center', weight: 900, color: P.goldBright });
  text(ctx, G.battle.chapter.title + ` · Turn ${G.battle.turn}`, VIEW.w / 2, y + 92,
    { size: 16, align: 'center', color: P.dim, weight: 700 });
  button(ctx, G, 'resume', x + 60, y + 124, w - 120, 50, 'Resume (P)', { primary: true, size: 17 });
  button(ctx, G, 'restart', x + 60, y + 188, w - 120, 50, 'Restart chapter (R)', { size: 16 });
  button(ctx, G, 'toTitle', x + 60, y + 252, w - 120, 50, 'Abandon to title', { size: 16 });
}

function drawEnd(ctx, G, time) {
  duskBackdrop(ctx, time);
  const state = G.battle;
  const win = state.over === 'win';
  const campaignDone = win && state.chapterIdx === CHAPTERS.length - 1;
  const score = G.finalScore;
  ctx.fillStyle = 'rgba(16,10,6,0.72)';
  rr(ctx, VIEW.w / 2 - 360, 92, 720, 520, 16); ctx.fill();
  ctx.strokeStyle = P.panelEdge; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, campaignDone ? 'THE THORNBOUND FALLS' : win ? 'VICTORY' : 'THE COMPANY FALLS',
    VIEW.w / 2, 152, { size: 46, align: 'center', weight: 900, color: win ? P.goldBright : P.bad });
  text(ctx, campaignDone
      ? 'Malachar\'s crown of thorns burns to ash. The ford, the road and the hill are free.'
      : win ? `${state.chapter.title} is won. The company rests, mends, and marches on.`
      : 'The embers gutter out on this field. Regroup and try the chapter again.',
    VIEW.w / 2, 196, { size: 16.5, align: 'center', color: P.ink, weight: 700 });

  // Survivors (or the fallen) in a row.
  const heroes = state.units.filter(u => u.side === 'player');
  heroes.forEach((u, i) => {
    const cx = VIEW.w / 2 - 256 + i * 128;
    ctx.globalAlpha = u.alive ? 1 : 0.35;
    drawFigure(ctx, u, cx, 330, 1.6, time);
    ctx.globalAlpha = 1;
    text(ctx, u.alive ? `${u.name} · ${u.hp} HP` : `${u.name} · fallen`, cx, 356,
      { size: 14, align: 'center', weight: 800, color: u.alive ? P.ink : P.faint });
  });

  if (score) {
    const stats = [
      ['Turns taken', state.turn], ['Foes routed', state.kills],
      ['Damage dealt', state.damageDealt], ['Damage taken', state.damageTaken],
      ['Company standing', `${score.standing} / 5`], ['Score', score.points],
    ];
    stats.forEach(([label, value], i) => {
      const col = i % 3, rowI = Math.floor(i / 3);
      const sx = VIEW.w / 2 - 300 + col * 210;
      text(ctx, label.toUpperCase(), sx, 404 + rowI * 56, { size: 11.5, weight: 900, color: P.faint });
      text(ctx, String(value), sx, 428 + rowI * 56, { size: 24, weight: 900 });
    });
    // Rank seal.
    ctx.beginPath(); ctx.arc(VIEW.w / 2 + 268, 428, 44, 0, 7);
    ctx.fillStyle = '#a8741f'; ctx.fill();
    ctx.strokeStyle = P.goldBright; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, score.rank, VIEW.w / 2 + 268, 430, { size: 44, align: 'center', weight: 900, color: '#fff6dd' });
    text(ctx, 'RANK', VIEW.w / 2 + 268, 486, { size: 11, align: 'center', weight: 900, color: P.faint });
  }

  if (win && !campaignDone) {
    button(ctx, G, 'nextChapter', VIEW.w / 2 - 310, 528, 300, 54, '▶  NEXT CHAPTER', { primary: true, size: 18 });
    button(ctx, G, 'toTitle', VIEW.w / 2 + 10, 528, 300, 54, 'Back to title', { size: 16 });
  } else if (!win) {
    button(ctx, G, 'restart', VIEW.w / 2 - 310, 528, 300, 54, '↻  RETRY CHAPTER', { primary: true, size: 18 });
    button(ctx, G, 'toTitle', VIEW.w / 2 + 10, 528, 300, 54, 'Back to title', { size: 16 });
  } else {
    button(ctx, G, 'start', VIEW.w / 2 - 310, 528, 300, 54, '▶  NEW CAMPAIGN', { primary: true, size: 18 });
    button(ctx, G, 'toTitle', VIEW.w / 2 + 10, 528, 300, 54, 'Back to title', { size: 16 });
  }
}

export function draw(ctx, G, time) {
  G.buttons = [];
  ctx.clearRect(0, 0, VIEW.w, VIEW.h);
  if (G.screen === 'title') {
    drawTitle(ctx, G, time);
  } else if (G.screen === 'end') {
    drawEnd(ctx, G, time);
  } else {
    ctx.fillStyle = '#20160d';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    drawTopBar(ctx, G);
    drawBoard(ctx, G, time);
    drawPanel(ctx, G, time);
    drawBanner(ctx, G, time);
    if (G.screen === 'pause') drawPause(ctx, G);
  }
  if (G.screen === 'help') drawHelp(ctx, G);
}

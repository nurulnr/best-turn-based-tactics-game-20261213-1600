// Mouse and keyboard translation. This file knows where pixels and keys are;
// main.js decides what a click or key means for the battle.
import { BOARD, VIEW } from './config.js';

export function canvasPoint(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (VIEW.w / rect.width),
    y: (event.clientY - rect.top) * (VIEW.h / rect.height),
  };
}

export function tileAtPoint(point) {
  const x = Math.floor((point.x - BOARD.x) / BOARD.tile);
  const y = Math.floor((point.y - BOARD.y) / BOARD.tile);
  if (x < 0 || y < 0 || x >= BOARD.cols || y >= BOARD.rows) return null;
  return { x, y };
}

export function attachInput(canvas, actions) {
  canvas.addEventListener('mousemove', (event) => {
    actions.onHover(canvasPoint(canvas, event));
  });
  canvas.addEventListener('mouseleave', () => actions.onHover(null));
  canvas.addEventListener('click', (event) => {
    actions.onClick(canvasPoint(canvas, event));
  });
  window.addEventListener('keydown', (event) => {
    const handled = actions.onKey(event.key, event);
    if (handled) event.preventDefault();
  });
}

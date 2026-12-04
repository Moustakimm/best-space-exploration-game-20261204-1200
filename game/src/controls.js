// Controls: keyboard thrust, mouse navigation and scanning.
// Arrow keys / WASD fly the ship; a mouse click sets a nav point the ship
// steers to on its own; clicking a planet targets it, E (or clicking a
// planet in range) scans it. Enter starts, R restarts.

import { SHIP } from './config.js';

export function createControls(canvas) {
  const keys = new Set();
  const controls = {
    keys,
    mouse: { x: 0, y: 0, down: false, clicked: false, worldX: 0, worldY: 0 },
    // Filled in by boot.js each frame: screen point -> world point.
    toWorld: (sx, sy) => ({ x: sx, y: sy }),
  };

  function keyName(e) {
    return e.key.toLowerCase();
  }
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    keys.add(keyName(e));
  });
  window.addEventListener('keyup', (e) => keys.delete(keyName(e)));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    controls.mouse.x = (e.clientX - rect.left) * (canvas.width / rect.width);
    controls.mouse.y = (e.clientY - rect.top) * (canvas.height / rect.height);
  });
  canvas.addEventListener('mousedown', (e) => {
    controls.mouse.down = true;
    const rect = canvas.getBoundingClientRect();
    const sx = (e.clientX - rect.left) * (canvas.width / rect.width);
    const sy = (e.clientY - rect.top) * (canvas.height / rect.height);
    const w = controls.toWorld(sx, sy);
    controls.mouse.worldX = w.x;
    controls.mouse.worldY = w.y;
    controls.mouse.clicked = true;
  });
  window.addEventListener('mouseup', () => { controls.mouse.down = false; });

  return controls;
}

/** Thrust vector from the held keys, -1..1 on each axis. */
export function keyThrust(controls) {
  const k = controls.keys;
  let x = 0; let y = 0;
  if (k.has('arrowleft') || k.has('a')) x -= 1;
  if (k.has('arrowright') || k.has('d')) x += 1;
  if (k.has('arrowup') || k.has('w')) y -= 1;
  if (k.has('arrowdown') || k.has('s')) y += 1;
  if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
  return { x, y };
}

/** True once when a key was pressed since the last check. */
export function pressedOnce(controls, ...names) {
  for (const name of names) {
    if (controls.keys.has(name)) {
      controls.keys.delete(name);
      return true;
    }
  }
  return false;
}

/** True once when the mouse was clicked since the last check. */
export function clickedOnce(controls) {
  if (controls.mouse.clicked) {
    controls.mouse.clicked = false;
    return true;
  }
  return false;
}

/** The planet whose disc the mouse point falls on, or null. */
export function planetAt(world, wx, wy) {
  for (const s of world.systems) {
    if (Math.hypot(s.x - wx, s.y - wy) < s.radius + 26) return s;
  }
  return null;
}

export { SHIP };

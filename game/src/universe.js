// Universe: the game state, its physics and its rules.
// The ship flies with thrust and drift; scanning a planet charts its system,
// spends fuel and writes a line in the discovery log. Run out of fuel and
// the ship is adrift; chart every system and gather enough data to win.

import { SHIP, SYSTEMS, DEPOT, POD_SPOTS, GOAL, WORLD } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_WON = 'won';
export const SCREEN_LOST = 'lost';

export const EVENT_SCANNED = 1;
export const EVENT_WON = 2;
export const EVENT_LOST = 4;
export const EVENT_POD = 8;

/** Small deterministic generator so staged scenes replay the same way. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A fresh universe: ship, systems, pods and an empty log. */
export function createUniverse() {
  const rng = mulberry32(20261204);
  const stars = [];
  for (let i = 0; i < 420; i += 1) {
    stars.push({
      x: rng() * WORLD.width, y: rng() * WORLD.height,
      r: 0.5 + rng() * 1.6, tw: rng() * Math.PI * 2,
      warm: rng() < 0.25,
    });
  }
  return {
    screen: SCREEN_TITLE,
    time: 0,
    ship: {
      x: SHIP.startX, y: SHIP.startY, vx: 0, vy: 0,
      angle: -Math.PI / 2, thrusting: false,
    },
    navTarget: null,
    fuel: SHIP.startFuel,
    data: 0,
    crystals: 0,
    charted: 0,
    systems: SYSTEMS.map((s) => ({ ...s, scanned: false, pulse: 0 })),
    pods: POD_SPOTS.map((p) => ({ ...p, taken: false })),
    log: [],
    targetId: null,
    scanFlash: 0,
    message: '',
    messageUntil: 0,
    stars,
  };
}

export function logLine(world, text) {
  world.log.push(text);
  if (world.log.length > 6) world.log.shift();
}

export function chartedSystems(world) {
  return world.systems.filter((s) => s.scanned).length;
}

/** The nearest unscanned system, or null once the chart is complete. */
export function nextSystem(world) {
  let best = null; let bestD = Infinity;
  for (const s of world.systems) {
    if (s.scanned) continue;
    const d = (s.x - world.ship.x) ** 2 + (s.y - world.ship.y) ** 2;
    if (d < bestD) { bestD = d; best = s; }
  }
  return best;
}

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Scan the targeted system if the ship is close enough and fuel allows. */
export function tryScan(world) {
  if (world.screen !== SCREEN_PLAY) return 0;
  const target = world.systems.find((s) => s.id === world.targetId);
  if (!target || target.scanned) return 0;
  const d = distance(world.ship.x, world.ship.y, target.x, target.y) - target.radius;
  if (d > SHIP.scanRange) {
    logLine(world, `Too far from ${target.name} — close in to scan.`);
    return 0;
  }
  if (world.fuel < SHIP.scanCost) {
    logLine(world, `Not enough fuel to scan ${target.name}.`);
    return 0;
  }
  target.scanned = true;
  target.pulse = 1;
  world.fuel -= SHIP.scanCost;
  world.data += target.data;
  world.crystals += target.crystals;
  world.charted = chartedSystems(world);
  world.scanFlash = 1;
  const gain = `+${target.data} DATA` + (target.crystals ? `, +${target.crystals} CRYSTALS` : '');
  logLine(world, `Scanned ${target.name} — ${target.find} (${gain}).`);
  if (world.charted >= GOAL.systemsToChart && world.data >= GOAL.dataToWin) {
    world.screen = SCREEN_WON;
    logLine(world, 'Chart complete — the Quiet Reach is mapped.');
    return EVENT_SCANNED | EVENT_WON;
  }
  return EVENT_SCANNED;
}

/**
 * One fixed step of the simulation. `thrust` is {x, y} in -1..1 from keys or
 * the autopilot; `nav` is a world point the autopilot steers toward.
 */
export function stepUniverse(world, dt, thrust, nav) {
  world.time += dt;
  if (world.screen !== SCREEN_PLAY) return 0;
  const ship = world.ship;
  let tx = thrust.x; let ty = thrust.y;

  // Mouse navigation: steer toward the clicked point, brake as it nears.
  if (nav && (tx === 0 && ty === 0)) {
    const dx = nav.x - ship.x; const dy = nav.y - ship.y;
    const d = Math.hypot(dx, dy);
    if (d > 26) {
      const want = Math.min(1, d / 220);
      tx = (dx / d) * want; ty = (dy / d) * want;
      if (d < 90) { ship.vx *= 0.94; ship.vy *= 0.94; }
    } else {
      world.navTarget = null;
    }
  }

  ship.thrusting = tx !== 0 || ty !== 0;
  if (ship.thrusting) {
    ship.angle = Math.atan2(ty, tx);
    ship.vx += tx * SHIP.thrust * dt;
    ship.vy += ty * SHIP.thrust * dt;
    world.fuel = Math.max(0, world.fuel - dt * 2.2);
  }
  const drag = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= drag; ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.x = Math.max(30, Math.min(WORLD.width - 30, ship.x));
  ship.y = Math.max(30, Math.min(WORLD.height - 30, ship.y));
  if (ship.x === 30 || ship.x === WORLD.width - 30) ship.vx *= -0.4;
  if (ship.y === 30 || ship.y === WORLD.height - 30) ship.vy *= -0.4;

  // Fuel pods drift by and refill the tanks.
  let events = 0;
  for (const pod of world.pods) {
    if (pod.taken) continue;
    if (distance(ship.x, ship.y, pod.x, pod.y) < 34) {
      pod.taken = true;
      world.fuel = Math.min(SHIP.startFuel, world.fuel + 20);
      logLine(world, 'Fuel pod collected (+20 FUEL).');
      events |= EVENT_POD;
    }
  }

  // Docking close to Helios Gate refuels the ship.
  if (distance(ship.x, ship.y, DEPOT.x, DEPOT.y) < DEPOT.refuelRange) {
    if (world.fuel < SHIP.startFuel) {
      world.fuel = Math.min(SHIP.startFuel, world.fuel + dt * 30);
      if (world.messageUntil < world.time) {
        world.message = 'Refuelling at HELIOS GATE…';
        world.messageUntil = world.time + 1.2;
      }
    }
  }

  for (const s of world.systems) if (s.pulse > 0) s.pulse = Math.max(0, s.pulse - dt * 1.4);
  if (world.scanFlash > 0) world.scanFlash = Math.max(0, world.scanFlash - dt * 1.2);

  // Auto-target the nearest unscanned system in scan range.
  let nearest = null; let nearestD = Infinity;
  for (const s of world.systems) {
    if (s.scanned) continue;
    const d = distance(ship.x, ship.y, s.x, s.y) - s.radius;
    if (d < nearestD) { nearestD = d; nearest = s; }
  }
  world.targetId = nearest && nearestD < SHIP.scanRange + 260 ? nearest.id : world.targetId;

  if (world.fuel <= 0 && speed < 12) {
    world.screen = SCREEN_LOST;
    logLine(world, 'Fuel exhausted — the Lumen drifts, adrift in the dark.');
    return EVENT_LOST;
  }
  return events;
}

/** Start a fresh run from the title screen. */
export function startRun(world) {
  const fresh = createUniverse();
  Object.assign(world, fresh);
  world.screen = SCREEN_PLAY;
  logLine(world, 'Lumen away from HELIOS GATE. Chart all 5 systems, gather 100 DATA.');
}

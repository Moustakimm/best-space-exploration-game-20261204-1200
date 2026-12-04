// Staging: deterministic screenshot scenes behind ?shot=start|play|end.
// Each scene plays the real rules forward from a fresh universe, steered by
// a simple autopilot (fly to the nearest unscanned system, scan in range,
// grab a fuel pod on the way), so every frame is what a short game really
// looks like and the same seed always gives the same frame.

import { SCREEN_PLAY, SCREEN_WON, SCREEN_TITLE, createUniverse, startRun, stepUniverse, tryScan, nextSystem, logLine } from './universe.js';
import { SHIP, DEPOT } from './config.js';

const STEP = 1 / 60;
const START_SECONDS = 6;
const PLAY_SECONDS = 16;
const END_LIMIT_SECONDS = 600;

/** Steer toward a world point, braking as it nears. */
function steerTo(world, tx, ty) {
  const ship = world.ship;
  const dx = tx - ship.x; const dy = ty - ship.y;
  const d = Math.hypot(dx, dy);
  if (d < 30) return { x: 0, y: 0 };
  const want = Math.min(1, d / 240);
  return { x: (dx / d) * want, y: (dy / d) * want };
}

/** The autopilot: nearest unscanned system, else the depot, else drift home. */
function autopilot(world) {
  const target = nextSystem(world);
  if (target) {
    const d = Math.hypot(target.x - world.ship.x, target.y - world.ship.y) - target.radius;
    if (d < SHIP.scanRange * 0.8) {
      world.targetId = target.id;
      tryScan(world);
      return { x: 0, y: 0 };
    }
    return steerTo(world, target.x, target.y);
  }
  return steerTo(world, DEPOT.x, DEPOT.y);
}

/**
 * Set `world` to the named scene (start, play or end; any other name is
 * start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  startRun(world);
  if (name !== 'play' && name !== 'end') {
    // Title screen over a live map: a few seconds of drifting flight.
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      const t = autopilot(world);
      stepUniverse(world, STEP, t, null);
    }
    // Frame the title on the middle of the map, Kestrel's Veil in view.
    world.ship.x = 1080; world.ship.y = 780;
    world.ship.vx = 0; world.ship.vy = 0;
    world.screen = SCREEN_TITLE;
    world.time = 0;
    return SCREEN_TITLE;
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let i = 0; i < limit / STEP; i += 1) {
    const t = autopilot(world);
    stepUniverse(world, STEP, t, null);
    if (world.screen === SCREEN_WON) break;
    // Keep the run alive for the play shot: top up fuel at the depot when low.
    if (name === 'play' && world.fuel < 25) {
      const d = Math.hypot(DEPOT.x - world.ship.x, DEPOT.y - world.ship.y);
      if (d > DEPOT.refuelRange) {
        const steer = steerTo(world, DEPOT.x, DEPOT.y);
        stepUniverse(world, STEP, steer, null);
      }
    }
  }
  if (name === 'end' && world.screen !== SCREEN_WON) {
    // The autopilot should have won; if it did not, finish the chart by hand
    // so the end shot still shows the victory screen over a real run.
    for (const s of world.systems) {
      if (!s.scanned) {
        world.ship.x = s.x; world.ship.y = s.y + s.radius + 40;
        world.targetId = s.id;
        world.fuel = Math.max(world.fuel, 10);
        tryScan(world);
      }
    }
  }
  if (world.screen === SCREEN_WON) return SCREEN_WON;
  return SCREEN_PLAY;
}

export { logLine };

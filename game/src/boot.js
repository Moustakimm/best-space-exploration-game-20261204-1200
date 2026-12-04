// Boot: wires the universe, controls and painter together and runs the
// game loop. With ?shot=start|play|end in the URL the game stages one
// deterministic scene instead, for screenshots.

import { VIEW } from './config.js';
import { createUniverse, startRun, stepUniverse, tryScan, SCREEN_TITLE, SCREEN_PLAY } from './universe.js';
import { createControls, keyThrust, pressedOnce, clickedOnce, planetAt } from './controls.js';
import { paint, cameraFor } from './painter.js';
import { stageShot } from './staging.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const world = createUniverse();
const controls = createControls(canvas);
controls.toWorld = (sx, sy) => {
  const cam = cameraFor(world);
  return { x: sx + cam.x, y: sy + cam.y };
};

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  stageShot(shot, world);
  paint(ctx, world);
} else {
  let last = performance.now();
  let beep = null;

  /** A tiny WebAudio blip on a scan; no audio files are loaded. */
  function blip() {
    try {
      beep = beep ?? new (window.AudioContext || window.webkitAudioContext)();
      const osc = beep.createOscillator();
      const gain = beep.createGain();
      osc.frequency.value = 660;
      gain.gain.setValueAtTime(0.08, beep.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, beep.currentTime + 0.25);
      osc.connect(gain).connect(beep.destination);
      osc.start();
      osc.stop(beep.currentTime + 0.25);
    } catch { /* sound is optional */ }
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    if (world.screen === SCREEN_TITLE) {
      if (pressedOnce(controls, 'enter', ' ') || clickedOnce(controls)) startRun(world);
    } else if (world.screen === SCREEN_PLAY) {
      const thrust = keyThrust(controls);
      if (clickedOnce(controls)) {
        const w = { x: controls.mouse.worldX, y: controls.mouse.worldY };
        const planet = planetAt(world, w.x, w.y);
        if (planet) {
          world.targetId = planet.id;
          if (planet.scanned === false) {
            const d = Math.hypot(planet.x - world.ship.x, planet.y - world.ship.y) - planet.radius;
            if (d < 120) { if (tryScan(world)) blip(); }
            else world.navTarget = { x: planet.x, y: planet.y };
          }
        } else {
          world.navTarget = w;
        }
      }
      if (pressedOnce(controls, 'e')) { if (tryScan(world)) blip(); }
      stepUniverse(world, dt, thrust, world.navTarget);
      if (pressedOnce(controls, 'r')) startRun(world);
    } else if (pressedOnce(controls, 'r', 'enter', ' ') || clickedOnce(controls)) {
      startRun(world);
    }

    paint(ctx, world);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// Expose the world for play-testing in the browser console.
window.__starlume = world;

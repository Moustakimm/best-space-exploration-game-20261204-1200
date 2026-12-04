// Painter: everything the game draws — the star map, the ship, the HUD,
// the discovery log and the title / win / lose screens. All art is drawn
// with canvas paths and gradients; no image files are loaded.

import { VIEW, WORLD, SHIP, DEPOT, GOAL } from './config.js';
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_WON, SCREEN_LOST, chartedSystems } from './universe.js';

const FONT = "'Trebuchet MS', 'Segoe UI', Verdana, sans-serif";

/** Camera: keeps the ship in view, clamped to the world edges. */
export function cameraFor(world) {
  const cam = {
    x: world.ship.x - VIEW.width / 2,
    y: world.ship.y - VIEW.height / 2,
  };
  cam.x = Math.max(0, Math.min(WORLD.width - VIEW.width, cam.x));
  cam.y = Math.max(0, Math.min(WORLD.height - VIEW.height, cam.y));
  return cam;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStarfield(ctx, world, cam) {
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Soft nebula washes, fixed to the world.
  const nebulae = [
    { x: 500, y: 500, r: 420, c: 'rgba(64, 48, 120, 0.20)' },
    { x: 2100, y: 1300, r: 460, c: 'rgba(20, 90, 110, 0.18)' },
    { x: 1300, y: 900, r: 520, c: 'rgba(150, 60, 110, 0.14)' },
  ];
  for (const n of nebulae) {
    const g = ctx.createRadialGradient(n.x - cam.x, n.y - cam.y, 0, n.x - cam.x, n.y - cam.y, n.r);
    g.addColorStop(0, n.c);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(n.x - cam.x - n.r, n.y - cam.y - n.r, n.r * 2, n.r * 2);
  }
  for (const s of world.stars) {
    const sx = s.x - cam.x; const sy = s.y - cam.y;
    if (sx < -4 || sx > VIEW.width + 4 || sy < -4 || sy > VIEW.height + 4) continue;
    const tw = 0.55 + 0.45 * Math.sin(world.time * 1.6 + s.tw);
    ctx.globalAlpha = tw;
    ctx.fillStyle = s.warm ? '#ffe6c0' : '#dfeaff';
    ctx.beginPath();
    ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawSystem(ctx, s, cam) {
  // The star sits offset from its planet; the orbit ring joins them.
  const starDX = -170; const starDY = -55;
  const orbitR = Math.hypot(starDX, starDY);
  const sx = s.x + starDX - cam.x; const sy = s.y + starDY - cam.y;
  if (sx < -200 || sx > VIEW.width + 200 || sy < -200 || sy > VIEW.height + 200) {
    // Star off-screen, but the planet may still be visible; fall through.
  }
  // Its star.
  const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, 110);
  glow.addColorStop(0, s.starColor);
  glow.addColorStop(0.25, s.starColor + '55');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - 110, sy - 110, 220, 220);
  ctx.fillStyle = s.starColor;
  ctx.beginPath();
  ctx.arc(sx, sy, 9, 0, Math.PI * 2);
  ctx.fill();
  // Orbit ring.
  ctx.strokeStyle = 'rgba(180, 200, 255, 0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(sx, sy, orbitR, 0, Math.PI * 2);
  ctx.stroke();
  // The planet itself: shaded disc with land patches.
  const px = s.x - cam.x; const py = s.y - cam.y;
  const shade = ctx.createRadialGradient(px - s.radius * 0.35, py - s.radius * 0.35, s.radius * 0.1, px, py, s.radius);
  shade.addColorStop(0, s.color);
  shade.addColorStop(1, s.land);
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.arc(px, py, s.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.arc(px - s.radius * 0.3, py - s.radius * 0.35, s.radius * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(px + s.radius * 0.25, py + s.radius * 0.3, s.radius * 0.2, 0, Math.PI * 2);
  ctx.fill();
  // Scan pulse when freshly charted.
  if (s.pulse > 0) {
    ctx.strokeStyle = `rgba(120, 255, 200, ${s.pulse})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(px, py, s.radius + (1 - s.pulse) * 70, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Name + state, kept inside the frame and clear of the HUD panels.
  const label = s.name + (s.scanned ? '  ✓ CHARTED' : '');
  ctx.font = `bold 15px ${FONT}`;
  const labelW = ctx.measureText(label).width;
  const lx = Math.max(labelW / 2 + 10, Math.min(VIEW.width - labelW / 2 - 10, px));
  const ly = py + s.radius + 22;
  const hud = [
    { x: VIEW.width - 228, y: 48, w: 228, h: 166 },      // minimap
    { x: 0, y: VIEW.height - 200, w: 500, h: 200 },      // discovery log
    { x: VIEW.width - 358, y: VIEW.height - 146, w: 358, h: 146 }, // target card
  ];
  const occluded = hud.some((r) => lx > r.x && lx < r.x + r.w && ly > r.y && ly < r.y + r.h);
  if (!occluded) {
    ctx.textAlign = 'center';
    ctx.fillStyle = s.scanned ? '#8dffc9' : '#e8ecff';
    ctx.fillText(label, lx, ly);
    ctx.font = `12px ${FONT}`;
    ctx.fillStyle = 'rgba(200, 210, 240, 0.75)';
    ctx.fillText(s.star, lx, ly + 16);
  }
  // Scan-range ring around the targeted planet.
  if (s.scanned === false) {
    ctx.strokeStyle = 'rgba(140, 255, 200, 0.25)';
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.arc(px, py, s.radius + SHIP.scanRange, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawDepot(ctx, cam) {
  const x = DEPOT.x - cam.x; const y = DEPOT.y - cam.y;
  ctx.strokeStyle = '#ffd27a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, DEPOT.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 210, 122, 0.85)';
  ctx.font = `bold 12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('⛽', x, y + 5);
  ctx.fillStyle = '#ffe9b0';
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText(DEPOT.name, x, y + DEPOT.radius + 20);
  ctx.strokeStyle = 'rgba(255, 210, 122, 0.3)';
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.arc(x, y, DEPOT.refuelRange, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawPods(ctx, world, cam) {
  for (const pod of world.pods) {
    if (pod.taken) continue;
    const x = pod.x - cam.x; const y = pod.y - cam.y;
    const bob = Math.sin(world.time * 2 + pod.x) * 3;
    ctx.fillStyle = '#7dffb0';
    ctx.beginPath();
    ctx.arc(x, y + bob, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(125, 255, 176, 0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y + bob, 11, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawShip(ctx, world, cam) {
  const ship = world.ship;
  const x = ship.x - cam.x; const y = ship.y - cam.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle);
  // Engine flame while thrusting.
  if (ship.thrusting) {
    const flick = 14 + Math.sin(world.time * 30) * 5;
    const flame = ctx.createLinearGradient(-12, 0, -12 - flick, 0);
    flame.addColorStop(0, 'rgba(255, 200, 90, 0.95)');
    flame.addColorStop(1, 'rgba(255, 90, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-10, -5);
    ctx.lineTo(-12 - flick, 0);
    ctx.lineTo(-10, 5);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a long survey dart, pale gold with a teal canopy.
  ctx.fillStyle = '#e8d9a0';
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-10, -9);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-10, 9);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#57d7e8';
  ctx.beginPath();
  ctx.arc(6, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Nav target marker.
  if (world.navTarget) {
    const nx = world.navTarget.x - cam.x; const ny = world.navTarget.y - cam.y;
    ctx.strokeStyle = 'rgba(255, 220, 130, 0.8)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(nx, ny, 10, 0, Math.PI * 2);
    ctx.moveTo(nx - 16, ny); ctx.lineTo(nx - 6, ny);
    ctx.moveTo(nx + 6, ny); ctx.lineTo(nx + 16, ny);
    ctx.moveTo(nx, ny - 16); ctx.lineTo(nx, ny - 6);
    ctx.moveTo(nx, ny + 6); ctx.lineTo(nx, ny + 16);
    ctx.stroke();
  }
}

function drawHud(ctx, world) {
  ctx.fillStyle = 'rgba(4, 8, 20, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, 52);
  ctx.fillStyle = '#e8ecff';
  ctx.font = `bold 17px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('STARLUME', 16, 33);
  ctx.font = `12px ${FONT}`;
  ctx.fillStyle = 'rgba(200, 210, 240, 0.8)';
  ctx.fillText('SS LUMEN · survey ship', 126, 33);

  const fuelW = 170;
  const fx = 300;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, fx, 16, fuelW, 18, 9); ctx.fill();
  const fuelFrac = Math.max(0, world.fuel / SHIP.startFuel);
  ctx.fillStyle = fuelFrac > 0.3 ? '#ffb84d' : '#ff5d5d';
  roundRect(ctx, fx, 16, fuelW * fuelFrac, 18, 9); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText(`FUEL ${Math.ceil(world.fuel)}`, fx + 6, 30);

  ctx.fillStyle = '#e8ecff';
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText(`◆ DATA ${world.data} / ${GOAL.dataToWin}`, 510, 32);
  ctx.fillStyle = '#bfe9ff';
  ctx.fillText(`⬢ CRYSTALS ${world.crystals}`, 690, 32);
  ctx.fillStyle = world.charted >= GOAL.systemsToChart ? '#8dffc9' : '#e8ecff';
  ctx.fillText(`◎ SYSTEMS ${world.charted} / ${GOAL.systemsToChart}`, 880, 32);
  ctx.fillStyle = 'rgba(200, 210, 240, 0.8)';
  ctx.font = `12px ${FONT}`;
  ctx.fillText(`T+${Math.floor(world.time)}s`, 1160, 32);
}

function drawMinimap(ctx, world) {
  const mw = 200; const mh = 138;
  const mx = VIEW.width - mw - 14; const my = 62;
  ctx.fillStyle = 'rgba(4, 8, 20, 0.72)';
  roundRect(ctx, mx, my, mw, mh, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(180, 200, 255, 0.35)';
  ctx.strokeRect(mx, my, mw, mh);
  const sx = mw / WORLD.width; const sy = mh / WORLD.height;
  for (const s of world.systems) {
    ctx.fillStyle = s.scanned ? '#8dffc9' : s.color;
    ctx.beginPath();
    ctx.arc(mx + s.x * sx, my + s.y * sy, s.scanned ? 5 : 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffd27a';
  ctx.fillRect(mx + DEPOT.x * sx - 3, my + DEPOT.y * sy - 3, 6, 6);
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(mx + world.ship.x * sx, my + world.ship.y * sy, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.beginPath();
  ctx.arc(mx + world.ship.x * sx, my + world.ship.y * sy, 7, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(200, 210, 240, 0.85)';
  ctx.font = `11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('STAR MAP', mx + 8, my + 14);
}

function drawLog(ctx, world) {
  const lw = 460; const lh = 24 + world.log.length * 20 + 8;
  const lx = 14; const ly = VIEW.height - lh - 14;
  ctx.fillStyle = 'rgba(4, 8, 20, 0.72)';
  roundRect(ctx, lx, ly, lw, lh, 8); ctx.fill();
  ctx.fillStyle = '#ffd27a';
  ctx.font = `bold 12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('▸ DISCOVERY LOG', lx + 12, ly + 20);
  ctx.font = `13px ${FONT}`;
  world.log.forEach((line, i) => {
    ctx.fillStyle = i === world.log.length - 1 ? '#ffffff' : 'rgba(220, 228, 255, 0.75)';
    ctx.fillText(line, lx + 12, ly + 42 + i * 20);
  });
  if (world.log.length === 0) {
    ctx.fillStyle = 'rgba(220, 228, 255, 0.6)';
    ctx.fillText('Nothing found yet — fly to a planet and scan it.', lx + 12, ly + 42);
  }
}

function drawTargetCard(ctx, world) {
  const target = world.systems.find((s) => s.id === world.targetId);
  if (!target) return;
  const cw = 330;
  const cx = VIEW.width - cw - 14;
  const cy = VIEW.height - 132;
  ctx.fillStyle = 'rgba(4, 8, 20, 0.78)';
  roundRect(ctx, cx, cy, cw, 118, 8); ctx.fill();
  ctx.strokeStyle = target.scanned ? 'rgba(141, 255, 201, 0.5)' : 'rgba(140, 255, 200, 0.35)';
  ctx.strokeRect(cx, cy, cw, 118);
  ctx.fillStyle = target.color;
  ctx.beginPath();
  ctx.arc(cx + 26, cy + 26, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = `bold 15px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(target.name, cx + 48, cy + 24);
  ctx.fillStyle = 'rgba(200, 210, 240, 0.85)';
  ctx.font = `12px ${FONT}`;
  ctx.fillText(`Star ${target.star} · ${target.data} DATA` + (target.crystals ? ` · ${target.crystals} CRYSTALS` : ''), cx + 48, cy + 42);
  ctx.fillStyle = '#dfe6ff';
  wrapText(ctx, target.blurb, cx + 14, cy + 64, cw - 28, 16);
  ctx.fillStyle = target.scanned ? '#8dffc9' : '#8dffc9';
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillText(target.scanned ? '✓ CHARTED' : 'Press E or click the planet to SCAN  (−5 FUEL)', cx + 14, cy + 104);
}

function wrapText(ctx, text, x, y, maxW, lh) {
  const words = text.split(' ');
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, y);
      line = word; y += lh;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, y);
}

function drawHint(ctx, world) {
  if (world.time > 14 || world.screen !== SCREEN_PLAY) return;
  ctx.fillStyle = 'rgba(4, 8, 20, 0.6)';
  roundRect(ctx, VIEW.width / 2 - 320, VIEW.height - 46, 640, 30, 15); ctx.fill();
  ctx.fillStyle = '#e8ecff';
  ctx.font = `13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('WASD / arrows to fly · click anywhere to set a course · E to scan a planet', VIEW.width / 2, VIEW.height - 26);
}

function drawToast(ctx, world) {
  if (world.time > world.messageUntil) return;
  ctx.fillStyle = 'rgba(4, 8, 20, 0.7)';
  roundRect(ctx, VIEW.width / 2 - 150, 62, 300, 28, 14); ctx.fill();
  ctx.fillStyle = '#ffe9b0';
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(world.message, VIEW.width / 2, 81);
}

function overlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(2, 4, 12, 0.66)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = accent;
  ctx.font = `bold 44px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(title, VIEW.width / 2, 300);
  ctx.fillStyle = '#e8ecff';
  ctx.font = `18px ${FONT}`;
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 350 + i * 30));
}

/** Draw one frame of the game. */
export function paint(ctx, world) {
  const cam = cameraFor(world);
  drawStarfield(ctx, world, cam);
  for (const s of world.systems) drawSystem(ctx, s, cam);
  drawDepot(ctx, cam);
  drawPods(ctx, world, cam);
  drawShip(ctx, world, cam);
  if (world.scanFlash > 0) {
    ctx.fillStyle = `rgba(120, 255, 200, ${world.scanFlash * 0.12})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
  drawHud(ctx, world);
  drawMinimap(ctx, world);
  drawLog(ctx, world);
  drawTargetCard(ctx, world);
  drawHint(ctx, world);
  drawToast(ctx, world);

  if (world.screen === SCREEN_TITLE) {
    overlay(ctx, 'STARLUME', [
      'Chart the Quiet Reach — a survey of five unmapped systems.',
      'Fly the SS Lumen, scan every planet, gather 100 DATA.',
      'WASD / arrows to fly · click to set a course · E to scan · dock at HELIOS GATE to refuel.',
      '',
      'Click or press ENTER to launch.',
    ], '#ffd27a');
  } else if (world.screen === SCREEN_WON) {
    overlay(ctx, 'THE CHART IS COMPLETE', [
      `All ${GOAL.systemsToChart} systems charted · ${world.data} DATA · ${world.crystals} CRYSTALS`,
      'The Quiet Reach is mapped, and the Lumen sails home.',
      '',
      'Press R to fly again.',
    ], '#8dffc9');
  } else if (world.screen === SCREEN_LOST) {
    overlay(ctx, 'ADRIFT', [
      'The tanks ran dry far from any depot.',
      `Charted ${world.charted} of ${GOAL.systemsToChart} systems · ${world.data} DATA gathered.`,
      '',
      'Press R to try again.',
    ], '#ff7d7d');
  }
}

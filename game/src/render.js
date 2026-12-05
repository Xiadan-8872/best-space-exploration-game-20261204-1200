// Canvas rendering: the Drift, the skiff, and the whole HUD. Pure drawing —
// it reads the world and a view (camera, mode, time) and never mutates
// anything, so the same world always draws the same frame.

import { COLORS } from './config.js';

const TAU = Math.PI * 2;

/** A fixed starfield, two parallax layers, so every frame has somewhere to be. */
function makeStars() {
  let seed = 1234567;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const stars = [];
  for (let i = 0; i < 300; i += 1) {
    stars.push({
      x: rnd() * 1600,
      y: rnd() * 1000,
      r: 0.4 + rnd() * 1.3,
      depth: i % 2 === 0 ? 0.25 : 0.5,
      twinkle: rnd() * TAU,
    });
  }
  return stars;
}
const STARS = makeStars();

/** Deterministic wobble for a rock's outline, from its seeded spin. */
function hash(n) {
  const s = Math.sin(n * 12.9898) * 43758.5453;
  return s - Math.floor(s);
}

const KIND_COLORS = {
  beacon: '#ffd76a',
  wreck: '#ff9d5c',
  monolith: '#c9a7ff',
  shard: '#9fdcff',
  cache: '#7dff9e',
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(5, 10, 20, 0.6)';
  roundRect(ctx, x, y, w, h, 4);
  ctx.fill();
  const inner = Math.max(0, Math.min(1, frac));
  if (inner > 0) {
    ctx.fillStyle = color;
    roundRect(ctx, x + 1, y + 1, (w - 2) * inner, h - 2, 3);
    ctx.fill();
  }
  ctx.fillStyle = COLORS.hud;
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w + 8, y + h / 2 + 0.5);
}

function drawStation(ctx, station, time) {
  const { x, y } = station;
  ctx.save();
  ctx.translate(x, y);
  // Docking halo, so the refuel zone reads at a glance.
  ctx.strokeStyle = 'rgba(255, 233, 168, 0.25)';
  ctx.setLineDash([6, 8]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, 130, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  // Ring, spokes, hub.
  ctx.strokeStyle = COLORS.station;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 30, 0, TAU);
  ctx.stroke();
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * TAU + 0.4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 8, Math.sin(a) * 8);
    ctx.lineTo(Math.cos(a) * 30, Math.sin(a) * 30);
    ctx.stroke();
  }
  ctx.fillStyle = COLORS.station;
  ctx.beginPath();
  ctx.arc(0, 0, 8, 0, TAU);
  ctx.fill();
  // Blinking beacon light.
  const blink = 0.5 + 0.5 * Math.sin(time * 2.4);
  ctx.fillStyle = `rgba(255, 92, 92, ${0.35 + 0.65 * blink})`;
  ctx.beginPath();
  ctx.arc(0, -38, 3.5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('BEACONHOME', 0, 40);
  ctx.restore();
}

function drawPlanet(ctx, p, time) {
  ctx.save();
  ctx.translate(p.x, p.y);
  // Survey ring: dashed while uncharted, faint solid once charted.
  ctx.strokeStyle = p.charted ? 'rgba(127, 231, 255, 0.18)' : 'rgba(127, 231, 255, 0.55)';
  ctx.lineWidth = p.charted ? 1 : 1.5;
  ctx.setLineDash(p.charted ? [] : [8, 8]);
  ctx.beginPath();
  ctx.arc(0, 0, p.surveyRadius, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  // Survey progress arc while the skiff is inside the ring.
  if (p.survey > 0 && p.survey < 1) {
    ctx.strokeStyle = COLORS.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, p.surveyRadius, -Math.PI / 2, -Math.PI / 2 + p.survey * TAU);
    ctx.stroke();
  }
  // Body: a lit sphere with seeded surface patches.
  const grad = ctx.createRadialGradient(-p.radius * 0.35, -p.radius * 0.35, p.radius * 0.1, 0, 0, p.radius);
  grad.addColorStop(0, `hsl(${p.hue}, 55%, 62%)`);
  grad.addColorStop(0.7, `hsl(${p.hue}, 58%, 42%)`);
  grad.addColorStop(1, `hsl(${p.hue}, 62%, 26%)`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, p.radius, 0, TAU);
  ctx.fill();
  for (const spot of p.spots) {
    ctx.fillStyle = `rgba(0, 0, 0, ${1 - spot.shade})`;
    ctx.beginPath();
    ctx.ellipse(
      Math.cos(spot.angle) * spot.fromCenter * p.radius,
      Math.sin(spot.angle) * spot.fromCenter * p.radius,
      spot.size * p.radius,
      spot.size * p.radius * 0.6,
      spot.angle,
      0,
      TAU,
    );
    ctx.fill();
  }
  // Nyx wears a ring.
  if (p.ringed) {
    ctx.strokeStyle = 'rgba(215, 230, 255, 0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.radius * 1.7, p.radius * 0.5, -0.35, 0, TAU);
    ctx.stroke();
  }
  // Name, and a charted tick once the world is done.
  ctx.fillStyle = p.charted ? COLORS.accent : COLORS.hud;
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText(p.charted ? `${p.name} ✓` : p.name, 0, -p.radius - 8);
  ctx.restore();
}

function drawAnomaly(ctx, a, time) {
  const color = KIND_COLORS[a.kind] || '#ffffff';
  const pulse = 1 + 0.18 * Math.sin(time * 2 + a.x * 0.01);
  const size = 7 * pulse;
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.globalAlpha = a.scanned ? 0.35 : 0.95;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(size * 0.7, 0);
  ctx.lineTo(0, size);
  ctx.lineTo(-size * 0.7, 0);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  if (a.scan > 0 && a.scan < 1) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 14, -Math.PI / 2, -Math.PI / 2 + a.scan * TAU);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPod(ctx, pod, time) {
  if (pod.taken) return;
  const pulse = 1 + 0.15 * Math.sin(time * 3 + pod.y * 0.02);
  ctx.save();
  ctx.translate(pod.x, pod.y);
  ctx.fillStyle = COLORS.pod;
  ctx.globalAlpha = 0.9;
  const s = 6 * pulse;
  ctx.fillRect(-s, -2, s * 2, 4);
  ctx.fillRect(-2, -s, 4, s * 2);
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawRock(ctx, rock) {
  ctx.save();
  ctx.translate(rock.x, rock.y);
  ctx.fillStyle = '#7a7268';
  ctx.strokeStyle = '#4a443c';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  const n = 7;
  for (let k = 0; k < n; k += 1) {
    const a = (k / n) * TAU + rock.spin;
    const r = rock.radius * (0.72 + 0.28 * hash(rock.spin * 100 + k * 7));
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (k === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawShip(ctx, ship, tether, time) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  // Tether line, from the skiff back to its anchor world.
  if (tether) {
    ctx.strokeStyle = COLORS.tether;
    ctx.lineWidth = 2;
    ctx.shadowColor = COLORS.tether;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(tether.planet.x - ship.x, tether.planet.y - ship.y);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = COLORS.tether;
    ctx.beginPath();
    ctx.arc(tether.planet.x - ship.x, tether.planet.y - ship.y, 4, 0, TAU);
    ctx.fill();
  }
  // Thrust flame, flickering behind the skiff.
  if (ship.thrusting) {
    const flick = 10 + 6 * Math.sin(time * 31) + 3 * Math.sin(time * 57);
    ctx.rotate(ship.angle);
    const grad = ctx.createLinearGradient(-10, 0, -10 - flick - 12, 0);
    grad.addColorStop(0, 'rgba(255, 210, 120, 0.95)');
    grad.addColorStop(1, 'rgba(255, 110, 60, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-10, -5);
    ctx.lineTo(-10 - flick - 10, 0);
    ctx.lineTo(-10, 5);
    ctx.closePath();
    ctx.fill();
    ctx.rotate(-ship.angle);
  }
  // The skiff: a dart with a lit cockpit.
  ctx.rotate(ship.angle);
  ctx.fillStyle = '#eef4ff';
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-10, -9);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-10, 9);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.accent;
  ctx.beginPath();
  ctx.arc(5, 0, 3, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawMinimap(ctx, world, x, y, w, h) {
  ctx.fillStyle = 'rgba(5, 10, 20, 0.6)';
  roundRect(ctx, x, y, w, h, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(143, 163, 200, 0.5)';
  ctx.lineWidth = 1;
  ctx.stroke();
  const scale = w / 5800;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const dot = (wx, wy, r, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx + wx * scale, cy + wy * scale, r, 0, TAU);
    ctx.fill();
  };
  for (const a of world.anomalies) {
    if (!a.scanned) dot(a.x, a.y, 1, 'rgba(159, 220, 255, 0.7)');
  }
  for (const pod of world.pods) {
    if (!pod.taken) dot(pod.x, pod.y, 1.2, COLORS.pod);
  }
  for (const p of world.planets) {
    dot(p.x, p.y, p.charted ? 3 : 2.2, p.charted ? COLORS.accent : `hsl(${p.hue}, 55%, 60%)`);
  }
  dot(world.station.x, world.station.y, 3, COLORS.station);
  dot(world.ship.x, world.ship.y, 3.5, '#ffffff');
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('DRIFT MAP', x + 6, y + 5);
}

function drawHud(ctx, world, days, w) {
  const x = 16;
  let y = 16;
  ctx.textBaseline = 'middle';
  bar(ctx, x, y, 190, 12, world.fuel / 100, world.fuel < 25 ? COLORS.warn : COLORS.fuel, `FUEL ${Math.round(world.fuel)}`);
  y += 20;
  bar(ctx, x, y, 190, 12, world.hull / 100, world.hull < 30 ? COLORS.warn : COLORS.hull, `HULL ${Math.round(world.hull)}`);
  y += 30;
  ctx.fillStyle = COLORS.hud;
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`SCORE ${world.score}`, x, y);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = COLORS.hudDim;
  ctx.fillText(`DAY ${days} · CHARTED ${world.charted}/8 · SCANNED ${world.scanned}/40`, x, y + 20);
  ctx.fillText(`SALVAGE ${world.salvage} · DATA ${world.data}`, x, y + 38);
  // Tether hint, only while the rope is out.
  if (world.tether) {
    ctx.fillStyle = COLORS.tether;
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText(`TETHERED — ${world.tether.planet.name} (release to slingshot)`, x, y + 58);
  }
}

function drawLog(ctx, world, w, h) {
  const entries = world.log.slice(-5);
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  entries.forEach((entry, i) => {
    const alpha = 0.35 + 0.65 * ((i + 1) / entries.length);
    ctx.fillStyle = `rgba(215, 230, 255, ${alpha})`;
    ctx.fillText(`D${entry.day} — ${entry.text}`, 16, h - 40 - (entries.length - 1 - i) * 17);
  });
}

function overlay(ctx, w, h, title, lines, accent) {
  ctx.fillStyle = 'rgba(5, 7, 15, 0.72)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = accent || COLORS.hud;
  ctx.font = '700 52px system-ui, sans-serif';
  ctx.fillText(title, w / 2, h / 2 - 70);
  ctx.fillStyle = COLORS.hud;
  ctx.font = '16px system-ui, sans-serif';
  lines.forEach((line, i) => {
    ctx.fillText(line, w / 2, h / 2 - 10 + i * 26);
  });
}

/**
 * Draw one frame. `view` carries the camera (world units), the mode
 * (title | playing | paused | won | over), the clock, and the canvas size.
 */
export function render(ctx, world, view) {
  const { w, h, camX, camY, zoom, mode, time, days, muted } = view;

  // Sky.
  ctx.fillStyle = COLORS.space;
  ctx.fillRect(0, 0, w, h);
  for (const star of STARS) {
    const sx = (((star.x - camX * star.depth) % 1600) + 1600) % 1600;
    const sy = (((star.y - camY * star.depth) % 1000) + 1000) % 1000;
    if (sx > w || sy > h) continue;
    const tw = 0.6 + 0.4 * Math.sin(time * 1.5 + star.twinkle);
    ctx.fillStyle = `rgba(207, 227, 255, ${0.35 + 0.45 * tw})`;
    ctx.beginPath();
    ctx.arc(sx, sy, star.r, 0, TAU);
    ctx.fill();
  }

  // World space.
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-camX, -camY);
  drawStation(ctx, world.station, time);
  for (const p of world.planets) drawPlanet(ctx, p, time);
  for (const a of world.anomalies) drawAnomaly(ctx, a, time);
  for (const pod of world.pods) drawPod(ctx, pod, time);
  for (const rock of world.rocks) drawRock(ctx, rock);
  drawShip(ctx, world.ship, world.tether, time);
  ctx.restore();

  // Hit flash.
  if (world.hitFlash > 0) {
    ctx.fillStyle = `rgba(255, 60, 60, ${world.hitFlash * 0.22})`;
    ctx.fillRect(0, 0, w, h);
  }

  // HUD, minimap, log, hints.
  drawHud(ctx, world, days, w);
  drawMinimap(ctx, world, w - 206, 16, 190, 150);
  drawLog(ctx, world, w, h);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillText('WASD / arrows thrust · SPACE tether · P pause · M mute · R restart', w - 16, h - 14);
  if (muted) {
    ctx.fillStyle = COLORS.warn;
    ctx.fillText('MUTED', w - 16, h - 34);
  }

  // Overlays.
  if (mode === 'title') {
    overlay(ctx, w, h, 'TETHERLIGHT', [
      'lasso 8 worlds on one tank — the tether is free, thrust is not',
      'Fly inside a world\u2019s dashed ring to survey it · fly close to a glint to scan it',
      'Chart all 8 worlds to complete the mission',
      '',
      'Press SPACE to launch',
    ], COLORS.accent);
  } else if (mode === 'paused') {
    overlay(ctx, w, h, 'PAUSED', ['Press P to resume'], COLORS.hud);
  } else if (mode === 'won') {
    overlay(ctx, w, h, 'THE DRIFT IS CHARTED', [
      `Final score: ${world.score}`,
      `Charted ${world.charted}/8 worlds · scanned ${world.scanned}/40 anomalies · ${days} days`,
      '',
      'Press R to fly again',
    ], COLORS.accent);
  } else if (mode === 'over') {
    overlay(ctx, w, h, 'MISSION LOST', [
      world.overReason,
      `Score: ${world.score} · charted ${world.charted}/8 · scanned ${world.scanned}/40`,
      '',
      'Press R to fly again',
    ], COLORS.warn);
  }
}

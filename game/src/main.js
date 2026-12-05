// TETHERLIGHT's front door: the title screen, the fixed-step loop, the
// camera, and the staged screenshot scenes. The simulation lives in world.js;
// this file only drives it, draws it, and listens to the player.

import { createRandom } from './random.js';
import { STEP } from './config.js';
import { createWorld, missionDays, stepWorld } from './world.js';
import { attachInput, createInput, takePressed, tetherHeld, thrustFromKeys } from './input.js';
import { createAudio } from './audio.js';
import { render } from './render.js';
import { setupShot } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 7) || 7;
const shotName = params.get('shot');

const input = createInput();
attachInput(input, canvas);
const audio = createAudio();
window.addEventListener('pointerdown', () => audio.ensure(), { once: true });
window.addEventListener('keydown', () => audio.ensure(), { once: true });

let world = createWorld(createRandom(seed));
let mode = 'title';
let camX = 0;
let camY = 0;
let zoom = 0.9;
let lastStatus = '';
let lastStatusAt = 0;

if (shotName) {
  setupShot(world, shotName);
  mode = 'shot';
  camX = world.ship.x;
  camY = world.ship.y;
}

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  canvas.width = Math.max(1, Math.round(w * dpr));
  canvas.height = Math.max(1, Math.round(h * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function restart() {
  world = createWorld(createRandom(seed));
  mode = 'playing';
  camX = world.ship.x;
  camY = world.ship.y;
  setStatus('TETHERLIGHT: launched again from Beaconhome.');
}

function setStatus(text) {
  if (text === lastStatus) return;
  lastStatus = text;
  if (statusEl) statusEl.textContent = text;
}

function statusSummary() {
  return `TETHERLIGHT: charted ${world.charted} of 8 worlds, scanned ${world.scanned} of 40 anomalies, ` +
    `fuel ${Math.round(world.fuel)}, hull ${Math.round(world.hull)}, score ${world.score}.`;
}

let prevCharted = world.charted;
let prevScanned = world.scanned;
let prevSalvage = world.salvage;
let prevHull = world.hull;
let prevTether = false;

function playEventSounds() {
  if (world.charted > prevCharted) audio.chart();
  if (world.scanned > prevScanned) audio.scan();
  if (world.salvage > prevSalvage) audio.pickup();
  if (world.hull < prevHull) audio.hit();
  if (world.tether && !prevTether) audio.tether();
  prevCharted = world.charted;
  prevScanned = world.scanned;
  prevSalvage = world.salvage;
  prevHull = world.hull;
  prevTether = !!world.tether;
}

let last = performance.now();
let acc = 0;
let frames = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  const time = now / 1000;
  frames += 1;

  // Edge-triggered keys, consumed once per frame.
  const pressed = takePressed(input);
  if (pressed.includes('KeyM')) {
    audio.setMuted(!audio.muted);
  }
  if (pressed.includes('KeyR')) {
    restart();
  }

  if (mode === 'shot') {
    render(ctx, world, {
      w: canvas.clientWidth,
      h: canvas.clientHeight,
      camX,
      camY,
      zoom,
      mode: world.won ? 'won' : 'playing',
      time,
      days: missionDays(world),
      muted: audio.muted,
    });
    setStatus(`TETHERLIGHT staged scene: ${shotName}.`);
    if (frames >= 2) window.__shotReady = true;
    return;
  }

  if (mode === 'title') {
    if (pressed.includes('Space') || pressed.includes('Enter') || pressed.includes('MouseDown')) {
      audio.ensure();
      mode = 'playing';
    }
    camX = world.station.x + 120 * Math.sin(time * 0.05);
    camY = world.station.y + 80 * Math.cos(time * 0.04);
    render(ctx, world, {
      w: canvas.clientWidth,
      h: canvas.clientHeight,
      camX,
      camY,
      zoom,
      mode: 'title',
      time,
      days: 0,
      muted: audio.muted,
    });
    setStatus('TETHERLIGHT: press Space to launch from Beaconhome.');
    if (frames >= 2) window.__shotReady = true;
    return;
  }

  if (mode === 'playing' && pressed.includes('KeyP')) {
    mode = 'paused';
  } else if (mode === 'paused' && pressed.includes('KeyP')) {
    mode = 'playing';
  }

  if (mode === 'playing') {
    acc += dt;
    let steps = 0;
    while (acc >= STEP && steps < 5) {
      const thrust = thrustFromKeys(input);
      stepWorld(world, STEP, thrust, tetherHeld(input));
      acc -= STEP;
      steps += 1;
    }
    if (steps === 5) acc = 0;
    playEventSounds();
    if (world.won) {
      mode = 'won';
      audio.win();
      setStatus(`TETHERLIGHT: the Drift is charted. Final score ${world.score}.`);
    } else if (world.over) {
      mode = 'over';
      audio.lose();
      setStatus(`TETHERLIGHT: mission lost — ${world.overReason} Score ${world.score}.`);
    }
  }

  // Camera eases after the skiff.
  const follow = 1 - Math.exp(-3 * dt);
  camX += (world.ship.x - camX) * follow;
  camY += (world.ship.y - camY) * follow;

  render(ctx, world, {
    w: canvas.clientWidth,
    h: canvas.clientHeight,
    camX,
    camY,
    zoom,
    mode,
    time,
    days: missionDays(world),
    muted: audio.muted,
  });

  if (mode === 'playing' && now - lastStatusAt > 500) {
    lastStatusAt = now;
    setStatus(statusSummary());
  }
  if (frames >= 2) window.__shotReady = true;
}

requestAnimationFrame(frame);

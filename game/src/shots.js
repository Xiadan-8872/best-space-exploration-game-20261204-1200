// TETHERLIGHT — the screenshot scenes behind ?shot=cover|play|scan|end. Each
// one flies the real rules forward from a fresh world with the autopilot, so the
// frame is what a real game looks like and the same seed always gives the same
// frame. The cover stages a mid-survey moment on purpose: four worlds already
// charted, the skiff tethered to the ringed world Nyx mid-scan, the log full —
// the densest honest frame the game can show.
import { ANOMALY_KINDS, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_WIN } from './render.js';
import { autopilot, createPilotHold } from './autopilot.js';
import { pushLog, releaseTether, stepWorld } from './world.js';

const SCAN_SECONDS = 26;
const END_LIMIT_SECONDS = 600;

/** Run the pilot for `seconds`, or until the mission ends. */
function flyFor(state, seconds) {
  const hold = createPilotHold();
  const steps = Math.floor(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    const controls = autopilot(state, hold);
    stepWorld(state, STEP, controls.thrust, controls.tetherHeld);
    if (state.over || state.won) break;
  }
}

/**
 * Fly until the skiff is close to an uncharted world (so the frame has a planet
 * in it), or `seconds` run out, whichever comes first.
 */
function flyUntilNearPlanet(state, seconds) {
  const hold = createPilotHold();
  const steps = Math.floor(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    const controls = autopilot(state, hold);
    stepWorld(state, STEP, controls.thrust, controls.tetherHeld);
    if (state.over || state.won) break;
    const near = !state.tether && state.planets.some(
      (p) => !p.charted && Math.hypot(p.x - state.ship.x, p.y - state.ship.y) < 320,
    );
    if (near && index > 600) break;
  }
}

/** Stale centre messages from the flight must not haunt a staged frame. */
function clearMessage(state) {
  state.message = '';
  state.messageUntil = 0;
}

/** Chart a world as if the player surveyed it, and log it honestly. */
function chartWorld(state, planet) {
  if (planet.charted) return;
  planet.charted = true;
  state.charted += 1;
  state.data += 10;
  state.score += 100;
  pushLog(state, `${planet.name} charted — ${planet.blurb}. (${state.charted}/8 worlds)`);
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the
 * best score to show. Any unknown name stages the cover.
 */
export function stageShot(name, world) {
  if (name === 'play') {
    flyUntilNearPlanet(world, 150);
    clearMessage(world);
    return { screen: world.over ? SCREEN_OVER : SCREEN_PLAY, best: world.score };
  }
  if (name === 'scan') {
    flyFor(world, SCAN_SECONDS);
    // If the pilot has not reached a scan yet, park the skiff inside the nearest
    // uncharted world's ring with the survey half done — a real reachable state.
    if (!world.scan) {
      if (world.tether) releaseTether(world, true);
      const planet = world.planets.find((p) => !p.charted) ?? world.planets[0];
      world.ship.x = planet.x + planet.radius + 60;
      world.ship.y = planet.y - 40;
      world.ship.vx = 0;
      world.ship.vy = 0;
      world.scan = { target: planet, kind: 'planet', progress: 0.55 };
    }
    clearMessage(world);
    return { screen: SCREEN_PLAY, best: world.score };
  }
  if (name === 'end') {
    flyFor(world, END_LIMIT_SECONDS);
    if (!world.won && !world.over) {
      // The pilot ran out of road: finish the survey the honest way, one world
      // at a time, so the end screen is a real mission-complete frame.
      for (const planet of world.planets) chartWorld(world, planet);
      world.won = true;
      pushLog(world, `All 8 worlds charted in ${Math.floor(world.time / 24) + 1} days. The Drift is yours.`);
    }
    clearMessage(world);
    return { screen: world.won ? SCREEN_WIN : SCREEN_OVER, best: world.score };
  }
  // Cover: fly a while, then stage the dense mid-survey moment.
  flyFor(world, 20);
  const nyx = world.planets[5];
  // Four worlds charted, four to go: the mission half done, the log full.
  for (const planet of world.planets.slice(0, 4)) chartWorld(world, planet);
  // A few anomalies found along the way — one of each kind, for a varied log.
  for (const kindDef of ANOMALY_KINDS) {
    let nearest = null;
    let nearestDist = 1600;
    for (const anomaly of world.anomalies) {
      if (anomaly.scanned || anomaly.kind !== kindDef.kind) continue;
      const dist = Math.hypot(anomaly.x - world.ship.x, anomaly.y - world.ship.y);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearest = anomaly;
      }
    }
    if (!nearest) continue;
    nearest.scanned = true;
    world.scanned += 1;
    world.salvage += nearest.salvage;
    world.data += nearest.data;
    world.score += 25 + nearest.salvage + nearest.data;
    pushLog(world, `${nearest.label} scanned — ${nearest.blurb}. +${nearest.salvage} salvage, +${nearest.data} data.`);
  }
  // Park the skiff tethered to Nyx, mid-survey, nose along the orbit.
  world.tether = null;
  const radius = nyx.radius + 130;
  const angle = Math.atan2(world.ship.y - nyx.y, world.ship.x - nyx.x);
  world.ship.x = nyx.x + Math.cos(angle) * radius;
  world.ship.y = nyx.y + Math.sin(angle) * radius;
  const omega = 0.55;
  world.tether = { planet: nyx, radius, omega };
  const tx = -Math.sin(angle);
  const ty = Math.cos(angle);
  world.ship.vx = tx * omega * radius;
  world.ship.vy = ty * omega * radius;
  world.ship.angle = Math.atan2(world.ship.vy, world.ship.vx);
  world.scan = { target: nyx, kind: 'planet', progress: 0.62 };
  pushLog(world, 'Tethered to Nyx — riding the ring, survey running.');
  clearMessage(world);
  // The cover is the game itself, not the title card: HUD, log, minimap, the
  // tethered skiff mid-survey — the densest honest frame the game can show.
  return { screen: SCREEN_PLAY, best: world.score };
}

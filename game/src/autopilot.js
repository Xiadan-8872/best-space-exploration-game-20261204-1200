// TETHERLIGHT — the autopilot that flies the screenshot scenes and the Node
// playtest. It is not a player aid: it only steers staged shots, by flying the
// real rules toward the nearest uncharted world or unscanned anomaly, latching
// the tether when a planet is in reach and letting go to slingshot on.
import { SHIP } from './config.js';
import { nearestTetherTarget } from './world.js';

const TURN_RATE = 3.4; // radians per second the nose can swing
const SAMPLE = 1 / 30;

/** Where the pilot wants to go: the nearest uncharted world, else the nearest anomaly. */
export function autopilotTarget(state) {
  let best = null;
  let bestDist = Infinity;
  for (const planet of state.planets) {
    if (planet.charted) continue;
    const dist = Math.hypot(planet.x - state.ship.x, planet.y - state.ship.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = { x: planet.x, y: planet.y, kind: 'planet', ref: planet };
    }
  }
  if (best && bestDist < 900) return best;
  for (const anomaly of state.anomalies) {
    if (anomaly.scanned) continue;
    const dist = Math.hypot(anomaly.x - state.ship.x, anomaly.y - state.ship.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = { x: anomaly.x, y: anomaly.y, kind: 'anomaly', ref: anomaly };
    }
  }
  return best;
}

/**
 * One pilot step: turn the nose toward the target, thrust when roughly aligned,
 * latch the tether when a planet is in reach and the skiff is moving, and let
 * go once the slingshot points back toward the target. Returns { thrust, tetherHeld }.
 */
export function autopilot(state, hold) {
  const ship = state.ship;
  const target = autopilotTarget(state);
  if (!target) return { thrust: 0, tetherHeld: false };

  // Tether logic: latch when a planet is in range and we are moving fast enough
  // for the ride to be worth it; release when the tangent points at the target.
  if (!state.tether) {
    const planet = nearestTetherTarget(state);
    const speed = Math.hypot(ship.vx, ship.vy);
    if (planet && speed > 120 && hold.tetherCooldown <= 0) {
      hold.tetherHeld = true;
      hold.tetherUntil = state.time + 1.4;
      return { thrust: 0, tetherHeld: true };
    }
    hold.tetherHeld = false;
  } else {
    if (state.time >= hold.tetherUntil) {
      hold.tetherHeld = false;
      hold.tetherCooldown = 2.5;
      return { thrust: 0, tetherHeld: false };
    }
    return { thrust: 0, tetherHeld: true };
  }
  hold.tetherCooldown = Math.max(0, hold.tetherCooldown - SAMPLE);

  // Steer: turn the nose toward the target, thrust when aligned and slow enough.
  const wantAngle = Math.atan2(target.y - ship.y, target.x - ship.x);
  let diff = wantAngle - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const turn = Math.max(-TURN_RATE * SAMPLE, Math.min(TURN_RATE * SAMPLE, diff));
  ship.angle += turn;
  const speed = Math.hypot(ship.vx, ship.vy);
  const aligned = Math.abs(diff) < 0.35;
  const thrust = aligned && speed < SHIP.maxSpeed * 0.75 && state.fuel > 5 ? 1 : 0;
  return { thrust, tetherHeld: false };
}

/** Fresh pilot memory. */
export function createPilotHold() {
  return { tetherHeld: false, tetherUntil: 0, tetherCooldown: 0 };
}

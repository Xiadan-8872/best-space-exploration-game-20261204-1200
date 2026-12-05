// TETHERLIGHT — the world: one star, eight orbiting worlds, forty anomalies,
// fuel pods, drifting rocks, the home station, and the skiff flying between
// them. The rules, in one place: thrust burns fuel, gravity bends every path,
// the tether is free, and a scan only completes while you hold your nerve
// inside the ring.
import {
  ANOMALIES_PER_KIND, ANOMALY_KINDS, DAY_SECONDS, GRAVITY, PLANETS, PODS,
  ROCKS, SCAN, SHIP, STATION, STEP, WORLD_RADIUS,
} from './config.js';
import { range } from './random.js';

export const EVENT_SCAN = 1;
export const EVENT_CHART = 2;
export const EVENT_HIT = 4;
export const EVENT_POD = 8;
export const EVENT_OVER = 16;
export const EVENT_WIN = 32;
export const EVENT_TETHER = 64;
export const EVENT_RELEASE = 128;

/** Fresh state for a new mission. */
export function createWorld(random) {
  const state = {
    time: 0,
    score: 0,
    salvage: 0,
    data: 0,
    fuel: SHIP.fuelMax,
    hull: SHIP.hullMax,
    charted: 0,
    scanned: 0,
    over: false,
    won: false,
    overReason: '',
    log: [],
    message: '',
    messageUntil: 0,
    ship: { x: 0, y: 0, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false },
    tether: null, // { planet, radius, omega } while latched
    scan: null, // { target, kind: 'planet' | 'anomaly', progress } while scanning
    scanFlash: 0,
    hitFlash: 0,
    planets: [],
    anomalies: [],
    pods: [],
    rocks: [],
    station: null,
    stars: [],
  };
  resetWorld(state, random);
  return state;
}

/** (Re)build the Drift from the seed: planets on their orbits, anomalies scattered. */
export function resetWorld(state, random) {
  state.time = 0;
  state.score = 0;
  state.salvage = 0;
  state.data = 0;
  state.fuel = SHIP.fuelMax;
  state.hull = SHIP.hullMax;
  state.charted = 0;
  state.scanned = 0;
  state.over = false;
  state.won = false;
  state.overReason = '';
  state.log = [];
  state.message = '';
  state.messageUntil = 0;
  state.tether = null;
  state.scan = null;
  state.scanFlash = 0;
  state.hitFlash = 0;

  state.planets = PLANETS.map((def) => ({
    ...def,
    x: Math.cos(def.angle) * def.orbit,
    y: Math.sin(def.angle) * def.orbit,
    charted: false,
  }));
  state.anomalies = [];
  for (const kindDef of ANOMALY_KINDS) {
    for (let i = 0; i < ANOMALIES_PER_KIND; i += 1) {
      const angle = random() * Math.PI * 2;
      const radius = range(random, 420, WORLD_RADIUS - 260);
      state.anomalies.push({
        ...kindDef,
        x: Math.cos(angle) * radius,
        y: Math.sin(angle) * radius,
        scanned: false,
        drift: range(random, -0.02, 0.02),
        phase: random() * Math.PI * 2,
      });
    }
  }
  state.pods = [];
  for (let i = 0; i < PODS.count; i += 1) {
    const angle = random() * Math.PI * 2;
    const radius = range(random, 500, WORLD_RADIUS - 400);
    state.pods.push({
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
      taken: false,
      phase: random() * Math.PI * 2,
    });
  }
  state.rocks = [];
  for (let i = 0; i < ROCKS.count; i += 1) {
    const angle = random() * Math.PI * 2;
    const radius = range(random, 600, WORLD_RADIUS - 300);
    state.rocks.push({
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
      vx: range(random, -14, 14),
      vy: range(random, -14, 14),
      radius: range(random, ROCKS.minRadius, ROCKS.maxRadius),
      spin: range(random, -0.6, 0.6),
      angle: random() * Math.PI * 2,
    });
  }
  // Beaconhome station holds station-keeping off Vess, the amber first world.
  const vess = state.planets[0];
  state.station = { x: vess.x + 190, y: vess.y - 120, angle: 0 };
  // The skiff starts parked just off the station, nose out toward the Drift.
  state.ship = {
    x: state.station.x + 60,
    y: state.station.y + 40,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    thrusting: false,
  };
  // Three parallax starfields, seeded once per mission.
  state.stars = [];
  for (let layer = 0; layer < 3; layer += 1) {
    const count = 150 - layer * 35;
    for (let i = 0; i < count; i += 1) {
      state.stars.push({
        x: range(random, -WORLD_RADIUS, WORLD_RADIUS),
        y: range(random, -WORLD_RADIUS, WORLD_RADIUS),
        layer,
        size: range(random, 0.7, 1.6 + layer * 0.5),
        twinkle: random() * Math.PI * 2,
      });
    }
  }
  pushLog(state, 'Beaconhome clears you for departure. Chart all 8 worlds.');
  pushLog(state, 'Tether is free — lasso a planet, ride it, slingshot on.');
}

/** Keep the last five log lines, newest last. */
export function pushLog(state, text) {
  state.log.push(text);
  if (state.log.length > 5) state.log.shift();
}

function showMessage(state, text, seconds = 2.4) {
  state.message = text;
  state.messageUntil = state.time + seconds;
}

/** The nearest planet inside tether range of the ship, or null. */
export function nearestTetherTarget(state) {
  let best = null;
  let bestDist = SHIP.tetherRange;
  for (const planet of state.planets) {
    const dx = planet.x - state.ship.x;
    const dy = planet.y - state.ship.y;
    const dist = Math.hypot(dx, dy) - planet.radius;
    if (dist < bestDist) {
      bestDist = dist;
      best = planet;
    }
  }
  return best;
}

/** Latch the tether onto a planet: the skiff joins its orbit at its current speed. */
export function latchTether(state) {
  const planet = nearestTetherTarget(state);
  if (!planet) return false;
  const dx = state.ship.x - planet.x;
  const dy = state.ship.y - planet.y;
  const radius = Math.hypot(dx, dy);
  // Tangential speed now is the orbit speed after latching; keep its sign.
  const tx = -dy / radius;
  const ty = dx / radius;
  const tangential = state.ship.vx * tx + state.ship.vy * ty;
  const omega = tangential / radius;
  state.tether = { planet, radius, omega: Math.abs(omega) < 0.02 ? 0.12 : omega };
  state.scan = null;
  return true;
}

/** Let go: the skiff keeps its tangential velocity and slingshots on. */
export function releaseTether(state, silent = false) {
  if (!state.tether) return;
  const { planet, radius, omega } = state.tether;
  const dx = state.ship.x - planet.x;
  const dy = state.ship.y - planet.y;
  const tx = -dy / radius;
  const ty = dx / radius;
  const speed = Math.abs(omega) * radius;
  const dir = Math.sign(omega) || 1;
  state.ship.vx = tx * speed * dir;
  state.ship.vy = ty * speed * dir;
  state.tether = null;
  if (!silent) showMessage(state, `Slingshot off ${planet.name}!`);
}

/** Gravity from the star and every planet, softened and capped. */
function gravityAt(state, x, y) {
  let ax = 0;
  let ay = 0;
  const bodies = [{ x: 0, y: 0, mu: GRAVITY.starMu }];
  for (const planet of state.planets) bodies.push({ x: planet.x, y: planet.y, mu: GRAVITY.planetMu });
  for (const body of bodies) {
    const dx = body.x - x;
    const dy = body.y - y;
    const distSq = dx * dx + dy * dy + GRAVITY.softening * GRAVITY.softening;
    const dist = Math.sqrt(distSq);
    let pull = body.mu / distSq;
    if (pull > GRAVITY.maxPull) pull = GRAVITY.maxPull;
    ax += (dx / dist) * pull;
    ay += (dy / dist) * pull;
  }
  return { ax, ay };
}

/** One fixed step. `thrust` is -1..1 along the ship's nose, `tetherHeld` latches/releases. */
export function stepWorld(state, dt, thrust, tetherHeld) {
  if (state.over || state.won) return 0;
  let events = 0;
  state.time += dt;
  const ship = state.ship;

  // Planets drift along their orbits.
  for (const planet of state.planets) {
    const def = PLANETS.find((p) => p.name === planet.name);
    const angle = def.angle + state.time * def.speed;
    planet.x = Math.cos(angle) * def.orbit;
    planet.y = Math.sin(angle) * def.orbit;
  }

  // Tether: hold the latch, or let go when the player releases.
  if (tetherHeld && !state.tether) {
    if (latchTether(state)) {
      events |= EVENT_TETHER;
      showMessage(state, `Tethered to ${state.tether.planet.name} — release to slingshot`);
    }
  } else if (!tetherHeld && state.tether) {
    releaseTether(state);
    events |= EVENT_RELEASE;
  }

  if (state.tether) {
    // Ride the orbit: rotate around the planet at the latched angular speed.
    // Gravity and thrust are suspended while tethered — the rope does the work.
    const { planet, radius } = state.tether;
    const angle = Math.atan2(ship.y - planet.y, ship.x - planet.x) + state.tether.omega * dt;
    ship.x = planet.x + Math.cos(angle) * radius;
    ship.y = planet.y + Math.sin(angle) * radius;
    const tx = -Math.sin(angle);
    const ty = Math.cos(angle);
    const speed = Math.abs(state.tether.omega) * radius;
    const dir = Math.sign(state.tether.omega) || 1;
    ship.vx = tx * speed * dir;
    ship.vy = ty * speed * dir;
    ship.angle = Math.atan2(ship.vy, ship.vx);
    ship.thrusting = false;
  } else {
    // Free flight: thrust along the nose, gravity bends the path.
    const thrusting = thrust !== 0 && state.fuel > 0;
    ship.thrusting = thrusting;
    if (thrusting) {
      ship.vx += Math.cos(ship.angle) * SHIP.thrust * thrust * dt;
      ship.vy += Math.sin(ship.angle) * SHIP.thrust * thrust * dt;
      state.fuel = Math.max(0, state.fuel - SHIP.fuelBurn * dt);
    }
    const { ax, ay } = gravityAt(state, ship.x, ship.y);
    ship.vx += ax * dt;
    ship.vy += ay * dt;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
  }

  // The Drift has an edge: bounce softly back in, it costs nothing but time.
  const distCentre = Math.hypot(ship.x, ship.y);
  if (distCentre > WORLD_RADIUS) {
    const nx = ship.x / distCentre;
    const ny = ship.y / distCentre;
    ship.x = nx * WORLD_RADIUS;
    ship.y = ny * WORLD_RADIUS;
    const outward = ship.vx * nx + ship.vy * ny;
    if (outward > 0) {
      ship.vx -= 2 * outward * nx;
      ship.vy -= 2 * outward * ny;
    }
    showMessage(state, 'Edge of the charted Drift — turning back');
  }

  // Scanning: inside a world's ring, or close to an anomaly, the survey runs.
  const scanTarget = findScanTarget(state);
  if (scanTarget) {
    if (!state.scan || state.scan.target !== scanTarget.target) {
      state.scan = { target: scanTarget.target, kind: scanTarget.kind, progress: 0 };
    }
    const rate = scanTarget.kind === 'planet' ? SCAN.planetSeconds : SCAN.anomalySeconds;
    state.scan.progress += dt / rate;
    if (state.scan.progress >= 1) {
      if (scanTarget.kind === 'planet') {
        completeChart(state, scanTarget.target);
        events |= EVENT_CHART;
      } else {
        completeScan(state, scanTarget.target);
        events |= EVENT_SCAN;
      }
      state.scan = null;
      state.scanFlash = 0.6;
    }
  } else {
    state.scan = null;
  }

  // Fuel pods: drift through one and it tops the tank up.
  for (const pod of state.pods) {
    if (pod.taken) continue;
    if (Math.hypot(ship.x - pod.x, ship.y - pod.y) < PODS.radius + SHIP.radius) {
      pod.taken = true;
      state.fuel = Math.min(SHIP.fuelMax, state.fuel + PODS.fuel);
      state.score += 15;
      events |= EVENT_POD;
      pushLog(state, `Fuel pod scooped: +${PODS.fuel} fuel.`);
      showMessage(state, `Fuel pod +${PODS.fuel}`);
    }
  }

  // The station refuels a skiff that parks beside it.
  const stationDist = Math.hypot(ship.x - state.station.x, ship.y - state.station.y);
  if (stationDist < STATION.radius && state.fuel < SHIP.fuelMax) {
    state.fuel = Math.min(SHIP.fuelMax, state.fuel + STATION.refuelPerSecond * dt);
  }

  // Rocks drift; a hit costs hull and knocks the skiff away.
  state.hitFlash = Math.max(0, state.hitFlash - dt);
  state.scanFlash = Math.max(0, state.scanFlash - dt);
  for (const rock of state.rocks) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.angle += rock.spin * dt;
    const rockDist = Math.hypot(rock.x, rock.y);
    if (rockDist > WORLD_RADIUS) {
      rock.x *= -0.98;
      rock.y *= -0.98;
    }
    const dx = ship.x - rock.x;
    const dy = ship.y - rock.y;
    const dist = Math.hypot(dx, dy);
    if (dist < rock.radius + SHIP.radius && state.hitFlash <= 0) {
      state.hull = Math.max(0, state.hull - ROCKS.damage);
      state.hitFlash = 1;
      events |= EVENT_HIT;
      const nx = dx / (dist || 1);
      const ny = dy / (dist || 1);
      ship.vx = nx * 260;
      ship.vy = ny * 260;
      pushLog(state, `Rock strike! Hull -${ROCKS.damage}.`);
      showMessage(state, `Hull hit! -${ROCKS.damage}`);
      if (state.hull <= 0) {
        state.over = true;
        state.overReason = 'Hull breached — the skiff went dark among the rocks.';
        events |= EVENT_OVER;
      }
    }
  }

  // Out of fuel is not the end: the tether still works, and the station still refuels.
  // Stranded with no fuel, no tether in reach and barely moving is.
  if (state.fuel <= 0 && !state.tether && Math.hypot(ship.vx, ship.vy) < 12 && stationDist > STATION.radius) {
    state.over = true;
    state.overReason = 'Out of fuel, adrift too far from help — the mission ends here.';
    events |= EVENT_OVER;
  }

  // Win: every world charted.
  if (state.charted >= state.planets.length && !state.won) {
    state.won = true;
    const dayBonus = Math.max(0, 600 - Math.floor(state.time / DAY_SECONDS) * 20);
    state.score += dayBonus;
    events |= EVENT_WIN;
    pushLog(state, `All 8 worlds charted in ${missionDays(state)} days. The Drift is yours.`);
  }
  return events;
}

/** The scannable thing the ship is inside the ring of right now, if any. */
function findScanTarget(state) {
  const ship = state.ship;
  for (const planet of state.planets) {
    if (planet.charted) continue;
    const dist = Math.hypot(ship.x - planet.x, ship.y - planet.y);
    if (dist < planet.radius + SCAN.planetRing) return { target: planet, kind: 'planet' };
  }
  for (const anomaly of state.anomalies) {
    if (anomaly.scanned) continue;
    const dist = Math.hypot(ship.x - anomaly.x, ship.y - anomaly.y);
    if (dist < SCAN.anomalyRadius) return { target: anomaly, kind: 'anomaly' };
  }
  return null;
}

function completeChart(state, planet) {
  planet.charted = true;
  state.charted += 1;
  state.data += 10;
  state.score += 100;
  pushLog(state, `${planet.name} charted — ${planet.blurb}. (${state.charted}/8 worlds)`);
}

function completeScan(state, anomaly) {
  anomaly.scanned = true;
  state.scanned += 1;
  state.salvage += anomaly.salvage;
  state.data += anomaly.data;
  state.score += 25 + anomaly.salvage + anomaly.data;
  pushLog(state, `${anomaly.label} scanned — ${anomaly.blurb}. +${anomaly.salvage} salvage, +${anomaly.data} data.`);
}

/** Whole mission days elapsed. */
export function missionDays(state) {
  return Math.floor(state.time / DAY_SECONDS) + 1;
}

/** A short line for the HUD: what the skiff is doing right now. */
export function statusLine(state) {
  if (state.won) return 'MISSION COMPLETE';
  if (state.over) return 'SIGNAL LOST';
  if (state.tether) return `TETHERED · ${state.tether.planet.name}`;
  if (state.scan) {
    return state.scan.kind === 'planet'
      ? `SURVEYING ${state.scan.target.name} ${Math.floor(state.scan.progress * 100)}%`
      : `SCANNING ${state.scan.target.label} ${Math.floor(state.scan.progress * 100)}%`;
  }
  if (state.fuel <= 0) return 'OUT OF FUEL — TETHER OR DRIFT HOME';
  return 'FREE FLIGHT';
}

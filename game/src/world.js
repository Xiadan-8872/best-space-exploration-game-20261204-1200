// The Drift itself: one seeded world, and the single step that moves it.
// Everything here is deterministic — createWorld consumes only the seeded
// random source, in a fixed order, so the same seed builds the same Drift.
// No rendering lives here; the playtest drives this file headlessly.

import {
  ANOMALY_FLAVOR,
  ANOMALY_KINDS,
  CHART_SCORE,
  DAY_SECONDS,
  FUEL_BURN,
  FUEL_MAX,
  FUEL_POD_VALUE,
  FUEL_START,
  HIT_GRACE,
  HULL_START,
  LOST_RADIUS,
  MAX_SPEED,
  PLANET_BLURBS,
  PLANET_NAMES,
  POD_RANGE,
  POD_SCORE,
  RESCUE_RANGE,
  ROCK_BOUND,
  ROCK_DAMAGE,
  SCAN_RANGE,
  SCAN_SCORE,
  SCAN_TIME,
  SHIP_RADIUS,
  STATION_RADIUS,
  STATION_REFUEL_RATE,
  STRANDED_SPEED,
  SURVEY_TIME,
  TETHER_MIN_LENGTH,
  TETHER_RANGE,
  THRUST_ACCEL,
  WIN_BONUS_BASE,
  WIN_BONUS_MIN,
  WIN_BONUS_PER_DAY,
  WORLD_RADIUS,
} from './config.js';

const TAU = Math.PI * 2;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Keep the last few discoveries; the renderer shows them as the ship's log. */
function addLog(world, text) {
  world.log.push({ day: missionDays(world), text });
  if (world.log.length > 8) world.log.shift();
}

/** A planet's surface detail: a few darker patches, seeded, drawn by the renderer. */
function makeSpots(rng, count) {
  const spots = [];
  for (let i = 0; i < count; i += 1) {
    spots.push({
      angle: rng.range(0, TAU),
      fromCenter: rng.range(0.15, 0.7),
      size: rng.range(0.12, 0.3),
      shade: rng.range(0.55, 0.85),
    });
  }
  return spots;
}

/**
 * Build a fresh Drift from a seeded random source. Planets are laid out on a
 * loose ring around Beaconhome; anomalies, pods and rocks are scattered in
 * the open water between them, kept clear of the planets and the station.
 */
export function createWorld(rng) {
  const station = { x: 0, y: 0, radius: 34 };
  const ship = { x: 90, y: 70, vx: 0, vy: 0, angle: 0, radius: SHIP_RADIUS, thrusting: false };

  // Planets: eight, spread around the station, far enough apart to fly between.
  const planets = [];
  for (let i = 0; i < PLANET_NAMES.length; i += 1) {
    let x = 0;
    let y = 0;
    let ok = false;
    let tries = 0;
    while (!ok && tries < 24) {
      tries += 1;
      const angle = (i / PLANET_NAMES.length) * TAU + rng.range(-0.22, 0.22);
      const d = rng.range(750, 2350);
      x = Math.cos(angle) * d;
      y = Math.sin(angle) * d;
      ok = true;
      for (const other of planets) {
        if (dist(x, y, other.x, other.y) < 520) ok = false;
      }
    }
    const name = PLANET_NAMES[i];
    const radius = name === 'Nyx' ? 92 : rng.range(46, 88);
    const hue = rng.range(0, 360);
    planets.push({
      name,
      blurb: PLANET_BLURBS[name],
      x,
      y,
      radius,
      surveyRadius: radius + 90,
      hue,
      ringed: name === 'Nyx',
      charted: false,
      survey: 0,
      spots: makeSpots(rng, 4),
    });
  }

  // Anomalies: forty, five kinds times eight, out in the open Drift.
  const anomalies = [];
  for (let i = 0; i < 40; i += 1) {
    const kind = ANOMALY_KINDS[i % ANOMALY_KINDS.length];
    let x = 0;
    let y = 0;
    let ok = false;
    let tries = 0;
    while (!ok && tries < 14) {
      tries += 1;
      const angle = rng.range(0, TAU);
      const d = rng.range(200, WORLD_RADIUS - 200);
      x = Math.cos(angle) * d;
      y = Math.sin(angle) * d;
      ok = true;
      for (const p of planets) {
        if (dist(x, y, p.x, p.y) < 220) ok = false;
      }
      if (ok) {
        for (const other of anomalies) {
          if (dist(x, y, other.x, other.y) < 130) ok = false;
        }
      }
    }
    anomalies.push({
      kind,
      x,
      y,
      scanned: false,
      scan: 0,
      flavor: rng.pick(ANOMALY_FLAVOR[kind]),
    });
  }

  // Fuel pods: twenty-four, the Drift's loose change.
  const pods = [];
  for (let i = 0; i < 24; i += 1) {
    let x = 0;
    let y = 0;
    let ok = false;
    let tries = 0;
    while (!ok && tries < 12) {
      tries += 1;
      const angle = rng.range(0, TAU);
      const d = rng.range(250, WORLD_RADIUS - 150);
      x = Math.cos(angle) * d;
      y = Math.sin(angle) * d;
      ok = true;
      for (const p of planets) {
        if (dist(x, y, p.x, p.y) < 150) ok = false;
      }
      if (ok) {
        for (const other of pods) {
          if (dist(x, y, other.x, other.y) < 110) ok = false;
        }
      }
    }
    pods.push({ x, y, taken: false });
  }

  // Rocks: twenty-six, drifting slow, kept clear of Beaconhome.
  const rocks = [];
  for (let i = 0; i < 26; i += 1) {
    let x = 0;
    let y = 0;
    let ok = false;
    let tries = 0;
    while (!ok && tries < 12) {
      tries += 1;
      const angle = rng.range(0, TAU);
      const d = rng.range(320, WORLD_RADIUS - 100);
      x = Math.cos(angle) * d;
      y = Math.sin(angle) * d;
      ok = dist(x, y, station.x, station.y) > 260;
      if (ok) {
        for (const p of planets) {
          if (dist(x, y, p.x, p.y) < 180) ok = false;
        }
      }
    }
    const driftAngle = rng.range(0, TAU);
    const driftSpeed = rng.range(4, 18);
    rocks.push({
      x,
      y,
      vx: Math.cos(driftAngle) * driftSpeed,
      vy: Math.sin(driftAngle) * driftSpeed,
      radius: rng.range(10, 26),
      spin: rng.range(0, TAU),
    });
  }

  return {
    elapsed: 0,
    station,
    ship,
    tether: null,
    planets,
    anomalies,
    pods,
    rocks,
    fuel: FUEL_START,
    hull: HULL_START,
    charted: 0,
    scanned: 0,
    salvage: 0,
    data: 0,
    score: 0,
    over: false,
    won: false,
    overReason: '',
    hitFlash: 0,
    log: [{ day: 0, text: 'Launched from Beaconhome — the Drift is yours to chart.' }],
  };
}

/** Whole mission days flown so far. */
export function missionDays(world) {
  return Math.floor(world.elapsed / DAY_SECONDS);
}

/**
 * One fixed step. `thrust` is a vector {x, y} (magnitude 0..1) or a scalar
 * magnitude along the ship's facing; `tetherHeld` holds the gravity tether.
 * The order matters: tether, gravity + thrust, move, constraint, collisions,
 * refuel, survey, scan, stranded — in that order, every step.
 */
export function stepWorld(world, dt, thrust, tetherHeld) {
  if (world.over || world.won) return;
  const ship = world.ship;
  world.elapsed += dt;

  // Normalize the thrust input.
  let tx = 0;
  let ty = 0;
  let mag = 0;
  if (typeof thrust === 'number') {
    mag = Math.max(0, Math.min(1, thrust));
    tx = Math.cos(ship.angle) * mag;
    ty = Math.sin(ship.angle) * mag;
  } else if (thrust) {
    tx = thrust.x || 0;
    ty = thrust.y || 0;
    mag = Math.min(1, Math.hypot(tx, ty));
    if (mag > 0) {
      tx = (tx / Math.hypot(tx, ty)) * mag;
      ty = (ty / Math.hypot(tx, ty)) * mag;
    }
  }
  ship.thrusting = mag > 0.05 && world.fuel > 0;

  // Tether: attach to the nearest planet in range, or let go.
  if (tetherHeld && !world.tether) {
    let best = null;
    let bestD = TETHER_RANGE;
    for (const p of world.planets) {
      const d = dist(ship.x, ship.y, p.x, p.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    if (best) {
      world.tether = { planet: best, length: Math.max(TETHER_MIN_LENGTH, bestD) };
    }
  } else if (!tetherHeld && world.tether) {
    world.tether = null;
  }

  // Gravity from every world, plus thrust when there is fuel to burn.
  let ax = 0;
  let ay = 0;
  for (const p of world.planets) {
    const dx = p.x - ship.x;
    const dy = p.y - ship.y;
    const d2 = dx * dx + dy * dy;
    const d = Math.sqrt(d2) || 1;
    const a = Math.min(500, 1200000 / Math.max(d2, 2500));
    ax += (dx / d) * a;
    ay += (dy / d) * a;
  }
  if (world.fuel > 0 && mag > 0) {
    ax += tx * THRUST_ACCEL;
    ay += ty * THRUST_ACCEL;
    world.fuel = Math.max(0, world.fuel - FUEL_BURN * mag * dt);
  }

  // Integrate, with a trace of drag so a dead ship eventually stops.
  ship.vx += ax * dt;
  ship.vy += ay * dt;
  const drag = Math.max(0, 1 - 0.02 * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > MAX_SPEED) {
    ship.vx *= MAX_SPEED / speed;
    ship.vy *= MAX_SPEED / speed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  if (speed > 5) ship.angle = Math.atan2(ship.vy, ship.vx);

  // The tether holds the skiff on its rope: no outward radial motion past it.
  if (world.tether) {
    const p = world.tether.planet;
    const dx = ship.x - p.x;
    const dy = ship.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    const len = world.tether.length;
    if (d > len) {
      const nx = dx / d;
      const ny = dy / d;
      ship.x = p.x + nx * len;
      ship.y = p.y + ny * len;
      const outward = ship.vx * nx + ship.vy * ny;
      if (outward > 0) {
        ship.vx -= nx * outward;
        ship.vy -= ny * outward;
      }
    }
  }

  // Planets are solid: bounce softly off the surface, keep the tangential slide.
  for (const p of world.planets) {
    const dx = ship.x - p.x;
    const dy = ship.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    const minD = p.radius + SHIP_RADIUS;
    if (d < minD) {
      const nx = dx / d;
      const ny = dy / d;
      ship.x = p.x + nx * minD;
      ship.y = p.y + ny * minD;
      const inward = ship.vx * nx + ship.vy * ny;
      if (inward < 0) {
        ship.vx -= nx * inward * 1.3;
        ship.vy -= ny * inward * 1.3;
      }
    }
  }

  // Rocks drift, and one solid hit costs hull.
  for (const r of world.rocks) {
    r.x += r.vx * dt;
    r.y += r.vy * dt;
    if (r.x > ROCK_BOUND) r.x = -ROCK_BOUND;
    if (r.x < -ROCK_BOUND) r.x = ROCK_BOUND;
    if (r.y > ROCK_BOUND) r.y = -ROCK_BOUND;
    if (r.y < -ROCK_BOUND) r.y = ROCK_BOUND;
    if (world.hitFlash <= 0 && dist(ship.x, ship.y, r.x, r.y) < r.radius + SHIP_RADIUS) {
      world.hull = Math.max(0, world.hull - ROCK_DAMAGE);
      world.hitFlash = HIT_GRACE;
      addLog(world, `Rock strike — hull ${Math.round(world.hull)}`);
      if (world.hull <= 0) {
        world.over = true;
        world.overReason = 'Hull breached by a rock strike';
        return;
      }
    }
  }
  world.hitFlash = Math.max(0, world.hitFlash - dt);

  // Beaconhome refuels the skiff for free when docked close.
  if (dist(ship.x, ship.y, world.station.x, world.station.y) < STATION_RADIUS) {
    world.fuel = Math.min(FUEL_MAX, world.fuel + STATION_REFUEL_RATE * dt);
  }

  // Fuel pods scoop on contact.
  for (const pod of world.pods) {
    if (pod.taken) continue;
    if (dist(ship.x, ship.y, pod.x, pod.y) < POD_RANGE) {
      pod.taken = true;
      world.fuel = Math.min(FUEL_MAX, world.fuel + FUEL_POD_VALUE);
      world.score += POD_SCORE;
      addLog(world, 'Fuel pod scooped (+25)');
    }
  }

  // Survey: inside a world's dashed ring, the chart fills in.
  for (const p of world.planets) {
    if (p.charted) continue;
    if (dist(ship.x, ship.y, p.x, p.y) < p.surveyRadius) {
      p.survey += dt / SURVEY_TIME;
      if (p.survey >= 1) {
        p.charted = true;
        p.survey = 1;
        world.charted += 1;
        world.score += CHART_SCORE;
        addLog(world, `Charted ${p.name} — ${p.blurb}`);
        if (world.charted >= PLANET_NAMES.length) {
          const bonus = Math.max(
            WIN_BONUS_MIN,
            WIN_BONUS_BASE - WIN_BONUS_PER_DAY * missionDays(world),
          );
          world.score += bonus;
          world.won = true;
          world.over = true;
          world.overReason = 'The Drift is charted';
          return;
        }
      }
    } else {
      p.survey = Math.max(0, p.survey - dt / (SURVEY_TIME * 2));
    }
  }

  // Scan: close to a glint, its story fills in.
  for (const a of world.anomalies) {
    if (a.scanned) continue;
    if (dist(ship.x, ship.y, a.x, a.y) < SCAN_RANGE) {
      a.scan += dt / SCAN_TIME;
      if (a.scan >= 1) {
        a.scanned = true;
        a.scan = 1;
        world.scanned += 1;
        world.score += SCAN_SCORE;
        world.data += 1;
        if (a.kind === 'cache') world.salvage += 10;
        addLog(world, a.flavor);
      }
    } else {
      a.scan = Math.max(0, a.scan - dt / (SCAN_TIME * 2));
    }
  }

  // Stranded: no fuel, barely moving, and no help within reach.
  if (world.fuel <= 0) {
    const driftSpeed = Math.hypot(ship.vx, ship.vy);
    let nearest = dist(ship.x, ship.y, world.station.x, world.station.y);
    for (const pod of world.pods) {
      if (pod.taken) continue;
      nearest = Math.min(nearest, dist(ship.x, ship.y, pod.x, pod.y));
    }
    const farOut = Math.hypot(ship.x, ship.y) > LOST_RADIUS;
    if ((driftSpeed < STRANDED_SPEED && nearest > RESCUE_RANGE) || farOut) {
      world.over = true;
      world.overReason = 'Out of fuel, adrift too far from help';
    }
  }
}

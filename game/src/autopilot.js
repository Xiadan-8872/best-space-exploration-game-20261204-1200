// The autopilot: a plain, legible flyer that proves the Drift is winnable.
// It picks one job at a time (refuel, chart a world, scan a glint), steers
// with a velocity controller, and uses the tether only to bleed speed when
// it comes in too hot on a world. It never reads the renderer or the input.

import { STEP } from './config.js';

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function nearest(list, x, y, test) {
  let best = null;
  let bestD = Infinity;
  for (const item of list) {
    if (test && !test(item)) continue;
    const d = dist(x, y, item.x, item.y);
    if (d < bestD) {
      bestD = d;
      best = item;
    }
  }
  return best === null ? null : { item: best, d: bestD };
}

/** The autopilot's memory: what it is doing, and how long its tether lasts. */
export function createPilotHold() {
  return { tetherLeft: 0, time: 0 };
}

/**
 * One decision. Returns { thrust: {x, y}, tetherHeld } — the thrust vector's
 * magnitude is the throttle (0..1) and its direction is where to push.
 */
export function autopilot(world, hold) {
  const ship = world.ship;
  hold.time += STEP;
  const idle = { thrust: { x: 0, y: 0 }, tetherHeld: false };
  if (world.over || world.won) return idle;

  // Pick the job: fuel first, then the nearest uncharted world, glints on
  // the way, and the station when the tanks are dry and no pod is close.
  let job = null;
  if (world.fuel < 55) {
    const pod = nearest(world.pods, ship.x, ship.y, (p) => !p.taken);
    if (pod && pod.d < 1200) {
      job = { kind: 'pod', x: pod.item.x, y: pod.item.y };
    } else {
      job = { kind: 'station', x: world.station.x, y: world.station.y };
    }
  }
  if (!job && world.fuel < 75) {
    const pod = nearest(world.pods, ship.x, ship.y, (p) => !p.taken);
    if (pod && pod.d < 300) job = { kind: 'pod', x: pod.item.x, y: pod.item.y };
  }
  if (!job) {
    const glint = nearest(world.anomalies, ship.x, ship.y, (a) => !a.scanned);
    if (glint && glint.d < 260) {
      job = { kind: 'anomaly', x: glint.item.x, y: glint.item.y };
    }
  }
  if (!job) {
    const planet = nearest(world.planets, ship.x, ship.y, (p) => !p.charted);
    if (planet) {
      job = { kind: 'planet', planet: planet.item, d: planet.d };
    }
  }
  if (!job) {
    const glint = nearest(world.anomalies, ship.x, ship.y, (a) => !a.scanned);
    if (glint) job = { kind: 'anomaly', x: glint.item.x, y: glint.item.y };
  }
  if (!job) {
    job = { kind: 'station', x: world.station.x, y: world.station.y };
  }

  // Desired velocity for the job.
  let wantX = 0;
  let wantY = 0;
  if (job.kind === 'planet') {
    const p = job.planet;
    const d = dist(ship.x, ship.y, p.x, p.y);
    if (d < p.surveyRadius - 10) {
      // Inside the ring: hold station on the ring, against the world's pull.
      const nx = (ship.x - p.x) / (d || 1);
      const ny = (ship.y - p.y) / (d || 1);
      const holdX = p.x + nx * (p.radius + 55);
      const holdY = p.y + ny * (p.radius + 55);
      wantX = (holdX - ship.x) * 1.5;
      wantY = (holdY - ship.y) * 1.5;
      const m = Math.hypot(wantX, wantY);
      if (m > 50) {
        wantX *= 50 / m;
        wantY *= 50 / m;
      }
    } else {
      const speed = Math.max(70, Math.min(240, d * 0.45));
      wantX = ((p.x - ship.x) / d) * speed;
      wantY = ((p.y - ship.y) / d) * speed;
    }
  } else if (job.kind === 'anomaly') {
    const d = dist(ship.x, ship.y, job.x, job.y);
    if (d < 70) {
      wantX = 0;
      wantY = 0;
    } else {
      const speed = Math.max(50, Math.min(130, d * 0.5));
      wantX = ((job.x - ship.x) / d) * speed;
      wantY = ((job.y - ship.y) / d) * speed;
    }
  } else if (job.kind === 'pod') {
    const d = dist(ship.x, ship.y, job.x, job.y);
    const speed = Math.max(60, Math.min(220, d * 0.5));
    wantX = ((job.x - ship.x) / d) * speed;
    wantY = ((job.y - ship.y) / d) * speed;
  } else {
    // Station: close in, then sit still while the tanks fill.
    const d = dist(ship.x, ship.y, job.x, job.y);
    if (d < 110 && world.fuel < 90) {
      wantX = 0;
      wantY = 0;
    } else {
      const speed = Math.max(40, Math.min(180, d * 0.4));
      wantX = ((job.x - ship.x) / d) * speed;
      wantY = ((job.y - ship.y) / d) * speed;
    }
  }

  // Rocks: push the desired velocity away from anything close.
  for (const rock of world.rocks) {
    const d = dist(ship.x, ship.y, rock.x, rock.y);
    if (d < 160) {
      const away = (160 - d) * 1.5;
      const nx = (ship.x - rock.x) / (d || 1);
      const ny = (ship.y - rock.y) / (d || 1);
      wantX += nx * away;
      wantY += ny * away;
    }
  }

  // Velocity controller: thrust toward the velocity we want.
  const errX = wantX - ship.vx;
  const errY = wantY - ship.vy;
  const err = Math.hypot(errX, errY);
  let thrust = { x: 0, y: 0 };
  if (err > 1) {
    const mag = Math.min(1, err / 130);
    thrust = { x: (errX / err) * mag, y: (errY / err) * mag };
  }

  // Tether: only as a brake, coming in hot on the world we are charting.
  let tetherHeld = false;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (hold.tetherLeft > 0) {
    tetherHeld = true;
    hold.tetherLeft -= STEP;
  } else if (
    job.kind === 'planet'
    && speed > 200
    && job.d < 450
    && world.fuel >= 60
  ) {
    const p = job.planet;
    const d = dist(ship.x, ship.y, p.x, p.y);
    const vx = ship.vx / (speed || 1);
    const vy = ship.vy / (speed || 1);
    const toward = ((p.x - ship.x) / (d || 1)) * vx + ((p.y - ship.y) / (d || 1)) * vy;
    if (toward > 0.5) {
      tetherHeld = true;
      hold.tetherLeft = 1.0;
    }
  }
  if (speed < 90) hold.tetherLeft = 0;

  return { thrust, tetherHeld };
}

// Staged scenes for the four screenshots: cover, play, scan, end. Each one
// poses a fresh world into a moment worth framing — a tethered survey, a
// burn toward a new world, a scan halfway done, the finished chart. The
// renderer draws the pose; nothing here runs the simulation.

function planetByName(world, name) {
  return world.planets.find((p) => p.name === name);
}

function setLog(world, entries) {
  world.log = entries.map(([day, text]) => ({ day, text }));
}

/**
 * Pose `world` as the named scene. The world keeps its seeded layout; only
 * the story so far (charted worlds, scanned glints, the skiff's pose) is set.
 */
export function setupShot(world, name) {
  const ship = world.ship;
  if (name === 'cover') {
    // Four worlds charted, Nyx mid-survey, the skiff riding its tether.
    const done = ['Ilyra', 'Kora', 'Vela', 'Ostra'];
    for (const n of done) {
      const p = planetByName(world, n);
      p.charted = true;
      p.survey = 1;
    }
    world.charted = 4;
    let scanned = 0;
    for (const a of world.anomalies) {
      if (scanned >= 6) break;
      a.scanned = true;
      a.scan = 1;
      scanned += 1;
    }
    world.scanned = 6;
    world.data = 6;
    world.salvage = 10;
    world.score = 4 * 100 + 6 * 25;
    world.elapsed = 320;
    const nyx = planetByName(world, 'Nyx');
    nyx.survey = 0.6;
    ship.x = nyx.x + nyx.radius + 60;
    ship.y = nyx.y - 50;
    ship.vx = 0;
    ship.vy = 90;
    ship.angle = Math.PI / 2;
    ship.thrusting = false;
    world.tether = { planet: nyx, length: Math.hypot(ship.x - nyx.x, ship.y - nyx.y) };
    setLog(world, [
      [0, 'Launched from Beaconhome — the Drift is yours to chart.'],
      [1, 'Charted Ilyra — a tide-locked ocean world, one face forever noon'],
      [1, 'Monolith: older than the Drift, warm to the touch, silent'],
      [2, 'Charted Kora — a desert of glass dunes that sing at dusk'],
      [2, 'Supply cache: rations, cells and a note — "for whoever comes next"'],
      [2, 'Charted Vela — a storm world, lightning stitched through violet cloud'],
    ]);
  } else if (name === 'play') {
    // Burning toward Ilyra, one world charted, the ring ahead.
    const kora = planetByName(world, 'Kora');
    kora.charted = true;
    kora.survey = 1;
    world.charted = 1;
    let scanned = 0;
    for (const a of world.anomalies) {
      if (scanned >= 3) break;
      a.scanned = true;
      a.scan = 1;
      scanned += 1;
    }
    world.scanned = 3;
    world.data = 3;
    world.score = 100 + 3 * 25;
    world.elapsed = 180;
    const ilyra = planetByName(world, 'Ilyra');
    const dx = ilyra.x - 0;
    const dy = ilyra.y - 0;
    const d = Math.hypot(dx, dy) || 1;
    ship.x = ilyra.x - (dx / d) * 520;
    ship.y = ilyra.y - (dy / d) * 520;
    ship.vx = (dx / d) * 200;
    ship.vy = (dy / d) * 200;
    ship.angle = Math.atan2(ship.vy, ship.vx);
    ship.thrusting = true;
    setLog(world, [
      [0, 'Launched from Beaconhome — the Drift is yours to chart.'],
      [0, 'Charted Kora — a desert of glass dunes that sing at dusk'],
      [1, 'Wreck: hull number matches a ship lost on the first Drift run'],
      [1, 'Fuel pod scooped (+25)'],
    ]);
  } else if (name === 'scan') {
    // Parked inside Kora's ring, the survey halfway done.
    const kora = planetByName(world, 'Kora');
    kora.survey = 0.55;
    world.elapsed = 420;
    world.charted = 2;
    const ilyra = planetByName(world, 'Ilyra');
    ilyra.charted = true;
    ilyra.survey = 1;
    const vela = planetByName(world, 'Vela');
    vela.charted = true;
    vela.survey = 1;
    let scanned = 0;
    for (const a of world.anomalies) {
      if (scanned >= 8) break;
      a.scanned = true;
      a.scan = 1;
      scanned += 1;
    }
    world.scanned = 8;
    world.data = 8;
    world.salvage = 20;
    world.score = 2 * 100 + 8 * 25;
    ship.x = kora.x + kora.radius + 40;
    ship.y = kora.y;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = 0;
    ship.thrusting = false;
    setLog(world, [
      [1, 'Charted Ilyra — a tide-locked ocean world, one face forever noon'],
      [2, 'Charted Vela — a storm world, lightning stitched through violet cloud'],
      [3, 'Derelict beacon: its log ends mid-sentence, three centuries ago'],
      [3, 'Comet shard: ice older than the sun, flecked with gold'],
    ]);
  } else if (name === 'end') {
    // The whole Drift charted: the win screen's own moment.
    for (const p of world.planets) {
      p.charted = true;
      p.survey = 1;
    }
    world.charted = 8;
    let scanned = 0;
    for (const a of world.anomalies) {
      if (scanned >= 12) break;
      a.scanned = true;
      a.scan = 1;
      scanned += 1;
    }
    world.scanned = 12;
    world.data = 12;
    world.salvage = 20;
    world.elapsed = 900;
    const days = Math.floor(world.elapsed / 120);
    const bonus = Math.max(100, 600 - 5 * days);
    world.score = 8 * 100 + 12 * 25 + bonus;
    world.won = true;
    world.over = true;
    world.overReason = 'The Drift is charted';
    ship.x = 140;
    ship.y = 40;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -0.6;
    ship.thrusting = false;
    setLog(world, [
      [5, 'Charted Mirell — a jungle world, green all the way down'],
      [6, 'Charted Thess — a foundry world, cooling slag seas and dead furnaces'],
      [7, 'Charted Brume — a fog world, nothing solid above the cloud deck'],
      [7, 'Charted Nyx — a ringed giant, its shepherd moons still counting'],
    ]);
  }
}

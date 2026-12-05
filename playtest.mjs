// Playtest TETHERLIGHT headlessly: fly the real rules with the autopilot and
// report whether the game is winnable. Also checks determinism (same seed,
// same Drift) and the win path (charting every world sets won + day bonus).
import { createRandom } from './game/src/random.js';
import { STEP } from './game/src/config.js';
import { createWorld, missionDays, stepWorld } from './game/src/world.js';
import { autopilot, createPilotHold } from './game/src/autopilot.js';

function fly(seed, seconds) {
  const world = createWorld(createRandom(seed));
  const hold = createPilotHold();
  const steps = Math.floor(seconds / STEP);
  let tethers = 0;
  let releases = 0;
  let prevTether = false;
  for (let i = 0; i < steps; i += 1) {
    const controls = autopilot(world, hold);
    if (controls.tetherHeld && !prevTether) tethers += 1;
    if (!controls.tetherHeld && prevTether) releases += 1;
    prevTether = controls.tetherHeld;
    stepWorld(world, STEP, controls.thrust, controls.tetherHeld);
    if (world.over || world.won) break;
  }
  return { world, tethers, releases };
}

// 1. Determinism: two fresh worlds from seed 7 must be identical.
const a = createWorld(createRandom(7));
const b = createWorld(createRandom(7));
const det = JSON.stringify(a.planets) === JSON.stringify(b.planets)
  && JSON.stringify(a.anomalies) === JSON.stringify(b.anomalies)
  && JSON.stringify(a.pods) === JSON.stringify(b.pods)
  && JSON.stringify(a.rocks) === JSON.stringify(b.rocks);
console.log('determinism seed 7:', det ? 'PASS' : 'FAIL');

// 2. Autopilot flight, 900 s, seed 7.
const r7 = fly(7, 900);
const w = r7.world;
console.log(`playtest seed 7 / 900s: charted ${w.charted}/8, scanned ${w.scanned}/40, hull ${w.hull.toFixed(0)}, fuel ${w.fuel.toFixed(1)}, salvage ${w.salvage}, data ${w.data}, score ${w.score}, days ${missionDays(w)}, won=${w.won}, over=${w.over}, tethers ${r7.tethers}, releases ${r7.releases}`);

// 3. Same flight, seeds 3 and 11, to check it is not a one-seed fluke.
for (const seed of [3, 11]) {
  const r = fly(seed, 900);
  const x = r.world;
  console.log(`playtest seed ${seed} / 900s: charted ${x.charted}/8, scanned ${x.scanned}/40, hull ${x.hull.toFixed(0)}, fuel ${x.fuel.toFixed(1)}, score ${x.score}, won=${x.won}, over=${x.over}`);
}

// 4. Win path: teleport-chart every world through the real scan completion
// (park inside each ring and let stepWorld run) — proves the win rule fires.
const winWorld = createWorld(createRandom(7));
for (const planet of winWorld.planets) {
  winWorld.ship.x = planet.x + planet.radius + 40;
  winWorld.ship.y = planet.y;
  winWorld.ship.vx = 0;
  winWorld.ship.vy = 0;
  let guard = 0;
  while (!planet.charted && guard < 600) {
    stepWorld(winWorld, STEP, 0, false);
    guard += 1;
    // keep the skiff parked in the ring (gravity pulls it; re-park each step)
    winWorld.ship.x = planet.x + planet.radius + 40;
    winWorld.ship.y = planet.y;
    winWorld.ship.vx = 0;
    winWorld.ship.vy = 0;
  }
}
console.log(`win path: charted ${winWorld.charted}/8, won=${winWorld.won}, score=${winWorld.score} (includes day bonus), over=${winWorld.over}`);

// 5. Lose paths: hull 0 and stranded.
const hullWorld = createWorld(createRandom(7));
hullWorld.hull = 5;
hullWorld.ship.x = hullWorld.rocks[0].x;
hullWorld.ship.y = hullWorld.rocks[0].y;
hullWorld.hitFlash = 0;
stepWorld(hullWorld, STEP, 0, false);
console.log(`hull lose path: hull=${hullWorld.hull}, over=${hullWorld.over}, reason="${hullWorld.overReason}"`);
const fuelWorld = createWorld(createRandom(7));
fuelWorld.fuel = 0;
fuelWorld.ship.x = 3000;
fuelWorld.ship.y = 3000;
fuelWorld.ship.vx = 0;
fuelWorld.ship.vy = 0;
stepWorld(fuelWorld, STEP, 0, false);
console.log(`stranded lose path: over=${fuelWorld.over}, reason="${fuelWorld.overReason}"`);

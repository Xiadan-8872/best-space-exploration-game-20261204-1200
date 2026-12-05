// TETHERLIGHT tuning: every number the simulation and the renderer share.
// One place to change the feel of the game; nothing here reads the network.

/** Fixed simulation step, seconds. The autopilot and the live loop both step by this. */
export const STEP = 1 / 60;

/** The Drift is a disk of this radius (world units) around Beaconhome. */
export const WORLD_RADIUS = 2800;
/** How far out a rock may drift before it wraps to the far side. */
export const ROCK_BOUND = 2900;

/** Ship collision radius. */
export const SHIP_RADIUS = 12;
/** Thrust acceleration at full throttle, units / s^2. */
export const THRUST_ACCEL = 260;
/** Soft speed cap; above this the light drag bites harder. */
export const MAX_SPEED = 460;

/** Fuel. */
export const FUEL_MAX = 100;
export const FUEL_START = 100;
/** Fuel burned per second at full thrust. The tether costs nothing. */
export const FUEL_BURN = 3;
/** Fuel a scooped pod gives. */
export const FUEL_POD_VALUE = 25;
/** Refuel rate while docked close to Beaconhome, per second. */
export const STATION_REFUEL_RATE = 40;
/** Distance from Beaconhome inside which refuelling runs. */
export const STATION_RADIUS = 130;

/** Hull. */
export const HULL_MAX = 100;
export const HULL_START = 100;
/** Hull lost on one rock strike. */
export const ROCK_DAMAGE = 12;
/** Seconds of invulnerability after a strike (the red flash). */
export const HIT_GRACE = 1.0;

/** The gravity tether. */
export const TETHER_RANGE = 700;
/** Closest a tether may hold the skiff to a planet's centre. */
export const TETHER_MIN_LENGTH = 90;

/** Surveying a world: seconds inside its dashed ring to chart it. */
export const SURVEY_TIME = 4;
/** Scanning an anomaly: seconds close to its glint to scan it. */
export const SCAN_TIME = 1.2;
/** How close the skiff must be to scan an anomaly. */
export const SCAN_RANGE = 80;
/** How close to a pod to scoop it. */
export const POD_RANGE = 42;

/** Scoring. */
export const CHART_SCORE = 100;
export const SCAN_SCORE = 25;
export const POD_SCORE = 5;
/** Win bonus: a fast chart of the Drift pays more. */
export const WIN_BONUS_BASE = 600;
export const WIN_BONUS_PER_DAY = 5;
export const WIN_BONUS_MIN = 100;
/** One mission day is this many seconds of flight. */
export const DAY_SECONDS = 120;

/** Stranded rule: out of fuel, slow, and no refuel within this distance. */
export const RESCUE_RANGE = 400;
export const STRANDED_SPEED = 40;
/** Out of fuel past this distance from Beaconhome, the Drift has let go. */
export const LOST_RADIUS = 3200;

/** The eight worlds, in the order they are laid out. Nyx wears the ring. */
export const PLANET_NAMES = ['Nyx', 'Ilyra', 'Kora', 'Vela', 'Ostra', 'Mirell', 'Thess', 'Brume'];
/** One-line stories told when a world is charted. */
export const PLANET_BLURBS = {
  Nyx: 'a ringed giant, its shepherd moons still counting',
  Ilyra: 'a tide-locked ocean world, one face forever noon',
  Kora: 'a desert of glass dunes that sing at dusk',
  Vela: 'a storm world, lightning stitched through violet cloud',
  Ostra: 'an iceball with a black sea under the frost',
  Mirell: 'a jungle world, green all the way down',
  Thess: 'a foundry world, cooling slag seas and dead furnaces',
  Brume: 'a fog world, nothing solid above the cloud deck',
};
/** The five anomaly kinds, eight of each, forty in all. */
export const ANOMALY_KINDS = ['beacon', 'wreck', 'monolith', 'shard', 'cache'];
export const ANOMALY_LABELS = {
  beacon: 'derelict beacon',
  wreck: 'wreck',
  monolith: 'monolith',
  shard: 'comet shard',
  cache: 'supply cache',
};
/** Log lines when an anomaly is scanned. */
export const ANOMALY_FLAVOR = {
  beacon: [
    'Derelict beacon: still broadcasting a landing hymn nobody wrote',
    'Derelict beacon: its log ends mid-sentence, three centuries ago',
    'Derelict beacon: a dead lighthouse, lens polished by dust',
  ],
  wreck: [
    'Wreck: a freighter split clean, cargo still frozen in the hold',
    'Wreck: hull number matches a ship lost on the first Drift run',
    'Wreck: someone welded a garden into the airlock',
  ],
  monolith: [
    'Monolith: older than the Drift, warm to the touch, silent',
    'Monolith: it hums at a frequency the ship swears it knows',
    'Monolith: star charts etched on its face, none of them ours',
  ],
  shard: [
    'Comet shard: ice older than the sun, flecked with gold',
    'Comet shard: it outgasses in perfect spirals',
    'Comet shard: a frozen ocean, one thimbleful at a time',
  ],
  cache: [
    'Supply cache: rations, cells and a note — "for whoever comes next"',
    'Supply cache: sealed tight, manifest intact, owner long gone',
    'Supply cache: salvage +10, and a photograph of a green world',
  ],
};

/** Render palette. */
export const COLORS = {
  space: '#05070f',
  star: '#cfe3ff',
  hud: '#d7e6ff',
  hudDim: '#8fa3c8',
  accent: '#7fe7ff',
  tether: '#8ff5ff',
  fuel: '#5ee08a',
  hull: '#ff9d5c',
  warn: '#ff5c5c',
  station: '#ffe9a8',
  pod: '#7dff9e',
};

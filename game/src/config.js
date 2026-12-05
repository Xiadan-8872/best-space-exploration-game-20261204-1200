// TETHERLIGHT — every tuning number in one file, so the world, the renderer
// and the autopilot all read the same truth and balancing is a single edit.
export const STEP = 1 / 60;
export const WORLD_RADIUS = 3400;
export const BEST_KEY = 'tetherlight-best';

// The survey skiff. Thrust is the only thing that costs fuel; the tether is
// free, which is what makes every route a decision about fuel, time and nerve.
export const SHIP = {
  radius: 13,
  thrust: 260,
  maxSpeed: 460,
  fuelMax: 100,
  fuelBurn: 5.5, // fuel per second of thrust
  hullMax: 100,
  tetherRange: 560,
  scanSlow: 0.55, // speed multiplier while a scan is running
};

// Gravity: Hearthstar and every world pull. Softened and capped so no path
// ever accelerates off to infinity.
export const GRAVITY = {
  starMu: 52000,
  planetMu: 5200,
  softening: 90,
  maxPull: 420,
};

// Surveys: hold inside a world's ring (or near an anomaly) and the scan runs.
export const SCAN = {
  planetSeconds: 1.4,
  anomalySeconds: 0.9,
  planetRing: 150, // extra reach beyond the planet's drawn radius
  anomalyRadius: 110,
};

// Pickups and hazards.
export const PODS = { count: 6, fuel: 30, radius: 26 };
export const ROCKS = { count: 14, damage: 12, minRadius: 16, maxRadius: 34 };
export const STATION = { refuelPerSecond: 14, radius: 170 };

// The mission clock: one mission day per 24 seconds of flight.
export const DAY_SECONDS = 24;

// The eight worlds of the Drift, in orbit order out from Hearthstar. Each one
// is a place: a colour, a size, rings or none, and a line for the log.
export const PLANETS = [
  { name: 'Vess', color: '#e8b34b', dark: '#8a6420', radius: 46, orbit: 520, speed: 0.055, angle: 0.6, ring: false, blurb: 'amber dunes, wind-carved' },
  { name: 'Kora', color: '#7ec8e3', dark: '#2e6b84', radius: 58, orbit: 820, speed: 0.042, angle: 2.4, ring: false, blurb: 'shallow seas, coral reefs' },
  { name: 'Tarn', color: '#c96a5a', dark: '#7a3226', radius: 40, orbit: 1120, speed: 0.033, angle: 4.1, ring: true, blurb: 'rust canyons, old riverbeds' },
  { name: 'Ilyra', color: '#9fe08a', dark: '#4d7a35', radius: 64, orbit: 1460, speed: 0.026, angle: 1.2, ring: false, blurb: 'greenhouse jungles, spore rain' },
  { name: 'Solm', color: '#e3e3e3', dark: '#8f8f8f', radius: 34, orbit: 1780, speed: 0.021, angle: 5.3, ring: false, blurb: 'airless, cratered, quiet' },
  { name: 'Nyx', color: '#8a7ee3', dark: '#463a8f', radius: 72, orbit: 2140, speed: 0.017, angle: 3.0, ring: true, blurb: 'violet storms, lightning seas' },
  { name: 'Pell', color: '#e38a7e', dark: '#8f4a3a', radius: 50, orbit: 2520, speed: 0.014, angle: 0.2, ring: false, blurb: 'ice volcanoes, sulphur snow' },
  { name: 'Ostro', color: '#6ad0c0', dark: '#2f7a6e', radius: 60, orbit: 2920, speed: 0.011, angle: 4.7, ring: true, blurb: 'methane lakes, slow tides' },
];

// The forty anomalies: five kinds, eight of each, scattered through the Drift.
// Each kind pays different salvage and data, and each has its own log line.
export const ANOMALY_KINDS = [
  { kind: 'beacon', label: 'Derelict beacon', color: '#ffd76a', salvage: 6, data: 4, blurb: 'still blinking its old call-sign' },
  { kind: 'wreck', label: 'Wreck', color: '#d8d8d8', salvage: 12, data: 2, blurb: 'hull plates, cold for a century' },
  { kind: 'monolith', label: 'Monolith', color: '#b78ae3', salvage: 2, data: 14, blurb: 'geometry that should not hold together' },
  { kind: 'comet', label: 'Comet shard', color: '#8ad8e3', salvage: 8, data: 6, blurb: 'frozen volatiles, older than the star' },
  { kind: 'cache', label: 'Supply cache', color: '#9fe08a', salvage: 10, data: 8, blurb: 'someone left this here on purpose' },
];
export const ANOMALIES_PER_KIND = 8;

// Canvas and camera.
export const VIEW = { width: 1280, height: 720 };
export const CAMERA = { zoom: 1, smooth: 6 };

// TETHERLIGHT — boot and the one loop: input is read every frame, the world
// advances in fixed 1/60 s steps, and the renderer paints what is there. The
// game moves between five screens: title, play, paused, game over and mission
// complete.
//
// ?seed=N fixes the Drift. ?shot=cover|play|scan|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BEST_KEY, SHIP, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_CHART, EVENT_HIT, EVENT_OVER, EVENT_POD, EVENT_RELEASE, EVENT_SCAN,
  EVENT_TETHER, EVENT_WIN, createWorld, nearestTetherTarget,
  resetWorld, stepWorld,
} from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN, createRenderer } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const TURN_RATE = 3.6; // radians per second the nose can swing

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const state = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, state);
  renderer.snapCamera(state);
  let painted = 0;
  function paint() {
    const tetherRange = state.tether ? null : nearestTetherTarget(state);
    renderer.draw(state, scene.screen, scene.best, tetherRange);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let lastScanTick = 0;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    resetWorld(state, createRandom(seed));
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    announce('Playing. Chart all 8 worlds.');
  }

  function playEvents(events) {
    if (events & EVENT_TETHER) audio.tether();
    if (events & EVENT_RELEASE) audio.release();
    if (events & EVENT_SCAN) audio.discover();
    if (events & EVENT_CHART) audio.chart();
    if (events & EVENT_HIT) audio.hit();
    if (events & EVENT_POD) audio.pod();
    if (events & EVENT_WIN) audio.win();
    if (events & EVENT_OVER) announce(`Game over. ${state.overReason}`);
    if (events & EVENT_WIN) announce(`Mission complete! Score ${state.score}.`);
  }

  function frame(now) {
    const elapsed = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.pollActions();
    for (const action of actions) {
      if (action === ACTION_MUTE) {
        const muted = audio.toggleMute();
        announce(muted ? 'Sound off.' : 'Sound on.');
      } else if (action === ACTION_RESTART && screen !== SCREEN_TITLE) {
        startGame();
      } else if (action === ACTION_PAUSE && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED)) {
        screen = screen === SCREEN_PLAY ? SCREEN_PAUSED : SCREEN_PLAY;
        announce(screen === SCREEN_PAUSED ? 'Paused.' : 'Playing.');
      } else if (action === ACTION_CONFIRM && screen === SCREEN_TITLE) {
        startGame();
      }
    }

    if (screen === SCREEN_PLAY) {
      const held = input.pollHeld();
      // The nose swings toward the steering input; thrust is along the nose.
      state.ship.angle += held.steer * TURN_RATE * elapsed;
      accumulator += elapsed;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        const events = stepWorld(state, STEP, held.thrust, held.tetherHeld);
        playEvents(events);
        if (state.scan && state.time - lastScanTick > 0.3) {
          lastScanTick = state.time;
          audio.scanTick();
        }
        if (state.over || state.won) break;
      }
      if (state.ship.thrusting) audio.startHum();
      else audio.stopHum();
      if (state.over) {
        screen = SCREEN_OVER;
        audio.stopHum();
        if (state.score > best) {
          best = state.score;
          saveBest(best);
        }
      } else if (state.won) {
        screen = SCREEN_WIN;
        audio.stopHum();
        if (state.score > best) {
          best = state.score;
          saveBest(best);
        }
      }
    }

    const tetherRange = state.tether || screen !== SCREEN_PLAY ? null : nearestTetherTarget(state);
    renderer.draw(state, screen, best, tetherRange);
    requestAnimationFrame(frame);
  }

  // Clicking the title screen launches, too.
  canvas.addEventListener('pointerdown', () => {
    if (screen === SCREEN_TITLE) startGame();
  });
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

// Keyboard and mouse, kept apart from the simulation so the playtest never
// needs a DOM. The live loop reads a thrust vector and a tether flag each
// frame, and consumes edge-triggered presses (pause, mute, restart, start).

/** Fresh input state: keys held now, and codes pressed since the last read. */
export function createInput() {
  return {
    keys: new Set(),
    pressed: new Set(),
    mouseDown: false,
    mouseX: 0,
    mouseY: 0,
  };
}

const HANDLED = new Set([
  'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyP', 'KeyM', 'KeyR', 'Enter',
]);

/** Wire listeners onto the window and the canvas. Call once at startup. */
export function attachInput(input, canvas) {
  window.addEventListener('keydown', (e) => {
    if (!HANDLED.has(e.code)) return;
    e.preventDefault();
    if (!e.repeat) {
      input.keys.add(e.code);
      input.pressed.add(e.code);
    }
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.code);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.mouseDown = false;
  });
  canvas.addEventListener('mousedown', (e) => {
    input.mouseDown = true;
    input.mouseX = e.clientX;
    input.mouseY = e.clientY;
    input.pressed.add('MouseDown');
  });
  window.addEventListener('mouseup', () => {
    input.mouseDown = false;
  });
  canvas.addEventListener('mousemove', (e) => {
    input.mouseX = e.clientX;
    input.mouseY = e.clientY;
  });
  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    input.mouseDown = true;
    input.pressed.add('MouseDown');
    const touch = e.touches[0];
    if (touch) {
      input.mouseX = touch.clientX;
      input.mouseY = touch.clientY;
    }
  }, { passive: false });
  canvas.addEventListener('touchend', (e) => {
    e.preventDefault();
    input.mouseDown = false;
  }, { passive: false });
}

/** Thrust vector from WASD / arrows, magnitude 0..1, diagonals normalized. */
export function thrustFromKeys(input) {
  let x = 0;
  let y = 0;
  if (input.keys.has('KeyA') || input.keys.has('ArrowLeft')) x -= 1;
  if (input.keys.has('KeyD') || input.keys.has('ArrowRight')) x += 1;
  if (input.keys.has('KeyW') || input.keys.has('ArrowUp')) y -= 1;
  if (input.keys.has('KeyS') || input.keys.has('ArrowDown')) y += 1;
  if (x === 0 && y === 0) return { x: 0, y: 0 };
  const m = Math.hypot(x, y);
  return { x: x / m, y: y / m };
}

/** The tether is held while Space is down or the mouse (or a finger) is down. */
export function tetherHeld(input) {
  return input.keys.has('Space') || input.mouseDown;
}

/**
 * Edge-triggered presses since the last call (pause, mute, restart, start),
 * as an array of codes; the set is cleared by reading it.
 */
export function takePressed(input) {
  const out = [...input.pressed];
  input.pressed.clear();
  return out;
}

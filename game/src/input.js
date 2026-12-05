// TETHERLIGHT — keyboard and mouse. Arrows or WASD steer the nose and thrust,
// Space (or holding the mouse) latches the gravity tether, P pauses, M mutes,
// Enter starts, R restarts. Touch: drag to steer, hold to tether.
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_MUTE = 'mute';
export const ACTION_RESTART = 'restart';

export function createInput(canvas) {
  const keys = new Set();
  const held = {
    steer: 0, // -1 left, +1 right (turns the nose)
    thrust: 0, // 0 or 1
    tetherHeld: false,
    pointerDown: false,
    pointerX: 0,
    pointerY: 0,
  };
  const pressed = new Set();

  function keyDown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
      event.preventDefault();
    }
    keys.add(event.key.toLowerCase());
    pressed.add(event.key.toLowerCase());
  }
  function keyUp(event) {
    keys.delete(event.key.toLowerCase());
  }
  function pointer(event, down) {
    const rect = canvas.getBoundingClientRect();
    held.pointerX = event.clientX - rect.left;
    held.pointerY = event.clientY - rect.top;
    held.pointerDown = down;
    held.tetherHeld = down;
  }

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  canvas.addEventListener('pointerdown', (event) => pointer(event, true));
  window.addEventListener('pointerup', (event) => pointer(event, false));
  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    held.pointerX = event.clientX - rect.left;
    held.pointerY = event.clientY - rect.top;
  });

  return {
    state: held,
    /** Edge-triggered actions since the last call: confirm, pause, mute, restart. */
    pollActions() {
      const actions = [];
      const take = (key) => {
        if (pressed.has(key)) {
          pressed.delete(key);
          return true;
        }
        return false;
      };
      if (take('enter') || take(' ')) actions.push(ACTION_CONFIRM);
      if (take('p')) actions.push(ACTION_PAUSE);
      if (take('m')) actions.push(ACTION_MUTE);
      if (take('r')) actions.push(ACTION_RESTART);
      return actions;
    },
    /** Read held keys into steer/thrust/tether each frame. */
    pollHeld() {
      const left = keys.has('arrowleft') || keys.has('a');
      const right = keys.has('arrowright') || keys.has('d');
      held.steer = (right ? 1 : 0) - (left ? 1 : 0);
      held.thrust = keys.has('arrowup') || keys.has('w') ? 1 : 0;
      held.tetherHeld = keys.has(' ') || held.pointerDown;
      return held;
    },
  };
}

// Keyboard input for two fighters sharing one keyboard, plus the one-shot menu keys.
// Held keys are reported every frame; the world turns a fresh press into an attack or a jump
// by comparing with the previous frame, so a press between two frames is never lost.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MODE_2P = 4;
export const ACTION_MODE_CPU = 8;
export const ACTION_MUTE = 16;

const P1_KEYS = {
  left: 'KeyA',
  right: 'KeyD',
  jump: 'KeyW',
  block: 'KeyS',
  punch: 'KeyF',
  kick: 'KeyG',
  special: 'KeyH',
};

const P2_KEYS = {
  left: 'ArrowLeft',
  right: 'ArrowRight',
  jump: 'ArrowUp',
  block: 'ArrowDown',
  punch: 'KeyK',
  kick: 'KeyL',
  special: 'Semicolon',
};

const CONFIRM = new Set(['Enter', 'Space']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MODE_2P = new Set(['Digit1', 'Numpad1']);
const MODE_CPU = new Set(['Digit2', 'Numpad2']);
const MUTE = new Set(['KeyM']);

function emptyInput() {
  return { left: false, right: false, jump: false, block: false, punch: false, kick: false, special: false };
}

export function createInput(target) {
  const held = new Set();
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (event.repeat) {
      if (CONFIRM.has(event.code) || PAUSE.has(event.code)) event.preventDefault();
      return;
    }
    held.add(event.code);
    if (CONFIRM.has(event.code)) actions |= ACTION_CONFIRM;
    else if (PAUSE.has(event.code)) actions |= ACTION_PAUSE;
    else if (MODE_2P.has(event.code)) actions |= ACTION_MODE_2P;
    else if (MODE_CPU.has(event.code)) actions |= ACTION_MODE_CPU;
    else if (MUTE.has(event.code)) actions |= ACTION_MUTE;
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    held.clear();
  });
  target.addEventListener('pointerdown', () => {
    actions |= ACTION_CONFIRM;
  });

  function readKeys(map) {
    const input = emptyInput();
    for (const [name, code] of Object.entries(map)) input[name] = held.has(code);
    return input;
  }

  return {
    /** Held keys for both fighters, in the shape the world steps with. */
    read() {
      return { p1: readKeys(P1_KEYS), p2: readKeys(P2_KEYS) };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}

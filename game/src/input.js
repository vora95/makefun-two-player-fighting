// Two players, one keyboard. Held keys steer; one-shot presses (attack, jump,
// confirm, pause) are queued as bit flags and taken once by the loop, so a press
// between two frames is never lost and never counted twice.
//
// P1 — move A/D, jump W, block S, punch F, kick G, special R.
// P2 — move ←/→, jump ↑, block ↓, punch ,, kick ., special /.
// Enter starts/confirms, P pauses, C toggles a CPU pilot for P2 (demo mode).
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_CPU = 4;

const P1_LEFT = new Set(['KeyA']);
const P1_RIGHT = new Set(['KeyD']);
const P1_JUMP = new Set(['KeyW']);
const P1_BLOCK = new Set(['KeyS']);
const P1_PUNCH = new Set(['KeyF']);
const P1_KICK = new Set(['KeyG']);
const P1_SPECIAL = new Set(['KeyR']);
const P2_LEFT = new Set(['ArrowLeft']);
const P2_RIGHT = new Set(['ArrowRight']);
const P2_JUMP = new Set(['ArrowUp']);
const P2_BLOCK = new Set(['ArrowDown']);
const P2_PUNCH = new Set(['Comma']);
const P2_KICK = new Set(['Period']);
const P2_SPECIAL = new Set(['Slash']);
const CONFIRM = new Set(['Enter', 'Space']);
const PAUSE = new Set(['KeyP', 'Escape']);
const CPU = new Set(['KeyC']);

export const P1_ATTACK = { punch: 1, kick: 2, special: 4 };
export const P2_ATTACK = { punch: 8, kick: 16, special: 32 };
export const P1_JUMP_FLAG = 64;
export const P2_JUMP_FLAG = 128;

export function createInput(target) {
  const held = new Set();
  let actions = 0;
  let attacks = 0;

  function press(code, set) {
    if (set.has(code)) return true;
    return false;
  }

  window.addEventListener('keydown', (event) => {
    const code = event.code;
    if (CONFIRM.has(code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (CPU.has(code)) {
      if (!event.repeat) actions |= ACTION_CPU;
    } else if (press(code, P1_PUNCH)) {
      if (!event.repeat) attacks |= P1_ATTACK.punch;
    } else if (press(code, P1_KICK)) {
      if (!event.repeat) attacks |= P1_ATTACK.kick;
    } else if (press(code, P1_SPECIAL)) {
      if (!event.repeat) attacks |= P1_ATTACK.special;
    } else if (press(code, P2_PUNCH)) {
      if (!event.repeat) attacks |= P2_ATTACK.punch;
    } else if (press(code, P2_KICK)) {
      if (!event.repeat) attacks |= P2_ATTACK.kick;
    } else if (press(code, P2_SPECIAL)) {
      if (!event.repeat) attacks |= P2_ATTACK.special;
    } else if (press(code, P1_JUMP)) {
      if (!event.repeat) attacks |= P1_JUMP_FLAG;
    } else if (press(code, P2_JUMP)) {
      if (!event.repeat) attacks |= P2_JUMP_FLAG;
    } else if (
      P1_LEFT.has(code) || P1_RIGHT.has(code) || P1_BLOCK.has(code) ||
      P2_LEFT.has(code) || P2_RIGHT.has(code) || P2_BLOCK.has(code)
    ) {
      held.add(code);
    } else {
      return;
    }
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => held.clear());
  target.addEventListener('pointerdown', () => {
    actions |= ACTION_CONFIRM;
  });

  const has = (set) => {
    for (const code of set) if (held.has(code)) return true;
    return false;
  };

  return {
    /** Per-player held state: {move (-1/0/1), block (bool)} */
    player(index) {
      if (index === 0) {
        return {
          move: (has(P1_RIGHT) ? 1 : 0) - (has(P1_LEFT) ? 1 : 0),
          block: has(P1_BLOCK),
        };
      }
      return {
        move: (has(P2_RIGHT) ? 1 : 0) - (has(P2_LEFT) ? 1 : 0),
        block: has(P2_BLOCK),
      };
    },
    /** One-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** One-shot attacks/jumps since the last call, as P*_ATTACK / P*_JUMP_FLAG bits. */
    takeAttacks() {
      const taken = attacks;
      attacks = 0;
      return taken;
    },
  };
}

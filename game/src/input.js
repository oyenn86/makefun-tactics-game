// Keyboard and pointer input. Held keys are not needed here; one-shot presses
// (confirm, end turn, pause, cycle) are queued as bit flags and taken once by
// the loop, so a press between two frames is never lost and never counted
// twice. Pointer clicks are queued with their canvas position.
export const ACT_CONFIRM = 1;
export const ACT_PAUSE = 2;
export const ACT_END_TURN = 4;
export const ACT_CYCLE = 8;

const CONFIRM_KEYS = new Set(['Space', 'Enter']);
const PAUSE_KEYS = new Set(['KeyP', 'Escape']);
const END_TURN_KEYS = new Set(['KeyE']);
const CYCLE_KEYS = new Set(['Tab']);

export function makeInput(target) {
  let queued = 0;
  const clicks = [];

  window.addEventListener('keydown', (event) => {
    if (CONFIRM_KEYS.has(event.code)) {
      if (!event.repeat) queued |= ACT_CONFIRM;
    } else if (PAUSE_KEYS.has(event.code)) {
      if (!event.repeat) queued |= ACT_PAUSE;
    } else if (END_TURN_KEYS.has(event.code)) {
      if (!event.repeat) queued |= ACT_END_TURN;
    } else if (CYCLE_KEYS.has(event.code)) {
      if (!event.repeat) queued |= ACT_CYCLE;
    } else return;
    event.preventDefault();
  });
  // A key released while the tab is hidden never sends keyup: nothing held is tracked here.
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    clicks.push({ x: event.clientX - rect.left, y: event.clientY - rect.top });
  });

  return {
    /** The one-shot presses since the last call, as ACT_* flags. */
    takeActions() {
      const taken = queued;
      queued = 0;
      return taken;
    },
    /** The pointer clicks since the last call, in canvas CSS pixels. */
    takeClicks() {
      const taken = clicks.slice();
      clicks.length = 0;
      return taken;
    },
  };
}

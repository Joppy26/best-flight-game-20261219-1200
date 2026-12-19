// Keyboard and mouse flight controls. Held keys steer; one-shot presses (confirm, pause,
// cockpit, mute, restart, course) are queued as flags and taken once by the loop.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_COCKPIT = 4;
export const ACTION_MUTE = 8;
export const ACTION_RESTART = 16;
export const ACTION_NEXT = 32;

const HELD = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'climb', ArrowDown: 'dive',
  ShiftLeft: 'throttleUp', ShiftRight: 'throttleUp', KeyW: 'throttleUp', KeyR: 'throttleUp',
  ControlLeft: 'throttleDown', ControlRight: 'throttleDown', KeyS: 'throttleDown', KeyF: 'throttleDown',
};
const PRESSES = {
  Space: ACTION_CONFIRM, Enter: ACTION_CONFIRM,
  KeyP: ACTION_PAUSE, Escape: ACTION_PAUSE,
  KeyC: ACTION_COCKPIT, KeyM: ACTION_MUTE, KeyN: ACTION_NEXT,
};

export function createInput(target) {
  const held = new Set();
  let actions = 0;
  let coursePick = -1;
  const mouse = { active: false, x: 0.5, y: 0.5 };

  window.addEventListener('keydown', (event) => {
    if (HELD[event.code]) { held.add(HELD[event.code]); event.preventDefault(); return; }
    if (PRESSES[event.code]) {
      if (!event.repeat) actions |= PRESSES[event.code];
      event.preventDefault();
      return;
    }
    if (event.code === 'Digit1' || event.code === 'Digit2' || event.code === 'Digit3') {
      coursePick = Number(event.code.slice(-1)) - 1;
    }
  });
  window.addEventListener('keyup', (event) => {
    if (HELD[event.code]) held.delete(HELD[event.code]);
  });
  window.addEventListener('blur', () => held.clear());
  target.addEventListener('pointermove', (event) => {
    mouse.active = true;
    mouse.x = event.clientX / window.innerWidth;
    mouse.y = event.clientY / window.innerHeight;
  });
  target.addEventListener('pointerdown', () => { actions |= ACTION_CONFIRM; });
  target.addEventListener('wheel', (event) => {
    held.add(event.deltaY < 0 ? 'throttleUp' : 'throttleDown');
    setTimeout(() => held.delete(event.deltaY < 0 ? 'throttleUp' : 'throttleDown'), 140);
    event.preventDefault();
  }, { passive: false });

  return {
    /** Steering for one step: roll/pitch/throttle each -1..1, mouse blending in when centred keys are idle. */
    controls() {
      let roll = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
      let pitch = (held.has('climb') ? 1 : 0) - (held.has('dive') ? 1 : 0);
      const throttle = (held.has('throttleUp') ? 1 : 0) - (held.has('throttleDown') ? 1 : 0);
      if (mouse.active && roll === 0 && pitch === 0) {
        const dx = mouse.x - 0.5, dy = 0.5 - mouse.y;
        if (Math.abs(dx) > 0.06) roll = Math.max(-1, Math.min(1, dx * 2.6));
        if (Math.abs(dy) > 0.06) pitch = Math.max(-1, Math.min(1, dy * 2.4));
      }
      return { roll, pitch, throttle };
    },
    takeActions() { const a = actions; actions = 0; return a; },
    takeCoursePick() { const c = coursePick; coursePick = -1; return c; },
  };
}

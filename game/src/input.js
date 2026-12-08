// Ember vs Tide — keyboard + mouse input, translated into one plain
// object the simulation reads each frame. Edge-triggered actions are
// latched on keydown and cleared by consume() after each update.

export function createInput(canvas, toLogical) {
  const keys = new Set();
  const state = {
    mx: 0, my: 0, sprint: false,
    passPressed: false, throughPressed: false,
    shootHeld: false, shootReleased: false,
    tacklePressed: false, switchPressed: false, startPressed: false,
    aimX: 0, aimY: 0, aimActive: false,
  };
  const held = (...codes) => codes.some((c) => keys.has(c));

  addEventListener('keydown', (e) => {
    if (e.repeat) return;
    keys.add(e.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) e.preventDefault();
    if (e.code === 'KeyJ' || e.code === 'KeyZ') state.passPressed = true;
    if (e.code === 'KeyU' || e.code === 'KeyI') state.throughPressed = true;
    if (e.code === 'KeyK' || e.code === 'KeyX' || e.code === 'Space') state.shootHeld = true;
    if (e.code === 'KeyL' || e.code === 'KeyC') state.tacklePressed = true;
    if (e.code === 'KeyQ' || e.code === 'Tab') state.switchPressed = true;
    if (e.code === 'Enter') state.startPressed = true;
  });
  addEventListener('keyup', (e) => {
    keys.delete(e.code);
    if (e.code === 'KeyK' || e.code === 'KeyX' || e.code === 'Space') {
      state.shootHeld = false;
      state.shootReleased = true;
    }
  });
  canvas.addEventListener('mousemove', (e) => {
    const p = toLogical(e.clientX, e.clientY);
    state.aimX = p.x; state.aimY = p.y; state.aimActive = true;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = toLogical(e.clientX, e.clientY);
    state.aimX = p.x; state.aimY = p.y; state.aimActive = true;
    state.startPressed = true;
    if (e.button === 0) state.passPressed = true;      // left click: pass toward cursor
    if (e.button === 2) state.shootHeld = true;          // right hold: charge a shot
  });
  addEventListener('mouseup', (e) => {
    if (e.button === 2 && state.shootHeld) { state.shootHeld = false; state.shootReleased = true; }
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    state,
    poll() {
      state.mx = (held('KeyD', 'ArrowRight') ? 1 : 0) - (held('KeyA', 'ArrowLeft') ? 1 : 0);
      state.my = (held('KeyS', 'ArrowDown') ? 1 : 0) - (held('KeyW', 'ArrowUp') ? 1 : 0);
      state.sprint = held('ShiftLeft', 'ShiftRight');
      return state;
    },
    consume() {
      state.passPressed = state.throughPressed = state.shootReleased = false;
      state.tacklePressed = state.switchPressed = state.startPressed = false;
    },
  };
}

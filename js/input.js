const keys = { left: false, right: false, up: false, down: false, jump: false };

export function createInput() {
  const state = {
    mode: matchMedia('(pointer: coarse)').matches ? 'touch' : 'keyboard',
    steer: 0,
    jumpQueued: false,
    tilt: false,
    dragX: null,
  };

  function setKeyboard() {
    if (state.mode !== 'keyboard') {
      state.mode = 'keyboard';
      document.getElementById('touchui')?.classList.add('hidden');
      const hint = document.getElementById('controlHint');
      if (hint) hint.textContent = 'Arrows or WASD to carve · Space to jump · Space again to flip';
    }
  }

  function setTouch() {
    state.mode = 'touch';
    document.getElementById('touchui')?.classList.remove('hidden');
    const hint = document.getElementById('controlHint');
    if (hint) hint.textContent = 'Drag or tilt to steer · Tap JUMP · Tap again in the air to flip';
  }

  if (state.mode === 'touch') setTouch();

  window.addEventListener('keydown', (e) => {
    setKeyboard();
    const k = e.key.toLowerCase();
    if (k === 'arrowleft' || k === 'a') keys.left = true;
    if (k === 'arrowright' || k === 'd') keys.right = true;
    if (k === 'arrowup' || k === 'w') keys.up = true;
    if (k === 'arrowdown' || k === 's') keys.down = true;
    if (k === ' ') {
      state.jumpQueued = true;
      e.preventDefault();
    }
  });
  window.addEventListener('keyup', (e) => {
    const k = e.key.toLowerCase();
    if (k === 'arrowleft' || k === 'a') keys.left = false;
    if (k === 'arrowright' || k === 'd') keys.right = false;
    if (k === 'arrowup' || k === 'w') keys.up = false;
    if (k === 'arrowdown' || k === 's') keys.down = false;
  });

  const canvas = document.getElementById('view');
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' || e.pointerType === 'pen') setTouch();
    if (state.mode === 'touch') state.dragX = e.clientX;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (state.mode !== 'touch' || state.dragX == null) return;
    state.steer = Math.max(-1, Math.min(1, (e.clientX - state.dragX) / 90));
  });
  const endDrag = () => {
    state.dragX = null;
    if (!state.tilt) state.steer = 0;
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  document.getElementById('jumpBtn')?.addEventListener('click', () => {
    setTouch();
    state.jumpQueued = true;
  });
  document.getElementById('tiltBtn')?.addEventListener('click', async () => {
    setTouch();
    if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) {
      try { await DeviceOrientationEvent.requestPermission(); } catch (_) {}
    }
    state.tilt = !state.tilt;
  });
  window.addEventListener('deviceorientation', (e) => {
    if (!state.tilt || state.mode !== 'touch') return;
    const g = e.gamma || 0;
    state.steer = Math.max(-1, Math.min(1, g / 28));
  });

  return {
    state,
    sample() {
      if (state.mode === 'keyboard') {
        state.steer = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      }
      const jump = state.jumpQueued;
      state.jumpQueued = false;
      return { steer: state.steer, jump, tuck: keys.down, brake: keys.up };
    },
  };
}

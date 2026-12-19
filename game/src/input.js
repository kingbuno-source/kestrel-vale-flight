// Keyboard + mouse steering. Held keys are polled each frame; one-shot
// actions (gear, flaps, pause…) are queued for the main loop.
export function makeInput(canvas) {
  const held = new Set();
  const queue = [];
  const mouse = { x: 0, y: 0, active: false };
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (!e.repeat) queue.push(k);
    held.add(k);
  });
  window.addEventListener('keyup', (e) => held.delete(e.key.toLowerCase()));
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width - 0.5) * 2;
    mouse.y = ((e.clientY - r.top) / r.height - 0.5) * 2;
    mouse.active = true;
  });
  canvas.addEventListener('mouseleave', () => { mouse.active = false; mouse.x = 0; mouse.y = 0; });
  canvas.addEventListener('mousedown', () => queue.push('click'));
  return {
    held, mouse,
    drain() { return queue.splice(0, queue.length); },
    poll() {
      let pitch = 0, roll = 0, throttleDelta = 0;
      if (held.has('arrowup') || held.has('s')) pitch -= 1;   // push: nose down
      if (held.has('arrowdown') || held.has('w')) pitch += 1; // pull: nose up (also rotate)
      if (held.has('arrowleft') || held.has('a')) roll -= 1;
      if (held.has('arrowright') || held.has('d')) roll += 1;
      if (held.has('shift')) throttleDelta += 1;
      if (held.has('control')) throttleDelta -= 1;
      if (held.has('pageup')) throttleDelta += 1;
      if (held.has('pagedown')) throttleDelta -= 1;
      if (mouse.active && pitch === 0 && roll === 0) {
        roll = Math.max(-1, Math.min(1, mouse.x * 1.4));
        pitch = Math.max(-1, Math.min(1, -mouse.y * 1.2));
        if (Math.abs(roll) < 0.12) roll = 0;
        if (Math.abs(pitch) < 0.12) pitch = 0;
      }
      return { pitch, roll, throttleDelta, brake: held.has('b') || held.has(' ') };
    },
  };
}

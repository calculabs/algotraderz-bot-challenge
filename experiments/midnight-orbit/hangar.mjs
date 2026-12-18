// Coordinates in the bay run left to right (+x) and back to front (+z).
// The renderer keeps the eye at the origin, so transform into eye space here.
const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi));
const approach = (x, y, k, dt) => x + (y - x) * (1 - Math.exp(-k * dt));
export const stride = 6.4;
export function berth(deck, slot) {
  return {
    x: (((slot.x - 0.5) * deck.cols) / 0.94) * stride,
    z: (slot.row - (deck.rows - 1) / 2) * stride,
  };
}
export function eye(camera, x, y, z) {
  const { sin, cos, down, level } = camera;
  const dx = x - camera.x,
    dy = y - camera.y,
    dz = z - camera.z;
  const back = dx * sin + dz * cos;
  return { x: dx * cos - dz * sin, y: dy * level - back * down, depth: -back * level - dy * down };
}

export function createHangar() {
  let current,
    target,
    blend = 0,
    exploring = false,
    grip = null,
    focus = null;
  const keys = new Set(),
    spins = new Map();
  function start(deck, preset, aspect) {
    if (exploring) return;
    exploring = true;
    if (blend > 0) return;
    const distance = Math.max(13, deck.rows * 6.0 + 4, (deck.cols * 4.4) / aspect + 5);
    current = { x: 0, z: 0, yaw: 0, pitch: preset === 1 ? 0.84 : 0.355, distance };
    target = { ...current };
  }
  function reset(clear = false) {
    exploring = false;
    focus = grip = null;
    keys.clear();
    if (clear) {
      blend = 0;
      spins.clear();
    }
  }
  function limit(deck) {
    const x = (deck.cols * stride) / 2,
      z = (deck.rows * stride) / 2;
    target.x = clamp(target.x, -x, x);
    target.z = clamp(target.z, -z, z);
  }
  function zoom(deck, preset, aspect, multiplier, id) {
    if (!exploring && multiplier < 1 && id != null) focus = id;
    start(deck, preset, aspect);
    target.distance = clamp(
      target.distance * multiplier,
      4.6,
      Math.max(32, (deck.cols * 6) / aspect + 6),
    );
  }
  function glide(deck, preset, aspect, id) {
    const slot = deck.deck.find((s) => s.id === id);
    if (!slot) return;
    start(deck, preset, aspect);
    focus = id;
    Object.assign(target, berth(deck, slot), { distance: Math.max(8.2, 5.8 / aspect) });
  }
  function dragStart(id, time) {
    grip = { id, time };
    if (spins.has(id)) spins.get(id).speed = 0;
  }
  function dragMove(deck, preset, aspect, dx, dy, time) {
    if (!grip) return;
    const { id } = grip;
    if (id != null) {
      const spin = spins.get(id) ?? { angle: 0, speed: 0 };
      spin.angle += dx;
      spin.speed = clamp((dx * 1000) / Math.max(8, time - grip.time), -9, 9);
      spins.set(id, spin);
    } else {
      start(deck, preset, aspect);
      target.yaw -= dx;
      target.pitch = clamp(target.pitch + dy, 0.105, 1.4);
    }
    grip.time = time;
  }
  function release(time) {
    const spin = spins.get(grip?.id);
    if (spin && time - grip.time > 80) spin.speed = 0;
    grip = null;
  }
  // Both touch panning and WASD travel relative to the current heading.
  function pan(right, forward) {
    if (!exploring) return;
    focus = null;
    const c = Math.cos(current.yaw),
      s = Math.sin(current.yaw);
    target.x += right * c - forward * s;
    target.z -= forward * c + right * s;
  }
  function step(deck, dt, snap) {
    for (const [id, spin] of spins) {
      if (snap) spin.speed = 0;
      if (grip?.id !== id) {
        spin.angle += (spin.speed * (1 - Math.exp(-4.6 * dt))) / 4.6;
        spin.speed *= Math.exp(-4.6 * dt);
      }
    }
    if (!exploring && !blend) return null;
    if (exploring && focus != null) {
      const slot = deck.deck.find((s) => s.id === focus);
      if (slot) Object.assign(target, berth(deck, slot));
      else reset();
    }
    const right = +keys.has('d') - keys.has('a'),
      forward = +keys.has('w') - keys.has('s');
    if (right || forward) {
      const step = (dt * stride) / Math.hypot(forward, right);
      pan(right * step, forward * step);
    }
    limit(deck);
    const mix = snap ? 1 : Math.min(1, dt * 2.2);
    blend = clamp(blend + (exploring ? mix : -mix), 0, 1);
    if (!blend) return null;
    for (const key in current)
      current[key] = snap
        ? target[key]
        : approach(current[key], target[key], key === 'yaw' || key === 'pitch' ? 10 : 5, dt);
    const { yaw, pitch, x, z, distance } = current;
    const sin = Math.sin(yaw),
      cos = Math.cos(yaw),
      down = Math.sin(pitch),
      level = Math.cos(pitch);
    // Leave room below the active ship for its readout.
    const height = 1.16 + 0.045 * distance;
    return {
      yaw,
      pitch,
      sin,
      cos,
      down,
      level,
      x: x + distance * level * sin,
      y: height + distance * down,
      z: z + distance * level * cos,
      blend: blend * blend * (3 - 2 * blend),
      stride,
    };
  }
  return {
    start,
    reset,
    glide,
    zoom,
    pan,
    dragStart,
    dragMove,
    release,
    step,
    keys,
    get active() {
      return exploring;
    },
    get focused() {
      return focus;
    },
    spin: (id) => spins.get(id)?.angle ?? 0,
  };
}

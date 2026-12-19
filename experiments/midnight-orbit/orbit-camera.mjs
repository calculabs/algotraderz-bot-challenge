// The chase camera looks down -Z. Turn the formation around a point halfway
// between its two rows. The sky traces the inverse of this same transform.
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export function createOrbitCamera() {
  let yaw = 0,
    pitch = 0,
    vx = 0,
    vy = 0,
    last = 0;
  let zoom = 1,
    target = 1,
    returning = false,
    held = false;
  function move(x, y) {
    yaw = wrap(yaw + x);
    pitch = clamp(pitch + y, -1.26, 1.26);
  }
  return {
    get active() {
      return !!(yaw || pitch || zoom !== 1 || target !== 1);
    },
    start(time) {
      held = true;
      returning = false;
      vx = vy = 0;
      last = time;
    },
    turn(dx, dy, time) {
      const dt = clamp((time - last) / 1000, 0.008, 0.1);
      last = time;
      vx = 0.5 * (vx + clamp(dx / dt, -3.5, 3.5));
      vy = 0.5 * (vy + clamp(dy / dt, -2, 2));
      move(dx, dy);
    },
    release(time) {
      held = false;
      if (time - last > 90) vx = vy = 0;
    },
    dolly(scale) {
      returning = false;
      target = clamp(target * scale, 0.58, 1.38);
    },
    reset(immediate = false) {
      returning = true;
      held = false;
      vx = vy = 0;
      target = 1;
      if (immediate) {
        yaw = pitch = 0;
        zoom = 1;
      }
    },
    tick(dt, still) {
      const decay = still ? 0 : Math.exp(-8 * dt);
      if (returning) {
        yaw *= decay;
        pitch *= decay;
        if (Math.abs(yaw) + Math.abs(pitch) < 0.001) {
          yaw = pitch = 0;
          returning = false;
        }
      } else if (!held && (vx || vy)) {
        if (!still) move((vx * (1 - decay)) / 8, (vy * (1 - decay)) / 8);
        vx *= decay;
        vy *= decay;
        if (Math.abs(vx) + Math.abs(vy) < 0.001) vx = vy = 0;
      }
      zoom = target + (zoom - target) * decay;
      if (Math.abs(zoom - target) < 0.0001) zoom = target;
      return { yaw, pitch, zoom };
    },
  };
}

export function orbitView({ yaw, pitch, zoom }, aspect, focal) {
  const cy = Math.cos(yaw),
    sy = Math.sin(yaw),
    cp = Math.cos(pitch),
    sp = Math.sin(pitch);
  const wing = Math.max(16, 10 / aspect);
  const pivot = (wing + Math.max(8, 6.14 / aspect)) * 0.5 * focal;
  function turn(x, y, z) {
    const depth = cy * z - sy * x;
    return { x: cy * x + sy * z, y: cp * y - sp * depth, z: sp * y + cp * depth };
  }
  // Bound both ends of each wing's idle drift. A fixed envelope avoids
  // camera pumping as the pilots bank and move in and out of the frame.
  let radius = pivot,
    nearest = 0;
  function fit(p) {
    nearest = Math.max(nearest, p.z);
    radius = Math.max(
      radius,
      p.z +
        focal * Math.max((Math.abs(p.x) + 2.25) / (0.49 * aspect), (Math.abs(p.y) + 1.4) / 0.31),
    );
  }
  for (const side of [-1, 1]) {
    for (const d of [wing * 0.93, wing * 1.07]) {
      fit(
        turn(
          side * Math.min(0.315 * aspect, 0.655) * d,
          (aspect < 1 ? 0.108 : 0.046) * d,
          pivot - d * focal,
        ),
      );
    }
  }
  const lead = Math.max(8.91, 6.87 / aspect) / 1.12;
  fit(turn(0, -0.081 * lead, pivot - lead * focal));
  // Ease into the wider envelope over the first few degrees. At zero
  // rotation the original chase view stays pixel-for-pixel aligned.
  const mix = Math.min(1, Math.hypot(yaw, pitch) * 7);
  radius = Math.max(nearest + 5.6 * focal, (pivot + mix * (radius - pivot)) / zoom);
  return {
    yaw,
    pitch,
    cy,
    sy,
    cp,
    sp,
    focal,
    pivot,
    radius,
    project(p) {
      const v = turn(p.x * p.d, p.y * p.d, pivot - focal * p.d);
      const d = (radius - v.z) / focal;
      return { ...p, x: v.x / d, y: v.y / d, d };
    },
  };
}

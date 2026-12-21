import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { tanks, section, outlet, nozzleCant } from './shape.mjs';
const { sin, cos, abs, min, max, hypot } = Math;
const clamp = (x, a, b) => max(a, min(b, x));
function population(tank) {
  const { x, z, count, length, scale } = tank;
  return Array.from({ length: count }, (_, i) => {
    const f = 0.175 + ((i + 0.5) / count) * (x ? 0.63 : 0.425),
      a = i * 2.4,
      [y, r] = section(tank, f);
    return {
      x: x + 0.64 * r * cos(a),
      y: y - r * (0.36 + 0.26 * sin(a)),
      z: z - f * length,
      r: scale * (0.155 + 0.056 * (0.5 + 0.5 * cos(i * 27))),
      vx: 0,
      vy: 0,
      vz: 0,
      seed: i * 2.4 + x,
    };
  });
}
// Resolve pair contacts and keep each pearl a radius inside the curved wall.
// Include the slope of the hull so gravity rolls the beads towards its belly.
function constrain(tank, p) {
  if (tank.x) {
    const dx = p.x - tank.x,
      dy = p.y - tank.y,
      dz = p.z - (tank.z - tank.length * 0.5);
    const r = hypot(dx, dy, dz),
      excess = r + p.r + 0.028 - tank.length * 0.5;
    if (excess > 0) rebound(p, dx / r, dy / r, dz / r, excess);
    return;
  }
  const t = clamp((tank.z - p.z) / tank.length, 0.035, 0.84),
    [y, r] = section(tank, t);
  p.z = tank.z - t * tank.length;
  const dx = p.x - tank.x,
    dy = p.y - y;
  const d = hypot(dx, dy) || 0.0001;
  const [cy1, r1] = section(tank, t + 0.001),
    [cy0, r0] = section(tank, t - 0.001);
  const slope = (r1 - r0 + ((cy1 - cy0) * dy) / d) / (0.002 * tank.length);
  const size = hypot(1, slope),
    depth = d + p.r * size + 0.028 - r;
  if (depth <= 0) return;
  const nx = dx / (size * d),
    ny = dy / (size * d),
    nz = slope / size;
  rebound(p, nx, ny, nz, depth / size);
}
function rebound(p, nx, ny, nz, distance) {
  const speed = max(0, p.vx * nx + p.vy * ny + p.vz * nz);
  p.x -= nx * distance;
  p.y -= ny * distance;
  p.z -= nz * distance;
  p.vx -= nx * speed * 1.38;
  p.vy -= ny * speed * 1.38;
  p.vz -= nz * speed * 1.38;
}
function simulate(tank, balls, dt, t, lat, surge, power) {
  const k = tank.scale;
  for (const p of balls) {
    const a = p.seed,
      local = (p.z - tank.z) / tank.length;
    const drag = Math.exp(-dt * 1.85);
    const lift = power * (0.52 + 2.33 * sin(t * 1.78 + local * 7 + a * 0.61));
    p.vx = drag * p.vx + dt * (k * (0.53 * sin(a + t * 0.86) + power * 1.92 * cos(t * 3 + a)) - lat * 5);
    p.vy =
      drag * p.vy +
      dt * k * (-0.694 + 1.78 * sin(t * 1.33 + a) + lift + abs(surge) * 1.7 + abs(lat) * 2.1);
    p.vz =
      drag * p.vz +
      dt *
        k *
        (1.02 * cos(a + t * 0.91) +
          0.29 * sin(a * 25) -
          surge * 4.4 +
          power * (0.79 + 3.3 * sin(t * 1.15 + a)) +
          max(0, -local - 0.54) * 7);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
  }
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < balls.length; i++) {
      const p = balls[i];
      for (let j = 0; j < i; j++) {
        const q = balls[j],
          dx = q.x - p.x,
          dy = q.y - p.y,
          dz = q.z - p.z;
        const d2 = dx * dx + dy * dy + dz * dz,
          R = q.r + p.r;
        if (d2 === 0 || d2 >= R * R) continue;
        const f = 0.5 * (R / Math.sqrt(d2) - 1);
        p.x -= dx * f;
        p.y -= dy * f;
        p.z -= dz * f;
        q.x += dx * f;
        q.y += dy * f;
        q.z += dz * f;
      }
    }
    for (const p of balls) {
      // Keep a full bead under the approximate local wave crest.
      const limit =
        tank.y +
        (tank.x ? 0.15 : 0.032) * k -
        lat * (p.x - tank.x) -
        surge * (p.z - tank.z + tank.length * (tank.x ? 0.5 : 0.35)) -
        p.r;
      if (p.y > limit) {
        p.y = limit;
        p.vy = min(p.vy, 0);
      }
      constrain(tank, p);
    }
  }
}
// A three-pearl volley per pod. Once launched, a pearl completes its
// arc even if Boost is released. Never drain or reset the tank contents.
function jets({ outlet: strawOutlet, pivot }) {
  const local = Vector3.Zero();
  const position = Vector3.Zero();
  const lifetime = 0.91;
  const volley = (port, sizes, interval) =>
    sizes.map((size, i) => ({
      port,
      rotation: port === strawOutlet ? Quaternion.Identity() : null,
      size,
      age: 1,
      delay: interval * i,
      x: port.x,
      y: port.y,
      z: port.z,
      r: 0,
      lift: 0,
    }));
  const shots = [
    ...tanks.slice(1).flatMap((tank) => volley(outlet(tank), [0.126, 0.089, 0.104], 0.118)),
    ...volley(strawOutlet, [0.142, 0.117, 0.151, 0.128], 0.245),
  ];
  let elapsed = 0,
    sequence = 0;
  function step(dt, boost, rotation) {
    for (const shot of shots) {
      const untilLaunch = shot.delay - elapsed;
      if (boost && untilLaunch >= 0 && untilLaunch < dt && shot.age >= 1) {
        shot.age = -untilLaunch / lifetime;
        shot.lift = 0.27 + 0.48 * sin(sequence * 3.7 + shot.delay * 22 + shot.port.x);
      }
      if (shot.age >= 1) continue;
      shot.age = min(1, shot.age + dt / lifetime);
      const h = shot.age;
      const { x, y, z } = shot.port;
      if (shot.port === strawOutlet) {
        // Start inside the tube. Drift only after the whole pearl clears the lip.
        const distance = 4.25 * h - 0.19;
        const drift = max(0, distance - shot.size) / 4;
        // Follow the mouth through the bore, then hold the release direction.
        if (distance <= shot.size) shot.rotation.copyFrom(rotation);
        local.set(x, y, z - distance);
        local.rotateByQuaternionAroundPointToRef(shot.rotation, pivot, position);
        shot.x = position.x + 0.28 * sin(shot.lift * 6) * drift * drift;
        shot.y = position.y + (shot.lift - 0.38) * drift * drift;
        shot.z = position.z;
        shot.r = shot.size * min(1, (1 - h) * 3.3);
        continue;
      }
      const travel = 2.74 * h - 1.14 * h * h;
      shot.x = x + Math.sign(x) * travel * cos(nozzleCant);
      shot.y = y + shot.lift * h + 0.16 * h * h;
      shot.z = z - travel * sin(nozzleCant) - 3.41 * h * h;
      shot.r = shot.size * min(1, h * 15, (1 - h) * 3.3);
    }
    elapsed = boost ? elapsed + dt : 0;
    if (elapsed >= 1.19) {
      elapsed = 0;
      sequence++;
    }
  }
  return { shots, step };
}
export function motion(strawTube) {
  const spray = jets(strawTube);
  const strawRotation = Quaternion.Identity();
  const turnPeriod = 5.8, tau = 2 * Math.PI;
  let angle = 0, speed = 0;
  const groups = tanks.map(population);
  const beads = groups.flat();
  let lat = 0,
    surge = 0,
    rollSpeed = 0,
    pitchSpeed = 0,
    power = 0,
    clock = 0;
  return {
    beads,
    shots: spray.shots,
    strawRotation,
    step(dt, turn, nod, boost) {
      if (dt <= 0) return { lat, surge, clock, power };
      const steps = Math.ceil(dt * 120),
        h = dt / steps;
      for (let i = 0; i < steps; i++) {
        // Ease into a full spin, then park aft by the shorter arc.
        const home = Math.round(angle / tau) * tau - angle;
        const target = boost ? tau / turnPeriod : clamp(home * 4, -2, 2);
        speed += (target - speed) * (1 - Math.exp(-14 * h));
        angle = (angle + speed * h) % tau;
        if (!boost && abs(home) < 0.0001 && abs(speed) < 0.001) angle = speed = 0;
        Quaternion.RotationAxisToRef(strawTube.axis, angle, strawRotation);
        spray.step(h * 0.72, boost, strawRotation);
        power += (+boost - power) * (1 - Math.exp(-3.4 * h));
        const lateral = clamp(0.24 * turn, -0.42, 0.42);
        const fore = clamp(0.26 * power + 0.145 * nod, -0.27, 0.36);
        rollSpeed += h * (32 * (lateral - lat) - 4.1 * rollSpeed);
        pitchSpeed += h * (24 * (fore - surge) - 3.41 * pitchSpeed);
        lat += rollSpeed * h;
        surge += pitchSpeed * h;
        // Ease from idle to a gentle 1.35x animation rate. Slow the
        // pearls separately so they still respond to the tilting surface.
        clock += h * (1 + power * 0.35);
        const beadStep = h * (1 - power * 0.22);
        groups.forEach((g, i) => simulate(tanks[i], g, beadStep, clock, lat, surge, power));
      }
      return { lat, surge, clock, power };
    },
  };
}

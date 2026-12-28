import { joint, legs, arms, palms, helmetCenter } from './surf.mjs';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { v, sin, cos, PI, tau, spline, lerp } from '../aevum/dockyard.js';

const suit = 7,
  panel = 8,
  aqua = 9,
  glass = 10,
  piping = 2,
  grip = 5;

// Each section describes a center and two radii through a whole piece of tailoring.
// Parallel transport keeps the suit surface continuous around elbows and knees.
function cut(b, cloak, bone, stations, guide, folds = [], m = suit) {
  // Blend the two links only across the narrow elbow and knee bands.
  const weight = (t) => {
    if (bone === joint.body) return bone;
    const w = Math.max(0, Math.min(1, (t - 0.38) / 0.24));
    return bone + w * w * (3 - 2 * w);
  };
  const count = (stations.length - 1) * 10;
  const at = (t) => spline(stations, Math.min(1, Math.max(0, t)) * (stations.length - 1));
  const center = (t) => v(...at(t));
  let u = guide;
  const frame = [];
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const tangent = center(t + 0.016)
      .subtract(center(t - 0.016))
      .normalize();
    const w = Vector3.Cross(tangent, u).normalize();
    u = Vector3.Cross(w, tangent).normalize();
    frame.push([u, w]);
  }
  function cloth(t, a, offset = 0) {
    const k = t * count,
      i = Math.min(count - 1, Math.floor(k));
    const [x, y, z, r, d] = at(t);
    const axis = (j) => lerp(frame[i][j], frame[i + 1][j], k - i);
    let seam = offset;
    for (const f of folds) {
      const h = t - f + 0.013 * sin(a * 2 + t * 13);
      seam +=
        0.0012 * sin(h * 211) * Math.exp(-((h / 0.052) ** 2)) * (0.58 + 0.42 * cos(a * 3 + 33 * t));
    }
    return v(x, y, z)
      .add(axis(0).scale((r + seam) * cos(a)))
      .add(axis(1).scale((d + seam) * sin(a)));
  }
  cloak.sheet(m, count, 28, (t, a) => cloth(t, tau * a), weight);
  return (mat, start, end, angle, width, twist = 0, raise = 0.002) => {
    const path = (f, w) =>
      cloth(
        start + f * (end - start),
        angle + f * twist + 0.32 * width * (w - 0.5) * Math.pow(sin(PI * f), 0.46),
        raise,
      );
    b.sheet(mat, Math.ceil((end - start) * count) + 4, 12, path, (f) =>
      weight(start + f * (end - start)),
    );
  };
}
function bound(mesh, bone) {
  const fit = (fn) =>
    bone === joint.head ? (...args) => lerp(helmetCenter, fn(...args), 0.83) : fn;
  return {
    sheet: (m, n, w, path) => mesh.sheet(m, n, w, fit(path), bone),
    pipe: (m, n, path, radius, sides) => mesh.pipe(m, n, fit(path), radius, sides, bone),
  };
}
function lump(b, m, p, x, y, z) {
  b.sheet(m, 26, 16, (t, u) => {
    const h = PI * (u - 0.5);
    return p.add(v(x * cos(tau * t) * cos(h), y * sin(h), z * sin(tau * t) * cos(h)));
  });
}

function limb(root, hinge, end, radii) {
  return radii.map(([r, d], i) => {
    const t = (2 * i) / (radii.length - 1);
    const p = t < 1 ? lerp(root, hinge, t) : lerp(hinge, end, t - 1);
    // Ease the centerline through the bend and bury the open ends.
    if (t === 1) p.copyFrom(lerp(p, lerp(root, end, 0.5), 0.055));
    if (t === 0) p.addInPlace(root.subtract(hinge).scale(0.175));
    if (i === 1) p.copyFrom(lerp(root, hinge, 0.034));
    if (t === 2) p.addInPlace(end.subtract(hinge).scale(0.055));
    return [p.x, p.y, p.z, r, d];
  });
}

export function rider(b, cloak) {
  const side = v(0, 0, 1),
    front = v(1, 0, 0);
  // The pelvis is set back into the turn, chest pitched down over the lead thigh.
  const body = cut(
    b,
    cloak,
    joint.body,
    [
      [-0.282, 0.661, -0.162, 0.061, 0.052],
      [-0.244, 0.715, -0.149, 0.186, 0.128],
      [-0.197, 0.78, -0.121, 0.205, 0.144],
      [-0.12, 0.847, -0.084, 0.174, 0.117],
      [-0.036, 0.92, -0.042, 0.158, 0.115],
      [0.049, 0.988, -0.003, 0.19, 0.131],
      [0.126, 1.058, 0.031, 0.246, 0.157],
      [0.188, 1.112, 0.063, 0.265, 0.15],
      [0.243, 1.158, 0.092, 0.191, 0.113],
      [0.29, 1.204, 0.115, 0.099, 0.088],
      [0.37, 1.297, 0.152, 0.084, 0.083],
    ],
    side,
    [0.278, 0.401, 0.49],
  );
  body(aqua, 0.28, 0.78, 2.55, 0.324, -0.36, 0.005);
  body(aqua, 0.32, 0.84, 0.57, 0.29, 0.36, 0.005);
  body(piping, 0.34, 0.87, 1.5, 0.044, 0.12, 0.008);

  // Cut both legs to the same profile. Cross sections taper from the
  // quadriceps into the kneecap, flare at the calf, then narrow at the boot.
  for (const { index, root, knee, ankle } of legs) {
    const leg = cut(
      b,
      cloak,
      index,
      limb(root, knee, ankle, [
        [0.022, 0.021],
        [0.131, 0.129],
        [0.125, 0.124],
        [0.115, 0.112],
        [0.099, 0.101],
        [0.083, 0.088],
        [0.077, 0.08],
        [0.087, 0.093],
        [0.074, 0.077],
        [0.054, 0.058],
        [0.052, 0.051],
      ]),
      side,
      [0.43, 0.53, 0.88],
    );
    leg(aqua, 0.09, 0.415, 0.4, 0.16, -0.39, 0.004);
    leg(aqua, 0.59, 0.92, -0.92, 0.18, 0.35, 0.004);
  }

  // Low split soles and overlapping insteps. The forward boot points down the board.
  for (const [x, z, a, bone] of [
    [0.119, 0.816, 0.91, joint.frontBoot],
    [0.066, -0.53, 0.24, joint.backBoot],
  ]) {
    const boot = bound(b, bone);
    const p = (l, h, w) => v(x + l * cos(a) - w * sin(a), h, z + l * sin(a) + w * cos(a));
    const profile = [
      [-0.097, 0.163, 0.001, 0.001],
      [-0.067, 0.192, 0.082, 0.083],
      [0.016, 0.218, 0.109, 0.089],
      [0.084, 0.194, 0.086, 0.092],
      [0.181, 0.166, 0.062, 0.095],
      [0.24, 0.161, 0.048, 0.063],
      [0.269, 0.151, 0.001, 0.001],
    ];
    function shoe(t, u) {
      const [l, h, dy, d] = spline(profile, t * 6);
      return p(l, Math.max(0.108, h + dy * sin(u)), d * cos(u));
    }
    bound(cloak, bone).sheet(grip, 44, 28, (t, u) => shoe(t, u * tau));
    for (const s of [0, PI]) {
      boot.pipe(
        piping,
        36,
        (t) => {
          const q = shoe(t, s);
          q.y = 0.139;
          return q;
        },
        0.006,
      );
    }
    for (let j = 0; j < 3; j++)
      boot.pipe(
        j === 0 ? aqua : panel,
        20,
        (t) => shoe(0.47 + 0.055 * j + 0.06 * t, PI * t),
        0.009,
      );
  }

  for (const { index, shoulder, elbow, wrist } of arms) {
    const arm = cut(
      b,
      cloak,
      index,
      limb(shoulder, elbow, wrist, [
        [0.018, 0.02],
        [0.111, 0.113],
        [0.098, 0.096],
        [0.089, 0.088],
        [0.075, 0.074],
        [0.063, 0.066],
        [0.072, 0.074],
        [0.07, 0.068],
        [0.057, 0.058],
        [0.046, 0.047],
        [0.044, 0.043],
      ]),
      front,
      [0.44, 0.52, 0.86],
    );
    const angle = index === joint.trail ? -1.49 : 0.8;
    arm(aqua, 0.08, 0.38, angle + 0.55, 0.47, -0.98, 0.004);
    arm(piping, 0.1, 0.42, angle + 0.88, 0.056, -0.92, 0.005);
    arm(aqua, 0.56, 0.95, angle - 0.11, 0.15, 0.46, 0.005);
  }
  // The two gloves have independent thumbs and a slight curl in each fingertip.
  for (const reaching of [true, false]) {
    const bone = reaching ? joint.reach : joint.trail;
    const glove = bound(cloak, reaching ? joint.reachHand : joint.trailHand);
    const palm = palms[bone];
    lump(
      glove,
      grip,
      palm,
      reaching ? 0.058 : 0.043,
      reaching ? 0.041 : 0.065,
      reaching ? 0.074 : 0.059,
    );
    for (let j = 0; j < 4; j++) {
      const d = (j - 1.5) * 0.029,
        l = [0.133, 0.145, 0.136, 0.111][j];
      glove.pipe(
        grip,
        16,
        (t) =>
          palm.add(
            reaching
              ? v(d * (1 + 0.71 * t), -0.044 * t * t + 0.014 * sin(t * PI), l * t)
              : v(0.048 * sin(t * 2.54), -l * t, d * (1 + 0.39 * t) - 0.043 * t * t),
          ),
        (t) => 0.0167 * (1 - 0.27 * t) * Math.min(1, 9 * (1 - t)),
        9,
      );
    }
    glove.pipe(
      grip,
      12,
      (t) =>
        palm.add(
          reaching ? v(0.091 * t, -0.026 * t, 0.065 * t * t) : v(-0.031 * t, -0.069 * t, 0.052 * t),
        ),
      (t) => 0.023 * (1 - 0.49 * t),
    );
  }
  // Tinted wraparound faceplate, rolled bezel and comms.
  b = bound(b, joint.head);
  cloak = bound(cloak, joint.head);
  const head = helmetCenter;
  lump(cloak, panel, head, 0.211, 0.232, 0.217);
  function helmet(a, h, r) {
    return head.add(
      v(
        0.203 * r * cos(a - 1.22) * cos(h) + 0.05 * sin(h),
        0.232 * r * sin(h) - 0.045 * cos(a) * cos(h),
        -0.215 * r * sin(a - 1.22) * cos(h),
      ),
    );
  }
  // Tapered racing stripes following the crown of the shell.
  for (const s of [-1, 1]) {
    b.sheet(aqua, 40, 6, (t, u) => {
      const angle = -0.47 + 2.51 * t;
      const side = s * (0.28 + 0.076 * (u - 0.5) * sin(PI * t));
      const width = Math.sqrt(1 - side * side);
      return head.add(v(0.213 * side, 0.234 * width * cos(angle), -0.219 * width * sin(angle)));
    });
  }
  const face = (t, u) =>
    helmet(
      (t - 0.5) * 2.47,
      -0.611 + 0.36 * (2 * t - 1) ** 2 + u * (1.051 - 0.55 * (2 * t - 1) ** 2),
      1.096,
    );
  b.sheet(glass, 52, 24, face);
  for (const j of [0, 1]) {
    b.pipe(piping, 52, (t) => face(t, j), 0.008);
    b.pipe(grip, 20, (t) => face(j, t), 0.014);
    b.pipe(piping, 42, (t) => helmet(1.49 + 3.31 * t, 0.14 + j * 0.046, 1.01), 0.004);
  }
  for (const s of [-1, 1]) {
    const p = helmet(1.53 * s, -0.177, 1.015);
    lump(b, grip, p, 0.054, 0.065, 0.054);
    lump(b, piping, lerp(head, p, 1.12), 0.039, 0.039, 0.039);
    lump(b, aqua, lerp(head, p, 1.24), 0.017, 0.017, 0.017);
  }
}

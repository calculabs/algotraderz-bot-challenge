import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { v, sin, cos, PI, tau, spline, lerp } from '../aevum/dockyard.js';

const suit = 7,
  panel = 8,
  saffron = 9,
  glass = 10,
  piping = 2,
  grip = 5;

// Each section describes a center and two radii through a whole piece of tailoring.
// Parallel transport keeps the suit surface continuous around elbows and knees.
function cut(b, cloak, stations, guide, folds = [], m = suit) {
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
  cloak.sheet(
    m,
    count,
    28,
    (t, a) => cloth(t, tau * a),
    (t) => t,
  );
  return (mat, start, end, angle, width, twist = 0, raise = 0.002) => {
    const path = (f, w) =>
      cloth(
        start + f * (end - start),
        angle + f * twist + 0.32 * width * (w - 0.5) * Math.pow(sin(PI * f), 0.46),
        raise,
      );
    b.sheet(mat, Math.ceil((end - start) * count) + 4, 12, path);
  };
}
function lump(b, m, p, x, y, z) {
  b.sheet(m, 26, 16, (t, u) => {
    const h = PI * (u - 0.5);
    return p.add(v(x * cos(tau * t) * cos(h), y * sin(h), z * sin(tau * t) * cos(h)));
  });
}

export function rider(b, cloak) {
  const side = v(0, 0, 1),
    front = v(1, 0, 0);
  // The pelvis is set back into the turn, chest pitched down over the lead thigh.
  const body = cut(
    b,
    cloak,
    [
      [-0.213, 0.526, -0.475, 0.064, 0.064],
      [-0.182, 0.589, -0.461, 0.197, 0.153],
      [-0.122, 0.656, -0.442, 0.224, 0.173],
      [-0.043, 0.739, -0.426, 0.203, 0.165],
      [0.049, 0.831, -0.397, 0.224, 0.166],
      [0.152, 0.928, -0.38, 0.281, 0.189],
      [0.236, 1.01, -0.359, 0.305, 0.204],
      [0.307, 1.087, -0.35, 0.243, 0.15],
      [0.361, 1.126, -0.352, 0.135, 0.115],
      [0.432, 1.171, -0.349, 0.105, 0.1],
    ],
    side,
    [0.278, 0.401, 0.49],
  );
  body(saffron, 0.28, 0.78, 2.55, 0.324, -0.36, 0.005);
  body(saffron, 0.32, 0.84, 0.57, 0.29, 0.36, 0.005);
  body(piping, 0.34, 0.87, 1.5, 0.044, 0.12, 0.008);

  const lead = cut(
    b,
    cloak,
    [
      [-0.174, 0.63, -0.41, 0.12, 0.127],
      [-0.138, 0.64, -0.244, 0.169, 0.16],
      [-0.083, 0.669, -0.028, 0.156, 0.147],
      [0.002, 0.68, 0.168, 0.139, 0.127],
      [0.049, 0.68, 0.292, 0.115, 0.119],
      [0.075, 0.634, 0.416, 0.106, 0.118],
      [0.084, 0.552, 0.502, 0.106, 0.124],
      [0.089, 0.468, 0.575, 0.096, 0.116],
      [0.099, 0.349, 0.694, 0.074, 0.086],
      [0.114, 0.231, 0.817, 0.068, 0.068],
      [0.122, 0.175, 0.843, 0.065, 0.049],
    ],
    front,
    [0.39, 0.514, 0.84],
  );
  lead(saffron, 0.07, 0.44, 0.396, 0.125, -0.37, 0.005);
  lead(saffron, 0.575, 0.914, -0.923, 0.224, 0.341, 0.006);
  const back = cut(
    b,
    cloak,
    [
      [-0.235, 0.616, -0.527, 0.112, 0.138],
      [-0.156, 0.617, -0.631, 0.175, 0.192],
      [0.026, 0.573, -0.766, 0.176, 0.189],
      [0.241, 0.51, -0.918, 0.154, 0.162],
      [0.404, 0.456, -0.983, 0.122, 0.133],
      [0.495, 0.399, -0.929, 0.104, 0.116],
      [0.456, 0.344, -0.812, 0.094, 0.116],
      [0.343, 0.31, -0.719, 0.106, 0.111],
      [0.235, 0.268, -0.637, 0.094, 0.101],
      [0.094, 0.217, -0.539, 0.068, 0.069],
      [0.043, 0.163, -0.522, 0.053, 0.052],
    ],
    v(0, 1, 0),
    [0.35, 0.487, 0.81],
  );
  back(saffron, 0.156, 0.545, 0.46, 0.197, -0.25, 0.005);

  // Low split soles and overlapping insteps. The forward boot points down the board.
  for (const [x, z, a] of [
    [0.119, 0.816, 0.91],
    [0.066, -0.53, 0.24],
  ]) {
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
    cloak.sheet(grip, 44, 28, (t, u) => shoe(t, u * tau));
    for (const s of [0, PI]) {
      b.pipe(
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
      b.pipe(
        j === 0 ? saffron : panel,
        20,
        (t) => shoe(0.47 + 0.055 * j + 0.06 * t, PI * t),
        0.009,
      );
  }

  const low = cut(
    b,
    cloak,
    [
      [0.202, 1.014, -0.514, 0.116, 0.121],
      [0.249, 1.019, -0.621, 0.153, 0.148],
      [0.355, 0.95, -0.709, 0.135, 0.137],
      [0.437, 0.828, -0.797, 0.109, 0.124],
      [0.529, 0.726, -0.895, 0.096, 0.103],
      [0.605, 0.662, -0.965, 0.084, 0.086],
      [0.706, 0.553, -1.031, 0.095, 0.104],
      [0.792, 0.448, -1.097, 0.084, 0.087],
      [0.878, 0.331, -1.134, 0.06, 0.063],
      [0.919, 0.231, -1.155, 0.057, 0.059],
      [0.944, 0.166, -1.176, 0.037, 0.062],
    ],
    side,
    [0.36, 0.5, 0.54, 0.84],
  );
  const high = cut(
    b,
    cloak,
    [
      [0.19, 1.028, -0.236, 0.114, 0.131],
      [0.181, 1.055, -0.114, 0.152, 0.143],
      [0.154, 1.095, -0.008, 0.129, 0.141],
      [0.082, 1.155, 0.125, 0.098, 0.119],
      [-0.016, 1.218, 0.251, 0.083, 0.087],
      [-0.077, 1.241, 0.375, 0.091, 0.093],
      [-0.13, 1.234, 0.513, 0.073, 0.081],
      [-0.171, 1.214, 0.638, 0.051, 0.057],
      [-0.186, 1.207, 0.707, 0.053, 0.041],
    ],
    front,
    [0.375, 0.478, 0.541, 0.823],
  );
  for (const [arm, angle] of [
    [low, -1.49],
    [high, 0.8],
  ]) {
    arm(saffron, 0.081, 0.37, angle + 0.55, 0.57, -0.98, 0.007);
    arm(piping, 0.102, 0.418, angle + 0.88, 0.056, -0.92, 0.008);
    arm(saffron, 0.561, 0.948, angle - 0.112, 0.154, 0.46, 0.006);
  }
  low(saffron, 0.088, 0.325, 0.59, 0.45, -0.63, 0.008);
  low(piping, 0.58, 0.887, 0.78, 0.083, 0.14, 0.009);
  // The two gloves have independent thumbs and a slight curl in each fingertip.
  for (const reaching of [true, false]) {
    const palm = reaching ? v(-0.18, 1.193, 0.735) : v(0.946, 0.169, -1.182);
    lump(cloak, grip, palm, 0.058, 0.041, 0.074);
    for (let j = 0; j < 4; j++) {
      const d = (j - 1.5) * 0.029,
        l = [0.133, 0.145, 0.136, 0.111][j];
      cloak.pipe(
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
    cloak.pipe(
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
  const head = v(0.521, 1.227, -0.31);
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
    b.sheet(saffron, 40, 6, (t, u) => {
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
    lump(b, saffron, lerp(head, p, 1.24), 0.017, 0.017, 0.017);
  }
}

import { dockyard, v, sin, cos, PI, tau, spline } from '../aevum/dockyard.js';

// Sculpt in profile with the bow on the left, then put +Z forward for the fleet.
const shipSpace = (p) => v(p.z, p.y, -p.x);
const brass = 0,
  pearl = 2,
  nacre = 3,
  skin = 7,
  cloth = 8,
  velvet = 9,
  pupil = 10,
  glitter = 11,
  glass = 12,
  lip = 13,
  stalk = 14,
  tide = 15,
  frame = 16;
const curve = (arr, t) => spline(arr, t * (arr.length - 1));
function oval(b, m, p, w, h, d, f = 0, turn = (x) => x, n = 18) {
  b.sheet(
    m,
    n,
    n * 2,
    (t, u) => {
      const k = sin(PI * t);
      return turn(p.add(v(w * k * cos(tau * u), h * cos(PI * t), d * k * sin(tau * u))));
    },
    f,
  );
}
const head = (p) => v(-2.86 + 0.625 * p.x - 0.781 * p.z, p.y, 0.781 * p.x + 0.625 * p.z);
const face = (x, y, z = 0) =>
  head(
    v(
      x,
      y,
      0.44 + 1.04 * Math.sqrt(Math.max(0.02, 1 - (x / 1.13) ** 2 - ((y + 0.595) / 1.055) ** 2)) + z,
    ),
  );

function snail(b) {
  oval(b, cloth, v(0, -0.435, -0.029), 1.235, 1.278, 1.19, (t, u) => 3.9 * t, head, 54);
  oval(b, skin, v(0, -0.595, 0.44), 1.13, 1.055, 1.04, 0, head, 56);
  // Rolled hem around the hood opening.
  const rim = (t) =>
    head(v(1.065 * cos(tau * t), -0.582 + 1.038 * sin(tau * t), 0.578 + 0.302 * sin(tau * t)));
  b.pipe(cloth, 112, rim, 0.12, 18, (t) => t * 3);
  for (let j = 0; j < 86; j++)
    b.pipe(
      pearl,
      3,
      (t) => rim((j + 0.49 * t) / 86).add(head(v(0, 0, 0.117)).subtract(head(v(0, 0, 0)))),
      0.007,
    );
  for (const s of [-1, 1]) {
    const hood = [
      [0.51, 0.35, 0.01, 0.594],
      [0.72, 0.83, -0.011, 0.51],
      [0.92, 1.49, 0.012, 0.357],
      [1.055, 2.03, 0.08, 0.278],
      [1.105, 2.41, 0.34, 0.251],
      [1.145, 2.6, 0.69, 0.24],
      [1.164, 2.63, 0.86, 0.23],
    ];
    function trunk(t, u) {
      const [x, y, z, r] = curve(hood, t);
      const a = tau * u;
      const lean = 1.53 * t ** 2;
      const radius = r * (1 + 0.019 * sin(9 * a + 13 * t) + 0.023 * sin(t * 100 + 2 * cos(3 * a)));
      return head(
        v(
          s * (x + radius * cos(a)),
          y + radius * sin(a) * sin(lean) + 0.022 * s * t + 0.072 * t,
          z - radius * sin(a) * cos(lean) + s * 0.19 * t,
        ),
      );
    }
    b.sheet(stalk, 102, 42, trunk, (t, u) => 2.23 * t + 0.019 * sin(3 * tau * u + 11 * t));
    const tip = trunk(1, 0.25).add(trunk(1, 0.75)).scale(0.5);
    const axis = head(v(0.018 * s, 0.003, 0.159)).subtract(head(v(0, 0, 0)));
    oval(
      b,
      velvet,
      tip.add(axis),
      0.269,
      0.264,
      0.37,
      0,
      (p) => tip.add(head(p.subtract(tip)).subtract(head(v(0, 0, 0)))),
      24,
    );
    oval(b, pupil, tip.add(axis.scale(2.98)), 0.081, 0.081, 0.081, 0, (x) => x, 13);
    // Tied ends of the hood drape below the chin.
    b.sheet(
      cloth,
      30,
      16,
      (t, u) => {
        const width = 0.025 + 0.17 * sin(t * PI) ** 0.81;
        return head(
          v(
            s * (0.027 + 0.28 * t) + width * cos(tau * u),
            -1.48 - 0.651 * t + 0.09 * s * t + 0.05 * cos(tau * u),
            0.818 + 0.235 * t + 0.074 * sin(t * 6) + 0.05 * sin(tau * u) + s * 0.066 * cos(tau * u),
          ),
        );
      },
      (t) => t * 0.89,
    );
  }
  oval(b, cloth, v(0, -1.502, 0.852), 0.252, 0.218, 0.212, (t) => 0.31 * t, head);
  // A short, closed smirk. Keep the first half nearly level and tuck
  // the other corner up into the cheek.
  b.sheet(
    lip,
    48,
    8,
    (t, u) => {
      const y = -1.006 - 0.017 * sin(PI * t) + 0.112 * t ** 3.6;
      const width = 0.056 * sin(PI * t) ** 0.56;
      return face(-0.292 + 0.708 * t, y + width * (u - 0.5), 0.009);
    },
    (t) => t,
  );
  glasses(b);
}
function glasses(b) {
  // A single wraparound surface carries the lenses, frames and swept glitter fins.
  function pane(x, y, d = 0) {
    return head(v(x, y, 1.575 - 0.295 * x * x - 0.12 * (y + 0.18) ** 2 + d));
  }
  for (const s of [-1, 1]) {
    const lens = (a, r, d = 0) => {
      const x = r * cos(a),
        y = r * sin(a);
      return pane(
        s * (0.596 + 0.508 * x),
        -0.198 + 0.337 * y + 0.135 * x + 0.089 * x * y + 0.046 * x * x,
        d,
      );
    };
    b.sheet(
      glass,
      24,
      76,
      (t, u) => lens(tau * u, t, 0.058 * (1 - t * t)),
      (t) => t,
    );
    b.sheet(
      glitter,
      76,
      16,
      (t, u) => lens(tau * t, 1.105 + 0.115 * cos(tau * u), 0.063 * sin(tau * u)),
      0,
    );
    for (const r of [0.997, 1.209]) b.pipe(frame, 84, (t) => lens(t * tau, r, 0.029), 0.012, 8);
    for (let j = 0; j < 3; j++) {
      const wing = (t, u) => {
        const w = (1 - t) ** 0.84;
        return pane(
          s * (0.918 + (0.624 - 0.045 * j) * t),
          0.051 - j * 0.115 + (0.408 - 0.138 * j) * t ** 1.26 + 0.212 * w * cos(tau * u),
          -0.051 + 0.054 * w * sin(tau * u),
        );
      };
      b.sheet(glitter, 32, 12, wing);
      b.pipe(
        frame,
        32,
        (t) => wing(t, 0),
        (t) => 0.011 * (1 - 0.65 * t),
        6,
      );
    }
    b.pipe(
      frame,
      44,
      (t) => head(v(s * (1.11 + 0.101 * sin(PI * t)), -0.177 + 0.092 * t, 1.22 - 1.15 * t)),
      0.033,
      10,
    );
  }
  b.pipe(glitter, 20, (t) => pane(0.274 * (t - 0.5), -0.221 + 0.086 * sin(PI * t)), 0.058, 12);
}

// The surface itself rolls into a whorl. Each radial row starts at the
// gold seam, so the crease stays smooth even on the small inner turns.
function shell(b) {
  const smooth = (t) => {
    const x = Math.min(1, Math.max(0, t));
    return x * x * (3 - 2 * x);
  };
  function surface(t, u, side) {
    const r = sin((t * t * PI) / 2);
    const theta = -1.23 + 5.6 * Math.log(0.028 + 0.972 * r) + tau * u;
    const along = 1 - cos(tau * u);
    const valley = Math.exp(-along * 9.5);
    const ridge = 0.17 * sin(tau * u) + 0.34 * along - 0.5 * valley;
    const bulge = 0.32 * Math.sqrt(r) * smooth(8 * r) * (1 - smooth((r - 0.84) / 0.16));
    const z = 1.335 * cos((t * t * PI) / 2) + bulge * ridge;
    const x = 0.61 + 2.165 * r * cos(theta);
    const y = 0.64 + 2.105 * r * sin(theta);
    const neck = smooth((0.7 - x) / 1.92) * smooth((1.98 - y) / 2.2);
    // Round the exposed belly down into the foot, with a higher lip at the tail.
    const belly = smooth((0.36 - y) / 1.62);
    return v(
      x - 1.24 * neck,
      y - belly * (0.215 - 0.18 * sin(x * 1.42)),
      side * z * (1 + 0.13 * belly),
    );
  }
  for (const side of [-1, 1]) {
    b.sheet(
      nacre,
      220,
      120,
      (t, u) => surface(t, u, side),
      (_, u) => u,
    );
    // A single fine lip follows the bottom of the recess.
    b.pipe(
      brass,
      332,
      (t) => surface(0.113 + 0.887 * t, 0, side),
      (t) => 0.017 * smooth(5 * t),
      8,
    );
  }
}
const footShape = [
  [-3.82, -1.363, 0.04, 0.016],
  [-3.28, -1.418, 0.86, 0.34],
  [-2.06, -1.39, 1.22, 0.65],
  [-0.56, -1.69, 1.31, 0.58],
  [1.01, -1.65, 1.21, 0.53],
  [2.49, -1.47, 0.92, 0.36],
  [3.46, -1.251, 0.705, 0.22],
  [4.28, -1.347, 0.396, 0.135],
  [5.31, -1.13, 0.217, 0.094],
  [6.37, -1.24, 0.131, 0.054],
  [7.05, -1.08, 0.014, 0.006],
];
function jelly(b) {
  b.sheet(
    tide,
    202,
    80,
    (t, u) => {
      const [x, y, w, h] = curve(footShape, t);
      const a = -u * tau;
      const skirt = cos(a) ** 4;
      const fold = (0.089 * sin(x * 5.3 + cos(a) * 2) + 0.035 * cos(x * 11 - 2 * a)) * skirt;
      return v(
        x,
        y + h * (sin(a) - 0.37 * skirt) + fold * w * 1.04,
        w * (1 + 0.47 * fold) * cos(a),
      );
    },
    (t) => t,
  );
}
export function build() {
  const b = dockyard();
  b.deform(shipSpace);
  shell(b);
  snail(b);
  const { data } = b.finish();
  const foot = dockyard();
  foot.deform(shipSpace);
  jelly(foot);
  const water = foot.finish().data;
  const fitPositions = [];
  for (const batch of [data, water]) {
    for (let i = 0; i < batch.positions.length; i += 21) {
      const [x, y, z] = batch.positions.subarray(i, i + 3);
      if (z >= -4.19) fitPositions.push(x, y, z);
    }
  }
  return {
    data,
    water,
    fitPositions: new Float32Array(fitPositions),
    fit: { scale: 0.34 },
    pivot: [0, 0],
    shield: [2.35, 3.3, 4.53],
    previewPose: { yaw: -1.106, pitch: 0.106 },
  };
}

// Share a lightweight silhouette among the translucent companions.
// At this size the glowing whorl and frames replace the metal trim and stitches.
export function buildCompanion() {
  const b = dockyard();
  b.deform(shipSpace);
  const miniature = {
    sheet(m, n, w, surface, value) {
      const step = m === tide ? 2 : m === nacre ? 3 : 4;
      b.sheet(
        m,
        Math.max(8, Math.ceil(n / step)),
        Math.max(8, Math.ceil(w / step)),
        surface,
        value,
      );
    },
    pipe(m, n, path, radius, sides, value) {
      if (m === pearl || m === brass || m === frame) return;
      b.pipe(m, Math.ceil(n / 3), path, radius, 6, value);
    },
  };
  shell(miniature);
  snail(miniature);
  jelly(miniature);
  return b.finish().data;
}

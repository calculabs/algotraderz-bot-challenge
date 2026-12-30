import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { surface, curve } from '../surface.js';
const { sin, cos, PI } = Math;
const tau = PI * 2;
const v = (x, y, z) => new Vector3(x, y, z);
const iron = 0,
  brass = 1,
  skin = 2,
  throat = 3,
  ink = 4,
  silk = 5,
  ivory = 6,
  iris = 7,
  plasma = 8,
  shell = 9,
  cloth = 10,
  deck = 11,
  cosmos = 12,
  scale = 13,
  bandage = 14,
  brow = 15,
  pupil = 16,
  lining = 17,
  seam = 18,
  face = 19;

function tools() {
  const { grid, tube, finish } = surface();
  function oval(id, x, y, z, w, h = w, d = w, tilt = 0, yaw = 0, n = 24) {
    grid(
      id,
      n / 2,
      n,
      (f, t) => {
        const a = (f - 0.5) * 3.1415;
        const u = w * cos(a) * sin(tau * t),
          l = h * sin(a),
          k = d * cos(a) * cos(tau * t);
        const dx = u * cos(tilt) - l * sin(tilt);
        return v(
          x + dx * cos(yaw) + k * sin(yaw),
          y + u * sin(tilt) + l * cos(tilt),
          z + k * cos(yaw) - dx * sin(yaw),
        );
      },
      true,
    );
  }
  // Each knot contains the local centre and thickness of the swept form.
  function sweep(id, knots, steps = 16, sides = 12) {
    const path = Array.from({ length: steps + 1 }, (_, i) => curve(knots, i / steps));
    const sample = (t) => path[Math.round(t * steps)];
    tube(
      id,
      steps,
      (t) => sample(t)[3],
      (t) => v(...sample(t)),
      sides,
    );
  }
  // Fit the metal bands to the same curve as the tapered limb or horn.
  function cuff(knots, from, to, id, lift) {
    tube(
      id,
      10,
      (t) => {
        const r = curve(knots, from + t * (to - from))[3];
        return r + lift * (0.65 + 0.35 * sin(PI * t));
      },
      (t) => v(...curve(knots, from + t * (to - from))),
      24,
    );
  }
  function ring(id, x, y, z, w, d, r, slope = 0) {
    tube(id, 64, r, (t) => v(x + w * sin(t * tau), y + slope * cos(t * tau), z + d * cos(t * tau)), 8);
  }
  return { grid, tube, oval, sweep, cuff, ring, finish };
}

function dais() {
  const { grid, ring, sweep, tube, finish } = tools();
  // Suspended on four ribs. The tips disappear into the hull's roll axis.
  for (const s of [-1, 1])
    for (const q of [-1, 1]) {
      const x = q > 0 ? 1.68 : 2.04;
      for (const [id, r, y] of [
        [iron, 0.088, -0.06],
        [plasma, 0.009, 0.025],
      ]) {
        sweep(id, [
          [s * 0.79, y - 0.115, q * 0.58, r],
          [s * 1.25, y - 0.09, q * 0.8, r],
          [s * 1.53, y + 0.02, q * 1.13, r * 0.8],
          [s * x, y + 0.16, q * 1.44, r],
        ]);
      }
    }
  const width = 1.28, length = 1.98;
  const levels = [
    [0.002, -0.29],
    [0.69, -0.29],
    [0.88, -0.25],
    [1.12, -0.15],
    [1.18, -0.08],
    [1.18, -0.04],
    [1.13, 0],
    [0.002, 0],
  ];
  for (let i = 0; i < levels.length - 1; i++) {
    grid(
      i === 6 ? deck : iron,
      1,
      112,
      (f, t) => {
        const [r, y] = levels[i + f];
        return v(width * r * sin(tau * t), y, length * r * cos(tau * t));
      },
      true,
    );
  }
  for (const [id, r, y, w] of [
    [iron, 1.16, -0.026, 0.026],
    [plasma, 1.18, -0.07, 0.014],
    [brass, 1.126, 0.003, 0.009],
    [plasma, 1.035, 0.001, 0.008],
    [brass, 0.87, 0.002, 0.006],
    [plasma, 0.68, -0.29, 0.018],
    [iron, 0.47, -0.29, 0.04],
  ])
    ring(id, 0, y, 0, r * width, r * length, w);
  for (let i = 0; i < 48; i++) {
    const a = (tau * i) / 48;
    tube(i % 4 ? iron : iris, 1, 0.008, (t) => {
      const r = 1.07 + t * (i % 4 ? 0.025 : 0.047);
      return v(width * sin(a) * r, 0.005, length * cos(a) * r);
    });
  }
  return finish();
}

// Shared with the electrical filaments so each contact follows its ivory tip.
export const fingers = [-1, 0, 1].map((i) => {
  const z = -0.12 + 0.067 * i,
    h = 1.174 - 0.066 * i * i - 0.02 * i,
    x = -0.576 - 0.067 * i;
  const b = 0.487 + i * 0.063,
    k = -0.609 - 0.045 * i,
    rise = 0.707 - 0.03 * i;
  return {
    z, h, x, b, k, rise,
    top: [x + 0.053, h - 0.074, z + 0.061],
    bottom: [k - 0.051, rise + 0.044, b - 0.084],
  };
});
export const thumbs = { top: [-0.576, 1.002, -0.194], bottom: [-0.466, 0.821, 0.516] };

// Pose coordinates use the dais as floor and +z toward the portrait camera.
// The raised knee supports the far arm, the near hand cups the filament.
function torso() {
  const { grid, tube, sweep, oval, cuff, finish } = tools();
  function wraps(path, a, b, n) {
    for (let i = 0; i < n; i++) {
      const f = a + ((b - a) * i) / n;
      cuff(path, f, f + ((b - a) * 1.12) / n, bandage, 0.011);
    }
    cuff(path, b - 0.012, b, brass, 0.01);
  }
  const shin = [
    [-0.65, 0.584, -0.14, 0.119],
    [-0.673, 0.47, -0.03, 0.125],
    [-0.66, 0.26, 0.213, 0.082],
    [-0.674, 0.13, 0.312, 0.071],
    [-0.724, 0.078, 0.388, 0.078],
  ];
  sweep(skin, shin, 30, 22);
  wraps(shin, 0.21, 0.742, 9);
  oval(scale, -0.713, 0.079, 0.405, 0.135, 0.078, 0.149, 0, -0.27);
  // Three splayed, curved claws on each foot.
  for (let i = -1; i <= 1; i++) {
    const x = -0.738 + 0.079 * i;
    const z = 0.54 - 0.024 * i * i;
    sweep(skin, [
      [x, 0.087, 0.41, 0.053],
      [x - 0.026, 0.068, z, 0.046],
      [x - 0.04, 0.052, z + 0.045, 0.039],
    ]);
    sweep(ivory, [
      [x - 0.036, 0.057, z + 0.033, 0.039],
      [x - 0.05, 0.037, z + 0.082, 0.028],
      [x - 0.068, 0.012, z + 0.115, 0.002],
    ]);
    oval(scale, -0.298, 0.086, 0.22 + 0.068 * i, 0.11, 0.049, 0.045, 0.04);
    sweep(ivory, [
      [-0.371, 0.082, 0.22 + 0.068 * i, 0.036],
      [-0.444, 0.05, 0.22 + 0.068 * i, 0.002],
    ]);
  }
  const folded = [
    [0.157, 0.31, -0.043, 0.283],
    [0.325, 0.247, 0.248, 0.24],
    [0.275, 0.22, 0.482, 0.217],
    [0.063, 0.172, 0.405, 0.164],
    [-0.111, 0.118, 0.284, 0.101],
    [-0.313, 0.093, 0.212, 0.082],
  ];
  const raised = [
    [0.148, 0.263, -0.094, 0.211],
    [-0.179, 0.345, -0.205, 0.229],
    [-0.464, 0.526, -0.225, 0.224],
    [-0.667, 0.55, -0.149, 0.201],
    [-0.657, 0.401, 0.034, 0.161],
    [-0.66, 0.383, 0.064, 0.147],
    [-0.66, 0.378, 0.068, 0.116],
  ];
  // Tailored, ruched trousers following the asymmetric knee bends.
  function fabric(path) {
    grid(
      cloth,
      54,
      40,
      (t, u) => {
        const [x, y, z, r] = curve(path, t),
          a = tau * u;
        const along = v(...curve(path, Math.min(1, t + 0.001)))
          .subtract(v(...curve(path, t - 0.001)))
          .normalize();
        const across = Vector3.Cross(along, v(0, 1, -0.27)).normalize();
        const up = Vector3.Cross(across, along);
        const l = a + 0.52 * sin(5 * t + a);
        const radius =
          r *
          (1 +
            (path === raised ? 0.46 : 1) * (0.074 * sin(6 * l + 7 * t) + 0.033 * cos(12 * l - 13 * t)));
        return v(x, y, z)
          .add(up.scale(cos(a) * radius))
          .add(across.scale(sin(a) * radius));
      },
      true,
    );
  }
  fabric(raised);
  fabric(folded);
  wraps(folded, 0.711, 0.953, 6);
  cuff(folded, 0.712, 0.717, brass, 0.008);
  cuff(shin, 0.676, 0.684, brass, 0.009);
  cuff(shin, 0.618, 0.633, iron, 0.009);
  // Overlapping tunic hem above the bent knee.
  for (let j = 0; j < 2; j++) {
    const hem = [
      [-0.21, 0.299, 0.311, 0.008],
      [-0.108, 0.365, 0.363, 0.04],
      [0.128, 0.506, 0.362, 0.035],
      [0.36, 0.541, 0.233, 0.038],
      [0.426, 0.491, 0.1, 0.011],
    ];
    const path = hem.map(([x, y, z, r]) => [x, y + j * 0.042, z, r]);
    sweep(cloth, path, 36, 16);
    sweep(
      brass,
      path.map(([x, y, z, r]) => [x, y - 0.012, z + r * 0.9, 0.003]),
      36,
    );
  }
  // Sleeveless crossover tunic with a layered woven belt.
  const coat = [
    [0.111, 0.169, -0.09, 0.26],
    [0.13, 0.34, -0.05, 0.321],
    [0.094, 0.57, -0.036, 0.279],
    [0.026, 0.816, -0.02, 0.333],
    [-0.014, 0.966, -0.02, 0.317],
    [-0.052, 1.076, -0.03, 0.172],
  ];
  sweep(cloth, coat, 42, 38);
  sweep(
    throat,
    [
      [-0.03, 0.948, -0.03, 0.182],
      [-0.028, 1.137, -0.002, 0.164],
      [-0.094, 1.325, 0.019, 0.19],
    ],
    24,
    26,
  );
  for (const s of [-1, 1]) {
    const lapel = [
      [0.09, 1.068, s * 0.16, 0.055],
      [-0.11, 1.076, s * 0.21, 0.066],
      [-0.283, 0.88, s * 0.164, 0.066],
      [-0.272, 0.736, s * 0.036, 0.05],
      [-0.136, 0.58, -s * 0.105, 0.026],
    ];
    sweep(bandage, lapel, 28);
    sweep(
      brass,
      lapel.map(([x, y, z]) => [x - 0.047, y + 0.027, z + s * 0.043, 0.006]),
      22,
      6,
    );
  }
  // Draped cowl at the base of the neck and gold piping along both hems.
  for (let i = 0; i < 3; i++) {
    const neck = (t) =>
      v(
        -0.056 + 0.223 * cos(t * tau),
        1.032 + 0.045 * cos(t * tau) + 0.014 * i + 0.016 * sin(2 * t * tau + i),
        0.206 * sin(t * tau),
      );
    tube(bandage, 52, 0.029, neck, 10);
    if (i === 2)
      tube(
        brass,
        52,
        0.004,
        (t) => neck(t).add(v(0.028 * cos(t * tau), 0.007, 0.028 * sin(t * tau))),
        6,
      );
  }
  for (let i = 0; i < 3; i++) {
    tube(
      silk,
      72,
      0.033,
      (t) =>
        v(
          0.122 + 0.38 * sin(t * tau),
          0.423 + 0.024 * i + 0.027 * sin(t * tau * 2 + i),
          -0.036 + 0.369 * cos(t * tau),
        ),
      12,
    );
  }
  oval(silk, 0.469, 0.425, 0.298, 0.063, 0.065, 0.047);
  for (let j = 0; j < 2; j++) {
    const points = [
      [0.469, 0.428, 0.298],
      [0.53, 0.338, 0.257],
      [0.572, 0.151, 0.195],
      [0.65, 0.027, 0.213],
      [0.806, 0.016, 0.16],
      [0.921, 0.017, 0.092],
    ];
    grid(silk, 36, 10, (t, u) => {
      const [x, y, z] = curve(points, t * (1 - j * 0.14));
      return v(
        x + 0.046 * j + (0.5 - u) * 0.085 * (1 - t),
        y + 0.015 * sin(9 * u + 8 * t) + 0.018 * j,
        z + (u - 0.5) * 0.223 + 0.026 * j,
      );
    });
  }
  // Rolled edge over the sleeveless opening
  for (const s of [-1, 1]) {
    const trim = [
      [-0.155, 0.809, s * 0.224, 0.028],
      [-0.147, 0.98, s * 0.256, 0.028],
      [-0.043, 1.063, s * 0.238, 0.027],
      [0.09, 1.079, s * 0.225, 0.031],
      [0.189, 0.914, s * 0.213, 0.027],
    ];
    sweep(iron, trim, 28);
    sweep(
      brass,
      trim.map(([x, y, z]) => [x, y + 0.009, z + 0.025 * s, 0.005]),
      28,
      8,
    );
  }
  for (let j = 0; j < 3; j++) {
    const row = [
      [-0.175, 0.434, 0.135, 0.006],
      [-0.15, 0.615, 0.187, 0.046],
      [-0.184, 0.827, 0.227, 0.041],
      [-0.168, 0.97, 0.229, 0.035],
      [-0.064, 1.102, 0.17, 0.019],
    ];
    const line = row.map(([x, y, z, r]) => [x - 0.024 * j, y, z - 0.034 * j, r]);
    sweep(cloth, line, 38, 18);
    sweep(
      brass,
      line.map(([x, y, z, r]) => [x - 0.8 * r, y, z + 0.63 * r, 0.003]),
      32,
    );
  }
  // Raised folds and piping running across the pauldron.
  for (let i = 0; i < 3; i++) {
    const hem = [
      [-0.095, 0.863, 0.243, 0.024],
      [-0.112, 0.973, 0.298, 0.029],
      [-0.036, 1.098, 0.304, 0.026],
      [0.092, 1.137, 0.262, 0.033],
      [0.211, 1.066, 0.248, 0.027],
      [0.245, 0.953, 0.255, 0.026],
    ];
    const roll = hem.map(([x, y, z, r]) => [x - 0.027 * i, y + 0.012 * i, z - 0.036 * i, r]);
    sweep(cloth, roll, 36, 14);
    if (i !== 1)
      sweep(
        brass,
        roll.map(([x, y, z]) => [x - 0.015, y + 0.019, z + 0.014, 0.003]),
        30,
      );
  }
  // Recessed star field, visible between the unfurling plates.
  oval(cosmos, 0.628, 1.006, -0.047, 0.365, 0.337, 0.218, -0.53, 0, 64);
  // Rolled, dark returns visible through the gaps in the outer fan.
  for (let i = 0; i < 3; i++) {
    const a = (i * tau) / 3;
    const edge = (t, u) => {
      const r = 0.354 + 0.059 * u - 0.22 * t;
      return v(
        0.634 + r * cos(a + 1.91 * t + 0.06 * u),
        1.01 + r * sin(a + 1.91 * t + 0.06 * u),
        0.12 + 0.19 * sin(PI * t) - 0.09 * u,
      );
    };
    grid(iron, 40, 14, edge);
    tube(seam, 40, 0.0032, (t) => edge(t, 0.967));
    tube(brass, 40, 0.0025, (t) => edge(t, 0.02));
  }
  // Muscle bellies taper into the tendon just above the elbow. Each ring
  // follows the centreline, with separate lobes for biceps and triceps.
  const arms = [
    [
      [-0.109, 0.928, -0.268, 0.132],
      [-0.184, 0.887, -0.345, 0.16],
      [-0.224, 0.824, -0.244, 0.121],
      [-0.319, 0.788, -0.177, 0.131],
      [-0.45, 0.735, -0.169, 0.113],
      [-0.555, 0.703, -0.166, 0.09],
      [-0.651, 0.732, -0.164, 0.118],
      [-0.785, 0.84, -0.158, 0.09],
      [-0.831, 0.979, -0.155, 0.072],
    ],
    [
      [0.063, 0.921, 0.261, 0.124],
      [0.133, 0.91, 0.33, 0.16],
      [0.116, 0.814, 0.38, 0.135],
      [0.065, 0.739, 0.418, 0.152],
      [0.013, 0.661, 0.457, 0.125],
      [-0.051, 0.617, 0.503, 0.108],
      [-0.154, 0.611, 0.55, 0.129],
      [-0.263, 0.633, 0.549, 0.095],
      [-0.359, 0.629, 0.503, 0.071],
    ],
  ];
  for (const [side, arm] of arms.entries()) {
    const peak = (t, c, w) => Math.exp(-(((t - c) / w) ** 2));
    let pole = v(0, 0, 1);
    const rings = Array.from({ length: 81 }, (_, i) => {
      const t = i / 80,
        along = v(...curve(arm, t + 0.001))
          .subtract(v(...curve(arm, t - 0.001)))
          .normalize();
      const transverse = Vector3.Cross(pole, along).normalize();
      pole = Vector3.Cross(along, transverse).normalize();
      return [pole, transverse];
    });
    grid(
      scale,
      80,
      44,
      (t, u) => {
        const [x, y, z, r] = curve(arm, t),
          [across, around] = rings[Math.round(80 * t)];
        const a = tau * u;
        const normal = across.scale(cos(a)).add(around.scale(sin(a)));
        const flex = side ? -normal.x : normal.y;
        const belly = 0.014 * peak(t, 0.35, 0.133) * Math.max(0, flex) ** 2;
        const triceps = 0.015 * peak(t, 0.315, 0.13) * Math.max(0, -flex);
        const tendon = 0.013 * peak(t, 0.75, 0.14) * cos(3 * a + t * 7);
        return v(x, y, z).add(normal.scale(r + belly + triceps + tendon));
      },
      true,
    );
    if (side) oval(scale, 0.105, 0.935, 0.34, 0.178, 0.163, 0.175, -0.56, -0.08, 44);
    else oval(scale, -0.149, 0.89, -0.3, 0.159, 0.166, 0.17);
    wraps(arm, 0.774, 0.996, 7);
    cuff(arm, 0.774, 0.78, brass, 0.012);
  }
  // Palms, knuckles and staggered fingertips.
  oval(skin, -0.816, 1.027, -0.126, 0.072, 0.106, 0.087, -0.65);
  oval(skin, -0.426, 0.628, 0.501, 0.118, 0.057, 0.101, 0.07, -0.22);
  for (const { z, h, x, b, k, rise, top, bottom } of fingers) {
    const upper = [
      [-0.823, 1.056, z, 0.036],
      [-0.739, h - 0.023, z, 0.035],
      [x - 0.076, h, z + 0.009, 0.034],
      [x, h - 0.03, z + 0.037, 0.029],
    ];
    sweep(skin, upper, 24, 18);
    cuff(upper, 0.48, 0.525, bandage, 0.002);
    sweep(
      ivory,
      [
        [x - 0.009, h - 0.026, z + 0.032, 0.026],
        [x + 0.024, h - 0.043, z + 0.043, 0.025],
        [...top, 0.002],
      ],
      18,
      14,
    );
    const lower = [
      [-0.421, 0.626, b, 0.036],
      [-0.541, 0.61, b - 0.005, 0.032],
      [k + 0.054, rise - 0.064, b - 0.035, 0.031],
      [k, rise, b - 0.058, 0.023],
    ];
    sweep(skin, lower, 22, 16);
    sweep(
      ivory,
      [
        [k + 0.002, rise - 0.009, b - 0.05, 0.023],
        [k - 0.019, rise + 0.019, b - 0.064, 0.018],
        [...bottom, 0.001],
      ],
      16,
      14,
    );
  }
  sweep(skin, [
    [-0.815, 1.009, -0.18, 0.043],
    [-0.713, 1.014, -0.204, 0.041],
    [-0.605, 1.017, -0.205, 0.026],
  ]);
  sweep(ivory, [
    [-0.625, 1.018, -0.204, 0.024],
    [-0.59, 1.009, -0.199, 0.017],
    [...thumbs.top, 0.002],
  ]);
  sweep(skin, [
    [-0.381, 0.63, 0.543, 0.043],
    [-0.373, 0.707, 0.573, 0.037],
    [-0.412, 0.774, 0.552, 0.028],
  ]);
  sweep(
    ivory,
    [
      [-0.401, 0.767, 0.555, 0.028],
      [-0.435, 0.793, 0.534, 0.022],
      [...thumbs.bottom, 0.001],
    ],
    18,
    14,
  );
  return finish();
}

// Horizontal rings from the underside of the jaw to the crown. Tightly
// spaced rings near the lip roll inward into the smile and out over it.
const profile = [
  [0.001, -0.18, 0.118, 0.001],
  [0.106, -0.166, 0.119, 0.098],
  [0.153, -0.14, 0.095, 0.163],
  [0.186, -0.108, 0.059, 0.216],
  [0.192, -0.091, 0.052, 0.232],
  [0.193, -0.083, 0.049, 0.234],
  [0.193, -0.078, 0.046, 0.234],
  [0.194, -0.074, 0.048, 0.238],
  [0.199, -0.064, 0.044, 0.244],
  [0.209, -0.031, 0.025, 0.237],
  [0.212, -0.001, 0.006, 0.214],
  [0.205, 0.027, -0.008, 0.201],
  [0.208, 0.056, -0.018, 0.199],
  [0.218, 0.091, -0.023, 0.205],
  [0.213, 0.131, -0.025, 0.198],
  [0.178, 0.167, -0.029, 0.164],
  [0.105, 0.187, -0.035, 0.104],
  [0.001, 0.197, -0.039, 0.001],
];
function snout(f, a, lift = 0) {
  const [w, h, d, r] = curve(profile, f),
    x = sin(a),
    z = cos(a);
  const cheek = x * x * Math.max(0, z) ** 0.55;
  const smile = cheek * (0.067 + 0.013 * x) * Math.exp(-(((f - 0.411) * 5.3) ** 2));
  const socket =
    Math.exp(-(((Math.abs(x) - 0.593) * 3.68) ** 2 + ((f - 0.661) * 15) ** 2)) * Math.max(z, 0);
  const ridge = Math.exp(-(((Math.abs(x) - 0.62) * 4) ** 2 + ((f - 0.755) * 19) ** 2)) * Math.max(z, 0);
  const nose = 0.019 * Math.max(z, 0) ** 18 * Math.exp(-(((f - 0.57) * 10) ** 2));
  const relief =
    lift -
    0.02 * socket +
    0.024 * ridge +
    nose +
    0.014 *
      Math.exp(-(((Math.abs(x) - 0.84) * 4) ** 2 + ((f - 0.492) * 8) ** 2)) *
      Math.max(0, z) ** 0.4;
  return v(
    (w + relief) * x * (1 + 0.06 * Math.exp(-(((f - 0.4) * 6) ** 2))),
    h + smile,
    (r + relief) * z + d,
  );
}
function head() {
  const { grid, oval, sweep, tube, finish } = tools();
  grid(face, 136, 104, (t, u) => snout(t, u * tau), true);
  tube(
    ink,
    80,
    (t) => 0.0001 + 0.001 * sin(PI * t) ** 0.5,
    (t) => snout(6 / 17, (t - 0.5) * 2.12, 0.0018),
    10,
  );
  for (const s of [-1, 1]) {
    const side = (id, pts, n = 22) =>
      sweep(
        id,
        pts.map(([x, y, z, r]) => [s * x, y, z, r]),
        n,
        14,
      );
    // Tapered nostrils recess under a raised outer ridge.
    const slit = (t, lift) => snout(0.521 + t * 0.044, s * (0.142 + 0.073 * t), lift);
    tube(
      ink,
      18,
      (t) => 0.0005 + 0.0047 * sin(PI * t) ** 0.74,
      (t) => slit(t, 0.0011),
      10,
    );
    tube(
      face,
      18,
      (t) => 0.0047 * sin(PI * t) ** 0.63,
      (t) => slit(t, 0.0007).add(v(0.006 * s, 0.0009, 0.0003)),
      9,
    );
    const tip = snout(0.351, s * 0.69, 0.004);
    sweep(
      ivory,
      [
        [tip.x, tip.y - 0.009, tip.z - 0.016, 0.012],
        [tip.x + s * 0.002, tip.y + 0.001, tip.z + 0.006, 0.016],
        [tip.x - s * 0.002, tip.y + 0.017, tip.z + 0.01, 0.012],
        [tip.x - s * 0.011, tip.y + 0.036, tip.z + 0.012, 0.0005],
      ],
      18,
    );
    for (let j = 0; j < 3; j++)
      side(brass, [
        [0.046 + 0.008 * j, 0.081, 0.193, 0.001],
        [0.065 + 0.008 * j, 0.112, 0.191 - 0.002 * j, 0.005],
        [0.092 + 0.011 * j, 0.145, 0.166 - 0.009 * j, 0.0003],
      ]);
    side(iron, [
      [0.105, 0.11, 0.115, 0.029],
      [0.158, 0.151, 0.089, 0.04],
      [0.21, 0.184, 0.057, 0.029],
      [0.243, 0.208, 0.026, 0.016],
      [0.24, 0.23, 0.014, 0.009],
      [0.179, 0.246, 0.015, 0.0004],
    ]);
    side(brass, [
      [0.104, 0.109, 0.151, 0.002],
      [0.158, 0.152, 0.128, 0.006],
      [0.208, 0.183, 0.086, 0.003],
      [0.25, 0.21, 0.036, 0.0004],
    ]);
    // Swept brow layers that grow into the roots of the horns.
    for (let j = 0; j < 3; j++) {
      const dy = 0.005 * j;
      side(j === 1 ? brass : brow, [
        [0.051, 0.089 + dy, 0.187, 0.002],
        [0.068, 0.112 + dy, 0.184, 0.013],
        [0.114, 0.128 + dy, 0.16, 0.016],
        [0.166, 0.123 + dy, 0.116, 0.01],
        [0.193, 0.101 + dy, 0.082, 0.0004],
      ]);
    }
  }
  return finish();
}
function eyes() {
  const { grid, oval, tube, finish } = tools();
  for (const s of [-1, 1]) {
    function lid(t, u, lift) {
      const w = sin(t * PI) ** 0.62,
        a = 0.26 + t * 0.707;
      const f = 0.637 + 0.02 * t + w * (u - 0.48) * 0.101;
      return snout(f, a * s, lift + 0.018 * w * sin(PI * u));
    }
    grid(pupil, 48, 26, (t, u) => lid(t, u, 0.005));
    for (const top of [0, 1]) {
      grid(face, 42, 12, (t, u) => {
        const w = sin(PI * t);
        const y = top ? 1 + u * 0.81 : -u * 0.32;
        return lid(t, y, 0.003 + 0.007 * w + 0.022 * sin(u * PI) * w);
      });
      tube(
        top ? ink : brow,
        48,
        (t) => 0.0006 + (top ? 0.005 : 0.001) * sin(t * PI) ** 0.52,
        (t) => lid(t, top, 0.009),
        10,
      );
    }
    tube(
      brow,
      40,
      (t) => 0.001 + 0.012 * sin(PI * t),
      (t) => lid(t, 1.46, 0.016),
      10,
    );
  }
  return finish();
}

// Seven scutes bent around a common centre. Each pair of rails describes
// the edges of one sheet in pose space. Neighbouring sheets fold past one
// another, leaving an open path through the middle of the carapace.
function plate(a, b, bulge) {
  const center = Vector3.Lerp(v(...curve(a, 0.5)), v(...curve(b, 0.5)), 0.5);
  return { center, a, b, bulge: v(...bulge) };
}
const plates = [
  // Far shoulder and lower return
  plate(
    [
      [0.17, 0.49, -0.22],
      [0.44, 0.44, -0.46],
      [0.85, 0.62, -0.43],
      [1.06, 0.78, -0.21],
    ],
    [
      [0.24, 0.96, -0.48],
      [0.42, 0.79, -0.635],
      [0.76, 0.872, -0.58],
      [0.91, 1.065, -0.34],
    ],
    [0, -0.05, -0.04],
  ),
  plate(
    [
      [0.07, 1.01, -0.21],
      [0.147, 1.26, -0.27],
      [0.348, 1.38, -0.311],
      [0.631, 1.368, -0.23],
    ],
    [
      [0.186, 0.736, -0.408],
      [0.324, 1.01, -0.61],
      [0.586, 1.115, -0.57],
      [0.81, 1.144, -0.45],
    ],
    [-0.02, 0.033, -0.063],
  ),
  // Crown, raised away from its reflected underside
  plate(
    [
      [0.52, 1.59, 0.15],
      [0.836, 1.532, 0.164],
      [1.092, 1.34, 0.169],
      [1.244, 1.128, 0.118],
    ],
    [
      [0.562, 1.426, -0.321],
      [0.776, 1.412, -0.38],
      [1.078, 1.271, -0.3],
      [1.21, 1.028, -0.165],
    ],
    [0.02, 0.076, 0.008],
  ),
  // Sweep back from the lower point
  plate(
    [
      [0.514, 0.51, 0.36],
      [0.905, 0.568, 0.359],
      [1.041, 0.735, 0.199],
      [1.125, 0.947, 0.034],
    ],
    [
      [0.53, 0.667, -0.018],
      [0.751, 0.65, -0.048],
      [0.89, 0.764, -0.215],
      [1.01, 1.131, -0.272],
    ],
    [0.016, -0.048, 0],
  ),
  // Cross-piece over the central aperture
  plate(
    [
      [0.352, 1.207, 0.346],
      [0.686, 1.083, 0.392],
      [0.957, 0.954, 0.357],
      [1.116, 0.819, 0.226],
    ],
    [
      [0.53, 1.372, 0.201],
      [0.843, 1.226, 0.222],
      [1.049, 1.109, 0.146],
      [1.176, 0.992, 0.028],
    ],
    [0.012, 0.035, 0.032],
  ),
  // Ascending fold
  plate(
    [
      [0.093, 1.104, 0.248],
      [0.178, 1.343, 0.325],
      [0.347, 1.481, 0.27],
      [0.54, 1.527, 0.132],
    ],
    [
      [0.246, 0.991, 0.461],
      [0.3, 1.19, 0.508],
      [0.439, 1.333, 0.47],
      [0.656, 1.398, 0.372],
    ],
    [-0.024, 0.027, 0.052],
  ),
  // Near shoulder dropping toward the hip
  plate(
    [
      [0.164, 1.039, 0.414],
      [0.361, 0.874, 0.519],
      [0.451, 0.708, 0.539],
      [0.529, 0.539, 0.383],
    ],
    [
      [0.401, 1.179, 0.414],
      [0.601, 1.033, 0.58],
      [0.734, 0.867, 0.532],
      [0.799, 0.675, 0.33],
    ],
    [0.004, 0.009, 0.055],
  ),
];
function scute({ center, a, b, bulge }) {
  const { grid, tube, finish } = tools();
  const middle = v(0.57, 1, -0.065);
  function point(t, u, depth = 0) {
    const p = Vector3.Lerp(v(...curve(a, t)), v(...curve(b, t)), u);
    p.addInPlace(bulge.scale(sin(PI * u) * (0.66 + 0.34 * sin(t * PI))));
    const dir = middle.subtract(p).normalize();
    const thick = 0.062 + 0.122 * sin(PI * t) * sin(PI * u);
    return p.subtract(center).add(dir.scale(depth * thick));
  }
  for (const side of [0, 1]) {
    grid(side ? lining : shell, 40, 22, (t, u) => point(t, u, side));
  }
  // Bevel and pinch each corner, leaving a slender pale gold border.
  for (const edge of [0, 1, 2, 3]) {
    const line = (t, d, inset = 0) =>
      edge < 2 ? point(t, edge ? 1 - inset : inset, d) : point(edge === 2 ? inset : 1 - inset, t, d);
    grid(iron, 36, 9, (t, d) => line(t, d, -0.031 * sin(PI * d)));
    tube(brass, 40, 0.004, (t) => line(t, 0.03), 7);
    tube(seam, 40, 0.0047, (t) => line(t, 0.983), 7);
    tube(brass, 40, 0.0012, (t) => line(t, -0.002, 0.033), 5);
  }
  return finish();
}

export { dais, torso, head, eyes, plates, scute };
export const headPosition = [-0.119, 1.358, 0.041];
export const headScale = 1.119;
export const headAngles = [0.008, -0.304, 0.35];

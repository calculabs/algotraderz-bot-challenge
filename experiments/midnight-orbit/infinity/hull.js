import { Vector3 as V } from '@babylonjs/core/Maths/math.vector.js';
import { iceBuilder, iceMaterials } from '../frost/hull.js';

const { ice, blue, navy, glass, gold, cyan, steel, brass } = iceMaterials;
const { sin, cos, PI } = Math;
export const sweepRadius = 1.475;
const tau = 2 * PI;
const v = (x, y, z) => new V(x, y, z);
const mix = (a, b, t) => V.Lerp(a, b, t);

// The fuselage forks around the entire mechanism. Nothing goes through its center.
export function infinityHull() {
  const { tri, quad, pipe, loft, fringe, shard, thruster, glimmer, finish } = iceBuilder();
  const crystal = [ice, blue, navy, blue],
    armor = [blue, navy, steel, navy];
  const bow = loft(
    [
      [1.61, 0, 0.02, 0.02, 0.04],
      [1.98, 0, 0.045, 0.39, 0.19, 0.17],
      [2.42, 0, 0.025, 0.56, 0.25, 0.27],
      [2.91, 0, 0, 0.48, 0.28, 0.23],
      [3.52, 0, -0.04, 0.37, 0.18, 0.16],
      [4.08, 0, -0.09, 0.207, 0.09, 0.095],
      [4.68, 0, -0.16, 0, 0],
    ],
    armor,
    [
      [2, 0.011, gold],
      [6, 0.011, gold],
      [4, 0.014, ice],
    ],
  );
  glimmer(bow.at(-1)[0], 0.35);
  // Treat each sapphire pane as a curved surface, with a metal rib at the join.
  const sections = [
    [1.901, 0.133, 0.026, 0.03],
    [2.213, 0.172, 0.305, 0.221],
    [2.64, 0.184, 0.409, 0.325],
    [3.047, 0.153, 0.39, 0.324],
    [3.393, 0.092, 0.353, 0.247],
    [3.847, 0.018, 0.179, 0.108],
    [4.111, -0.032, 0.006, 0.005],
  ];
  const panes = 22,
    roof = [];
  for (let i = 0; i < sections.length - 1; i++) {
    const a = sections[i],
      b = sections[i + 1],
      c = sections[Math.max(0, i - 1)],
      d = sections[Math.min(i + 2, sections.length - 1)];
    for (let j = 0; j < 8; j++) {
      const t = j / 8;
      const [z, y, w, h] = a.map(
        (x, k) =>
          x +
          0.5 *
            t *
            (b[k] -
              c[k] +
              t * (2 * c[k] - 5 * x + 4 * b[k] - d[k] + t * (3 * (x - b[k]) + d[k] - c[k]))),
      );
      roof.push(
        Array.from({ length: panes + 1 }, (_, n) => {
          const theta = (PI * n) / panes;
          return v(w * cos(theta), y + h * sin(theta), z);
        }),
      );
    }
  }
  const ns = roof.map((row, i) =>
    row.map((p, j) =>
      V.Cross(
        row[Math.min(j + 1, panes)].subtract(row[Math.max(0, j - 1)]),
        roof[Math.min(i + 1, roof.length - 1)][j].subtract(roof[Math.max(0, i - 1)][j]),
      ).normalize(),
    ),
  );
  for (let i = 1; i < roof.length; i++) {
    for (let j = 1; j <= panes; j++) {
      const a = roof[i - 1],
        b = roof[i],
        n = ns[i - 1],
        m = ns[i];
      tri(a[j - 1], a[j], b[j], glass, [n[j - 1], n[j], m[j]]);
      tri(b[j], b[j - 1], a[j - 1], glass, [m[j], m[j - 1], n[j - 1]]);
    }
    if (i % 8 === 0) {
      pipe(roof[i], 0.013, steel);
      pipe(
        roof[i].map((p, j) => p.add(ns[i][j].scale(0.012))),
        0.004,
        i === 32 ? brass : blue,
      );
    }
  }
  for (const j of [0, panes])
    pipe(
      roof.map((r) => r[j]),
      0.02,
      navy,
    );
  for (const j of [5, panes - 5])
    pipe(
      roof.slice(0, 33).map((r) => r[j]),
      0.0045,
      blue,
    );
  glimmer(roof[24][17], 0.26, 0, 0.8);
  // Three independent engine bells with stepped dark housings and ice collars.
  loft(
    [
      [-3.09, 0, 0, 0.29, 0.28],
      [-2.73, 0, 0, 0.625, 0.33],
      [-2.31, 0, 0, 0.85, 0.34],
      [-1.99, 0, 0, 0.48, 0.235],
      [-1.65, 0, 0, 0, 0],
    ],
    armor,
  );
  for (const s of [-1, 0, 1]) {
    const x = 0.804 * s,
      r = s ? 0.293 : 0.414,
      z = s ? -3.035 : -3.27;
    thruster(v(x, 0, z), r, s ? 1.17 : 1.62);
    const ring = (a, d, k) => v(x + r * k * cos(a), r * k * sin(a), z + r * d);
    for (let j = 0; j < 24; j++) {
      const a = (j * tau) / 24,
        b = ((j + 0.86) * tau) / 24;
      const path = [
        [1.002, 0.46],
        [1.08, 0.62],
        [1.08, 1.24],
        [0.95, 1.52],
        [0.87, 1.86],
      ];
      for (let i = 1; i < path.length; i++) {
        const [u, p] = path[i - 1],
          [w, q] = path[i];
        quad(
          ring(a, p, u),
          ring(a, q, w),
          ring(b, q, w),
          ring(b, p, u),
          [0, navy, steel, blue, navy][i],
        );
      }
      if (j % 3 === 0) pipe([ring(a, 0.22, 1.01), ring(a, 0.78, 1.095)], 0.006, cyan);
    }
    if (s)
      loft(
        [
          [z + 0.31, x, 0, 0.24, 0.236],
          [-2.39, x, 0, 0.324, 0.28],
          [-1.81, x, 0, 0.28, 0.18],
          [-1.44, x, 0, 0.04, 0.05],
        ],
        armor,
      );
  }
  for (const s of [-1, 1]) {
    const outer = s > 0 ? 2 : 6;
    const p = (x, y, z) => v(x * s, y, z);
    const blade = (rows, m = crystal, ribs = []) =>
      loft(
        rows.map(([z, x, ...rest]) => [z, x * s, ...rest]),
        m,
        ribs,
      );
    // Swept forward canards and the small ventral knife below each one.
    const cheek = blade(
      [
        [1.492, 0.876, 0.377, 0, 0],
        [1.93, 0.574, 0.29, 0.195, 0.096],
        [2.36, 0.445, 0.247, 0.197, 0.116],
        [2.92, 0.407, 0.141, 0.088, 0.078],
        [3.46, 0.372, 0.068, 0.074, 0.067],
        [4.14, 0.17, -0.057, 0.12, 0.061],
        [4.68, 0, -0.16, 0, 0],
      ],
      crystal,
      [
        [outer, 0.009, ice],
        [4, 0.009, gold],
      ],
    );
    blade(
      [
        [1.496, 0.942, 0.26, 0, 0],
        [1.811, 0.71, 0.191, 0.12, 0.075],
        [2.122, 0.592, 0.15, 0.149, 0.091],
        [2.714, 0.452, 0.054, 0.103, 0.077],
        [3.263, 0.371, 0.005, 0, 0],
      ],
      [blue, navy, steel, blue],
      [[4, 0.01, cyan]],
    );
    blade(
      [
        [1.632, 0.31, -0.074, 0, 0],
        [2.21, 0.359, -0.117, 0.145, 0.136],
        [2.67, 0.343, -0.166, 0.171, 0.135],
        [3.22, 0.286, -0.152, 0.124, 0.088],
        [4.34, 0.086, -0.121, 0, 0],
      ],
      [navy, blue, ice, blue],
      [[4, 0.006, gold]],
    );
    blade(
      [
        [1.61, 0.58, -0.46, 0, 0],
        [2.05, 0.468, -0.186, 0.16, 0.125],
        [2.43, 0.398, -0.082, 0.128, 0.112],
        [3.19, 0.337, -0.093, 0, 0],
      ],
      crystal,
      [[4, 0.007, ice]],
    );
    blade(
      [
        [1.667, 0.674, 0.01, 0, 0],
        [2.05, 0.588, 0.025, 0.121, 0.142],
        [2.56, 0.581, 0.01, 0.127, 0.12],
        [3.165, 0.405, 0.003, 0, 0],
      ],
      [navy, steel, steel, navy],
    );
    for (let k = 0; k < 3; k++) {
      const z = 2.23 + 0.152 * k,
        x = 0.721 - 0.002 * k;
      const q = (dy, dz) => p(x - 0.016 * dy, 0.014 + 0.078 * dy, z + 0.073 * dz);
      quad(q(1, -1), q(1, -0.38), q(-1, 1), q(-1, 0.38), cyan);
      glimmer(p(x, 0.03, z), 0.44, 2, 2.17);
    }
    pipe(
      [p(0.491, -0.112, 2.28), p(0.47, -0.069, 2.92), p(0.37, -0.081, 3.53), p(0.18, -0.122, 4.19)],
      0.012,
      gold,
    );
    fringe(
      s,
      cheek[5][4],
      p(0.034, -0.164, 4.57),
      [0.12, 0.043, 0.065, 0.173, 0.076, 0.049, 0.1, 0.05],
    );
    fringe(
      s,
      p(0.417, -0.215, 2.334),
      p(0.376, -0.237, 2.894),
      [0.192, 0.085, 0.054, 0.103, 0.279, 0.111, 0.079, 0.039, 0.08],
      4,
    );
    fringe(
      s,
      p(0.259, -0.224, 3.245),
      p(0.179, -0.173, 3.855),
      [0.13, 0.078, 0.032, 0.067, 0.164, 0.071, 0.086, 0.046, 0.112],
    );
    // Segmented load-bearing ellipse with a hollow channel and long swept scales.
    const hoop = [];
    for (let i = 0; i <= 80; i++) {
      const t = (PI * i) / 80;
      const pt = (d, h) => p((1.652 + d) * sin(t), h + 0.074 * cos(2 * t), (2.19 + d) * cos(t));
      const row = [
        pt(-0.078, -0.058),
        pt(-0.078, 0.065),
        pt(0.013, 0.124),
        pt(0.148, 0.064),
        pt(0.17, -0.025),
        pt(0.058, -0.1),
      ];
      if (i) {
        const prev = hoop.at(-1);
        for (let j = 0; j < 6; j++)
          quad(
            prev[j],
            row[j],
            row[(j + 1) % 6],
            prev[(j + 1) % 6],
            [steel, navy, ice, blue, navy, blue][j],
          );
        if (i % 2 === 0) pipe([row[0], row[1]], 0.004, brass, 4);
        if (i % 4 === 0) glimmer(row[1], 0.484, 1, 0.91, i / 80);
      }
      hoop.push(row);
    }
    for (const [j, w, id] of [
      [0, 0.009, brass],
      [1, 0.014, gold],
      [3, 0.007, ice],
      [5, 0.009, blue],
    ])
      pipe(
        hoop.map((row) => row[j]),
        w,
        id,
        5,
      );
    for (const [i, j, x, y, z] of [
      [10, 25, 1.447, 0.18, 1.43],
      [24, 37, 1.983, 0.13, 0.384],
      [37, 51, 1.966, 0.11, -0.942],
      [48, 61, 1.59, 0.13, -1.964],
      [56, 72, 1.43, 0.114, -2.426],
    ]) {
      const tip = p(x, y, z),
        k = hoop[(i + j) >> 1],
        ridge = mix(k[2], tip, 0.38).add(v(0, 0.091, 0));
      const rim = [hoop[i][2], hoop[i + 3][4], tip, hoop[j][3], k[1]];
      rim.forEach((a, n) => {
        const b = rim[(n + 1) % rim.length];
        tri(a, b, ridge, n % 2 ? blue : ice);
        tri(a, b, k[5], n % 2 ? navy : blue);
      });
      pipe([hoop[i][2], ridge, tip], 0.007, ice);
      glimmer(tip, 0.237, 0, 0.88);
    }
    pipe(
      hoop.slice(12, 69).map((row) => mix(row[3], row[4], 0.72).add(p(0.006, 0, 0))),
      0.007,
      gold,
    );
    for (const k of [13, 19, 34, 46, 57, 61]) {
      fringe(
        s,
        hoop[k][5],
        hoop[k + 3][5],
        [0.042, 0.125, 0.065, 0.215, 0.13, 0.044, 0.077],
        k === 34 ? 3 : -1,
      );
    }
    // Tailplane, aft fork and paired fins with an inset gold crown.
    const wing = blade(
      [
        [-4.14, 0.961, 0.366, 0, 0],
        [-3.51, 0.918, 0.386, 0.158, 0.056],
        [-2.932, 0.81, 0.329, 0.31, 0.082],
        [-2.38, 0.784, 0.237, 0.423, 0.13],
        [-1.963, 1.058, 0.101, 0.333, 0.093],
        [-1.38, 1.35, 0.051, 0, 0],
      ],
      crystal,
      [
        [outer, 0.008, ice],
        [0, 0.007, ice],
      ],
    );
    blade(
      [
        [-3.61, 0.39, 0.52, 0, 0],
        [-3.19, 0.4, 0.417, 0.119, 0.067],
        [-2.73, 0.39, 0.31, 0.22, 0.105],
        [-1.97, 0.238, 0.194, 0, 0],
      ],
      crystal,
      [[0, 0.006, ice]],
    );
    blade([
      [-2.63, 1.03, -0.43, 0, 0],
      [-2.37, 1.017, -0.153, 0.122, 0.135],
      [-1.86, 1.009, -0.046, 0.178, 0.094],
      [-1.471, 1.2, 0.018, 0, 0],
    ]);
    fringe(s, wing[1][4], wing[2][4], [0.044, 0.072, 0.16, 0.05, 0.041, 0.08, 0.104, 0.05]);
    blade(
      [
        [-3.728, 0.899, 0.337, 0, 0],
        [-3.098, 0.912, 0.406, 0.076, 0.022],
        [-2.762, 0.886, 0.39, 0.093, 0.043],
        [-2.342, 0.752, 0.37, 0, 0],
      ],
      [navy, blue, steel, navy],
      [[outer, 0.006, ice]],
    );
    blade(
      [
        [-2.818, 0.347, 0.382, 0, 0],
        [-2.427, 0.404, 0.364, 0.156, 0.041],
        [-2.094, 0.323, 0.287, 0.162, 0.038],
        [-1.739, 0.148, 0.146, 0, 0],
      ],
      [navy, steel, blue, navy],
      [[outer, 0.009, gold]],
    );
    const fin = (u, h, d = 0) =>
      p(0.871 + 0.337 * h + d, 0.165 + 0.91 * h, -2.654 - 0.38 * h + u * (1.117 - 0.377 * h));
    const profile = [
      [0, 0],
      [-0.13, 0.71],
      [-0.23, 1.033],
      [0.56, 0.961],
      [1, 0.06],
    ];
    const center = fin(0.384, 0.47, 0.054);
    for (let j = 0; j < profile.length; j++) {
      const a = profile[j],
        b = profile[(j + 1) % profile.length];
      const edge = (q) => fin(...q, 0.031);
      const inner = (q) => mix(edge(q), center, 0.238);
      quad(edge(a), edge(b), inner(b), inner(a), j % 2 ? ice : blue);
      tri(inner(a), inner(b), center, navy);
      quad(edge(a), edge(b), fin(...b, -0.057), fin(...a, -0.057), ice);
      const back = (q) => fin(...q, -0.057),
        boss = fin(0.38, 0.46, -0.09);
      quad(back(a), back(b), mix(back(b), boss, 0.245), mix(back(a), boss, 0.245), blue);
      tri(mix(back(a), boss, 0.245), mix(back(b), boss, 0.245), boss, navy);
      pipe([edge(a), edge(b)], 0.007, ice);
    }
    const crown = [
      [0.05, 0.59],
      [0.259, 0.491],
      [0.343, 0.675],
      [0.452, 0.491],
      [0.648, 0.59],
      [0.534, 0.358],
      [0.352, 0.39],
      [0.174, 0.358],
      [0.05, 0.59],
    ];
    pipe(
      crown.map(([u, h]) => fin(u, h, 0.067)),
      0.014,
      gold,
    );
    pipe(
      [
        [0.177, 0.315],
        [0.352, 0.345],
        [0.533, 0.315],
      ].map(([u, h]) => fin(u, h, 0.067)),
      0.009,
      gold,
    );
    for (const [u, h] of crown.slice(1, 8)) glimmer(fin(u, h, 0.096), 0.34, 1, 0.78);
    glimmer(fin(-0.23, 1.033), 0.239);
    shard(p(0.58, 0.04, -2.04), p(1.086, 0.205, -3.873), 0.149, 0.082, blue);
    blade(
      [
        [-2.79, 1.019, 0.05, 0, 0],
        [-2.6, 1.068, 0.06, 0.091, 0.113],
        [-1.93, 1.074, 0.057, 0.085, 0.102],
        [-1.62, 1.191, 0.026, 0, 0],
      ],
      [steel, navy, navy, steel],
      [[4, 0.009, gold]],
    );
    for (let k = 0; k < 4; k++) {
      const z = -2.58 + 0.135 * k;
      quad(
        p(1.173, 0.024, z),
        p(1.173, 0.024, z + 0.056),
        p(1.173, 0.141, z + 0.157),
        p(1.173, 0.141, z + 0.101),
        cyan,
      );
      glimmer(p(1.152, 0.09, z + 0.08), 0.384, 2, 2.3);
    }
  }
  return finish();
}

// Each rotor fits within its own spherical shell, including the swept tips.
// Both can tilt independently and park parallel to the wing plane at speed.
export function rotor(outer) {
  const { tri, quad, pipe, glimmer, finish } = iceBuilder();
  const radius = outer ? 1.115 : 0.896,
    scale = outer ? 1 : 0.318,
    rows = [];
  const point = (t, d, h) =>
    v(h * scale, (radius + scale * d) * cos(t), (radius + scale * d) * sin(t));
  const count = 120;
  for (let i = 0; i <= count; i++) {
    const t = (i * tau) / count;
    const row = [
      [0, -0.102],
      [0, 0.102],
      [0.052, 0.134],
      [0.153, 0.069],
      [0.171, 0],
      [0.153, -0.069],
      [0.052, -0.134],
    ].map(([d, h]) => point(t, d, h));
    if (i) {
      const last = rows.at(-1);
      row.forEach((p, j) => {
        const k = (j + 1) % row.length;
        quad(last[j], p, row[k], last[k], [steel, navy, blue, ice, ice, blue, navy][j]);
      });
      if (i % 2 === 0) {
        pipe([row[0], row[1]], 0.008 * scale, gold, 4);
        if (outer) pipe([row[1], row[2], row[3], row[4], row[5], row[6], row[0]], 0.003, blue, 4);
      }
      if (i % 2 === 0) glimmer(row[0], 0.61 * scale, 1, 0.95, i / count);
    }
    rows.push(row);
  }
  for (const j of [0, 1])
    pipe(
      rows.map((row) => row[j]),
      0.019 * scale,
      gold,
      6,
    );
  pipe(
    rows.map((row) => row[4]),
    0.007,
    ice,
    5,
  );
  // Chisel the outside into arcs of overlapping asymmetric teeth.
  const at = (i) => rows[(i + count) % count];
  for (let i = 0; i < count; i += 10) {
    const tip = point(((i + 15) * tau) / count, 0.344, 0);
    const ridge = point(((i + 8) * tau) / count, 0.287, 0);
    for (const [a, b] of [
      [2, 3],
      [6, 5],
    ]) {
      const high = point(((i + 7) * tau) / count, 0.211, a === 2 ? 0.106 : -0.106);
      tri(at(i)[b], ridge, high, ice);
      tri(ridge, tip, high, blue);
      tri(tip, at(i + 10)[b], high, ice);
      tri(at(i + 10)[b], at(i + 6)[a], high, blue);
      tri(at(i + 6)[a], at(i)[b], high, ice);
      tri(at(i + 10)[b], tip, at(i + 10)[4], navy);
    }
    pipe([at(i)[4], ridge, tip], 0.006 * scale, ice);
    glimmer(tip, 0.27 * scale, 0, 0.96);
    if (outer) {
      for (let n = 0; n < 5; n++) {
        const t = ((i + 1 + n * 0.47) * tau) / count,
          h = 0.026 + 0.065 * sin(i + n * 1.2) ** 2;
        const root = point(t, 0.159, -0.023);
        pipe([root, point(t + 0.019, 0.159 + h, -0.046)], 0.001, ice, 5, 0.012);
      }
    }
  }
  return finish();
}

export function core() {
  const { pipe, glimmer, finish } = iceBuilder();
  const half = 0.446;
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      const a = s * half,
        b = t * half;
      for (const order of [(u) => v(u, a, b), (u) => v(b, u, a), (u) => v(a, b, u)]) {
        pipe([order(-half), order(half)], 0.009, ice, 5);
        glimmer(order(-half), 0.232, 0, 0.57);
        glimmer(order(half), 0.232, 0, 0.57);
      }
    }
  }
  const frame = finish();
  const faces = iceBuilder();
  for (const s of [-1, 1]) {
    const h = half * s;
    for (const order of [(a, b) => v(h, a, b), (a, b) => v(b, h, a), (a, b) => v(a, b, h)]) {
      faces.quad(order(-h, -h), order(h, -h), order(h, h), order(-h, h), ice);
    }
  }
  return { frame, faces: faces.finish().data };
}

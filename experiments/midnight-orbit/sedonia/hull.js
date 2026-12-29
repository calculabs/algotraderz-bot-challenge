// One model unit is two km. +Z is the bow. The city sits on the dorsal spine.
import { Vector3 as V } from '@babylonjs/core/Maths/math.vector.js';
import { bays } from './tenders.js';
import { iceBuilder, iceMaterials } from '../frost/hull.js';

const { ice, blue, navy, glass, brass, gold, cyan, steel } = iceMaterials;
const rime = -1,
  tower = -2,
  emblem = -3,
  crystal = -4,
  windowLight = -6;
const v = (x, y, z) => new V(x, y, z);
const { sin, cos, PI } = Math;
const tau = 2 * PI;
const add = (p, x, y, z) => v(p.x + x, p.y + y, p.z + z);
const mix = (a, b, t) => V.Lerp(a, b, t);
const sides = [-1, 1];

// The narrow aft spine carries successively smaller pairs of field vanes.
// From the first to the last interval the gaps shrink by one golden ratio.
const phi = (1 + Math.sqrt(5)) / 2;
const spacing = phi ** (-1 / 3);
export const vanes = [1, 0.817, 0.64, 0.477, 0.335].map((scale, i) => [
  0.71 - (2.06 * (1 - spacing ** i)) / (1 - spacing),
  scale,
]);
// Z, half beam, depth scale. Keep the broadside of the forward district planar.
const stations = [
  [-7.1, 0.012, 0.03],
  [-6.32, 0.23, 0.3],
  [-5.42, 0.35, 0.44],
  [-3.8, 0.52, 0.6],
  [-1.56, 0.72, 0.76],
  [0.38, 0.91, 0.92],
  [1.02, 1, 1],
  [3.97, 1, 1],
  [5.22, 0.83, 0.86],
  [6.12, 0.557, 0.58],
  [6.7, 0.266, 0.32],
  [7.1, 0.009, 0.025],
];
function section(z) {
  const i = Math.max(
    1,
    stations.findIndex((s) => s[0] >= z),
  );
  const [a, w, h] = stations[i - 1],
    [b, x, y] = stations[i];
  const f = (z - a) / (b - a);
  return [w + f * (x - w), h + f * (y - h)];
}
const deck = (z) => section(z)[1] * 0.465;

export function sedoniaHull() {
  const { tri, quad, pipe, glimmer, finish, thruster } = iceBuilder();
  let seed = 7129;
  const rand = () => ((seed = Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const line = (a, b, r, m) => pipe([a, b], r, m, 4);
  function icicles(a, b, scale) {
    const n = Math.ceil(V.Distance(a, b) / 0.046);
    for (let i = 0; i < n; i++) {
      if (rand() < 0.23) continue;
      const p = mix(a, b, (i + rand()) / n);
      const h = (0.04 + 0.33 * rand() ** 3 + (i % 11 === 3 ? 0.23 : 0)) * scale;
      const w = 0.005 + h * 0.059,
        tip = add(p, 0.012 * h, -h, -0.032 * h);
      const ring = [add(p, w, 0, 0), add(p, 0, 0, w), add(p, -w, 0, 0), add(p, 0, 0, -w)];
      for (let j = 0; j < 4; j++) tri(ring[j], tip, ring[(j + 1) % 4], 8);
      if (h > 0.31) glimmer(tip, 0.19, 0, 0.59);
    }
  }
  function windows(a, b, pitch = 0.052) {
    const n = Math.floor(V.Distance(a, b) / pitch);
    for (let i = 0; i < n; i++) {
      if (i % 9 === 0 || rand() < 0.19) continue;
      const p = mix(a, b, (i + 0.08) / n),
        q = mix(a, b, (i + 0.42 + rand() * 0.44) / n);
      const y = -0.011 - rand() * 0.012;
      quad(p, q, add(q, 0, y, 0), add(p, 0, y, 0), rand() < 0.15 ? rime : windowLight);
      if (rand() < 0.12) glimmer(p, 0.14, 1, 0.77);
    }
  }
  // Interlocking, chamfered side plates. Vertices are [Z, height, outward offset].
  function panel(s, points, mat, lip, depth = 0.04) {
    const rim = points.map(([z, y, x]) => v(s * x, y, z));
    const center = rim.reduce((p, q) => p.addInPlace(q), V.Zero()).scaleInPlace(1 / rim.length);
    const face = rim.map((p) => add(mix(p, center, 0.085), s * depth, 0, 0));
    for (let i = 0; i < rim.length; i++) {
      const j = (i + 1) % rim.length;
      quad(rim[i], rim[j], face[j], face[i], lip);
      tri(face[i], face[j], center.add(v(s * depth, 0, 0)), mat);
    }
    return face;
  }
  // Split the taper at every change in silhouette and at the edges of the drive bays.
  const cuts = stations
    .map((p) => p[0])
    .concat([-6.02, -4.95, -4.28, -3.17, -2.42, -0.94, -0.31, 1.78, 2.49, 3.23, 4.39, 5.97, 6.49])
    .sort((a, b) => a - b);
  for (const s of sides) {
    function hullPoint(z, x, y) {
      const [w, h] = section(z);
      return v(s * w * x, h * y, z);
    }
    // From promenade to chine, undercut gunmetal galleries, then a double keel.
    const profile = [
      [0, 0.465, navy],
      [0.65, 0.465, ice],
      [0.85, 0.39, blue],
      [1, 0.253, ice],
      [0.97, 0.166, steel],
      [0.855, 0.123, navy],
      [0.855, -0.162, steel],
      [0.959, -0.201, blue],
      [0.82, -0.302, navy],
      [0.59, -0.325, blue],
      [0.52, -0.424, steel],
      [0.235, -0.45, navy],
      [0, -0.55, steel],
    ];
    for (let i = 1; i < cuts.length; i++) {
      const a = cuts[i - 1],
        b = cuts[i],
        dz = b - a,
        mid = (a + b) / 2;
      const [, h] = section(mid);
      const row = (z) => profile.map(([x, y]) => hullPoint(z, x, y));
      const L = row(a),
        R = row(b);
      for (let j = 0; j < profile.length - 1; j++) quad(L[j], R[j], R[j + 1], L[j + 1], profile[j][2]);
      for (const [j, mat, r] of [
        [1, rime, 0.008],
        [4, blue, 0.013],
        [7, rime, 0.006],
        [10, ice, 0.018],
      ]) {
        line(L[j], R[j], r * h, mat);
      }
      icicles(L[10], R[10], h);
      icicles(L[8], R[8], 0.59 * h);
      if (h < 0.18) continue;
      // Cabin decks between the armor and the city.
      const start = hullPoint(a, 0.631, 0.451),
        end = hullPoint(b, 0.631, 0.451);
      const A = add(start, 0, 0.045 * h, 0),
        B = add(end, 0, 0.045 * h, 0);
      quad(start, end, B, A, steel);
      windows(add(A, s * 0.006, -0.004, 0), add(B, s * 0.006, -0.004, 0), 0.033);
      line(A, B, 0.005, brass);
      windows(hullPoint(a, 0.668, 0.464), hullPoint(b, 0.668, 0.464), 0.043);
      const point = (t, x, y) => hullPoint(a + dz * t, x, y);
      const plate = (coords, mat, lip, d) =>
        panel(
          s,
          coords.map(([t, x, y]) => {
            const p = point(t, x, y);
            return [p.z, p.y, Math.abs(p.x)];
          }),
          mat,
          lip,
          d * h,
        );
      plate(
        [
          [0.01, 0.224, -0.454],
          [0.8, 0.224, -0.454],
          [0.98, 0.054, -0.533],
          [0.2, 0.054, -0.533],
        ],
        steel,
        blue,
        0.018,
      );
      if (mid > 1.02 && mid < 3.97) continue;
      if (mid > 4.4 && mid < 6.2) {
        plate(
          [
            [0.028, 0.77, 0.46],
            [0.4, 0.77, 0.466],
            [0.98, 0.98, 0.26],
            [0.81, 1, 0.19],
            [0.35, 0.99, 0.24],
          ],
          ice,
          rime,
          0.044,
        );
      }
      // Recessed pads and gold fillets break up the sloping shoulders.
      plate(
        [
          [0.06, 0.68, 0.47],
          [0.72, 0.68, 0.47],
          [0.98, 0.91, 0.338],
          [0.37, 0.91, 0.338],
        ],
        navy,
        blue,
        0.03,
      );
      line(point(0.21, 0.732, 0.459), point(0.6, 0.732, 0.459), 0.009 * h, brass);
      // Alternating diagonal buttresses divide the recessed rows of lights.
      const flip = i % 3 === 1;
      const edge = flip ? 0.17 : 0;
      plate(
        [
          [edge, 0.89, 0.16],
          [edge + 0.115, 0.89, 0.16],
          [0.29 - edge, 0.93, -0.186],
          [0.17 - edge, 0.93, -0.186],
        ],
        blue,
        ice,
        0.047,
      );
      plate(
        [
          [0.18, 0.963, 0.353],
          [0.95, 0.963, 0.353],
          [0.82, 0.995, 0.21],
          [0.03, 0.995, 0.21],
        ],
        blue,
        ice,
        0.021,
      );
      windows(point(0.29, 0.872, 0.093), point(0.985, 0.872, 0.093), 0.041);
      const lens = plate(
        [
          [0.36, 0.881, 0.011],
          [0.93, 0.881, 0.011],
          [0.85, 0.881, -0.128],
          [0.29, 0.881, -0.128],
        ],
        steel,
        navy,
        0.043,
      );
      const strip = (y, u, f, m) => {
        const A = mix(lens[0], lens[3], y),
          B = mix(lens[1], lens[2], y);
        const p = add(mix(A, B, u), s * 0.007, 0, 0),
          q = add(mix(A, B, f), s * 0.007, 0, 0);
        quad(p, q, add(q, 0, -0.02 * h, 0), add(p, 0, -0.02 * h, 0), m);
        if (m === cyan) glimmer(mix(p, q, 0.5), 0.48 * h, 2, 0.59);
      };
      if (i % 4 === 1) {
        windows(add(lens[0], s * 0.012, -0.026 * h, 0), add(lens[1], s * 0.012, -0.026 * h, 0), 0.028);
        strip(0.61, 0.04, 0.99, gold);
      } else {
        strip(0.23, 0.075, 0.92, cyan);
        strip(0.61, 0.19, 0.65, i % 3 ? cyan : gold);
      }
      if (i % 3 === 1) {
        const A = point(0.02, 1.018, 0.21),
          B = point(0.52, 1.018, 0.21);
        line(A, B, 0.008, gold);
        glimmer(A, 0.39, 1, 1.14);
      }
      if (i % 2) line(point(0.17, 0.987, 0.187), point(0.67, 0.987, 0.187), 0.008 * h, gold);
      if (i % 3 === 2) glimmer(point(0.13, 0.973, 0.225), 0.38, 0, 0.92);
    }
    const shield = panel(
      s,
      [
        [1.02, 0.335, 0.99],
        [3.96, 0.335, 0.99],
        [3.57, -0.246, 0.99],
        [1.23, -0.246, 0.99],
      ],
      emblem,
      ice,
      0.057,
    );
    line(shield[2], shield[3], 0.01, gold);
    // Fine gold inlays follow the bevels, leaving the central crystal clear.
    for (const [top, bottom] of [[0, 3], [1, 2]]) {
      const corner = mix(shield[top], shield[bottom], 0.24);
      const end = mix(corner, shield[1 - top], 0.33);
      line(corner, end, 0.006, brass);
      line(corner, mix(corner, end, 0.37), 0.0065, gold);
    }
    glimmer(v(s * 1.064, 0.044, 2.48), 1.05, 2, 0.46);
    for (const [z, dir] of [
      [1.02, 1],
      [3.96, -1],
    ]) {
      const t = z + dir * (dir > 0 ? 0.217 : 0.39);
      panel(
        s,
        [
          [z, 0.34, 1],
          [t, -0.24, 1],
          [z - dir * 0.3, -0.19, 0.935],
        ],
        blue,
        ice,
        0.06,
      );
      line(v(s * 1.043, 0.304, z + 0.054 * dir), v(s * 1.044, -0.207, t), 0.009, brass);
    }
    for (let i = 0; i < 4; i++) {
      const z = 1.2 + i * 0.59;
      panel(
        s,
        [
          [z, -0.286, 0.802],
          [z + 0.53, -0.286, 0.802],
          [z + 0.43, -0.401, 0.625],
          [z - 0.09, -0.401, 0.625],
        ],
        steel,
        blue,
        0.065,
      );
      windows(v(s * 0.855, -0.309, z + 0.025), v(s * 0.855, -0.309, z + 0.496), 0.048);
      line(v(s * 0.769, -0.363, z + 0.032), v(s * 0.769, -0.363, z + 0.345), 0.011, cyan);
      glimmer(v(s * 0.77, -0.36, z + 0.162), 0.284, 2, 0.63);
    }
  }
  // A three-dimensional crystal crescent sweeps outboard and curls toward the bow.
  // The interval between the two gilded rails is a recessed power channel.
  function crescent(s, z, k) {
    const steps = 35;
    const samples = [];
    function point(a, u, t) {
      const span = Math.max(0, cos((a * PI) / 3.48)) ** 0.8;
      const r = 1.69 - 0.205 * span + 0.205 * span * u;
      const radial = r * cos(a);
      return v(
        s * (0.026 + k * (0.27 + 0.866 * radial + 0.25 * t * span)),
        k * r * sin(a),
        z + k * ((0.78 + 0.27 * k) * (1.19 - 0.73 * radial) + 0.254 * t * span),
      );
    }
    const rim = [
      [-1, -0.51, blue],
      [-0.73, -1, crystal],
      [0.23, -1.12, ice],
      [0.9, -0.73, crystal],
      [1, -0.22, ice],
      [1, 0.55, blue],
      [0.79, 0.89, crystal],
      [0.02, 1, ice],
      [-0.73, 0.76, blue],
      [-1, 0.3, navy],
    ];
    for (let j = 0; j <= steps; j++) {
      const a = 1.74 * ((2 * j) / steps - 1);
      const row = rim.map(([u, t]) => point(a, u, t));
      if (j) {
        const last = samples[j - 1];
        for (let i = 0; i < rim.length; i++) {
          const n = (i + 1) % rim.length;
          quad(last[i], last[n], row[n], row[i], rim[i][2]);
        }
        if (j <= 8 || j >= steps - 7) icicles(last[j <= 8 ? 4 : 0], row[j <= 8 ? 4 : 0], 0.64 * k);
        if (j % 5 === 2) {
          line(row[1], row[2], 0.006 * k, rime);
          line(row[2], row[3], 0.005 * k, rime);
          glimmer(row[3], 0.31 * k, 0, 0.84);
        }
      }
      samples.push(row);
    }
    for (const [i, r, m] of [
      [0, 0.009, rime],
      [1, 0.006, rime],
      [3, 0.008, rime],
      [4, 0.019, brass],
      [5, 0.013, gold],
      [7, 0.006, rime],
    ]) {
      pipe(
        samples.slice(1, -1).map((row) => row[i]),
        r * k,
        m,
        5,
      );
    }
    for (let j = 1; j < steps; j++) {
      glimmer(samples[j][5], 0.41 * k, 1, 0.84, j / steps);
      if (j % 3 === 1) glimmer(samples[j][1], 0.38 * k, 2, 0.46);
    }
    glimmer(samples[steps][0], 0.34 * k, 0, 1.12);
    glimmer(samples[0][0], 0.33 * k, 0, 0.96);
    const w = section(z)[0];
    const foot = s * (0.026 + 1.55 * k);
    const root = [
      [-0.3, 0.14],
      [-0.18, 0.255],
      [0.15, 0.255],
      [0.32, 0.04],
      [0.19, -0.192],
      [-0.16, -0.192],
    ];
    for (let i = 0; i < root.length; i++) {
      const q = (j, x, f) => v(x, root[j][1] * k * f, z + root[j][0] * k * f);
      const n = (i + 1) % root.length;
      quad(
        q(i, s * w * 0.71, 1.18),
        q(n, s * w * 0.71, 1.18),
        q(n, foot, 0.76),
        q(i, foot, 0.76),
        [blue, ice, blue, navy, steel, blue][i],
      );
    }
    line(v(s * w * 0.75, 0.315 * k, z + 0.012), v(foot, 0.17 * k, z + 0.012), 0.018 * k, gold);
  }
  for (const [z, k] of vanes) for (const s of sides) crescent(s, z, k);
  // The midships transit deck rises through the forward city and steps down aft.
  function terrace(z, x, y, w, d, h, mat) {
    const base = [v(x - w, y, z - d), v(x - w, y, z + d), v(x + w, y, z + d), v(x + w, y, z - d)];
    const roof = base.map((p) => add(p, 0, h, 0));
    quad(...roof, mat);
    for (let j = 0; j < 4; j++) {
      const n = (j + 1) % 4;
      quad(base[j], base[n], roof[n], roof[j], steel);
      if (j % 2 === 0)
        windows(add(roof[j], (j - 1) * 0.002, -0.007, 0), add(roof[n], (j - 1) * 0.002, -0.007, 0), 0.04);
    }
    return roof;
  }
  function spire(x, y, z, w, h, monument) {
    const count = monument ? 8 : 6;
    const type = Math.floor(Math.abs(x * 171 + z * 82)) % 4;
    const layers = monument
      ? [
          [0, 1.45, navy],
          [0.12, 1.45, gold],
          [0.136, 1.45, blue],
          [0.19, 1, tower],
          [0.66, 1, blue],
          [0.72, 0.71, tower],
          [0.89, 0.7, ice],
          [1, 0, rime],
        ]
      : type === 0
        ? [
            [0, 1.18, steel],
            [0.35, 1.18, tower],
            [0.88, 1, ice],
            [1, 0.8, ice],
          ]
        : type === 1
          ? [
              [0, 1.2, navy],
              [0.24, 1.2, tower],
              [0.56, 0.91, blue],
              [0.62, 0.6, tower],
              [0.93, 0.6, ice],
              [1, 0.14, ice],
            ]
          : type === 2
            ? [
                [0, 1.13, navy],
                [0.2, 1.13, tower],
                [0.9, 1, glass],
                [1, 0.85, ice],
              ]
            : [
                [0, 1, navy],
                [0.14, 1, tower],
                [0.74, 0.83, ice],
                [1, 0, ice],
              ];
    for (let j = 0; j < count; j++) {
      function column(k) {
        const a = (tau * (k + 0.5)) / count;
        return layers.map(([t, r]) => v(x + w * r * cos(a), y + t * h, z + w * r * sin(a)));
      }
      const l = column(j),
        r = column(j + 1);
      for (let i = 1; i < l.length; i++) {
        quad(l[i - 1], r[i - 1], r[i], l[i], layers[i - 1][2]);
      }
      tri(l.at(-1), r.at(-1), v(x, y + h, z), glass);
      if (!monument && j % 2 === 0 && h > 0.145) {
        pipe(l.slice(1), 0.0035, rime, 3);
      }
      if (monument) {
        pipe(l.slice(3), 0.0048, rime, 3);
        const p = mix(l[3], r[3], 0.5),
          q = mix(l[4], r[4], 0.5);
        line(p, q, 0.004, cyan);
        if (j % 2 === 0) {
          const u = add(mix(l[2], r[2], 0.5), 0, h * 0.46, 0);
          const b = mix(l[1], r[1], 0.5);
          line(b, u, w * 0.22, tower);
          line(u, add(u, 0, h * 0.086, 0), 0.004, rime);
          glimmer(b, 0.19, 1, 0.84);
        }
      }
    }
    if (h > 0.31) {
      const top = v(x, y + h, z);
      line(add(top, 0, -h * 0.09, 0), add(top, 0, h * 0.145, 0), monument ? 0.006 : 0.003, rime);
      glimmer(top, monument ? 0.44 : 0.19, 0, monument ? 1 : 0.59);
    }
  }
  function dome(x, z, r) {
    const y = deck(z) + 0.108;
    const pt = (a, t) => v(x + r * cos(a) * cos(t), y + r * sin(t), z + r * sin(a) * cos(t));
    for (let i = 0; i < 16; i++) {
      const a = (i * tau) / 16,
        b = ((i + 1) * tau) / 16;
      for (let j = 0; j < 5; j++) {
        const l = (j * PI) / 10,
          u = ((j + 1) * PI) / 10;
        quad(pt(a, l), pt(b, l), pt(b, u), pt(a, u), glass);
      }
      if (i % 2 === 0)
        pipe(
          Array.from({ length: 6 }, (_, n) => pt(a, (PI * n) / 10)),
          0.0045,
          rime,
          3,
        );
      line(pt(a, 0), pt(b, 0), 0.009, brass);
      windows(add(pt(a, 0), 0, -0.016, 0), add(pt(b, 0), 0, -0.016, 0), 0.029);
      if (i % 2 === 1) glimmer(pt(a, 0), 0.22, 1, 1.03);
      quad(pt(a, 0), pt(b, 0), add(pt(b, 0), 0, -0.132, 0), add(pt(a, 0), 0, -0.132, 0), navy);
    }
    glimmer(pt(0, PI / 2), 0.37, 0, 0.95);
  }
  const parks = [
    [0, 5.14, 0.235],
    [0.29, 3.52, 0.17],
    [-0.26, 2.55, 0.18],
    [0, -0.26, 0.22],
    [0, -2.59, 0.155],
    [0, -4.31, 0.12],
  ];
  const peaks = [
    [0, 4.03, 1.24],
    [-0.29, 4.29, 0.81],
    [0.21, 2.69, 0.86],
    [0, 1.99, 0.69],
    [-0.27, 1.25, 0.95],
    [0.14, -0.95, 0.77],
    [0, -1.89, 0.52],
    [0, -3.09, 0.65],
    [0, -3.86, 0.42],
    [0, -4.95, 0.38],
  ];
  for (const [x, z, r] of parks) dome(x, z, r);
  for (const [x, z, h] of peaks) spire(x, deck(z), z, h * 0.086, h, true);
  for (let z = -6.44; z < 6.61; z += 0.232) {
    const [w, h] = section(z);
    const y = deck(z);
    const platform = terrace(z, 0, y - 0.048, w * 0.617, 0.114, 0.093, blue);
    for (const j of [0, 2]) {
      line(platform[j], platform[j + 1], 0.009, rime);
      if (rand() < 0.38) glimmer(platform[j], 0.139, 1, 0.95);
    }
    const n = Math.floor(8 * w);
    for (const side of sides) {
      const edge = side * 0.57 * w;
      const h0 = 0.061 + rand() * 0.045;
      terrace(z, edge, y + 0.037, 0.041 * w, 0.096, h0, blue);
      line(
        v(edge, y + 0.04 + h0, z - 0.086),
        v(edge, y + 0.04 + h0, z + 0.086),
        0.006,
        rand() > 0.29 ? gold : cyan,
      );
      if (rand() > 0.34) glimmer(v(edge, y + 0.039 + h0, z), 0.296, 1, 1.13);
    }
    for (let j = 0; j < n; j++) {
      const x = ((j + 0.4 + rand() * 0.2) / n - 0.5) * w * 1.12,
        p = z + 0.115 * (rand() - 0.5);
      if (
        (Math.abs(p - 0.72) < 0.43 && Math.abs(x) < 0.418) ||
        parks.some(([a, b, r]) => Math.hypot(x - a, p - b) < r + 0.056) ||
        peaks.some(([a, b, t]) => Math.hypot(x - a, p - b) < 0.12 * t + 0.069)
      )
        continue;
      const height = 0.063 + h * (0.112 + 0.62 * rand() ** 3) * (0.56 + 1.2 * (0.52 - Math.abs(x) / w));
      spire(x, y + 0.035, p, 0.043 + rand() * 0.025, height, false);
    }
  }
  // Gilded logarithmic light path inlaid in the forward observatory.
  const spiral = [];
  for (let i = 0; i <= 110; i++) {
    const a = i * 0.12,
      r = 0.0068 * Math.exp((a * Math.log(phi)) / (PI / 2));
    spiral.push(v(r * cos(a), 0.594, 0.72 + r * sin(a)));
  }
  terrace(0.72, 0, 0.437, 0.396, 0.391, 0.148, navy);
  for (const s of sides)
    for (const d of sides) spire(0.326 * s, 0.582, 0.72 + 0.314 * d, 0.041, 0.236, false);
  pipe(spiral, 0.009, gold, 4);
  glimmer(spiral[0], 0.48, 1, 1.65);
  // Underside launch gallery and four aft cryo-fusion engines.
  for (const z of bays) {
    const frame = [
      [-0.226, -0.193],
      [-0.171, -0.247],
      [0.171, -0.247],
      [0.226, -0.193],
      [0.226, 0.193],
      [0.171, 0.247],
      [-0.171, 0.247],
      [-0.226, 0.193],
    ];
    for (let i = 0; i < 8; i++) {
      const p = ([x, d], y) => v(x, y, z + d);
      const a = p(frame[i], -0.572),
        b = p(frame[(i + 1) % 8], -0.572);
      quad(a, b, add(b, 0, 0.141, 0), add(a, 0, 0.141, 0), steel);
      tri(a, b, v(0, -0.571, z), navy);
      line(a, b, 0.016, brass);
      line(mix(a, b, 0.12), mix(a, b, 0.88), 0.017, gold);
      if (i % 2 === 0) glimmer(a, 0.285, 1, 1.14);
    }
    for (let i = -2; i <= 2; i++) {
      const x = i * 0.067;
      line(v(x, -0.575, z - 0.169), v(x, -0.575, z + 0.169), 0.014, i === 0 ? gold : steel);
    }
  }
  for (const s of sides) {
    for (const [x, z, r] of [
      [0.166, -6.56, 0.099],
      [0.34, -5.51, 0.075],
    ]) {
      thruster(v(s * x, -0.064, z), r, 0.53);
    }
  }
  glimmer(v(0, 0, 7.104), 0.5, 0, 1.3);
  glimmer(v(0, 0, -7.104), 0.38, 2, 1);
  const model = finish();
  for (const attr of ['positions', 'colors', 'normals'])
    model.data[attr] = new Float32Array(model.data[attr]);
  model.data.indices = new Uint32Array(model.data.indices);
  return model;
}

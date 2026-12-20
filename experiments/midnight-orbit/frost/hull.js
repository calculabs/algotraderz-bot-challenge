// Model axes follow the fleet: +Z toward the bow, +Y dorsal, X across the wings.
import { Vector3 as V } from '@babylonjs/core/Maths/math.vector.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
const ice = 0,
  blue = 1,
  navy = 2,
  glass = 3,
  brass = 4,
  gold = 5,
  cyan = 6,
  steel = 7;
export const iceMaterials = { ice, blue, navy, glass, brass, gold, cyan, steel };
const v = (x, y, z) => new V(x, y, z);
const { PI, sin, cos } = Math,
  tau = 2 * PI;
const mix = (a, b, t) => V.Lerp(a, b, t);
const offset = (p, x, y, z) => p.add(v(x, y, z));

export function iceBuilder() {
  let seed = 739;
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const positions = [],
    normals = [],
    colors = [],
    indices = [],
    boosters = [],
    lights = [];
  function glimmer(p, size, kind = 0, alpha = 1, t) {
    lights.push({ p, size, kind, alpha, t });
  }
  function tri(a, b, c, id, ns) {
    const n = V.Cross(b.subtract(a), c.subtract(a)).normalize();
    if (!n.lengthSquared()) return;
    for (const [k, p] of [a, b, c].entries()) {
      indices.push(positions.length / 3);
      positions.push(...p.asArray());
      normals.push(...(ns ? ns[k] : n).asArray());
      colors.push(+(k === 0), +(k === 1), +(k === 2), id);
    }
  }
  function quad(a, b, c, d, id) {
    tri(a, b, c, id);
    tri(a, c, d, id);
  }
  // Swept tubes for structural ribs, burnished trim and light filaments.
  function pipe(path, r, id, n = 6, startRadius = r) {
    let last, axis;
    path.forEach((p, i) => {
      const tangent = path[Math.min(path.length - 1, i + 1)]
        .subtract(path[Math.max(i - 1, 0)])
        .normalize();
      if (!axis) axis = Math.abs(tangent.y) < 0.9 ? V.Up() : V.Right();
      const side = V.Cross(tangent, axis).normalize();
      axis = V.Cross(side, tangent).normalize();
      const radius = i === 0 ? startRadius : r;
      const ring = Array.from({ length: n }, (_, j) =>
        p.add(axis.scale(radius * cos((tau * j) / n))).add(side.scale(radius * sin((tau * j) / n))),
      );
      if (last) ring.forEach((q, j) => quad(last[j], q, ring[(j + 1) % n], last[(j + 1) % n], id));
      last = ring;
    });
  }
  // Longitudinal sections follow [z, x, y, half-beam, upper, lower].
  function loft(sections, materials, ribs = []) {
    const rings = sections.map(([z, x, y, w, h, l = h]) => [
      v(x, y + h, z),
      v(x + w * 0.67, y + h * 0.69, z),
      v(x + w, y + 0.08 * h, z),
      v(x + w * 0.69, y - l * 0.65, z),
      v(x, y - l, z),
      v(x - w * 0.69, y - l * 0.65, z),
      v(x - w, y + 0.08 * h, z),
      v(x - w * 0.67, y + h * 0.69, z),
    ]);
    for (let i = 1; i < rings.length; i++) {
      const a = rings[i - 1],
        b = rings[i];
      for (let j = 0; j < 8; j++) {
        const k = (j + 1) % 8;
        quad(a[j], a[k], b[k], b[j], materials[Math.min(j, 7 - j)]);
      }
    }
    for (const ring of [rings[0], rings.at(-1)])
      for (let j = 1; j < 7; j++) tri(ring[0], ring[j], ring[j + 1], navy);
    for (const [j, r, id] of ribs)
      pipe(
        rings.map((row) => row[j]),
        r,
        id,
      );
    return rings;
  }
  function shard(a, b, width, depth, id = ice, axis = V.Up()) {
    const dir = b.subtract(a).normalize();
    const side = V.Cross(dir, axis).normalize();
    const up = V.Cross(side, dir).normalize();
    const base = mix(a, b, 0.23);
    const rim = [
      base.add(side.scale(width)),
      base.add(up.scale(depth)),
      base.subtract(side.scale(width)),
      base.subtract(up.scale(depth)),
    ];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      tri(a, rim[i], rim[j], i === 3 ? blue : id);
      tri(rim[i], rim[j], b, i === 2 ? blue : id);
    }
  }
  // Stacked irregular rings grow down from the underside of a frozen lip.
  // A drop keeps its attachment point in color.xyz so the shader can stretch
  // and release it independently, without creating another mesh per tip.
  function pendant(root, length, radius, lean, sweep, drop = false) {
    const sides = drop ? 12 : 9;
    const profile = drop
      ? [
          [0, 0],
          [0.17, 0.34],
          [0.51, 0.91],
          [0.65, 1],
          [0.82, 0.86],
          [0.95, 0.51],
          [1, 0],
        ]
      : [
          [0, 0],
          [0.045, 1.17],
          [0.12, 1],
          [0.24, 0.77],
          [0.36, 0.72],
          [0.42, 0.6],
          [0.56, 0.52],
          [0.72, 0.32],
          [0.78, 0.31],
          [0.94, 0.135],
          [1, 0],
        ];
    const start = positions.length / 3;
    const lobes = Array.from({ length: sides }, () => (drop ? 1 : 0.84 + rand() * 0.29));
    const phase = rand() * tau;
    let tip;
    profile.forEach(([t, width], i) => {
      const bend = t * (1.43 - 0.43 * t);
      tip = offset(root, lean * bend, -length * t, sweep * bend);
      const [lo, lw] = profile[Math.max(0, i - 1)],
        [hi, hw] = profile[Math.min(profile.length - 1, i + 1)];
      for (let j = 0; j < sides; j++) {
        const a = phase + (j * tau) / sides + 0.23 * t;
        const x = cos(a),
          z = sin(a);
        const r = radius * width * lobes[j] * (drop ? 1 : 0.92 + 0.16 * rand());
        const y = ((hw - lw) * radius) / (hi - lo) + (x * lean + z * sweep) * (1.43 - 0.86 * t);
        normals.push(
          ...v(x, y / length, z)
            .normalize()
            .asArray(),
        );
        positions.push(...offset(tip, r * x, 0, r * z).asArray());
        colors.push(root.x, root.y, root.z, drop ? 9 : 8);
        if (!i) continue;
        const k = start + i * sides + j,
          n = start + i * sides + ((j + 1) % sides);
        if (i > 1) indices.push(k - sides, n - sides, k);
        if (i < profile.length - 1) indices.push(n - sides, n, k);
      }
    });
    return tip;
  }
  function fringe(s, a, b, heights, wet = -1) {
    heights.forEach((height, i) => {
      if (!height) return;
      const p = mix(a, b, (i + 0.29 + 0.39 * rand()) / heights.length);
      const length = height * (0.87 + rand() * 0.25);
      const r = Math.min(0.064, 0.012 + length * (0.093 + rand() * 0.046));
      const root = offset(p, -s * r * 0.17, r * 0.87, 0);
      const tip = pendant(
        root,
        length,
        r,
        s * length * (0.052 + rand() * 0.167),
        -length * (0.053 + rand() * 0.155),
      );
      if (i === wet) {
        pendant(offset(tip, 0, 0.009, 0), 0.068, 0.024, 0, 0, true);
        glimmer(tip, 0.149, 0, 0.64);
      } else if (height > 0.31) glimmer(tip, 0.113, 0, 0.55);
    });
  }
  function thruster({ x, y, z }, r, plumeLength) {
    const point = (a, d, t) => v(x + r * a * cos(t), y + r * a * sin(t), z - r * d);
    const steps = r < 0.12 ? 24 : 48;
    const profile = [
      [0.015, -0.33, navy],
      [0.3, -0.3, blue],
      [0.54, -0.28, navy],
      [0.58, -0.26, cyan],
      [0.71, -0.12, steel],
      [0.74, -0.045, cyan],
      [0.81, 0, blue],
      [0.86, 0.018, cyan],
      [1, -0.05, ice],
      [1.04, -0.16, blue],
      [1.03, -0.44, ice],
      [1, -0.52, brass],
      [0.97, -0.65, steel],
      [0.98, -0.82, navy],
      [0.98, -0.89, gold],
      [0.95, -1.1, navy],
      [0.83, -1.6, steel],
    ];
    for (let j = 1; j < profile.length; j++) {
      const [a, d] = profile[j - 1],
        [b, e, id] = profile[j];
      for (let i = 0; i < steps; i++) {
        const u = (i * tau) / steps,
          t = ((i + 1) * tau) / steps;
        quad(
          point(a, d, u),
          point(a, d, t),
          point(b, e, t),
          point(b, e, u),
          id === ice && i % 6 === 0 ? blue : id,
        );
      }
    }
    for (let i = 0; i < 18; i++) {
      const t = (tau * i) / 18;
      tri(point(0.04, -0.29, t), point(0.66, -0.145, t + 0.29), point(0.48, -0.19, t + 0.38), navy);
    }
    for (let i = 0; i < 4; i++) {
      const a = (tau * i) / 4 + 0.413;
      glimmer(point(0.819, 0.04, a), r * 0.75, 0, 0.62);
    }
    glimmer(v(x, y, z - 0.09 * r), r * 3.7, 2, 0.51);
    glimmer(v(x, y, z - 0.58 * r), r * 6.4, 2, 1);
    boosters.push({ position: point(0, 0.03, 0), scale: r / 0.171 });
    // Keep the same overlap of luminous slices on the short wing jets.
    const slices = Math.ceil((10.7 * plumeLength) / r);
    for (let i = 0; i < slices; i++) {
      const t = i / slices;
      lights.push({
        p: v(x, y, z - 0.03 * r - plumeLength * t),
        size: r * (3.95 - 1.7 * t),
        kind: 3,
        alpha: 2.75,
        t,
      });
    }
  }
  function finish() {
    const data = new VertexData();
    Object.assign(data, { positions, normals, colors, indices });
    return { data, lights, boosters };
  }
  return { tri, quad, pipe, loft, shard, fringe, thruster, glimmer, finish };
}

export function frostHelix() {
  const { tri, quad, pipe, loft, shard, fringe, thruster, glimmer, finish } = iceBuilder();
  // Smooth, tapered smoked sapphire canopy with a low metal sill.
  function canopy() {
    const cockpit = (x, y, z) => v(x * 0.578, y * 0.658, 1.536 + z * 0.43);
    const sections = [
      [-0.22, 0.31, 0.12, 0.025],
      [0.05, 0.347, 0.294, 0.135],
      [0.44, 0.348, 0.39, 0.24],
      [0.87, 0.32, 0.384, 0.265],
      [1.27, 0.252, 0.318, 0.224],
      [1.68, 0.157, 0.215, 0.155],
      [2.09, 0.061, 0.08, 0.058],
      [2.21, 0.042, 0.005, 0.005],
    ];
    const roof = [];
    for (let i = 0; i < sections.length - 1; i++)
      for (let j = 0; j < 6; j++) {
        const t = j / 6;
        const [z, y, w, h] = sections[i].map((a, k) => {
          const b = sections[i + 1][k],
            c = sections[Math.max(i - 1, 0)][k],
            d = sections[Math.min(i + 2, sections.length - 1)][k];
          return (
            a + 0.5 * t * (b - c + t * (2 * c - 5 * a + 4 * b - d + t * (3 * (a - b) + d - c)))
          );
        });
        roof.push(
          Array.from({ length: 29 }, (_, k) =>
            cockpit(w * cos((PI * k) / 28), y + h * sin((PI * k) / 28), z),
          ),
        );
      }
    const ns = roof.map((row, i) =>
      row.map((p, j) =>
        V.Cross(
          row[Math.min(j + 1, 28)].subtract(row[Math.max(j - 1, 0)]),
          roof[Math.min(i + 1, roof.length - 1)][j].subtract(roof[Math.max(i - 1, 0)][j]),
        ).normalize(),
      ),
    );
    for (let i = 1; i < roof.length; i++)
      for (let j = 1; j <= 28; j++) {
        const a = roof[i - 1],
          b = roof[i],
          c = ns[i - 1],
          d = ns[i];
        tri(a[j - 1], a[j], b[j], glass, [c[j - 1], c[j], d[j]]);
        tri(a[j - 1], b[j], b[j - 1], glass, [c[j - 1], d[j], d[j - 1]]);
      }
    for (const j of [0, 28]) {
      pipe(
        roof.map((row) => row[j]),
        0.021,
        steel,
      );
      pipe(
        roof.map((row) => offset(row[j], 0, 0.014, 0)),
        0.006,
        cyan,
      );
    }
    // Inlaid, three-point pilot insignia, following the crown of the glass.
    function emblem(x, z) {
      const t = (z - 1.68) / 0.41;
      return cockpit(
        x,
        0.168 - 0.096 * t + (0.155 - 0.097 * t) * Math.sqrt(1 - (x / (0.215 - 0.135 * t)) ** 2),
        z,
      );
    }
    const crest = [
      [-0.104, 1.685],
      [-0.047, 1.772],
      [0, 1.663],
      [0.047, 1.772],
      [0.104, 1.685],
      [0.065, 1.89],
      [0, 1.875],
      [-0.065, 1.89],
      [-0.104, 1.685],
    ];
    pipe(
      crest.map(([x, z]) => emblem(x, z)),
      0.009,
      gold,
    );
    pipe([emblem(-0.062, 1.925), emblem(0, 1.91), emblem(0.062, 1.925)], 0.007, gold);
    glimmer(emblem(0, 1.79), 0.28, 1, 0.76);
    glimmer(roof[20][9], 0.324, 0, 0.94);
    for (const j of [5, 23])
      pipe(
        roof.slice(1, 31).map((row) => row[j]),
        0.0039,
        blue,
      );
  }
  // Stations on the plan drawing. One unit along the keel or across the beam
  // is 89 divisions. Heights stay in fleet units, independently of the plan.
  const zAt = (u) => (u - 230) / 89;
  const at = (s, u, b, y) => v((s * b) / 89, y, zAt(u));
  function frame(s, rows, materials, ribs) {
    return loft(
      rows.map(([u, b, y, w, h, l]) => [zAt(u), (s * b) / 89, y, w / 89, h, l]),
      materials,
      ribs,
    );
  }
  // The central keel narrows between the cockpit and the shoulder sockets.
  const main = frame(
    1,
    [
      [154, 0, 0, 15, 0.15],
      [184, 0, 0.012, 25, 0.205],
      [215, 0, 0.03, 31, 0.241],
      [239, 0, 0.024, 23, 0.219],
      [267, 0, 0.008, 21, 0.197],
      [286, 0, 0.01, 18, 0.159],
      [308, 0, 0, 15, 0.138],
      [326, 0, 0.005, 17, 0.159],
      [355, 0, 0.006, 24, 0.197],
      [376, 0, 0, 27, 0.214],
      [403, 0, -0.014, 22, 0.183],
      [440, 0, -0.053, 12, 0.108],
      [469, 0, -0.107, 0, 0],
    ],
    [navy, navy, steel, navy],
    [[4, 0.009, cyan]],
  );
  canopy();
  thruster(at(1, 153, 0, 0), 0.171, 1.47);
  // Cut stones down the spine, each nested in a dark recess.
  function gem(u, b, h, halfLength, halfWidth, rise) {
    const corners = [
      at(1, u + halfLength, b, h),
      at(1, u, b + halfWidth, h),
      at(1, u - halfLength, b, h - 0.031),
      at(1, u, b - halfWidth, h),
    ];
    const peak = at(1, u + halfLength * 0.19, b, h + rise);
    for (let j = 0; j < 4; j++) {
      const next = (j + 1) % 4;
      tri(corners[j], corners[next], peak, [ice, blue, ice, ice][j]);
      tri(corners[next], corners[j], at(1, u, b, h - 0.097), navy);
    }
    glimmer(peak, 0.21, 0, 0.83);
  }
  gem(353, 0, 0.236, 22, 7, 0.076);
  gem(296, 0, 0.18, 17, 10, 0.09);
  gem(215, 0, 0.287, 22, 11, 0.121);
  for (const s of [-1, 1]) {
    const outer = s > 0 ? 2 : 6,
      lower = s > 0 ? 3 : 5,
      upper = s > 0 ? 1 : 7;
    const p = (...a) => at(s, ...a);
    const cheek = frame(
      s,
      [
        [270, 15, 0.096, 0, 0],
        [295, 14, 0.08, 6, 0.089],
        [313, 13, 0.065, 4, 0.072],
        [332, 16, 0.069, 6, 0.1],
        [359, 23, 0.058, 8, 0.142],
        [379, 23, 0.049, 8, 0.142],
        [403, 21, 0.036, 5, 0.107],
        [439, 13, -0.021, 5, 0.076],
        [469, 0, -0.107, 0, 0],
      ],
      [ice, ice, blue, navy],
      [
        [outer, 0.005, ice],
        [upper, 0.004, ice],
      ],
    );
    // A short web curves up under the wing. The aft edge cuts away to
    // leave the narrow section of the keel visible all the way around.
    frame(
      s,
      [
        [357, 34, 0.016, 0, 0],
        [361, 35, 0.013, 9, 0.104],
        [368, 36, 0.025, 13, 0.141],
        [378, 36, 0.016, 10, 0.094],
        [386, 37, -0.003, 1, 0.012],
      ],
      [blue, ice, navy, steel],
      [[upper, 0.006, gold]],
    );
    // A recessed nozzle and a swept ice fairing at the back of each wing root.
    frame(
      s,
      [
        [354, 42, 0.033, 8, 0.094],
        [361, 42, 0.034, 10, 0.124],
        [372, 43, 0.031, 9, 0.121],
        [389, 44, 0.04, 0, 0],
      ],
      [ice, blue, navy, steel],
      [[upper, 0.004, ice]],
    );
    thruster(p(347, 42, 0.033), 0.101, 0.36);
    const fin = frame(
      s,
      [
        [324, 86, 0.14, 0, 0],
        [337, 73, 0.118, 6, 0.07],
        [349, 62, 0.092, 10, 0.093],
        [362, 53, 0.071, 12, 0.124],
        [378, 47, 0.054, 10, 0.108],
        [395, 43, 0.045, 6, 0.082],
        [416, 40, 0.041, 0, 0],
      ],
      [blue, ice, blue, navy],
      [
        [outer, 0.007, ice],
        [upper, 0.004, ice],
        [lower, 0.006, gold],
      ],
    );
    shard(p(380, 44, 0.09), p(336, 64, 0.077), 0.061, 0.052, blue);
    shard(p(375, 18, 0.152), p(348, 6, 0.228), 0.065, 0.047, ice);
    glimmer(p(369, 33, 0.147), 0.17, 1, 0.83);
    glimmer(p(439, 14, 0.053), 0.178, 0, 0.64);
    // Overlapping collar plates flow from the glass into the narrow throat.
    frame(
      s,
      [
        [311, 6, 0.135, 0, 0],
        [324, 9, 0.139, 5, 0.047],
        [345, 14, 0.142, 6, 0.069],
        [363, 18, 0.151, 4, 0.068],
        [377, 21, 0.168, 0, 0],
      ],
      [blue, navy, blue, steel],
      [[upper, 0.004, ice]],
    );
    shard(p(318, 2, 0.131), p(348, 5, 0.263), 0.044, 0.052, steel);
    // Flared armor and swept-back spurs wrap one central exhaust.
    frame(
      s,
      [
        [144, 20, 0.02, 0, 0],
        [167, 21, 0.03, 5, 0.112],
        [188, 28, 0.04, 8, 0.142],
        [212, 36, 0.077, 12, 0.172],
        [227, 31, 0.122, 11, 0.139],
        [249, 21, 0.153, 4, 0.08],
        [264, 18, 0.163, 0, 0],
      ],
      [blue, navy, blue, steel],
      [
        [upper, 0.007, ice],
        [lower, 0.006, gold],
      ],
    );
    frame(
      s,
      [
        [184, 71, 0.058, 0, 0],
        [201, 60, 0.115, 6, 0.096],
        [219, 53, 0.156, 8, 0.11],
        [245, 54, 0.24, 0, 0],
      ],
      [ice, blue, navy, blue],
      [[outer, 0.004, ice]],
    );
    frame(
      s,
      [
        [171, 30, -0.035, 0, 0],
        [196, 40, 0.073, 6, 0.085],
        [216, 48, 0.173, 10, 0.142],
        [237, 54, 0.26, 6, 0.097],
        [250, 57, 0.316, 0, 0],
      ],
      [ice, blue, navy, steel],
      [[upper, 0.005, ice]],
    );
    // The lower return of the spiral joins the spine in a shallow saddle.
    frame(
      s,
      [
        [214, 12, 0.209, 0, 0],
        [222, 27, 0.242, 14, 0.09],
        [230, 34, 0.264, 21, 0.078],
        [241, 28, 0.235, 13, 0.066],
        [259, 17, 0.154, 6, 0.104],
        [277, 16, 0.133, 4, 0.093],
        [293, 12, 0.127, 0, 0],
      ],
      [blue, ice, navy, blue],
      [[upper, 0.005, ice]],
    );
    shard(p(240, 9, 0.211), p(208, 18, 0.332), 0.059, 0.063, blue);
    shard(p(296, 13, 0.197), p(266, 16, 0.302), 0.071, 0.062, ice);
    // Recessed spine with a split icy shield over the nozzle.
    frame(
      s,
      [
        [142, 19, 0.014, 0, 0],
        [162, 16, 0.054, 5, 0.096],
        [184, 19, 0.076, 8, 0.121],
        [198, 24, 0.106, 8, 0.121],
        [213, 29, 0.162, 0, 0],
      ],
      [blue, steel, navy, blue],
      [[upper, 0.005, ice]],
    );
    frame(
      s,
      [
        [222, 4, 0.216, 0, 0],
        [241, 8, 0.194, 5, 0.076],
        [263, 10, 0.172, 6, 0.091],
        [281, 5, 0.162, 5, 0.078],
        [298, 9, 0.217, 0, 0],
      ],
      [steel, blue, navy, steel],
      [[upper, 0.004, ice]],
    );
    shard(p(251, 5, 0.218), p(278, 3, 0.314), 0.046, 0.056, blue);
    shard(p(187, 12, 0.169), p(216, 5, 0.278), 0.065, 0.068, steel);
    pipe([p(155, 13, 0.124), p(174, 14, 0.172), p(195, 20, 0.211)], 0.007, cyan);
    fringe(s, fin[1][lower], fin[2][lower], [0.12, 0.31, 0.19, 0.081, 0, 0.14, 0.09], 1);
    fringe(s, fin[3][lower], fin[4][lower], [0.16, 0.11, 0.073, 0.23, 0.13]);
    fringe(s, cheek[6][lower], cheek[7][lower], [0.171, 0.09, 0, 0, 0.15, 0.27, 0.108, 0.066], 5);
    fringe(s, cheek[7][lower], cheek[8][lower], [0.095, 0.153, 0.078, 0, 0.063, 0, 0]);
    fringe(s, main[3][lower], main[4][lower], [0.13, 0.18, 0.27, 0.12, 0, 0.134, 0.088, 0.127]);
    spiral(s);
  }
  function spiral(s) {
    // Inner gold rail, measured in plan from tail to bow, half-beam,
    // elevation and thickness. The high part is over the engines.
    const rail = [
      [107, 14, 0.19, 0.092],
      [110, 29, 0.239, 0.135],
      [123, 57, 0.449, 0.145],
      [146, 79, 0.739, 0.162],
      [179, 96, 0.954, 0.177],
      [215, 103, 1.018, 0.166],
      [248, 102, 0.953, 0.133],
      [276, 91, 0.769, 0.102],
      [294, 72, 0.569, 0.085],
      [300, 51, 0.421, 0.07],
      [291, 34, 0.328, 0.06],
      [271, 28, 0.295, 0.053],
      [254, 33, 0.304, 0.052],
      [247, 45, 0.332, 0.048],
      [251, 55, 0.359, 0.041],
      [261, 57, 0.377, 0.034],
      [266, 51, 0.388, 0.028],
      [264, 45, 0.391, 0.022],
      [258, 44, 0.393, 0.018],
      [256, 48, 0.394, 0.013],
      [259, 50, 0.395, 0.007],
    ];
    function sample(t) {
      const i = Math.min(Math.floor(t), rail.length - 2),
        f = t - i;
      const [u, b, h, w] = rail[i].map((a, j) => {
        const l = rail[Math.max(0, i - 1)][j],
          r = rail[i + 1][j],
          q = rail[Math.min(i + 2, rail.length - 1)][j];
        return a + 0.5 * f * (r - l + f * (2 * l - 5 * a + 4 * r - q + f * (3 * (a - r) + q - l)));
      });
      return { p: at(s, u, b, h), w };
    }
    const core = [],
      rim = [],
      arc = [];
    const steps = 10;
    for (let i = 0; i <= (rail.length - 1) * steps; i++) {
      const t = i / steps,
        { p, w } = sample(t);
      const tangent = sample(Math.min(rail.length - 1, t + 0.01))
        .p.subtract(sample(Math.max(0, t - 0.01)).p)
        .normalize();
      const out = V.Cross(V.Up(), tangent).normalize().scale(s);
      const up = V.Cross(tangent, out).normalize().scale(s);
      const point = (d, h) => p.add(out.scale(w * d)).add(up.scale(w * h));
      const ring = [
        point(0, 0),
        point(0.1, 0.45),
        point(0.58, 0.81),
        point(1.43, 0.44),
        point(1.68, -0.02),
        point(0.73, -0.68),
        point(0.14, -0.5),
      ];
      if (!i) {
        // Taper the ice and gold rail toward the plume, leaving a clear center.
        const tip = at(s, 105.3, 4.3, 0.212);
        ring.forEach((p, j) => tri(p, ring[(j + 1) % ring.length], tip, j < 4 ? ice : blue));
        core.push(tip);
      } else {
        const prev = arc.at(-1);
        for (let j = 0; j < ring.length; j++) {
          const k = (j + 1) % ring.length;
          quad(prev[j], prev[k], ring[k], ring[j], [navy, navy, blue, ice, blue, navy, navy][j]);
        }
      }
      arc.push(ring);
      core.push(ring[1]);
      rim.push(ring[4]);
      if (i % 2 === 0) glimmer(ring[1], Math.max(0.105, w * 2.1), 1, 0.46);
    }
    pipe(core, 0.011, gold, 6, 0.003);
    glimmer(arc[0][1], 0.31, 1, 0.48);
    glimmer(arc[18][1], 0.23, 1, 0.58);
    pipe(
      arc.slice(0, 119).map((row) => row[0]),
      0.004,
      brass,
    );
    for (let i = 2; i < 92; i += 3) pipe([arc[i][0], arc[i][1]], 0.004, gold);
    pipe(rim, 0.004, ice);
    // A fan of overlapping, ridged crystal vanes. Their tips sweep back
    // along the curve, leaving the central aperture clear of solid panels.
    function vane(start, end, u, b, h) {
      const tip = at(s, u, b, h),
        a = arc[start],
        c = arc[end];
      const middle = arc[Math.round((start + end) * 0.5)];
      const shoulder = mix(middle[4], tip, 0.44);
      const ridge = offset(shoulder, 0, 0.137, 0);
      const root = middle[2];
      const edges = [tip, a[1], root, c[2], c[4], middle[4]];
      for (let i = 0; i < edges.length; i++) {
        const p = edges[i],
          q = edges[(i + 1) % edges.length];
        tri(p, q, ridge, [blue, ice, blue, ice, ice, ice][i]);
        tri(q, p, middle[5], i % 2 ? blue : navy);
      }
      pipe([tip, ridge, c[2]], 0.005, ice);
      glimmer(tip, 0.19, 0, 0.61);
    }
    // Two short teeth inside the fork, clear of the center plume.
    frame(
      s,
      [
        [70, 20, 0.149, 0, 0],
        [83, 29, 0.181, 9, 0.071],
        [96, 31, 0.176, 19, 0.077],
        [104, 40, 0.203, 19, 0.067],
        [123, 61, 0.383, 6, 0.06],
        [134, 67, 0.562, 0, 0],
      ],
      [ice, blue, navy, blue],
      [[s > 0 ? 7 : 1, 0.006, ice]],
    );
    vane(13, 31, 24, 12, -0.055);
    vane(18, 34, 48, 32, 0.133);
    vane(24, 44, 64, 87, 0.485);
    vane(31, 51, 101, 105, 0.807);
    vane(39, 57, 151, 123, 1.054);
    vane(51, 69, 198, 132, 1.125);
    vane(59, 76, 223, 128, 1.024);
    vane(69, 85, 267, 125, 0.851);
    vane(76, 92, 281, 111, 0.679);
    vane(85, 100, 305, 93, 0.559);
    vane(90, 104, 312, 65, 0.449);
    // The curled arms share a solid root with the central saddle.
    shard(at(s, 226, 28, 0.23), arc[128][4], 0.115, 0.076, blue);
    shard(at(s, 235, 23, 0.201), arc[116][4], 0.112, 0.099, navy);
    // A broad dark cradle supports the fine inner filament.
    for (let i = 110; i < 147; i++) {
      const pad = (j) => offset(arc[j][4], 0, -0.064, -0.185 * sin(((j - 110) * PI) / 37));
      quad(arc[i][4], arc[i + 1][4], pad(i + 1), pad(i), navy);
      quad(pad(i), pad(i + 1), arc[i + 1][5], arc[i][5], blue);
    }
    const under = (i) => arc[i][5];
    fringe(s, under(3), under(10), [0.066, 0.125, 0.31, 0.109, 0, 0.169, 0.22, 0.103], 2);
    fringe(
      s,
      at(s, 58, 31, 0.064),
      at(s, 82, 46, 0.228),
      [0.14, 0.284, 0.51, 0.26, 0.14, 0.093, 0.153],
      2,
    );
    fringe(s, under(18), under(24), [0.113, 0.205, 0.076, 0, 0.12, 0.235, 0.098]);
    fringe(s, under(63), under(73), [0.146, 0.125, 0.219, 0.344, 0.131, 0, 0.087, 0.149, 0.08]);
    glimmer(core.at(-1), 0.278, 0);
    glimmer(core.at(-1), 0.208, 1, 0.86);
  }
  return finish();
}

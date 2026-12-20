import { Vector3 as V } from '@babylonjs/core/Maths/math.vector.js';
import { iceMaterials } from '../frost/hull.js';
const { ice, blue, steel, navy } = iceMaterials;
const { sin, cos, PI } = Math;
const v = (x, y, z) => new V(x, y, z);
const rim = -2,
  snow = -1;

export function bridge({ tri, quad, pipe, plate, box, glimmer, rect }) {
  // Raised terraces grow narrower toward the bridge and step down toward the bow.
  plate(
    [
      [-1.32, -4.38],
      [1.32, -4.38],
      [1.54, -3.81],
      [1.008, -1.496],
      [0.616, -1.302],
      [-0.616, -1.302],
      [-1.008, -1.496],
      [-1.54, -3.81],
    ],
    0.662,
    0.36,
    blue,
    steel,
    2,
    0.54,
    0.022,
  );
  plate(
    [
      [-1.06, -4.228],
      [1.06, -4.228],
      [1.228, -3.52],
      [0.91, -1.814],
      [-0.91, -1.814],
      [-1.228, -3.52],
    ],
    0.797,
    0.159,
    navy,
    steel,
    2,
    0.47,
    0.018,
  );
  box(0, -3.135, 0.833, 0.972, 0.904, 0.161, blue, steel, 2, 0.52, 0.023);
  box(0, -1.657, 0.864, 0.39, 0.514, 0.168, navy, steel, 2, 0.45, 0.021);
  for (const s of [-1, 1]) {
    box(s * 0.599, -1.416, 0.226, 0.203, 0.56, 0.094, blue, steel, 1, 0.52, 0.016);
    for (let i = 0; i < 3; i++) {
      const z = -3.8 + i * 0.75;
      const x = 1.35 - 0.154 * i;
      box(s * x, z, 0.241, 0.311, 0.768 - 0.026 * i, 0.163, blue, steel, 2, 0.55, 0.018);
      box(s * x, z, 0.131, 0.163, 0.822 - 0.026 * i, 0.06, navy, steel);
      if (i !== 1) mast(s * x, z, 0.821 - 0.026 * i, 0.162, 0.014);
    }
    box(s * 0.917, -3.006, 0.146, 0.548, 0.86, 0.119, blue, steel, 1, 0.27, 0.019);
    box(s * 0.64, -3.395, 0.174, 0.365, 0.962, 0.102, navy, steel, 1);
    for (let j = 0; j < 5; j++)
      box(s * 0.619, -3.62 + 0.109 * j, 0.132, 0.029, 0.987, 0.035, blue, steel);
    box(s * 0.518, -1.979, 0.221, 0.12, 0.849, 0.079, ice, steel, 1);
  }
  // Battered walls under a cantilevered bridge. The snowflake is a luminous
  // inlay on the forward face of the tower, above the golden spiral.
  const foot = rect(0, -2.823, 0.49, 0.447, 0.116).map(([x, z]) => v(x, 0.881, z));
  const roof = rect(0, -2.977, 0.385, 0.372, 0.087).map(([x, z]) => v(x, 1.343, z));
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8;
    quad(foot[i], foot[j], roof[j], roof[i], i % 2 ? blue : navy);
    pipe([foot[i], roof[i]], 0.012, blue);
  }
  {
    const flake = (u, w) => {
      const y = 1.094 + w,
        t = (y - 0.881) / 0.462;
      return v(u, y, -2.369 - 0.229 * t);
    };
    for (let i = 0; i < 6; i++) {
      const a = (i * PI) / 3;
      const point = (r, d = 0) => flake(sin(a) * r + cos(a) * d, cos(a) * r - sin(a) * d);
      pipe([point(0), point(0.168)], 0.01, snow, 5);
      for (const t of [-1, 1])
        for (const r of [0.066, 0.109])
          pipe([point(r), point(r + 0.039, 0.04 * t)], 0.008, snow, 5);
      glimmer(point(0.118), 0.26, 0, 0.54);
    }
    glimmer(flake(0, 0), 0.67, 2, 1.17);
  }
  box(0, -2.955, 0.883, 0.429, 1.348, 0.111, navy, steel, 1, 0.51, 0.016);
  box(0, -2.973, 1.134, 0.491, 1.464, 0.124, blue, steel, 2, 0.688, 0.019);
  box(0, -2.97, 0.432, 0.31, 1.522, 0.068, navy, steel, 1);
  box(0, -3.018, 0.293, 0.198, 1.585, 0.073, blue, steel, 1);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const z = -3.126 + 0.153 * i;
      const a = v(s * 0.483, 0.956, z),
        b = v(s * 0.415, 1.248, z - 0.103);
      pipe([a, b], 0.026, steel, 5);
      pipe([a, b], 0.012, blue, 5);
    }
    box(s * 0.759, -2.99, 0.191, 0.191, 1.508, 0.06, navy, steel);
    dome(v(s * 0.759, 1.647, -2.99), 0.187);
    for (const z of [-3.33, -2.658]) mast(s * 0.497, z, 1.465, 0.152, 0.009);
    mast(s * 0.228, -3.03, 1.57, 0.209, 0.018);
    mast(s * 0.105, -2.855, 1.56, 0.157, 0.011);
  }
  mast(0, -3.078, 1.582, 0.347, 0.025);

  function mast(x, z, y, h, r) {
    const p = (t) => v(x, y + t * h, z);
    pipe([p(0), p(0.21)], r * 1.12, steel, 7, r * 1.94);
    pipe([p(0.18), p(1)], r * 0.27, rim, 6, r * 0.7);
    for (const t of [0.27, 0.6, 0.813]) pipe([p(t), p(t + 0.041)], r, blue, 6);
    glimmer(p(1), 0.143, 0, 0.825);
  }
  // Two geodesic radomes with reflective triangular panes and illuminated joints.
  function dome(center, r) {
    const pole = v(0, r, 0);
    const lat = (i, s) =>
      v(
        r * 0.894427 * cos(((i + (s < 0 ? 0.5 : 0)) * 2 * PI) / 5),
        s * r * 0.447214,
        r * 0.894427 * sin(((i + (s < 0 ? 0.5 : 0)) * 2 * PI) / 5),
      );
    const faces = [];
    for (let i = 0; i < 5; i++) {
      const a = lat(i, 1),
        b = lat(i + 1, 1),
        c = lat(i, -1),
        d = lat(i + 1, -1);
      faces.push([a, b, pole], [a, b, c], [c, d, b], [c, d, pole.negate()]);
    }
    function facet(a, b, c) {
      const mid = (x, y) => x.add(y).normalize().scale(r);
      const ab = mid(a, b),
        bc = mid(b, c),
        ac = mid(a, c);
      for (const row of [
        [a, ab, ac],
        [b, bc, ab],
        [c, ac, bc],
        [ab, ac, bc],
      ]) {
        const [p, q, u] = row.map((pt) => pt.add(center));
        tri(p, q, u, -4);
        pipe([p, q, u, p], 0.0025, rim, 3);
      }
      glimmer(center.add(ab), 0.102, 0, 0.48);
    }
    faces.forEach((row) => facet(...row));
    glimmer(center.add(pole), 0.29, 0, 1.3);
  }
}

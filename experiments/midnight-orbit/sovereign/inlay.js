import { Vector3 as V } from '@babylonjs/core/Maths/math.vector.js';
import { iceMaterials } from '../frost/hull.js';

export const sapphire = -5;
const electrum = -6;
const { ice, blue, navy, gold } = iceMaterials;

export function inlay({ pipe, loft, glimmer, shard }, deck, bow) {
  // Lay out the filigree in deck coordinates, measured aft from the bow.
  const point = (x, d, lift = 0.014) => new V(-x, deck(bow - d) + lift, bow - d);
  const width = (d) => 0.144 * (d - 0.49);
  for (const s of [-1, 1]) {
    const rail = (d) => point(s * width(d), d);
    pipe([rail(0.49), rail(6.39)], 0.015, electrum);
    for (const d of [1.25, 1.86, 2.54, 3.21, 3.73, 4.34, 5.16, 5.87, 6.39]) {
      const p = rail(d);
      pipe([p, p.add(new V(0, 0.022, 0))], 0.001, gold, 6, 0.032);
      glimmer(p, 0.28, 1, 0.73);
    }

    // Faceted cross-braces where the two rails narrow towards the tip.
    shard(point(s * 0.143, 1.49), point(-s * 0.234, 2.22), 0.026, 0.016, blue);
    shard(point(s * 0.971, 6.42), point(s * 0.636, 4.47), 0.082, 0.071, blue);
    shard(rail(6.42), point(s * 0.242, 6.81, 0.264), 0.088, 0.049, ice);

    // An ice prow projecting from the bridge cradles the lower join.
    loft(
      [
        [6.97, 0.26, 0.26, 0.185, 0.125],
        [6.38, 0.145, 0.182, 0.145, 0.103],
        [5.45, 0.057, 0.091, 0.065, 0.074],
        [4.83, 0.002, 0.025, 0.003, 0.005],
      ].map(([d, x, y, w, h]) => [bow - d, s * x, deck(bow - d) + y, w, h, y + 0.01]),
      [ice, blue, navy, navy],
      [[0, 0.008, -2]],
    );
  }
  shard(point(0, 0.1), point(0, 1.36), 0.041, 0.024, ice);
  glimmer(point(0, 0.49), 0.28, 1, 0.83);

  // Two nested curls share the same point at the bridge and wind into one eye.
  // The outer turns join the rails on opposite sides.
  const curls = [
    [
      [0, 5.28],
      [-0.286, 4.997],
      [-0.496, 4.39],
      [-0.493, 3.976],
      [-width(3.73), 3.73],
      [-0.383, 3.82],
      [-0.255, 3.935],
      [-0.061, 3.979],
      [0.146, 3.814],
      [0.263, 3.467],
      [0.235, 3.053],
      [0.12, 2.812],
      [-0.018, 2.803],
      [-0.077, 2.951],
      [-0.049, 3.049],
      [0.023, 3.025],
      [0, 2.982],
    ],
    [
      [0, 5.28],
      [0.318, 4.97],
      [0.502, 4.321],
      [0.447, 3.69],
      [width(2.86), 2.86],
      [0.224, 2.489],
      [0.09, 2.377],
      [-0.092, 2.438],
      [-0.231, 2.733],
      [-0.222, 3.122],
      [-0.102, 3.315],
      [0.043, 3.307],
      [0.115, 3.142],
      [0.071, 2.968],
      [0, 2.982],
    ],
  ];
  const radius = 0.0115;
  for (const curl of curls) {
    const knots = curl.map(([x, d]) => point(x, d, radius * 0.9));
    const path = [knots[0]];
    let last = knots[0];
    for (let i = 1; i < knots.length; i++) {
      const a = knots[i - 1],
        b = knots[i];
      const steps = Math.max(5, Math.ceil(V.Distance(a, b) / 0.043));
      for (let j = 1; j <= steps; j++) {
        const p = V.CatmullRom(knots[i - 2] ?? a, a, b, knots[i + 1] ?? b, j / steps);
        path.push(p);
        if (V.Distance(p, last) > 0.105) {
          glimmer(p, 0.31, 1, 0.6, i / knots.length);
          last = p;
        }
      }
    }
    pipe(path, radius, electrum);
  }
  glimmer(point(0, 2.982, radius * 2), 0.34, 1, 1.15);
}

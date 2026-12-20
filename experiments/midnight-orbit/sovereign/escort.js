import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { iceBuilder, iceMaterials } from '../frost/hull.js';

import { beam } from './hull.js';
const { ice, blue, navy, glass, cyan } = iceMaterials;

export function escortHull() {
  const { loft, tri, pipe, finish } = iceBuilder();
  const v = (x, y, z) => new Vector3(x, y, z);
  loft(
    [
      [-0.136, 0, 0, 0.041, 0.029],
      [-0.043, 0, 0, 0.06, 0.036],
      [0.058, 0, 0, 0.034, 0.026],
      [0.191, 0, 0, 0, 0],
    ],
    [ice, blue, navy, blue],
  );
  loft(
    [
      [-0.077, 0, 0.026, 0, 0],
      [-0.022, 0, 0.034, 0.033, 0.023],
      [0.087, 0, 0.021, 0, 0],
    ],
    [glass, navy, navy, blue],
  );
  for (const s of [-1, 1]) {
    const point = v(s * 0.137, 0.022, -0.118),
      rim = v(s * 0.046, 0.012, 0.047),
      hinge = v(s * 0.037, -0.005, -0.126);
    tri(rim, point, hinge, blue);
    tri(rim, hinge, v(s * 0.021, 0, 0.103), ice);
    pipe([v(s * 0.021, 0, 0.103), point], 0.006, ice, 4);
    pipe([v(s * 0.042, 0, -0.083), v(s * 0.043, 0, -0.138)], 0.014, navy, 6);
    pipe([v(s * 0.043, 0, -0.138), v(s * 0.043, 0, -0.152)], 0.014, cyan, 6);
  }
  return finish().data;
}

const smooth = (t) => {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
};

// Launch bowmost pair first. Clear each ice overhang before turning forward.
// The same time coordinate lets Recall reverse an incomplete launch in place.
export function escortPose(side, index, progress) {
  const t = smooth((progress - index * 0.101) / 0.798);
  const z = -1.536 - index * 0.36;
  const dock = 0.88 * beam(z);
  const forward = smooth((t - 0.27) / 0.73);
  const steer = smooth((t - 0.226) / 0.395);
  const drift = smooth(t / 0.38);
  const x = dock + (2.366 - dock) * drift + (0.387 * index - 0.916) * forward;
  // The two formations clear opposite sides of the deck in the hero view.
  const y = -0.063 + side * (0.414 - 0.043 * index) * smooth((t - 0.27) / 0.525);
  return {
    x: side * x,
    y,
    z: z + (3.414 - index * 0.82 - z) * forward,
    yaw: side * (Math.PI * 0.5 - 1.761 * steer + 0.19 * smooth((t - 0.72) / 0.28)),
    bank: side * 0.47 * Math.sin(steer * Math.PI),
    burn: Math.min(1, drift * 0.53 + 1.45 * Math.sin(t * Math.PI)),
  };
}

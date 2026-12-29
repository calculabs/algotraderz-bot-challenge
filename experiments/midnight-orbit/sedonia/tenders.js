import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { iceBuilder, iceMaterials } from '../frost/hull.js';

const { steel, navy, blue, ice, brass, glass, cyan, gold } = iceMaterials;
export const bays = [3.6, 3, 2.4];

export function tender() {
  const { quad, glimmer, finish } = iceBuilder();
  // Flared skirt, segmented windows and a stepped, illuminated belly.
  const profile = [
    [0, 0.074, glass],
    [0.056, 0.057, brass],
    [0.072, 0.05, navy],
    [0.113, 0.045, ice],
    [0.193, 0.009, blue],
    [0.204, 0, steel],
    [0.164, -0.009, cyan],
    [0.161, -0.021, navy],
    [0.108, -0.031, brass],
    [0.082, -0.046, steel],
    [0.061, -0.059, gold],
    [0, -0.062, gold],
  ];
  function rim(i) {
    const a = (Math.PI * i) / 10;
    return profile.map(([r, y]) => new Vector3(r * Math.cos(a), y, r * Math.sin(a) * 1.11));
  }
  for (let i = 0; i < 20; i++) {
    const p = rim(i),
      q = rim(i + 1);
    for (let j = 0; j < p.length - 1; j++) {
      let mat = profile[j][2];
      if (j === 3 && i % 5 === 0) mat = navy;
      if (j === 6 && i % 2) mat = steel;
      quad(p[j], q[j], q[j + 1], p[j + 1], mat);
    }
    if (i % 5 === 0) glimmer(p[5], 0.16, 0, 0.72);
  }
  glimmer(new Vector3(0, -0.079, 0), 0.41, 1, 1.48);
  return finish();
}

function smooth(t) {
  const a = Math.max(0, Math.min(1, t));
  return a * a * (3 - 2 * a);
}
// Leave the keel vertically, then fan out below the longest icicles.
// Reversing progress halfway through launch returns each craft to its own door.
export function launchPose(index, progress, time) {
  const t = smooth((progress - 0.115 * index) / 0.77);
  const fan = smooth((t - 0.42) / 0.58);
  const x = [-0.44, 0.51, 1.12][index];
  return {
    x: x * fan,
    y:
      -0.476 -
      0.82 * smooth(t / 0.61) +
      fan * (0.055 * Math.sin(time * 1.57 + index * 2) - [0.04, 0.32, 0][index]),
    z: bays[index] + fan * (1.79 - index * 0.41),
    roll: -0.37 * x * Math.sin(fan * Math.PI) + 0.076 * fan * Math.sin(time + index),
    visible: t > 0.005,
  };
}

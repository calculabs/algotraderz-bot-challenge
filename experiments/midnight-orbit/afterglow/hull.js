import { Vector3 as V } from '@babylonjs/core/Maths/math.vector.js';
import { surface, curve } from '../surface.js';

const { PI, sin, cos } = Math;
const tau = 2 * PI;

// The leading edge turns into a swept tip. The vapour follows the same curve.
export function sweep(t) {
  return curve(
    [
      [0.105, -0.08, 1.96],
      [0.38, -0.045, 1.28],
      [0.91, -0.054, 0.75],
      [1.58, 0.005, 0.18],
      [2.08, 0.18, -0.59],
      [2.37, 0.47, -1.58],
    ],
    t,
  );
}

export function afterglowHull() {
  const { grid, tube, finish } = surface();
  const spray = [];
  const lights = [],
    boosters = [];
  const flare = (p, radius, energy, kind = 0, age = 0) =>
    lights.push({ p, radius, energy, kind, age });
  const dusk = 0,
    gold = 1,
    fire = 2,
    glass = 3,
    foil = 4;
  function shell(mat, knots) {
    const section = (t, a) => {
      const [z, y, w, h] = curve(knots, t);
      return new V(w * cos(a), y + h * sin(a), z);
    };
    grid(mat, 64, 40, (t, f) => section(t, tau * f), true);
    return section;
  }
  const keel = shell(dusk, [
    [2.42, -0.096, 0, 0],
    [2.01, -0.065, 0.156, 0.081],
    [1.4, -0.028, 0.3, 0.157],
    [0.8, -0.02, 0.426, 0.231],
    [0.06, -0.024, 0.55, 0.256],
    [-0.55, -0.04, 0.535, 0.21],
    [-0.79, -0.072, 0.312, 0.124],
    [-0.88, -0.09, 0, 0],
  ]);
  const canopy = shell(glass, [
    [1.976, -0.019, 0, 0],
    [1.47, 0.079, 0.168, 0.1],
    [0.92, 0.17, 0.287, 0.172],
    [0.496, 0.196, 0.295, 0.189],
    [0.144, 0.17, 0.227, 0.149],
    [-0.228, 0.143, 0, 0],
  ]);

  // The wake fades beyond the hull, so it never changes camera framing.
  function wake(origin, axis, length, radius, energy) {
    for (let j = 0; j < 100; j++) {
      const t = j / 100;
      const point = origin.add(axis.scale(length * t));
      point.x *= 1 - 0.28 * t * t;
      point.y += 0.16 * t * t;
      flare(point, radius * (1 + 1.44 * t), energy, 2, t);
    }
  }
  for (const s of [-1, 1]) {
    const a = s === 1 ? 0 : PI;
    const taper = (t) => sin(PI * t) ** 0.66;
    tube(
      gold,
      80,
      (t) => 0.009 * taper(t),
      (t) => canopy(t, a + s * 0.29),
    );
    tube(
      fire,
      80,
      (t) => 0.012 * taper(t),
      (t) => keel(t, a - s * 0.27),
    );

    // Two recessed streams meet along the spine, then follow the divergent jets.
    for (const under of [-1, 1]) {
      const vane = (t, f) => {
        const [x, y, z, w, h] = curve(
          [
            [0.32, 0.119, 0.712, 0, 0],
            [0.307, 0.16, 0.248, 0.103, 0.063],
            [0.227, 0.17, -0.164, 0.158, 0.093],
            [0.292, 0.116, -0.528, 0.166, 0.081],
            [0.452, 0.067, -0.816, 0.113, 0.053],
            [0.535, 0.013, -1.047, 0, 0],
          ],
          t,
        );
        return new V(s * (x + w * cos(f)), under * (y + h * sin(f)) - (under < 0 ? 0.054 : 0), z);
      };
      grid(foil, 48, 24, (t, f) => vane(t, tau * f), true);
      tube(
        gold,
        60,
        (t) => 0.009 * taper(t),
        (t) => vane(t, 2.08),
      );
      tube(
        fire,
        60,
        (t) => 0.006 * taper(t),
        (t) => vane(t, 1.13),
      );
    }
    // A thin, solid lenticular spar under each bank, with the light set into its edge.
    const foilAt = (t, f) => {
      const [x, y, z] = sweep(t);
      const r = taper(t),
        chord = r * (0.42 + 0.39 * (1 - t));
      const u = 0.5 - 0.5 * cos(f);
      return new V(s * (x - 0.32 * chord * u), y + r * (0.092 * sin(f) - 0.048 * u), z - chord * u);
    };
    grid(foil, 96, 32, (t, f) => foilAt(t, tau * f), true);
    tube(
      fire,
      96,
      (t) => 0.014 * taper(t),
      (t) => foilAt(t, 0.285),
    );
    tube(
      gold,
      96,
      (t) => 0.009 * taper(t),
      (t) => foilAt(t, -0.68),
    );
    for (let i = 0; i < 84; i++) {
      const t = i / 84;
      flare(foilAt(t, 0.08), 0.29, 0.135 * (1 - 0.69 * t), 3);
      flare(foilAt(t, 0.15), 0.61, 0.061 * (1 - t), 3);
    }
    flare(foilAt(0.995, 0), 0.32, 0.72);
    for (let i = 0; i < 16; i++) spray.push(foilAt(0.69 + 0.305 * ((i * 0.618) % 1), 0.44));

    // Curved shoulders wrap the exhaust apertures and join the keel at the nose.
    const shoulder = (t, f) => {
      const [x, y, z, w, h] = curve(
        [
          [0.07, -0.049, 2.08, 0, 0],
          [0.27, 0.035, 1.28, 0.085, 0.065],
          [0.511, 0.083, 0.58, 0.194, 0.133],
          [0.647, 0.067, -0.073, 0.257, 0.207],
          [0.674, 0.037, -0.54, 0.233, 0.183],
          [0.69, 0.017, -0.98, 0.171, 0.129],
        ],
        t,
      );
      return new V(s * (x + w * cos(f)), y + h * sin(f), z);
    };
    grid(dusk, 72, 36, (t, f) => shoulder(t, tau * f), true);
    for (const offset of [0.4, 2.4]) {
      tube(
        gold,
        72,
        (t) => 0.009 * taper(t),
        (t) => shoulder(t, offset + 0.34 * t),
      );
    }
    for (let j = 0; j < 3; j++) {
      tube(
        fire,
        20,
        (t) => 0.009 * taper(t),
        (t) => shoulder(0.795 + 0.028 * j + 0.048 * t, 1.145 + 0.84 * t),
      );
    }
    const mouth = (r, f, d) =>
      new V(s * (0.69 + 0.171 * r * cos(f)), 0.017 + 0.129 * r * sin(f), -0.98 - d);
    // Negative material IDs keep nozzle glass and trim on the exhaust palette.
    grid(-foil, 12, 40, (t, f) => mouth(1 - 0.24 * t, f * tau, 0.05 * sin(t * PI)), true);
    grid(-glass, 6, 40, (t, f) => mouth(0.79 * t, f * tau, -0.065 * (1 - t * t)), true);
    tube(-fire, 60, 0.012, (t) => mouth(0.53, t * tau, -0.016));
    tube(-fire, 60, 0.009, (t) => mouth(0.91, t * tau, 0.052));
    const position = mouth(0, 0, 0.05),
      axis = new V(s * 0.041, 0.014, -1).normalize();
    boosters.push({ position, axis, tint: [1, 0.32, 0.11] });
    wake(position, axis, 4.76, 0.43, 0.167);
    flare(position, 0.73, 0.55, 1);
    for (let j = 0; j < 135; j++) {
      const u = (j * 0.61803) % 1;
      const p = foilAt(0.14 + 0.84 * u, 0.03);
      p.y += 0.45 * ((j * 0.7547) % 1) - 0.124;
      p.z -= 2.45 * ((j * 0.3345) % 1);
      flare(p, 0.018 + 0.041 * ((j * 0.317) % 1), 0.8, 4, j * 0.822);
    }
  }
  // A broad, pale dust wake ties both jets together.
  for (let i = 0; i < 68; i++) {
    const t = i / 68;
    flare(new V(0, 0.043 + 0.17 * t, -0.9 - 4.8 * t), 1.21 + 0.93 * t, 0.025, 5, t);
  }
  flare(new V(0, -0.096, 2.413), 0.6, 0.66, 1);
  flare(new V(0, -0.096, 2.418), 0.48, 0.81);
  // Each drop stores its point of release and unit-sphere directions. The
  // vertex shader expands it, so spray never changes the showroom framing.
  const data = finish();
  addDrops(data, spray);
  return { data, lights, boosters };
}

function addDrops(data, spray) {
  const positions = Array.from(data.positions),
    normals = Array.from(data.normals),
    uvs = Array.from(data.uvs),
    indices = Array.from(data.indices);
  const bands = 8,
    sides = 12;
  for (const [j, p] of spray.entries()) {
    const start = positions.length / 3;
    for (let i = 0; i <= bands; i++) {
      const theta = (PI * i) / bands;
      for (let k = 0; k < sides; k++) {
        const angle = (tau * k) / sides;
        positions.push(p.x, p.y, p.z);
        normals.push(sin(theta) * cos(angle), sin(theta) * sin(angle), cos(theta));
        uvs.push(5 + j, 0);
        if (i === bands) continue;
        const a = start + i * sides + k,
          b = start + i * sides + ((k + 1) % sides);
        indices.push(a, b, a + sides, b, b + sides, a + sides);
      }
    }
  }
  data.positions = new Float32Array(positions);
  data.normals = new Float32Array(normals);
  data.uvs = new Float32Array(uvs);
  data.indices = new Uint16Array(indices);
}

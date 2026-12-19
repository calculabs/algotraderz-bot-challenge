// Local coordinates match the fleet. +Z is the bow, +Y is up.
import { Vector3 as V } from '@babylonjs/core/Maths/math.vector.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';

const v = (x, y, z) => new V(x, y, z);
const { sin, cos, PI, abs, max, min, pow } = Math;
const tau = PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const round = (x, k) => Math.sign(x) * pow(abs(x), k);
const body = 0,
  enamel = 1,
  edge = 2,
  bronze = 3,
  black = 4,
  light = 6,
  fin = 8,
  glass = 11,
  trim = 13;

// Preserve the base paint ID while identifying the two special surfaces.
const underwing = 20,
  badge = 40;

// Cubic interpolation of cross sections. Uniform section indices let us
// pack control loops into the tight radii at the extremities.
function curve(knots, t) {
  const s = min(knots.length - 1, max(t, 0) * (knots.length - 1));
  const i = min(knots.length - 2, Math.floor(s)),
    f = s - i;
  const a = knots[max(0, i - 1)],
    b = knots[i],
    c = knots[i + 1],
    d = knots[min(i + 2, knots.length - 1)];
  return b.map(
    (x, j) =>
      x +
      0.5 *
        f *
        (c[j] - a[j] + f * (2 * a[j] - 5 * x + 4 * c[j] - d[j] + f * (3 * (x - c[j]) + d[j] - a[j]))),
  );
}

function surface() {
  const positions = [],
    normals = [],
    indices = [],
    uvs = [];
  // Rectangular patches share smooth vertex normals, including the radial seam.
  function grid(id, n, m, fn, wrap = false) {
    const start = positions.length / 3;
    const pts = Array.from({ length: n + 1 }, (_, i) =>
      Array.from({ length: m + 1 }, (_, j) => fn(i / n, j / m)),
    );
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= m; j++) {
        const p = pts[i][j];
        const a = pts[min(n, i + 1)][j].subtract(pts[max(i - 1, 0)][j]);
        const b = pts[i][j === m && wrap ? 1 : min(m, j + 1)].subtract(
          pts[i][j === 0 && wrap ? m - 1 : max(0, j - 1)],
        );
        const normal = V.Cross(a, b).normalize();
        positions.push(p.x, p.y, p.z);
        normals.push(normal.x, normal.y, normal.z);
        uvs.push(id, 0);
        if (i < n && j < m) {
          const k = start + i * (m + 1) + j,
            h = k + m + 1;
          indices.push(k, h, k + 1, k + 1, h, h + 1);
        }
      }
  }
  function tube(id, n, r, path, steps = 6) {
    const pts = Array.from({ length: n + 1 }, (_, i) => path(i / n));
    let up = V.Up();
    const rings = pts.map((p, i) => {
      const tangent = pts[min(n, i + 1)].subtract(pts[max(i - 1, 0)]).normalize();
      if (abs(V.Dot(tangent, up)) > 0.99) up = V.Right();
      const side = V.Cross(up, tangent).normalize();
      up = V.Cross(tangent, side).normalize();
      return [p, up, side];
    });
    grid(
      id,
      n,
      steps,
      (t, f) => {
        const [p, a, b] = rings[Math.round(t * n)];
        const radius = typeof r === 'number' ? r : r(t);
        return p.add(a.scale(radius * cos(tau * f))).add(b.scale(radius * sin(tau * f)));
      },
      true,
    );
  }
  return {
    grid,
    tube,
    finish: () =>
      Object.assign(new VertexData(), {
        positions: new Float32Array(positions),
        normals: new Float32Array(normals),
        indices: positions.length / 3 < 65536 ? new Uint16Array(indices) : new Uint32Array(indices),
        uvs: new Float32Array(uvs),
      }),
  };
}

export function zandobotHull() {
  const hull = surface(),
    windscreen = surface(),
    lights = [];
  const { grid, tube } = hull;
  const glow = (point, radius, intensity, kind = 0, age = 0) =>
    lights.push({ point, radius, intensity, kind, age });
  const rim = (id, r, fn, n = 64) => tube(id, n, r, fn);
  // Stations run bow to stern. Separate patches at each chine keep the facets
  // sharp across the beam and the curvature continuous along the hull.
  function shell(rows, profile, sample, segments = 48) {
    const section = (t, i, u = 0) => {
      const a = profile[i],
        b = profile[i + 1] || a;
      return sample(curve(rows, t), lerp(a[0], b[0], u), lerp(a[1], b[1], u));
    };
    for (let i = 0; i < profile.length - 1; i++) {
      grid(profile[i][2], segments, 3, (t, u) => section(t, i, u));
    }
    // Cap both ends, including the recessed roots seen from underneath.
    for (const t of [0, 1]) {
      const center = V.Lerp(section(t, 0), section(t, Math.floor(profile.length / 2)), 0.5);
      for (let i = 0; i < profile.length - 1; i++)
        grid(body, 3, 1, (u, a) => V.Lerp(section(t, i, u), center, a));
    }
    return section;
  }
  const line = (id, r, fn, n = 48) => rim(id, (t) => r * pow(max(0.00001, sin(PI * t)), 0.45), fn, n);
  const sides = [-1, 1];
  // A diamond-section keel flares into two shoulders under the glass.
  const keel = [
    [3.22, 0.001, -0.132, 0.002],
    [2.75, 0.166, -0.088, 0.074],
    [2.02, 0.385, -0.028, 0.164],
    [1.18, 0.593, 0.025, 0.282],
    [0.32, 0.738, 0.052, 0.408],
    [-0.42, 0.785, 0.055, 0.422],
    [-0.87, 0.731, 0.069, 0.353],
    [-1.14, 0.686, 0.077, 0.314],
    [-1.37, 0.595, 0.09, 0.265],
    [-1.53, 0.502, 0.058, 0.2],
  ];
  const cabin = [
    [1.95, 0.002, 0.15, 0.003],
    [1.53, 0.203, 0.205, 0.169],
    [0.97, 0.357, 0.257, 0.386],
    [0.37, 0.454, 0.293, 0.531],
    [-0.12, 0.459, 0.3, 0.559],
    [-0.53, 0.391, 0.298, 0.424],
    [-0.91, 0.24, 0.29, 0.177],
    [-1.25, 0.001, 0.258, 0.001],
  ];
  const canopy = (t, a) => {
    const [z, w, y, h] = curve(cabin, t);
    return v(w * round(cos(a), 0.87), y + h * round(sin(a), 0.9), z);
  };
  windscreen.grid(glass, 70, 48, (t, u) => canopy(t, tau * u), true);
  // A single slim arch frames the rear quarter of the canopy.
  for (const [t, id, r] of [
    [0.665, black, 0.013],
    [0.672, trim, 0.006],
  ]) {
    rim(id, r, (u) => canopy(t + 0.052 * sin(PI * u), PI * u));
  }
  // A broad, radiused fairing blends the canopy into a short, smooth stern.
  // Sections list depth, half-width, center height and half-height.
  const stern = [
    [-0.24, 0.41, 0.18, 0.32],
    [-0.53, 0.488, 0.173, 0.415],
    [-0.83, 0.548, 0.139, 0.398],
    [-1.1, 0.603, 0.106, 0.361],
    [-1.32, 0.632, 0.075, 0.333],
    [-1.52, 0.603, 0.058, 0.304],
    [-1.68, 0.467, 0.05, 0.225],
    [-1.764, 0.262, 0.048, 0.12],
    [-1.792, 0.001, 0.048, 0.001],
  ];
  grid(
    body,
    80,
    96,
    (t, u) => {
      const [z, w, y, h] = curve(stern, t);
      const a = tau * u;
      const power = 0.84 + 0.16 * pow(t, 6);
      return v(w * round(cos(a), power), y + h * round(sin(a), power), z);
    },
    true,
  );
  // Wrap every face of the embossed Z around the top of the fairing.
  // Local +Y points toward the canopy when viewed from above the engines.
  function deckPoint({ x, y, z: lift }) {
    const t = 0.455 - 0.85 * y;
    const [z, w, center, h] = curve(stern, t);
    const power = 0.84 + 0.16 * pow(t, 6);
    const lateral = -1.32 * x;
    const height = h * pow(1 - pow(abs(lateral) / w, 2 / power), power / 2);
    return v(lateral, center + height + lift, z);
  }
  // The Z is a pair of swept blades joined by an S-curved diagonal.
  // Both ends of the diagonal share their cross sections with the blades.
  function sweep(a, b, c, d) {
    return (t) => {
      const u = 1 - t;
      const at = (i) =>
        u * u * u * a[i] + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t * t * t * d[i];
      return v(at(0), at(1), 0);
    };
  }
  const tip = [-0.265, 0.051],
    elbow = [0.244, 0.177],
    notch = [0.044, 0.079];
  const outer = sweep(tip, [-0.134, 0.244], [0.036, 0.105], elbow);
  const inner = sweep(tip, [-0.154, 0.131], [-0.074, 0.091], notch);
  const diagonal = sweep(elbow, [0.169, 0.041], [0.018, -0.002], [-notch[0], -notch[1]]);
  const flip = (path) => (t) => path(1 - t).scale(-1);
  function stroke(left, right, taper) {
    function point(t, u) {
      const p = V.Lerp(left(t), right(t), u);
      // A central ridge rolls down to a fine edge and runs out at the tips.
      p.z = 0.009 + taper(t) * (0.011 + 0.052 * (1 - pow(abs(2 * u - 1), 1.52)));
      return p;
    }
    grid(body + badge, 48, 20, (t, u) => deckPoint(point(t, u)));
    for (const u of [0, 1]) {
      grid(body + badge, 48, 3, (t, h) => {
        const p = point(t, u);
        p.z = lerp(-0.009, p.z, h);
        return deckPoint(p);
      });
    }
    return (t, u) => deckPoint(point(t, u));
  }
  const blade = stroke(inner, outer, (t) => sin((t * PI) / 2));
  stroke(flip(diagonal), diagonal, () => 1);
  stroke(flip(outer), flip(inner), (t) => cos((t * PI) / 2));
  for (const [k, t] of [0.27, 0.55, 0.81].entries()) {
    const source = blade(t, 0.53);
    for (let i = 0; i < 30; i++) glow(source, 0.075, k, 3, i / 30);
  }
  for (const s of sides) {
    const core = shell(
      keel,
      [
        [0, 1.09, body],
        [0.43, 0.89, enamel],
        [0.84, 0.57, fin],
        [1, 0.13, edge],
        [0.99, 0.044, black],
        [0.925, -0.39, body],
        [0.55, -0.91, trim],
        [0.26, -1, body],
        [0, -1.14],
      ],
      ([z, w, y, h], x, b) => v(s * w * x, y + h * b, z),
      72,
    );
    rim(trim, 0.006, (t) => core(t, 1));
    line(bronze, 0.006, (t) => core(t, 3));
    line(light, 0.009, (t) => core(0.045 + 0.29 * t, 4, 0.37));
    line(light, 0.005, (t) => core(0.56 + 0.39 * t, 6, 0.64));
    rim(trim, 0.006, (t) => core(0.12 + 0.72 * t, 7));
    // Armored underside with paired slotted radiators.
    const cover = (t, u) => {
      const k = pow(max(0.0001, sin(PI * t)), 0.74);
      const p = core(0.264 + 0.474 * t, 5, 0.58 + (u - 0.5) * 0.736 * k);
      p.y -= 0.056 * k * (1 - 0.78 * abs(2 * u - 1));
      p.x += s * 0.024 * k;
      return p;
    };
    grid(enamel, 42, 10, cover);
    for (const a of [0, 1]) line(trim, 0.009, (t) => cover(t, a));
    line(light, 0.008, (t) => cover(0.12 + t * 0.61, 0.48));
    for (let i = 0; i < 8; i++) {
      const vent = (t, u) => cover(0.42 + 0.042 * i + 0.026 * t + 0.02 * u, 0.052 + 0.316 * t);
      grid(black, 8, 2, (t, u) => vent(t, u).add(v(0, -0.004, 0)));
      rim(edge, 0.004, (t) => vent(t, 1).add(v(0, -0.005, 0)), 8);
    }
    // Thick swept sill encloses the glass and visually connects it to the nose.
    const cheek = shell(
      [
        [2.75, 0.152, -0.057, 0.004, 0.005],
        [2.06, 0.285, 0.057, 0.11, 0.071],
        [1.4, 0.412, 0.155, 0.166, 0.11],
        [0.56, 0.601, 0.238, 0.181, 0.144],
        [-0.16, 0.651, 0.264, 0.225, 0.19],
        [-0.77, 0.556, 0.281, 0.196, 0.155],
        [-1.22, 0.516, 0.249, 0.153, 0.111],
        [-1.456, 0.43, 0.167, 0.055, 0.042],
      ],
      [
        [-1, -0.97, black],
        [-0.86, 0.48, edge],
        [-0.63, 0.82, enamel],
        [-0.31, 1, enamel],
        [0.77, 0.1, trim],
        [1, -0.38, body],
        [0.61, -1, black],
        [-1, -0.97],
      ],
      ([z, x, y, w, h], a, b) => v(s * (x + w * a), y + b * h, z),
    );
    line(black, 0.019, (t) => cheek(t, 4));
    line(light, 0.008, (t) => cheek(0.04 + 0.86 * t, 4, 0.24));
    line(bronze, 0.005, (t) => cheek(t, 2));
    line(trim, 0.006, (t) => cheek(t, 3));
    for (let i = 0; i < 3; i++) {
      line(light, 0.011, (t) => cheek(0.588 + i * 0.035 + 0.018 * t, 3, 0.18 + 0.54 * t), 12);
    }
    // Gull wings rise into a long outboard spear. The shorter foil below
    // diverges from it, leaving open space between the two tips.
    const wingProfile = [
      [0, 0, edge],
      [0.036, 0.32, enamel],
      [0.24, 1, body],
      [0.71, 0.55, trim],
      [0.84, 0.29, body],
      [1, -0.02, black + underwing],
      [0.7, -0.43, enamel + underwing],
      [0.27, -0.64, trim + underwing],
      [0.046, -0.31, edge],
      [0, 0],
    ];
    const airfoil = ([x, z0, z1, y, h, twist], u, b) => v(s * x, y + h * b + twist * u, lerp(z0, z1, u));
    const wing = shell(
      [
        [0.36, 1.01, -1.05, -0.057, 0.112, -0.02],
        [0.98, 0.951, -1.68, -0.108, 0.19, -0.008],
        [1.45, 0.427, -1.55, -0.143, 0.197, 0.055],
        [1.93, -0.064, -1.34, -0.101, 0.168, 0.096],
        [2.33, -0.497, -1.37, 0.02, 0.137, 0.096],
        [2.68, -0.911, -1.604, 0.203, 0.102, 0.064],
        [2.96, -1.364, -1.941, 0.446, 0.074, 0.034],
        [3.183, -1.884, -2.314, 0.759, 0.052, 0.011],
        [3.374, -2.65, -2.653, 1.16, 0.001, 0],
      ],
      wingProfile,
      airfoil,
      64,
    );
    line(bronze, 0.006, (t) => wing(t, 1));
    line(edge, 0.008, (t) => wing(t, 2));
    line(black, 0.017, (t) => wing(0.244 + 0.715 * t, 2, 0.38));
    line(light, 0.012, (t) => wing(0.282 + 0.624 * t, 2, 0.36));
    line(light, 0.007, (t) => wing(0.564 + 0.416 * t, 1, 0.37));
    glow(wing(0.916, 1, 0.37), 0.21, 0.71);
    line(light, 0.006, (t) => wing(0.21 + 0.68 * t, 7, 0.23));
    // Flush cooling gills follow the taper of the inboard panel.
    for (let i = 0; i < 9; i++) {
      const a = 0.3 + 0.021 * i;
      const cut = (t, u) => wing(a + 0.013 * u + 0.042 * t, 2, 0.49 + t * 0.42);
      grid(black, 10, 2, (t, u) => cut(t, u).add(v(0, 0.005, 0)));
      rim(fin, 0.005, (t) => cut(t, 0.97), 12);
    }
    const lower = shell(
      [
        [1.05, -0.09, -1.17, -0.11, 0.09, -0.024],
        [1.43, -0.25, -1.53, -0.19, 0.128, -0.044],
        [1.76, -0.46, -1.65, -0.237, 0.09, -0.077],
        [2.08, -0.88, -1.793, -0.25, 0.075, -0.121],
        [2.3, -1.344, -1.99, -0.256, 0.049, -0.14],
        [2.51, -2.319, -2.32, -0.414, 0.001, 0],
      ],
      wingProfile,
      airfoil,
      40,
    );
    line(light, 0.008, (t) => lower(0.15 + 0.8 * t, 1));
    line(trim, 0.009, (t) => lower(t, 6));
    // Each nacelle has a long knife-edge intake and a sloping top plate.
    const engine = shell(
      [
        [1.894, 0.817, -0.108, 0.002, 0.002],
        [1.377, 0.895, -0.057, 0.163, 0.163],
        [0.76, 1.016, 0.003, 0.302, 0.269],
        [0.18, 1.112, 0.069, 0.409, 0.352],
        [-0.435, 1.166, 0.113, 0.464, 0.408],
        [-1.123, 1.169, 0.146, 0.468, 0.418],
        [-1.631, 1.167, 0.15, 0.437, 0.366],
        [-1.81, 1.168, 0.147, 0.357, 0.293],
      ],
      [
        [-1, 0.1, body],
        [-0.67, 0.74, trim],
        [-0.4, 0.94, enamel],
        [0.25, 1, enamel],
        [0.895, 0.366, edge],
        [0.954, 0.28, black],
        [1, -0.187, trim],
        [0.938, -0.31, body],
        [0.39, -0.94, fin],
        [-0.28, -1, body],
        [-0.89, -0.5, black],
        [-1, 0.1],
      ],
      ([z, x, y, w, h], a, b) => v(s * (x + w * a), y + h * (b + 0.17 * a), z),
      56,
    );
    line(edge, 0.007, (t) => engine(t, 3));
    line(bronze, 0.006, (t) => engine(t, 4));
    line(light, 0.014, (t) => engine(0.052 + 0.594 * t, 5, 0.33));
    line(light, 0.007, (t) => engine(0.112 + 0.465 * t, 8, 0.6));
    for (let j = 0; j < 10; j++) {
      const t = 0.102 + 0.041 * j;
      glow(engine(t, 5, 0.32), 0.17, 0.25);
    }
    for (let j = 0; j < 6; j++) {
      const slit = (u, f) => engine(0.38 + 0.032 * j + 0.018 * u + 0.056 * f, 3, 0.19 + 0.67 * f);
      grid(black, 3, 10, (u, f) => slit(u, f).add(v(0.002 * s, 0.006, 0)));
      rim(trim, 0.005, (t) => slit(0.94, t), 10);
    }
    for (const t of [0.325, 0.756, 0.863])
      for (let i = 0; i < 11; i++) rim(t === 0.863 ? trim : black, 0.007, (f) => engine(t, i, f), 4);
    // Recessed turbines point aft, with their rims banked to match the chines.
    const axis = v(0, 0.075, -1).normalize();
    const across = v(s, 0.21, 0.01575).normalize();
    const vertical = V.Cross(across, axis).scale(s).normalize();
    const center = v(s * 1.168, 0.147, -2.094);
    const jet = (z, r, a) =>
      center
        .add(axis.scale(z))
        .add(across.scale(0.447 * r * cos(a)))
        .add(vertical.scale(0.347 * r * sin(a)));
    const bell = [
      [-0.58, 0.84],
      [-0.43, 0.91],
      [-0.28, 0.87],
      [-0.1, 0.975],
      [0, 1.02],
      [0.056, 0.986],
      [0.082, 0.91],
      [0.081, 0.851],
      [0.058, 0.798],
      [0.018, 0.78],
      [-0.084, 0.73],
      [-0.195, 0.59],
      [-0.248, 0.4],
      [-0.26, 0.002],
    ];
    grid(
      enamel,
      48,
      64,
      (u, f) => {
        const [z, r] = curve(bell, u);
        return jet(z, r, f * tau);
      },
      true,
    );
    for (const [z, r, id, w] of [
      [0.061, 0.99, edge, 0.009],
      [0.086, 0.883, light, 0.012],
      [0.057, 0.788, bronze, 0.006],
      [-0.045, 0.754, light, 0.006],
      [-0.204, 0.53, light, 0.015],
      [-0.225, 0.42, edge, 0.015],
    ]) {
      rim(id, w, (t) => jet(z, r, t * tau));
    }
    for (let j = 0; j < 36; j++) {
      const a = (tau * j) / 36;
      grid(fin, 9, 2, (u, f) => jet(-0.227 + 0.239 * u, 0.33 + 0.432 * u, a + 0.26 * u + 0.095 * f));
    }
    grid(black, 6, 44, (u, f) => jet(-0.124 - 0.04 * u, 0.41 * u, f * tau), true);
    rim(light, 0.008, (t) => jet(-0.142, 0.36, t * tau));
    rim(edge, 0.005, (t) => jet(-0.125, 0.19, t * tau));
    for (let i = 0; i < 24; i++) glow(jet(0.09, 0.882, (tau * i) / 24), 0.24, 0.139);
    glow(jet(0.06, 0, 0), 0.68, 0.46);
    glow(jet(0.06, 0, 0), 0.23, 0.94);
    for (let i = 0; i < 85; i++) {
      const t = i / 85;
      glow(jet(0.09 + 5.74 * t, 0, 0), 0.76 + 0.52 * t, 0.198, 1, t);
    }
  }
  return { data: hull.finish(), window: windscreen.finish(), lights };
}

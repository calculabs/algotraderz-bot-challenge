// +Z is the bow. Every painted part shares a mesh except the glass and light sprites.
import { Vector3 as V } from '@babylonjs/core/Maths/math.vector.js';
import { surface, curve } from '../surface.js';

const { sin, cos, PI, abs, sqrt, max, min, pow } = Math;
const TAU = PI * 2;
const v = (...args) => new V(...args);
const mix = (a, b, t) => a + (b - a) * t;
const pearl = 0,
  rose = 1,
  lacquer = 2,
  rubber = 3,
  chrome = 4,
  neon = 5,
  face = 6,
  glass = 7,
  screen = 8,
  seat = 9,
  badge = 10,
  ear = 11,
  hot = 12,
  grille = 13,
  blush = 14,
  plush = 15,
  velvet = 16,
  thread = 17,
  rotor = 18,
  intake = 19,
  alloy = 20,
  seamMetal = 21,
  enamel = 22,
  stripLight = 23,
  underplate = 24;

export function mochiHull() {
  const base = surface({ flight: true }),
    canopy = surface({ flight: true }),
    boosters = [],
    lights = [];
  const { grid, tube } = base;
  function halo(point, radius, energy, age = -1) {
    lights.push({ point, radius, energy, age });
  }
  const path = (id, r, fn, n = 32) => tube(id, n, r, fn, 8);
  const signed = (x, p) => Math.sign(x) * pow(abs(x), p);
  function bulb(id, x, y, z, w, h, d, k = 1, slant = 0) {
    grid(
      id,
      16,
      32,
      (t, u) => {
        const a = PI * (t - 0.5) * 0.9999,
          b = TAU * u;
        const r = signed(cos(a), k),
          dy = h * signed(sin(a), k);
        return v(x + w * r * signed(sin(b), k), y + dy, z + d * r * signed(cos(b), k) - dy * slant);
      },
      true,
    );
  }
  // The stepped underside and spherical upper shell share the same oval footprint.
  function shell(a, y, s = 1) {
    return oval(a, y, s * sqrt(max(0.00001, 1 - ((y + 0.095) / 1.17) ** 2)));
  }
  function oval(a, y, r) {
    return v((1.27 + 0.068 * max(0, cos(a))) * r * sin(a), y, 1.48 * r * cos(a));
  }
  function strip(id, a, b, lo, hi, s = 1, n = 64, m = 4, target = base) {
    target.grid(id, n, m, (t, u) => {
      const angle = mix(a, b, t);
      const y = mix(
        typeof lo === 'function' ? lo(angle) : lo,
        typeof hi === 'function' ? hi(angle) : hi,
        u,
      );
      return shell(angle, y, typeof s === 'function' ? s(u) : s);
    });
  }
  const sides = [-1, 1];
  // Sweep the lower window rail around the temples and cut the brow back at the ears.
  const brow = 1.31;
  const sill = (a) =>
    0.25 + 0.087 * Math.exp(-(((abs(a) - 0.365) / 0.157) ** 2)) - 0.218 * min(1, (a / 0.85) ** 4);
  const arch = (a) => sill(a) + 0.067 + 0.37 * max(0, abs(a) - 0.58) ** 1.5;
  strip(face, -brow, brow, -0.323, sill, 1, 136, 20);
  strip(lacquer, -brow, brow, sill, arch, (u) => 1.004 + 0.009 * sin(u * PI), 132, 6);
  strip(glass, -brow, brow, arch, 1.07499, 1, 108, 52, canopy);
  for (const s of sides) {
    strip(pearl, s * brow, s * PI, -0.323, 0.605, 1, 62, 22);
    strip(rose, s * brow, s * PI, 0.605, 1.07499, 1, 62, 48);
    grid(rubber, 14, 32, (t, u) => {
      const y = mix(0.09, 1.07499, u);
      const p = shell(s * brow, y);
      return v(p.x * (0.987 - 0.5 * t), y, p.z - t * 0.85 * sqrt(1 - ((y + 0.095) / 1.17) ** 2));
    });
    // Curved instrument binnacle carries the side displays below the ear pods.
    grid(rubber, 24, 24, (u, t) => {
      const y = 0.272 + t * 0.795;
      const edge = shell(s * brow, y, 0.978);
      return v(mix(edge.x, s * 0.223, u), y, mix(edge.z, -0.04, u));
    });
    path(lacquer, 0.035, (t) => shell(s * brow, mix(0.068, 1.0749, t)), 52);
    path(chrome, 0.009, (t) => shell(s * (brow - 0.024), mix(0.181, 1.0749, t), 1.012), 52);
    // A rounded return seam outlines the ceramic faceplate.
    path(
      seamMetal,
      0.004,
      (t) => {
        const a = 0.676 + 0.129 * sin(PI * t) ** 0.77;
        return shell(s * a, min(sill(a), mix(-0.323, sill(0.676), t)), 1.001);
      },
      42,
    );
    path(chrome, 0.009, (t) => shell(s * brow, mix(-0.32, 0.07, t)));
    // Recessed fasteners follow the canopy trim and the side faceplate.
    for (const [a, h] of [
      [0.847, -0.124],
      [0.94, -0.271],
      [0.91, -0.151],
      [1.21, -0.101],
      [1.12, 0.102],
      [0.91, 0.056],
    ]) {
      const pt = shell(s * a, h, 1.002);
      grid(
        chrome,
        1,
        8,
        (t, u) =>
          pt.add(
            v(
              0.006 * t * cos(TAU * u) * cos(a),
              0.006 * t * sin(TAU * u),
              -s * 0.006 * t * cos(TAU * u) * sin(a),
            ),
          ),
        true,
      );
    }
    path(chrome, 0.004, (t) => shell(s * (0.94 + 0.091 * t), -0.321 + 0.102 * t, 1.003), 6);
    path(neon, 0.011, (t) => {
      const a = 0.72 + 0.458 * t;
      return shell(s * a, arch(a) - 0.056, 1.016);
    });
    for (let j = 0; j < 7; j++)
      halo(shell(s * (0.75 + 0.066 * j), arch(0.75 + 0.066 * j) - 0.052, 1.025), 0.172, 0.173);
    for (let j = 0; j < 4; j++) {
      path(
        chrome,
        0.005,
        (t) => shell(s * (1.179 + 0.027 * j + 0.018 * t), 0.07 + t * 0.071, 1.016),
        3,
      );
    }
  }
  for (const [id, r, edge, offset, scale] of [
    [rubber, 0.023, arch, 0.004, 1.004],
    [chrome, 0.008, arch, 0.017, 1.016],
    [rose, 0.006, arch, 0.031, 1.007],
    [alloy, 0.008, sill, 0.002, 1.01],
  ])
    path(
      id,
      r,
      (t) => {
        const a = mix(-brow, brow, t);
        return shell(a, edge(a) + offset, scale);
      },
      144,
    );
  // Separate facets keep sharp edges at each change of slope.
  function lathe(y, r, steps) {
    for (const [id, nextY, nextR] of steps) {
      grid(id, 1, 128, (t, u) => oval(TAU * u, mix(y, nextY, t), mix(r, nextR, t)), true);
      y = nextY;
      r = nextR;
    }
  }
  lathe(-0.323, 0.981, [
    [alloy, -0.336, 0.978],
    [seamMetal, -0.345, 0.969],
    [enamel, -0.366, 0.986],
    [enamel, -0.39, 0.989],
    [enamel, -0.515, 0.951],
    [enamel, -0.563, 0.915],
    [seamMetal, -0.58, 0.886],
    [grille, -0.58, 0.846],
    [grille, -0.82, 0.697],
    [grille, -1.05, 0.392],
  ]);
  // A shallow light well with angled end cuts and a hot inner lens.
  function bar(a, y0, r0, w0, y1, r1, w1, radius, energy) {
    for (const [id, pad, lift] of [
      [enamel, 0.18, 0],
      [neon, 0.046, 0.004],
      [stripLight, 0, 0.006],
    ]) {
      grid(id, 20, 1, (t, u) => {
        const f = mix(-pad, 1 + pad, u);
        return oval(
          a + (2 * t - 1) * (mix(w0, w1, f) + pad * 0.1),
          mix(y0, y1, f),
          mix(r0, r1, f) + lift,
        );
      });
    }
    // Return the housing to the backing even at grazing angles.
    for (const side of [0, 1]) {
      grid(grille, 1, 1, (t, u) => {
        const f = mix(-0.18, 1.18, u);
        return oval(
          a + (2 * side - 1) * (mix(w0, w1, f) + 0.018),
          mix(y0, y1, f),
          mix(r0, r1, f) - 0.05 * t,
        );
      });
      const f = mix(-0.18, 1.18, side);
      grid(enamel, 20, 1, (t, u) =>
        oval(a + (2 * t - 1) * (mix(w0, w1, f) + 0.018), mix(y0, y1, f), mix(r0, r1, f) - 0.05 * u),
      );
    }
    for (let j = -3; j <= 3; j++)
      halo(oval(a + j * w0 * 0.28, (y0 + y1) / 2, (r0 + r1) / 2 + 0.016), radius, energy);
  }
  const step = TAU / 8;
  for (let i = 0; i < 8; i++) {
    const a = i * step;
    bar(a, -0.404, 0.986, 0.329, -0.465, 0.968, 0.304, 0.3, 0.164);
    // Radial armor panels bridge the recessed bowl. Build the side walls,
    // polished bevels and face from the same section through each plate.
    const plate = (t, u, inset = 0, depth = 0) => {
      const half = mix(0.174, 0.253, u) - inset;
      const r = mix(0.92, 0.461, u) + 0.063 * sin(PI * u) - depth;
      return oval(a + step / 2 + (2 * t - 1) * half, mix(-0.563, -1.052, u), r);
    };
    grid(underplate, 10, 10, (t, u) => plate(t, u, 0.012));
    for (const side of [0, 1]) {
      grid(alloy, 1, 10, (t, u) => plate(side, u, 0.012 * t, 0.012 * (1 - t)));
      grid(seamMetal, 1, 10, (t, u) => plate(side, u, 0, mix(0.012, 0.105, t)));
      grid(enamel, 10, 1, (t, u) => plate(t, side, 0, 0.105 * u));
    }
    // Thin joints and two inset fasteners break up the ceramic plates.
    grid(seamMetal, 10, 1, (t, u) => plate(t, 0.783 + 0.005 * u, 0.012, -0.001));
    for (const side of [0.15, 0.85]) {
      grid(
        seamMetal,
        1,
        10,
        (t, u) =>
          plate(
            side + 0.028 * cos(u * TAU) * mix(0.14, 1, t),
            0.122 + 0.019 * sin(u * TAU) * mix(0.14, 1, t),
            0.012,
            -0.002,
          ),
        true,
      );
    }
    // Three overlapping vanes, backed by the dark bowl.
    for (let j = 0; j < 3; j++) {
      const y = -0.596 - j * 0.066,
        r = 0.847 - j * 0.041;
      const width = 0.201 - 0.013 * j;
      grid(enamel, 12, 1, (t, u) => oval(a + (2 * t - 1) * width, y - 0.044 * u, r - 0.012 * u));
      grid(seamMetal, 12, 1, (t, u) =>
        oval(a + (2 * t - 1) * width, y - 0.044 - 0.008 * u, r - 0.012 - 0.017 * u),
      );
    }
    bar(a, -0.832, 0.715, 0.137, -0.899, 0.646, 0.116, 0.2, 0.135);
  }
  // Projecting lower pod with a stepped rim and a recessed central lens.
  lathe(-1.05, 0.392, [
    [enamel, -1.042, 0.469],
    [seamMetal, -1.074, 0.452],
    [enamel, -1.089, 0.402],
    [enamel, -1.107, 0.415],
    [enamel, -1.147, 0.394],
    [neon, -1.151, 0.383],
    [stripLight, -1.204, 0.362],
    [enamel, -1.212, 0.36],
    [seamMetal, -1.232, 0.33],
    [enamel, -1.232, 0.246],
    [enamel, -1.206, 0.221],
    [grille, -1.206, 0.171],
    [neon, -1.209, 0.159],
    [enamel, -1.197, 0.133],
    [stripLight, -1.218, 0],
  ]);
  for (let i = 0; i < 24; i++) halo(oval((i * TAU) / 24, -1.182, 0.378), 0.24, 0.163);
  halo(v(0, -1.24, 0), 0.48, 0.42);
  path(alloy, 0.005, (t) => shell(mix(-0.674, 0.674, t), -0.313, 1.002), 64);
  bulb(rubber, 0, -0.027, 1.477, 0.071, 0.036, 0.035);
  // Cockpit tub, reclined bucket, piping, bolsters and headrest.
  bulb(rubber, 0, 0.18, 0, 1.14, 0.146, 1.33);
  bulb(rubber, 0, 0.44, -0.275, 0.84, 0.53, 0.51);
  // Sculpted bucket with a luminous edge, a raised headrest, and quilted cushions.
  bulb(seat, 0, 0.484, 0.187, 0.286, 0.216, 0.128, 0.5, 0.27);
  for (let i = -1; i <= 1; i++)
    bulb(seat, i * 0.116, 0.498, 0.302, 0.056, 0.148, 0.035, 0.44, 0.37);
  bulb(badge, 0, 0.703, 0.249, 0.217, 0.137, 0.098, 0.48, 0.24);
  bulb(seat, 0, 0.354, 0.44, 0.34, 0.067, 0.27, 0.55);
  for (const s of sides) {
    bulb(seat, s * 0.273, 0.503, 0.301, 0.085, 0.177, 0.109, 0.64, 0.43);
    const piping = [
      [0.333, 0.394, 0.482],
      [0.316, 0.512, 0.435],
      [0.273, 0.592, 0.424],
      [0.22, 0.623, 0.335],
      [0.202, 0.769, 0.312],
      [0.161, 0.821, 0.278],
      [0.081, 0.844, 0.235],
      [0, 0.846, 0.225],
    ];
    const pipe = (t) => {
      const [x, y, z] = curve(piping, t);
      return v(s * x, y, z + 0.023);
    };
    path(neon, 0.007, pipe, 46);
    for (let i = 0; i < 19; i++) halo(pipe(i / 19), 0.117, 0.344);
    bulb(lacquer, s * 0.592, 0.375, 0.515, 0.214, 0.112, 0.363, 0.56);
    // Wrap the two instrument panels and control banks around the pilot.
    const panel = (u, t) =>
      v(s * (0.62 + u * 0.36 - 0.065 * t), 0.5 + t * 0.213, 0.626 - u * 0.176 - 0.053 * t);
    for (let i = 0; i < 9; i++) {
      path(
        i % 3 === 0 ? neon : blush,
        0.007,
        (t) => v(s * (0.469 + i * 0.041 + 0.027 * t), 0.479, 0.926 - 0.027 * i),
        2,
      );
    }
    for (const u of [-0.4, 0, 0.4]) halo(panel(u, -0.09), 0.304, 0.178);
    grid(screen, 2, 2, (u, t) => panel(u - 0.5, t - 0.5));
    for (const edge of [-0.5, 0.5]) {
      path(blush, 0.005, (t) => panel(edge, t - 0.5), 3);
      path(blush, 0.005, (t) => panel(t - 0.5, edge), 3);
    }
    for (let i = 0; i < 3; i++) {
      const z = 0.7 + i * 0.055;
      path(chrome, 0.006, (t) => v(s * (0.521 + 0.163 * t), 0.414, z), 3);
    }
    path(chrome, 0.021, (t) => v(s * 0.41, 0.35 + t * 0.14, 0.646 - 0.051 * t), 6);
    bulb(lacquer, s * 0.41, 0.504, 0.594, 0.052, 0.047, 0.056);
    bulb(neon, s * 0.41, 0.54, 0.604, 0.029, 0.013, 0.022);
  }
  // Low instrument hood, steering yoke, and recessed navigation lights.
  bulb(lacquer, 0, 0.367, 1.012, 0.368, 0.089, 0.167, 0.65);
  path(chrome, 0.022, (t) => v(0.45 * (t - 0.5), 0.463 + 0.065 * (2 * t - 1) ** 4, 0.863), 32);
  for (const s of sides) {
    bulb(rubber, s * 0.225, 0.513, 0.862, 0.036, 0.064, 0.044);
    for (let i = 0; i < 4; i++)
      bulb(i === 0 ? neon : blush, s * (0.074 + 0.061 * i), 0.447, 1.023, 0.018, 0.009, 0.026);
  }
  // Rear dorsal spine and swept aerial.
  bulb(lacquer, 0, 0.875, -0.55, 0.19, 0.108, 0.35, 0.55, 0.25);
  bulb(rose, 0, 0.927, -0.556, 0.151, 0.069, 0.31, 0.53, 0.25);
  bulb(neon, 0, 0.984, -0.405, 0.094, 0.014, 0.038, 0.48);
  grid(
    lacquer,
    16,
    24,
    (t, u) =>
      v(
        (0.104 - 0.077 * t) * sin(TAU * u),
        0.946 + 0.427 * t,
        -0.62 - 0.611 * t + (0.319 - 0.24 * t) * cos(TAU * u),
      ),
    true,
  );
  for (const s of sides)
    path(rose, 0.012, (t) => v(s * (0.089 - 0.065 * t), 0.957 + 0.412 * t, -0.44 - 0.767 * t));
  bulb(neon, 0, 1.366, -1.229, 0.045, 0.043, 0.116, 0.64, 0.8);
  halo(v(0, 1.397, -1.176), 0.32, 0.58);
  // Raised docking light and fairing ahead of the dorsal aerial.
  bulb(lacquer, 0, 1.05, -0.128, 0.203, 0.107, 0.361, 0.57);
  bulb(chrome, 0, 1.072, -0.124, 0.172, 0.101, 0.33, 0.55);
  bulb(neon, 0, 1.107, 0.193, 0.117, 0.023, 0.024, 0.5);
  halo(v(0, 1.095, 0.218), 0.24, 0.36);
  // One recessed ribbon follows the side rails and rises over the pom.
  function ribbon(t, offset = 0, depth = 1.012) {
    const a = mix(1.01, TAU - 1.01, t);
    const lift = Math.exp(-(((a - PI) / 0.79) ** 2));
    return shell(a, -0.215 + 0.448 * lift + offset, depth);
  }
  grid(lacquer, 160, 8, (t, u) => ribbon(t, (u - 0.5) * 0.104, 1.004 + 0.009 * sin(PI * u)));
  path(rose, 0.009, (t) => ribbon(t, 0.053, 1.005), 160);
  path(chrome, 0.009, (t) => ribbon(t, -0.053, 1.005), 160);
  grid(neon, 160, 3, (t, u) => ribbon(0.008 + 0.984 * t, (u - 0.5) * 0.033, 1.016));
  for (let i = 1; i < 48; i++) halo(ribbon(i / 48, 0, 1.024), 0.29, 0.161);

  // Raised heart patch curved onto the shell, with discrete cream stitches.
  function heart(t, r = 1) {
    const a = TAU * t;
    const x = 0.177 * r * sin(a) ** 3;
    const y = 0.479 + 0.00845 * r * (13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a));
    return shell(PI + x, y, 1.009 + 0.037 * (1 - r * r));
  }
  grid(velvet, 96, 12, (t, u) => heart(t, 0.0001 + 0.9999 * u));
  path(rose, 0.012, (t) => heart(t), 96);
  // Space the stitches by arc length through the two tight turns at the top.
  const seam = [0];
  for (let i = 1; i <= 128; i++)
    seam.push(seam[i - 1] + V.Distance(heart(i / 128, 0.83), heart((i - 1) / 128, 0.83)));
  function stitch(f) {
    const length = f * seam[128];
    const i = max(
      1,
      seam.findIndex((d) => d >= length),
    );
    return heart((i - 1 + (length - seam[i - 1]) / (seam[i] - seam[i - 1])) / 128, 0.83);
  }
  for (let i = 0; i < 24; i++) tube(thread, 3, 0.004, (t) => stitch((i + 0.22 + 0.56 * t) / 24), 5);
  for (const s of sides) {
    path(
      thread,
      0.009,
      (t) => {
        const u = 2 * t - 1;
        return shell(PI + s * 0.038 * u, 0.465 + 0.043 * u, 1.049 + 0.004 * s - 0.005 * u * u);
      },
      12,
    );
  }

  // Fuzzy pom with a soft irregular edge. The short tufts are anchored in
  // hull space so their silhouette stays stable while the viewer orbits.
  const tail = v(0, -0.102, -1.541);
  bulb(plush, tail.x, tail.y, tail.z, 0.236, 0.231, 0.225);
  const count = 2300;
  for (let i = 0; i < count; i++) {
    const a = i * 2.39996323;
    const y = ((i + 0.5) * 2) / count - 1;
    const r = sqrt(1 - y * y);
    const dir = v(r * cos(a), y, r * sin(a));
    if (dir.z > 0.24) continue;
    const tangent = v(-sin(a), 0, cos(a));
    const cross = V.Cross(dir, tangent);
    const side = tangent.scale(cos(i * 13)).add(cross.scale(sin(i * 13)));
    const tip = tail
      .add(dir.scale(0.251 + 0.012 * sin(i * 3.74)))
      .add(v(0.011 * sin(i), -0.015, 0.003));
    const root = tail.add(dir.scale(0.219));
    grid(plush, 1, 1, (t, u) =>
      V.Lerp(root, tip, t).add(side.scale((u - 0.5) * mix(0.025, 0.0004, t))),
    );
  }
  for (const s of sides) {
    engines(s);
    wing(s);
  }
  function engines(s) {
    // Revolved profiles share exact boundaries between different finishes.
    function turn(x, y, rows, steps = 64) {
      for (let i = 1; i < rows.length; i++) {
        const [z0, r0] = rows[i - 1],
          [z1, r1, id] = rows[i];
        grid(
          id,
          1,
          steps,
          (t, u) => {
            const r = mix(r0, r1, t);
            return v(s * (x + r * sin(TAU * u)), y + r * cos(TAU * u), mix(z0, z1, t));
          },
          true,
        );
      }
    }
    const ex = 0.957,
      ey = 0.79;
    turn(
      ex,
      ey,
      [
        [0.011, 0],
        [0.032, 0.268, rubber],
        [0.047, 0.273, ear],
        [0.046, 0.299, ear],
        [0.041, 0.318, lacquer],
        [0.022, 0.358, lacquer],
        [-0.012, 0.379, chrome],
        [-0.036, 0.39, pearl],
        [-0.13, 0.396, pearl],
        [-0.146, 0.395, rose],
        [-0.161, 0.396, neon],
        [-0.19, 0.394, lacquer],
        [-0.254, 0.38, rose],
        [-0.303, 0.349, rose],
        [-0.37, 0.26, rose],
        [-0.39, 0.22, lacquer],
        [-0.4, 0.171, lacquer],
        [-0.409, 0.157, neon],
        [-0.426, 0.115, lacquer],
        [-0.44, 0, chrome],
      ].map(([z, r, id]) => [z, r * 1.095, id]),
    );
    for (let j = 0; j < 20; j++)
      halo(
        v(s * (ex + 0.318 * sin((TAU * j) / 20)), ey + 0.318 * cos((TAU * j) / 20), 0.052),
        0.28,
        0.19,
      );
    const x = 1.552,
      y = -0.099;
    turn(x, y, [
      [0.063, 0],
      [0.06, 0.092, intake],
      [0.111, 0.102, chrome],
      [0.14, 0.126, intake],
      [0.175, 0.144, lacquer],
      [0.222, 0.162, intake],
      [0.239, 0.169, chrome],
      [0.288, 0.193, intake],
      [0.298, 0.201, lacquer],
      [0.305, 0.212, intake],
      [0.476, 0.248, intake],
      [0.481, 0.256, chrome],
      [0.536, 0.275, lacquer],
      [0.552, 0.281, neon],
      [0.552, 0.299, neon],
      [0.542, 0.309, chrome],
      [0.523, 0.326, lacquer],
      [0.5, 0.336, chrome],
      [0.488, 0.349, pearl],
      [0.379, 0.374, pearl],
      [0.368, 0.379, chrome],
      [0.349, 0.382, rubber],
      [0.339, 0.396, chrome],
      [0.31, 0.407, lacquer],
      [0.26, 0.413, lacquer],
      [0.237, 0.411, chrome],
      [0.229, 0.399, rubber],
      [0.177, 0.401, rubber],
      [0.154, 0.416, chrome],
      [0.099, 0.43, lacquer],
      [-0.134, 0.44, lacquer],
      [-0.172, 0.433, chrome],
      [-0.194, 0.418, rubber],
      [-0.241, 0.419, rubber],
      [-0.265, 0.437, alloy],
      [-0.475, 0.437, pearl],
      [-0.49, 0.425, lacquer],
      [-0.512, 0.435, lacquer],
      [-0.546, 0.435, lacquer],
      [-0.618, 0.434, rose],
      [-0.79, 0.416, rose],
      [-0.822, 0.41, lacquer],
      [-0.846, 0.41, neon],
      [-0.885, 0.409, chrome],
      [-0.94, 0.4, lacquer],
      [-1.061, 0.379, pearl],
      [-1.085, 0.367, chrome],
      [-1.104, 0.345, lacquer],
      [-1.12, 0.324, neon],
      [-1.113, 0.299, neon],
      [-1.085, 0.273, lacquer],
      [-1.041, 0.264, chrome],
      [-1.015, 0.259, blush],
      [-0.933, 0.252, lacquer],
      [-0.899, 0.246, chrome],
      [-0.82, 0.224, rubber],
      [-0.81, 0.21, blush],
      [-0.805, 0, rubber],
    ]);
    // Fluted intake liner and separate dark outer armor plates.
    for (let j = 0; j < 20; j++) {
      const a = (j * TAU) / 20;
      const ring = (r, z, angle) => v(s * (x + r * cos(angle)), y + r * sin(angle), z);
      grid(chrome, 2, 1, (t, u) => ring(0.213 + 0.036 * t, 0.317 + 0.15 * t, a + 0.014 * u));
      grid(j % 5 === 0 ? chrome : lacquer, 4, 4, (t, u) =>
        ring(0.42 + 0.008 * sin(PI * u), 0.18 + 0.054 * t, a + 0.012 + 0.284 * u),
      );
      grid(j % 4 === 0 ? chrome : rubber, 2, 3, (t, u) =>
        ring(0.431, -0.241 + 0.057 * t, a + 0.015 + 0.282 * u),
      );
      if (j % 2 === 0) path(blush, 0.003, (t) => ring(0.242, 0.418, a + 0.113 * t), 3);
    }
    for (const z of [0.559, -1.13]) {
      if (z < 0)
        for (let j = 0; j < 24; j++) {
          const a = (j * TAU) / 24;
          grid(rotor, 4, 3, (t, u) => {
            const angle = a + t * 0.44 + u * 0.178,
              r = 0.104 + t * 0.158;
            return v(
              s * (x + r * cos(angle)),
              y + r * sin(angle),
              -0.921 - 0.104 * t + 0.036 * u - 0.024 * sin(PI * u),
            );
          });
        }
      for (let j = 0; j < 20; j++)
        halo(
          v(s * (x + 0.298 * sin((TAU * j) / 20)), y + 0.298 * cos((TAU * j) / 20), z),
          0.276,
          z > 0 ? 0.158 : 0.23,
        );
    }
    bulb(intake, s * x, y, 0.088, 0.083, 0.083, 0.092);
    halo(v(s * x, y, 0.189), 0.32, 0.255);
    turn(x, y, [
      [-0.872, 0],
      [-0.872, 0.132, lacquer],
      [-0.971, 0.136, chrome],
      [-0.982, 0.124, neon],
      [-0.989, 0.115, lacquer],
      [-0.995, 0.083, blush],
      [-0.971, 0.071, rubber],
      [-0.952, 0, hot],
    ]);
    const rail = (t) => v(s * (x + 0.404 + 0.036 * sin(PI * t)), y, 0.286 - 1.077 * t);
    path(lacquer, 0.018, rail);
    path(neon, 0.01, (t) => rail(t).add(v(s * 0.015, 0, 0)));
    for (let i = 0; i < 7; i++) halo(rail((i + 0.5) / 7).add(v(s * 0.027, 0, 0)), 0.253, 0.163);
    halo(v(s * x, y, -1.178), 0.51, 0.38);
    boosters.push({ position: v(s * x, y, -1.145), tint: [1, 0.075, 0.46] });
    for (let i = 0; i < 65; i++) {
      const age = i / 65;
      halo(v(s * x, y, -1.145 - 2.36 * age), 0.88 - 0.38 * age, 0.212, age);
    }
  }
  function wing(s) {
    // Piecewise planar wing stations. Each armor tile has a raised center
    // and narrow chamfers over a single dark, continuous load-bearing spar.
    const stations = [
      // span, height, leading edge, trailing edge, half-thickness
      [1.01, 0.158, 0.467, -0.72, 0.108],
      [1.293, 0.284, 0.445, -0.844, 0.102],
      [1.706, 0.308, 0.312, -0.918, 0.076],
      [1.978, 0.265, 0.167, -0.96, 0.054],
      [2.461, 0.313, -0.149, -1.068, 0.042],
      [2.688, 0.327, -0.32, -1.002, 0.03],
      [2.737, 0.324, -0.423, -0.934, 0.016],
    ];
    const section = (i, t, u, h) => {
      const [x, y, fore, aft, thickness] = stations[i].map((q, k) => mix(q, stations[i + 1][k], t));
      return v(s * x, y + thickness * h, mix(fore, aft, u));
    };
    const finishes = [
      [chrome, alloy, rose],
      [lacquer, lacquer, alloy],
      [rose, lacquer, rose],
      [pearl, lacquer, pearl],
      [pearl, rose, rose],
      [chrome, rose, pearl],
    ];
    for (let i = 0; i < stations.length - 1; i++) {
      const pt = (...coords) => section(i, ...coords);
      for (const u of [0, 1]) {
        grid(lacquer, 2, 1, (t, k) => pt(t, u, mix(-0.53, 0.53, k)));
        grid(i === 3 || i === 4 ? neon : chrome, 1, 1, (t, k) =>
          pt(mix(0.045, 0.955, t), u ? 1.002 : -0.002, mix(-0.27, 0.27, k)),
        );
      }
      if (i === stations.length - 2) grid(rose, 1, 1, (u, k) => pt(1, u, mix(-0.59, 0.59, k)));
      for (const sign of sides) {
        grid(lacquer, 1, 1, (t, u) => pt(t, u, sign * 0.53));
        for (const [j, [from, to]] of [
          [0.005, 0.237],
          [0.245, 0.724],
          [0.732, 0.995],
        ].entries()) {
          const bevel = [0, 0.056, 0.944, 1];
          const tile = (t, u) =>
            pt(
              0.008 + 0.984 * t,
              mix(from, to, u),
              sign * (0.54 + 0.46 * min(1, 18 * min(t, 1 - t, u, 1 - u))),
            );
          grid(finishes[i][j], 3, 3, (t, u) =>
            tile(bevel[Math.round(t * 3)], bevel[Math.round(u * 3)]),
          );
        }
        if (i === 4)
          grid(neon, 2, 1, (t, u) => pt(0.113 + 0.764 * t, 0.291 + 0.071 * u, sign * 1.055));
        if (i === 1 || i === 3) {
          grid(neon, 2, 1, (t, u) => pt(0.108 + 0.746 * t, 0.267 + 0.015 * u, sign * 1.027));
          for (let j = 0; j < 4; j++) {
            grid(chrome, 1, 1, (t, u) =>
              pt(0.16 + 0.148 * j + 0.092 * u + 0.043 * t, 0.46 + 0.183 * u, sign * 1.018),
            );
          }
        }
      }
      if (i === 3 || i === 4) halo(pt(0.84, -0.012, 0), 0.305, 0.48);
    }
    // Mechanical pylon between the wing and nacelle.
    bulb(lacquer, s * 1.192, -0.064, -0.34, 0.155, 0.139, 0.39, 0.59);
  }
  return { data: base.finish(), window: canopy.finish(), lights, boosters };
}

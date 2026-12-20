import { wing } from './wing.js';
import { avionics } from './avionics.js';
import { prow } from './prow.js';
import {
  armor,
  v,
  lerp,
  center,
  tau,
  sin,
  cos,
  plate,
  alloy,
  seam,
  steel,
  red,
  lamp,
  vein,
  grid,
  rotor,
  core,
  rim,
} from './armor.js';

export function nightwatchHull() {
  const tools = armor();
  const { face, bridge, inset, panel, box, circle, rod, ring, glow, strip, bolts, finish } = tools;
  const up = v(0, 1, 0),
    front = v(0, 0, 1);
  const sides = [-1, 1];
  prow(tools);
  for (const s of sides) {
    const p = (x, y, z) => v(s * x, y, z);
    const deck = (id, pts, depth = 0.032, trim = 0.055) =>
      panel(
        id,
        pts.map((q) => p(...q)),
        up,
        depth,
        trim,
      );
    wing(tools, p);
    // The intake and exhaust share the same turbine axis.
    const jet = (z, r = 0, a = 0) => p(1.74 + r * cos(a), -0.073 + r * sin(a), z);
    const section = (z, r, n = 8) => circle(jet(z), r, n, front, tau / (2 * n));
    const shell = [
      [1.779, 0.642],
      [1.731, 0.674],
      [1.426, 0.709],
      [1.172, 0.693],
      [1.11, 0.67],
      [0.611, 0.694],
      [-0.474, 0.66],
      [-0.54, 0.623],
      [-1.06, 0.607],
      [-1.171, 0.555],
      [-1.892, 0.55],
      [-1.99, 0.502],
      [-2.112, 0.51],
    ];
    for (let k = 1; k < shell.length; k++) {
      const a = section(...shell[k - 1]),
        b = section(...shell[k]);
      const material = [
        0,
        steel,
        plate,
        alloy,
        seam,
        plate,
        plate,
        seam,
        plate,
        steel,
        plate,
        seam,
        alloy,
      ][k];
      bridge(material, a, b);
      if ([2, 5, 6, 8, 10].includes(k))
        for (let j = 0; j < 8; j++) {
          const l = (j + 1) % 8;
          const points = inset([a[j], a[l], b[l], b[j]], 0.08);
          const n = center(points)
            .subtract(jet(center(points).z))
            .normalize();
          const lid = panel(j === 3 || j === 7 ? grid : material, points, n, 0.018, 0.065);
          if (k === 6 || k === 10) bolts(lid, n);
        }
    }
    // Split octagonal nacelle shrouds. Leave the central barrel exposed.
    const outer = section(1.215, 0.744),
      forward = section(1.646, 0.672);
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8;
      const shell = inset([forward[i], forward[j], outer[j], outer[i]], 0.033);
      const normal = center(shell)
        .subtract(jet(center(shell).z))
        .normalize();
      const cover = panel(i === 3 || i === 7 ? plate : alloy, shell, normal, 0.033, 0.047);
      if (i % 2 === 0) {
        bolts(cover, normal, 0.014);
        panel(plate, inset(cover, 0.27), normal, 0.009, 0.04);
      }
      if (i === 3 || i === 7) {
        const rear = section(-0.473, 0.69);
        const winglet = panel(plate, [outer[i], outer[j], rear[j], rear[i]], normal, 0.022, 0.08);
        const recess = panel(grid, inset(winglet, 0.21), normal, 0.014, 0.06);
        const a = lerp(recess[0], recess[1], 0.56),
          b = lerp(recess[3], recess[2], 0.56);
        strip(a.add(normal.scale(0.014)), b.add(normal.scale(0.014)), 0.013, 0.26);
      }
    }
    for (const [dir, z, r] of [
      [1, 1.781, 0.642],
      [-1, -2.114, 0.51],
    ]) {
      const at = (depth, radius = 0, a = 0) => jet(z - dir * (depth * 1.48 + 0.036), r * radius, a);
      const lip = (depth, radius, n = 36) => section(z - dir * depth, r * radius, n);
      bridge(plate, lip(0, 1, 8), lip(-0.009, 0.921, 8));
      bridge(steel, lip(-0.009, 0.921, 8), lip(0.014, 0.88, 8));
      bridge(seam, lip(0.014, 0.88, 8), lip(0.063, 0.864, 8));
      bridge(steel, lip(0.063, 0.864, 8), lip(0.072, 0.837, 8));
      bridge(seam, lip(0.072, 0.837, 8), lip(0.38, 0.771, 8));
      face(seam, lip(0.56, 0.822));
      if (dir === 1) {
        // An overhang casts a hard shadow above the recessed fan.
        const over = lip(-0.094, 1.044, 8),
          inner = lip(-0.092, 0.949, 8),
          root = lip(0.174, 1.135, 8);
        const throat = lip(0.072, 0.837, 8);
        for (const end of [0, 3]) face(plate, [over[end], inner[end], throat[end], root[end]]);
        for (let i = 0; i < 3; i++) {
          const patch = (a, b) => [a[i], a[i + 1], b[i + 1], b[i]];
          const cap = panel(
            i === 1 ? plate : alloy,
            patch(over, root),
            over[i].subtract(jet(z)).normalize(),
            0.022,
            0.04,
          );
          bolts(cap, up, 0.011);
          face(plate, patch(over, inner));
          face(seam, patch(inner, throat));
          rod(steel, over[i], over[i + 1], 0.006);
        }
      }
      for (let j = 0; j < 32; j++) {
        const a = (tau * j) / 32;
        const blade = [
          at(0.061, 0.815, a),
          at(0.109, 0.815, a + 0.095),
          at(0.283, 0.414, a + 0.413),
          at(0.203, 0.413, a + 0.204),
        ];
        face(rotor, blade);
        rod(j % 4 === 0 ? rim : seam, blade[0], blade[3], 0.005, 0.003, 4);
      }
      for (const [d, radius, w, id] of [
        [0.062, 0.811, 0.006, rotor],
        [0.213, 0.526, 0.006, rim],
        [0.242, 0.42, 0.014, steel],
        [0.21, 0.37, 0.01, rotor],
        [0.143, 0.21, 0.005, rim],
      ])
        ring(id, at(d), front, r * radius, w, 48);
      bridge(rotor, lip(0.405, 0.415), lip(0.264, 0.236));
      bridge(steel, lip(0.264, 0.236), lip(0.291, 0.196));
      face(core, lip(0.293, 0.196));
      for (let j = 0; j < 12; j++) {
        const a = (tau * j) / 12;
        strip(at(0.199, 0.37, a), at(0.148, 0.223, a + 0.12), 0.004, 0.018, j % 3 ? rim : red);
      }
      glow(at(-0.064), 1.34, 0.111);
      glow(at(0.131), 0.418, 0.088, 1);
      const hotPoint = at(0.141, 0.162, 0.205);
      glow(hotPoint, 0.366, 0.87, 1);
      glow(hotPoint, 0.156, 1.85, 1);
      // Short incandescent crescent reflected in the back of the fan.
      for (let j = -4; j <= 4; j++) {
        const q = j * 0.183;
        const a = at(0.157, 0.177, q - 0.09),
          b = at(0.157, 0.177, q + 0.09);
        rod(Math.abs(j) < 3 ? lamp : red, a, b, 0.009, 0.007, 6);
        glow(a, 0.139, (5 - Math.abs(j)) * 0.124);
      }
      glow(at(0.136, 0.24, 3.66), 0.134, 0.34, 1);
      for (let i = 0; i < 4; i++) {
        ring(
          i % 2 === 0 ? plate : rim,
          at(0.083 + 0.039 * i),
          front,
          r * (0.747 - 0.037 * i),
          0.006,
          48,
        );
      }
      for (let j = 0; j < 6; j++) {
        const angle = ((j + 0.04) * tau) / 6;
        const a = at(0.132, 0.267, angle),
          b = at(0.132, 0.267, angle + 0.33);
        strip(a, b, 0.009, 0.19, rim);
        glow(b, 0.114, j % 2 === 0 ? 0.293 : 0.11, 1);
      }
      for (let j = 0; j < 16; j++) {
        const angle = (j * tau) / 16;
        glow(at(0.13, 0.274, angle), 0.201, j % 4 === 0 ? 0.184 : 0.032);
        if (j % 4 === 0)
          strip(
            at(0.128, 0.264, angle - 0.157),
            at(0.128, 0.264, angle + 0.157),
            0.006,
            0.085,
            red,
          );
      }
      if (dir === -1)
        for (let j = 0; j < 92; j++) glow(at(-0.025 - (3.68 * j) / 92), 0.526, 0.099, 2, j / 92);
    }
    // The vented flange joins the nose of the wing to the nacelle.
    const flange = [
      p(2.21, 0.28, 0.938),
      p(2.44, 0.39, 0.768),
      p(2.881, 0.396, 0.567),
      p(2.675, 0.18, 0.591),
      p(2.292, 0.125, 0.72),
    ];
    const flangeTop = panel(grid, flange, p(0.44, 0.28, 0.729), 0.041, 0.076);
    bridge(plate, flangeTop, inset(flangeTop, 0.18, p(0, -0.03, 0.001)));
    for (let i = 0; i < 6; i++) {
      const a = lerp(flange[1], flange[2], i / 7 + 0.02).add(p(0.018, 0.003, 0.036));
      const b = lerp(flange[4], flange[3], i / 7 + 0.02).add(p(0.018, 0.003, 0.036));
      rod(plate, a, b, 0.012, 0.009, 5);
    }
    // Saw-toothed armor and cooling lattice between the wing and the engine.
    const gill = panel(
      vein,
      [
        p(2.326, 0.227, 1.096),
        p(2.458, 0.396, 0.791),
        p(2.917, 0.396, 0.597),
        p(2.784, 0.194, 0.746),
        p(2.42, 0.136, 0.974),
      ],
      p(0.71, 0.22, 0.66),
      0.058,
    );
    for (let j = 0; j < 8; j++) {
      const t = j / 9;
      rod(seam, lerp(gill[1], gill[2], t), lerp(gill[4], gill[3], t), 0.019, 0.012, 5);
    }
    const pauldron = panel(
      alloy,
      [
        p(2.019, 0.507, 1.77),
        p(2.318, 0.193, 1.77),
        p(2.42, 0.195, 1.532),
        p(2.185, 0.452, 1.014),
        p(2.039, 0.548, 1.302),
      ],
      p(0.7, 0.7, 0),
      0.039,
    );
    bolts(pauldron, p(0.7, 0.7, 0), 0.015);
    const rail = panel(
      plate,
      [
        p(2.276, -0.48, 1.559),
        p(2.415, -0.245, 1.417),
        p(2.466, -0.19, 0.932),
        p(2.32, -0.39, 0.53),
        p(2.195, -0.541, 0.746),
      ],
      p(0.84, -0.54, 0),
      0.038,
    );
    bolts(rail, p(0.84, -0.54, 0));
    strip(p(2.339, -0.421, 1.324), p(2.405, -0.346, 0.842), 0.014, 0.49);
    // Ribbed engine spines, cheek armor and belly runners.
    box(seam, p(1.74, 0.561, 0.03), 0.494, 0.204, 2.695);
    const track = deck(
      alloy,
      [
        [1.565, 0.639, 1.723],
        [1.916, 0.639, 1.723],
        [1.932, 0.682, 0.6],
        [1.84, 0.704, -1.025],
        [1.412, 0.704, -1.025],
        [1.377, 0.682, 0.6],
      ],
      0.045,
    );
    bolts(track, up);
    deck(grid, [
      [1.555, 0.692, 1.074],
      [1.745, 0.692, 1.074],
      [1.804, 0.751, -0.32],
      [1.478, 0.751, -0.32],
    ]);
    for (let k = 0; k < 7; k++)
      box(plate, p(1.65, 0.714 + 0.008 * k, 0.87 - 0.116 * k), 0.216, 0.025, 0.06);
    for (let i = 0; i < 3; i++) {
      const x = 1.65 + (i - 1) * 0.085;
      rod(plate, p(x, 0.7, 1.223), p(x, 0.706, 1.079), 0.021, 0.021);
    }
    box(seam, p(1.74, 0.63, 1.699), 0.366, 0.123, 0.107);
    strip(p(1.611, 0.638, 1.761), p(1.867, 0.638, 1.761), 0.016, 0.81);
    const bracket = deck(
      plate,
      [
        [1.129, 0.821, 0.144],
        [1.447, 0.766, 0.496],
        [1.932, 0.727, 0.237],
        [2.151, 0.623, -0.61],
        [1.738, 0.688, -0.914],
        [1.176, 0.819, -0.803],
      ],
      0.062,
    );
    bolts(bracket, up, 0.013);
    const seat = deck(
      plate,
      [
        [1.502, 0.787, 0.023],
        [1.705, 0.795, 0.068],
        [2.082, 0.724, -0.061],
        [2.144, 0.676, -0.621],
        [1.546, 0.709, -0.613],
      ],
      0.034,
    );
    bolts(seat, up);
    box(plate, p(1.789, 0.77, -0.332), 0.479, 0.218, 0.444, 0.21);
    box(plate, p(1.674, 0.705, -0.808), 0.548, 0.278, 0.506, 0.21);
    for (let i = 0; i < 4; i++) {
      const z = 0.681 - i * 0.164;
      box(seam, p(1.697, 0.749, z), 0.231, 0.035, 0.083);
      rod(steel, p(1.631, 0.769, z), p(1.76, 0.769, z), 0.016, 0.016, 6);
    }
    for (let j = 0; j < 5; j++)
      box(plate, p(1.368, 0.767, -0.336 - j * 0.085), 0.232, 0.097, 0.05, 0.1);
    strip(p(0.677, 0.006, -2.22), p(0.242, 0.006, -2.22), 0.014, 0.22);
  }
  box(plate, v(0, 0.551, -1.04), 1.96, 0.38, 1.763, 0.24);
  box(alloy, v(0, 0.757, -0.924), 1.46, 0.29, 1.622, 0.24);
  for (const s of sides) {
    for (let i = 0; i < 3; i++) {
      const y = 0.448 + 0.129 * i;
      box(seam, v(s * 0.51, y, -1.949 + 0.106 * i), 0.672, 0.117, 0.392);
      for (let k = 0; k < 8; k++)
        box(plate, v(s * (0.261 + 0.069 * k), y, -2.146 + 0.106 * i), 0.043, 0.077, 0.054);
    }
    box(plate, v(s * 0.488, 0.777, -1.884), 0.67, 0.082, 0.131);
    strip(v(s * 0.196, 0.783, -1.956), v(s * 0.775, 0.783, -1.956), 0.014, 0.24, red);
    for (let i = 0; i < 6; i++)
      box(plate, v(s * 0.82, 0.798, -0.17 - i * 0.096), 0.23, 0.096, 0.071);
  }
  box(plate, v(0, 0.922, -0.351), 1.51, 0.175, 0.685, 0.19);
  for (let j = 0; j < 4; j++)
    box(j % 2 ? alloy : seam, v(0, 0.932 + j * 0.053, -0.889), 0.555, 0.047, 0.371, 0.1);
  avionics(tools);
  for (const s of sides) {
    box(plate, v(s * 1.09, 0.53, -1.206), 0.606, 0.29, 0.866, 0.29);
    for (let i = 0; i < 6; i++)
      box(alloy, v(s * 1.01, 0.709, -1.18 - i * 0.098), 0.306, 0.087, 0.065);
    for (let i = 0; i < 4; i++)
      box(plate, v(s * 0.424, -0.032 + i * 0.082, -2.216), 0.616, 0.043, 0.115);
  }
  box(grid, v(0, -0.16, -2.209), 0.374, 0.444, 0.063);
  for (const s of sides)
    strip(v(s * 0.11, -0.293, -2.254), v(s * 0.11, 0.015, -2.254), 0.012, 0.13);
  return finish();
}

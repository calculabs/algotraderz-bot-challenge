import {
  v,
  tau,
  cos,
  sin,
  plate,
  alloy,
  steel,
  seam,
  grid,
  red,
  rim,
  lamp,
  beacon,
  radar,
  screen,
} from './armor.js';

export function avionics(tools) {
  const { face, bridge, box, panel, bolts, rod, ring, circle, strip, glow, mount } = tools;
  const up = v(0, 1, 0),
    front = v(0, 0, 1);
  // Fixed foot, bearing race, pivot and rotating saddle. The saddle is
  // narrower than the optical head so the shadow gap is visible end-on.
  function pedestal(x, z, y, top, r) {
    const at = (h) => v(x, y + (top - y) * h, z);
    for (const [id, a, b, r1, r2] of [
      [seam, 0, 0.15, 1.15, 1.15],
      [alloy, 0.15, 0.23, 1.15, 1.02],
      [plate, 0.23, 0.34, 1.02, 1.02],
      [seam, 0.34, 0.77, 0.59, 0.59],
      [alloy, 0.77, 0.87, 0.67, 0.9],
      [plate, 0.87, 1, 0.91, 0.91],
    ])
      rod(id, at(a), at(b), r * r1, r * r2, 16);
    if (top - y > 0.4) {
      for (const t of [0.43, 0.5, 0.56, 0.73])
        rod(alloy, at(t), at(t + 0.046), r * 0.613, r * 0.607, 12);
      rod(
        steel,
        at(0.372).add(v(r * 0.51, 0, r * 0.31)),
        at(0.756).add(v(r * 0.51, 0, r * 0.31)),
        0.008,
        0.006,
        6,
      );
    }
    rod(steel, at(0.385), at(0.453), r * 0.606, r * 0.606, 20);
    for (let j = 0; j < 10; j++) {
      const t = (tau * j) / 10;
      const offset = v(cos(t) * r * 0.59, 0, sin(t) * r * 0.59);
      rod(alloy, at(0.46).add(offset), at(0.725).add(offset), 0.006, 0.006, 4);
    }
    ring(plate, at(0.68), up, r * 0.612, 0.008, 16);
    for (let j = 0; j < 6; j++) {
      const t = (tau * j) / 6;
      const a = at(0.35).add(v(cos(t) * 0.858 * r, 0, sin(t) * 0.858 * r));
      rod(steel, a, a.add(v(0, 0.005, 0)), r * 0.055, r * 0.055, 6);
    }
  }

  // Hollow, chamfered case. The face is set back behind the lip so each
  // individual lens can sit inside its own socket without protruding.
  function instrument(c, w, h, d, pitch, yaw, type) {
    const optic = type === 'optic',
      array = type === 'array';
    mount(c, pitch, yaw, () => {
      const at = (x, y, z) => c.add(v(x * w, y * h, z * d));
      const section = (z, inset, cut) => {
        const X = 0.5 - (inset * h) / w,
          Y = 0.5 - inset,
          B = (cut * h) / w;
        return [
          [-X + B, Y],
          [X - B, Y],
          [X, Y - cut],
          [X, -Y + cut],
          [X - B, -Y],
          [-X + B, -Y],
          [-X, -Y + cut],
          [-X, Y - cut],
        ].map(([x, y]) => at(x, y, z));
      };
      const back = section(-0.5, 0.047, 0.18),
        shell = section(-0.41, 0, 0.184);
      const lip = section(0.427, 0, 0.184),
        edge = section(0.5, 0.049, 0.15);
      const bezel = section(0.5, 0.098, 0.138),
        well = section(optic ? 0.287 : 0.388, 0.121, 0.128);
      face(plate, back);
      bridge(alloy, back, shell);
      bridge([plate, alloy, plate, alloy, seam, plate, plate, alloy], shell, lip);
      bridge([alloy, steel, steel, alloy, plate, alloy, steel, steel], lip, edge);
      bridge(plate, edge, bezel);
      bridge(seam, bezel, well);
      face(seam, well);
      const roof = panel(
        plate,
        [at(-0.38, 0.5, 0.254), at(0.38, 0.5, 0.254), at(0.35, 0.5, -0.4), at(-0.35, 0.5, -0.4)],
        up,
        0.01,
        0.055,
      );
      bolts(roof, up, 0.009);
      for (let j = -1; j <= 1; j++)
        box(seam, at(j * 0.084, 0.5 + 0.011 / h, -0.066), w * 0.039, 0.004, d * 0.242);
      if (optic) {
        ring(plate, at(0, 0.5 + 0.012 / h, -0.066), up, 0.087, 0.006, 20);
        for (let i = 0; i < 3; i++)
          box(rim, at((i - 1) * 0.043, 0.5 + 0.013 / h, -0.066), 0.009, 0.003, 0.025);
      }
      for (const sign of [-1, 1]) {
        const out = v(sign, 0, 0);
        const cheek = panel(
          alloy,
          [
            at(sign * 0.5, 0.306, 0.294),
            at(sign * 0.5, 0.306, -0.36),
            at(sign * 0.5, -0.282, -0.364),
            at(sign * 0.5, -0.293, 0.34),
          ],
          out,
          0.015,
          0.079,
        );
        bolts(cheek, out, 0.008);
        for (const k of [-1, 0, 1]) {
          const pos = at(sign * (0.5 + 0.016 / w), 0, k * 0.145);
          box(seam, pos, 0.008, h * 0.277, d * 0.09);
          if (optic) box(rim, pos.add(out.scale(0.005)), 0.004, 0.009, d * 0.048);
        }
      }
      box(grid, at(0, 0, -0.51), w * 0.709, h * 0.604, 0.015);
      if (optic) {
        for (const i of [-1, 0, 1]) {
          const p = at(i * 0.259, 0, 0.287);
          const axis = (z) => p.add(v(0, 0, z));
          const rimLoop = (z, r) => circle(axis(z), r, 24, front);
          const sections = [
            [0, 0.09],
            [0.051, 0.09],
            [0.063, 0.079],
            [0.063, 0.069],
            [0.037, 0.066],
            [0.042, 0.055],
            [0.057, 0.043],
            [0.061, 0.019],
          ];
          const finish = [plate, alloy, plate, seam, rim, seam, rim];
          for (let j = 0; j < finish.length; j++)
            bridge(finish[j], rimLoop(...sections[j]), rimLoop(...sections[j + 1]));
          face(red, rimLoop(0.061, 0.019));
          ring(steel, axis(0.063), front, 0.076, 0.0035, 24);
          ring(rim, axis(0.058), front, 0.044, 0.003, 24);
          const glint = axis(0.064).add(v(0.013, 0.011, 0));
          rod(lamp, glint, glint.add(v(0, 0, 0.003)), 0.009, 0.007, 8);
          glow(glint, 0.052, 1.43, 1);
          glow(axis(0.065), 0.143, 0.67);
          glow(axis(0.064).add(v(-0.025, -0.012, 0)), 0.039, 1.28, 1);
        }
      } else {
        // The rear panel uses a divided display. The side banks have
        // vertical emitters behind separate slotted shutters.
        const count = array ? 4 : 3;
        for (let i = 0; i < count; i++) {
          const x = ((i - (count - 1) / 2) * 0.808) / count;
          box(screen, at(x, 0, 0.403), (w * 0.738) / count, h * 0.649, 0.008);
          if (array) {
            for (let j = 0; j < 4; j++) {
              const a = at(x - 0.06 + 0.039 * j, 0.11, 0.448);
              box((j + i) % 3 ? rim : seam, a, 0.018, 0.028 + 0.014 * ((i + j) % 3), 0.006);
            }
            box(seam, at(x, 0.008, 0.449), w * 0.195, 0.014, 0.009);
            strip(
              at(x - 0.079, -0.22, 0.449),
              at(x + 0.072, -0.22, 0.449),
              0.004,
              0.083,
              i % 2 ? rim : red,
            );
          } else {
            strip(at(x, -0.302, 0.449), at(x, 0.313, 0.449), 0.007, 0.183, red);
            for (let k = -2; k <= 2; k++) {
              const y = k * 0.115;
              box(plate, at(x, y, 0.475), w * 0.229, h * 0.031, 0.009);
              if (k !== 0)
                box(
                  k % 2 === 0 ? red : lamp,
                  at(x + 0.01, y + 0.027, 0.466),
                  w * 0.034,
                  0.006,
                  0.006,
                );
              rod(
                rim,
                at(x - 0.081, y + 0.036, 0.45),
                at(x + 0.059, y + 0.012, 0.45),
                0.002,
                0.002,
                4,
              );
            }
          }
        }
      }
    });
  }

  pedestal(0, 0.154, 1.18, 1.366, 0.223);
  for (const sign of [-1, 1]) {
    const x = sign * 0.388;
    for (let k = 0; k < 3; k++) {
      const z = 0.065 - 0.07 * k;
      box(seam, v(x, 1.209, z), 0.098, 0.014, 0.038);
      box(alloy, v(x, 1.215, z), 0.041, 0.007, 0.013);
    }
  }
  instrument(v(0, 1.482, 0.154), 0.778, 0.261, 0.43, -0.057, -0.101, 'optic');
  // Each side of the collar is at a different height from the wings.
  for (const s of [-1, 1]) {
    const x = s * 1.833;
    pedestal(x, -0.252, 0.846, 1.016, 0.147);
    instrument(v(x, 1.086, -0.252), 0.514, 0.187, 0.273, -0.191, s * 0.28, 'wing');
    const inner = s * 1.008;
    box(plate, v(inner, 0.858, -0.905), 0.38, 0.213, 0.483, 0.206);
    pedestal(inner, -0.905, 0.948, 1.111, 0.129);
    instrument(v(inner, 1.187, -0.905), 0.422, 0.216, 0.321, -0.205, -s * 0.222, 'inboard');
  }
  pedestal(-1.018, -1.338, 0.705, 1.541, 0.182);
  instrument(v(-1.018, 1.662, -1.338), 0.805, 0.328, 0.182, -0.194, -0.315, 'array');

  // Telescoping whip antennas and two short receiver stubs.
  for (let i = 0; i < 3; i++) {
    const y = 1.076 + i * 0.065;
    box(plate, v(0, y, -0.582), 0.97, 0.049, 0.616, 0.24);
    box(seam, v(0, y + 0.029, -0.582), 0.98, 0.02, 0.71, 0.22);
    for (const side of [-1, 1]) box(alloy, v(side * 0.479, y, -0.373), 0.186, 0.038, 0.351, 0.24);
  }
  box(plate, v(0.074, 1.017, -1.419), 1.18, 0.273, 0.583, 0.15);
  box(alloy, v(0.074, 1.166, -1.419), 1.21, 0.062, 0.622, 0.23);
  // Ribbed forward bulkhead behind the bearing, with two inset connector banks.
  box(plate, v(0, 1.122, -0.345), 1.032, 0.203, 0.194, 0.192);
  for (const s of [-1, 1]) {
    box(seam, v(s * 0.343, 1.128, -0.238), 0.26, 0.129, 0.032, 0.16);
    for (let i = 0; i < 5; i++) {
      const x = s * (0.247 + i * 0.048);
      box(alloy, v(x, 1.126, -0.217), 0.021, 0.096, 0.018, 0.192);
      box(i === 1 ? rim : plate, v(x, 1.127, -0.204), 0.013, 0.029, 0.009);
    }
    box(plate, v(s * 0.431, 1.228, -0.366), 0.176, 0.028, 0.191, 0.096);
    for (let j = 0; j < 3; j++)
      box(grid, v(s * 0.431, 1.244, -0.431 + j * 0.058), 0.119, 0.01, 0.026);
  }
  function mast(x, z, height, r, short = false) {
    const a = (y) => v(x, y, z - 0.25 * Math.max(0, y - 1.2));
    for (const [i, scale] of [1.26, 1.02, 0.81, 0.632].entries()) {
      const y = 1.187 + i * 0.056;
      rod(plate, a(y), a(y + 0.056), r * scale, r * (scale - 0.038), 10);
      rod(alloy, a(y + 0.048), a(y + 0.057), r * scale, r * scale, 10);
    }
    rod(alloy, a(1.39), a(1.508), r * 0.56, r * 0.344, 10);
    rod(
      short ? plate : steel,
      a(1.456),
      a(height),
      short ? 0.024 : 0.01,
      short ? 0.016 : 0.0048,
      10,
    );
    strip(a(height - 0.016), a(height + (short ? 0.002 : 0.041)), short ? 0.008 : 0.01, 0, beacon);
    glow(a(height), short ? 0.04 : 0.102, short ? 0.346 : 1.25, 3);
  }
  mast(-0.412, -1.544, 2.031, 0.083);
  mast(0.033, -1.459, 2.414, 0.112);
  mast(0.313, -1.531, 1.711, 0.068, true);
  mast(0.534, -1.412, 1.682, 0.062, true);

  // A shallow dish with a tapered feed and a pair of concentric hoops.
  const axis = v(0.375, 0.916, 0.11).normalize();
  const d0 = v(0.97, 1.726, -1.569);
  const dish = (t) => d0.add(axis.scale(t));
  pedestal(d0.x, d0.z, 0.693, 1.648, 0.132);
  rod(plate, dish(-0.151), dish(0.001), 0.079, 0.128, 12);
  const rimLoop = circle(dish(0.061), 0.335, 40, axis);
  let last = circle(dish(0), 0.025, 40, axis);
  for (let i = 1; i <= 5; i++) {
    const a = i / 5,
      next = circle(dish(0.061 * a * a), 0.335 * a, 40, axis);
    bridge(radar, last, next);
    last = next;
  }
  ring(steel, dish(0.061), axis, 0.335, 0.005, 40);
  ring(plate, dish(0.033), axis, 0.24, 0.005, 36);
  for (let j = 0; j < 40; j += 5) rod(plate, rimLoop[j], dish(-0.007), 0.004, 0.009, 4);
  for (let j = 0; j < 40; j += 10) rod(alloy, rimLoop[j], dish(0.123), 0.004, 0.003, 5);
  strip(rimLoop[0], rimLoop[20], 0.004, 0.181, lamp);
  rod(plate, dish(0.094), dish(0.134), 0.026, 0.017);
  glow(dish(0.138), 0.072, 0.66, 1);
}

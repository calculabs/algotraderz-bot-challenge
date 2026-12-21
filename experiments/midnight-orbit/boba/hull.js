import { combFur } from './fur.js';
import { dockyard, v, sin, cos, PI, tau, mix, lerp, spline } from '../aevum/dockyard.js';
import { tanks, section, nozzleCant, outlet } from './shape.mjs';
import { lightGeometry } from '../nightwatch/armor.js';

const ivory = 0,
  mint = 1,
  gold = 2,
  pink = 3,
  liner = 4,
  neon = 5,
  straw = 6,
  cream = 7,
  black = 8,
  eye = 9,
  glint = 10,
  nose = 11,
  tongue = 12,
  mouth = 13,
  dial = 14,
  leather = 15,
  glass = 16,
  tea = 17,
  surface = 18,
  fin = 19,
  pearl = 20,
  innerEar = 21,
  star = 22;
const circle = (p, r, a) => p.add(v(r * cos(a), r * sin(a), 0));
const along = (p, r, a) => p.add(v(r * cos(a), 0, r * sin(a)));
function ball(b, m, p, x, y = x, z = x, tilt = 0, n = 32) {
  b.sheet(m, n, n / 2, (t, u) => {
    const a = (u - 0.5) * PI * 0.99999,
      dx = x * cos(a) * sin(t * tau),
      dy = y * sin(a);
    return p.add(
      v(dx * cos(tilt) - dy * sin(tilt), dx * sin(tilt) + dy * cos(tilt), z * cos(a) * cos(t * tau)),
    );
  });
}
function stud(b, p, r = 0.023) {
  ball(b, gold, p, r, r, r, 0, 10);
}
function collar(b, p, r, m, h) {
  b.sheet(m, 80, 4, (t, u) => along(p.add(v(0, h * (u - 0.5), 0)), r + 0.012 * sin(u * PI), tau * t));
  for (const s of [-1, 1])
    b.pipe(gold, 80, (t) => along(p.add(v(0, h * s * 0.5, 0)), r, t * tau), 0.015);
}
function tankPoint(tank, t, a, extra = 0) {
  const [y, r] = section(tank, t);
  // Flatten just the crown into a smooth seat for the cockpit.
  const h = y + r * cos(a);
  const softness = 0.121 + 0.101 * Math.exp(-(((t - 0.124) / 0.088) ** 2));
  const crown = tank.x ? h : 1.249 - softness * Math.log1p(Math.exp((1.249 - h) / softness));
  return v(tank.x + (r + extra) * sin(a), crown + extra * cos(a), tank.z - t * tank.length);
}
function tankSkin(tank) {
  const outer = dockyard(),
    inner = dockyard(),
    pool = dockyard();
  const at = (t) => 0.5 - 0.49999 * cos(PI * t);
  const end = tank.x ? 1 : 0.999;
  // Clockwise from the top, then bow to stern. Normals point out.
  for (const [batch, m, k] of [
    [outer, glass, 1],
    [inner, tea, 0.985],
  ]) {
    batch.sheet(m, 112, 100, (u, t) => {
      const f = at(t) * end;
      return tankPoint(tank, f, tau * u, section(tank, f)[1] * (k - 1));
    });
  }
  // The vertex shader lifts this grid to the animated waterline. Clip
  // against the cross section in the fragment shader for a watertight rim.
  pool.sheet(
    surface,
    68,
    144,
    (u, t) => {
      const f = at(t) * end,
        [y, r] = section(tank, f);
      return v(tank.x + 0.985 * r * (2 * u - 1), y, tank.z - tank.length * f);
    },
    (_, t) => section(tank, at(t) * end)[1] * 0.985,
  );
  return { shell: outer.finish().data, wall: inner.finish().data, top: pool.finish().data };
}
// Each station gives a longitudinal fraction, angle down the side, and
// half-width in model units. Offset perpendicular to the 3D tangent on the
// hull, so the enamel flares around a corner without lifting off the glass.
function rail(b, side, stations, material, height, lamps = []) {
  const tank = tanks[0],
    n = (stations.length - 1) * 12;
  function at(t, u = 0, lift = 0) {
    const k = t * (stations.length - 1);
    const [f, a, width] = spline(stations, k);
    const [f0, a0] = spline(stations, Math.max(0, k - 0.002));
    const [f1, a1] = spline(stations, Math.min(stations.length - 1, k + 0.002));
    const [, r] = section(tank, f);
    const [y0, r0] = section(tank, f - 0.0005),
      [y1, r1] = section(tank, f + 0.0005);
    const ds = Math.hypot(tank.length, 1000 * (r1 - r0 + (y1 - y0) * cos(a)));
    const heading = Math.atan2((a1 - a0) * r, (f1 - f0) * ds);
    const w = width * u;
    return tankPoint(
      tank,
      f - (sin(heading) * w) / ds,
      side * (a + (cos(heading) * w) / r),
      height + lift + 0.021 * (1 - u * u),
    );
  }
  b.sheet(material, n, 10, (t, u) => at(t, 2 * u - 1));
  for (const e of [-1, 1]) {
    b.pipe(gold, n, (t) => at(t, e), 0.013, 8);
    b.sheet(gold, n, 2, (t, u) => at(t, e, -u * (height + 0.003)));
  }
  for (const [i, j] of lamps) {
    const line = (t) => at(mix(i, j, t) / (stations.length - 1), 0, 0.008);
    b.pipe(gold, 18, line, 0.029, 10);
    b.pipe(
      neon,
      18,
      (t) => at(mix(i + 0.035, j - 0.035, t) / (stations.length - 1), 0, 0.025),
      0.017,
      10,
    );
    b.glow(line(0.5), 0.36, 0.73);
  }
}
// The edge of the saddle doubles as the top of each glass window.
// The two spans left untrimmed here continue directly down the pillars.
function crown(b, glazing) {
  const profile = [
    [0.0025, 0.498],
    [0.009, 0.261],
    [0.027, 0.151],
    [0.059, 0.111],
    [0.11, 0.092],
    [0.158, 0.092],
    [0.194, 0.148],
    [0.224, 0.242],
    [0.248, 0.372],
    [0.278, 0.543],
    [0.313, 0.668],
    [0.359, 0.743],
    [0.404, 0.758],
    [0.451, 0.746],
    [0.503, 0.702],
    [0.562, 0.741],
    [0.638, 0.888],
    [0.71, 1.013],
    [0.778, 1.092],
    [0.831, 1.054],
    [0.877, 1.02],
    [0.945, 1.014],
    [0.99, 0.954],
  ];
  const n = profile.length - 1;
  const slotStart = 14.875,
    slotLength = 4.625;
  const cap = (k, u, h = 0) => {
    const [f, a] = spline(profile, k);
    // Carry the centre strip around the very tip onto the brass cap.
    if (k < 1) {
      const [tip, span] = profile[1];
      const end = tankPoint(tanks[0], tip, u * span, 0.022 + 0.016 * (1 - u * u) + h);
      const start = v(0.119 * u, -0.449, tanks[0].z + 0.021 + 0.014 * (1 - u * u) + h);
      const p = lerp(start, end, k);
      p.z += 0.116 * k * (1 - k);
      return p;
    }
    return tankPoint(tanks[0], f, u * a, 0.022 + 0.016 * (1 - u * u) + h);
  };
  // Cut an almond-shaped skylight on each side between the dorsal fin
  // and the top of the rear window. The clear tank itself forms the pane.
  function slot(k) {
    const t = Math.max(0, Math.min(1, (k - slotStart) / slotLength));
    const half = 0.288 * Math.sqrt(4 * t * (1 - t)) * (1.23 - 0.73 * t);
    return [0.565 - half, 0.565 + half];
  }
  for (const s of [-1, 1]) {
    for (const i of [0, 1]) {
      b.sheet(ivory, n * 16, 16, (t, u) => {
        const k = t * n,
          [a, c] = slot(k);
        return cap(k, s * (i ? mix(c, 1, u) : a * u));
      });
      const lip = (t, h = 0) => {
        const k = slotStart + slotLength * (0.5 - 0.5 * cos(PI * t));
        return cap(k, s * slot(k)[i], h);
      };
      b.pipe(gold, 96, (t) => lip(t), 0.011, 8);
      b.sheet(gold, 96, 3, (t, u) => lip(t, -u * 0.03));
    }
    glazing.sheet(
      glass,
      96,
      12,
      (t, u) => {
        const k = slotStart + slotLength * (0.5 - 0.5 * cos(PI * t));
        const [a, c] = slot(k);
        return cap(k, s * mix(a, c, u), -0.014 + 0.017 * sin(PI * u));
      },
      1,
    );
    for (const [start, end] of [
      [0, 12],
      [14, 16],
      [18, n],
    ]) {
      const steps = (end - start) * 16;
      const edge = (t, h = 0) => cap(mix(start, end, t), s, h);
      b.pipe(gold, steps, (t) => edge(t), 0.012, 10);
      b.sheet(gold, steps, 3, (t, u) => edge(t, -u * 0.027));
    }
    const ridge = (t, u, h = 0) => {
      const k = mix(13, n, t);
      return cap(k, s * mix(0.08, slot(k)[0] - 0.02, u), 0.006 + 0.012 * sin(PI * u) + h);
    };
    b.sheet(mint, 144, 12, (t, u) => ridge(t, u));
    for (const t of [0.103, 0.31, 0.737, 0.835]) stud(b, ridge(t, 0.56), 0.018);
    const lamp = (t, h) => cap(15.614 + t * 0.738, s * 0.686, h);
    b.pipe(gold, 24, (t) => lamp(t, -0.038), 0.035, 10);
    b.pipe(neon, 24, (t) => lamp(0.043 + 0.914 * t, -0.006), 0.018, 10);
    b.glow(lamp(0.5, 0.033), 0.323, 0.64);

    // Each row describes both sides of the jamb on the curved tank.
    // The first row follows the saddle exactly, with no horizontal seam.
    function jamb(k, rows, insert = false) {
      const jambPoint = (t, u, h = 0) => {
        const step = t * (rows.length - 1);
        const [f, a, g, c] = spline(rows, step);
        const blend = Math.max(0, 1 - step);
        const [rf, ra] = spline(profile, k + 2 * u);
        const height = 0.022 + 0.016 * sin(PI * u) * (1 - blend);
        return tankPoint(
          tanks[0],
          mix(mix(f, g, u), rf, blend),
          s * mix(mix(a, c, u), ra, blend),
          height + h,
        );
      };
      b.sheet(ivory, 96, 16, (t, u) => jambPoint(t, u));
      for (const e of [0, 1]) {
        b.pipe(gold, 96, (t) => jambPoint(t, e), 0.012, 10);
        b.sheet(gold, 96, 3, (t, u) => jambPoint(t, e, -u * 0.027));
      }
      if (insert) b.sheet(mint, 96, 12, (t, u) => jambPoint(t, 0.26 + 0.68 * u, 0.004));
      stud(b, jambPoint(0.16, 0.52, 0.005), 0.016);
    }
    jamb(
      12,
      [
        [...profile[12], ...profile[14]],
        [0.427, 0.764, 0.478, 0.741],
        [0.44, 0.805, 0.462, 0.811],
        [0.441, 0.891, 0.46, 0.902],
        [0.429, 1.103, 0.448, 1.105],
        [0.416, 1.388, 0.433, 1.395],
        [0.406, 1.704, 0.423, 1.714],
        [0.391, 1.995, 0.409, 2.018],
        [0.373, 2.195, 0.393, 2.234],
        [0.332, 2.377, 0.345, 2.45],
      ],
      true,
    );
    jamb(16, [
      [...profile[16], ...profile[18]],
      [0.675, 0.938, 0.761, 1.089],
      [0.703, 1.04, 0.746, 1.118],
      [0.72, 1.157, 0.742, 1.193],
      [0.724, 1.32, 0.745, 1.35],
      [0.716, 1.56, 0.737, 1.61],
      [0.679, 1.799, 0.701, 1.872],
      [0.63, 2.01, 0.649, 2.103],
      [0.562, 2.15, 0.571, 2.299],
    ]);
  }
  for (const k of [1.62, 5.59]) stud(b, cap(k, 0, 0.003), 0.015);
}
function frame(b, glazing) {
  crown(b, glazing);
  for (const s of [-1, 1]) {
    rail(
      b,
      s,
      [
        [0.565, 2.226, 0.079],
        [0.483, 2.354, 0.077],
        [0.412, 2.383, 0.066],
        [0.365, 2.404, 0.079],
        [0.338, 2.417, 0.079],
        [0.257, 2.485, 0.106],
        [0.176, 2.555, 0.108],
        [0.095, 2.621, 0.091],
        [0.034, 2.826, 0.067],
        [0.004, 2.864, 0.061],
      ],
      ivory,
      0.023,
      [
        [4.41, 5.23],
        [5.78, 6.51],
        [7.03, 7.76],
      ],
    );
    rail(
      b,
      s,
      [
        [0.567, 2.214, 0.074],
        [0.651, 2.308, 0.066],
        [0.727, 2.385, 0.055],
        [0.815, 2.519, 0.058],
        [0.901, 2.525, 0.066],
        [0.971, 2.326, 0.059],
      ],
      ivory,
      0.018,
      [[2.24, 3.04]],
    );
    rail(
      b,
      s,
      [
        [0.442, 2.351, 0.082],
        [0.473, 2.227, 0.065],
        [0.507, 2.04, 0.057],
        [0.536, 1.82, 0.081],
        [0.546, 1.711, 0.131],
      ],
      ivory,
      0.017,
    );
  }
  const belly = [
    [0.003, 0.278],
    [0.034, 0.315],
    [0.095, 0.521],
    [0.176, 0.588],
    [0.257, 0.657],
    [0.338, 0.725],
    [0.412, 0.759],
    [0.483, 0.788],
    [0.564, 0.916],
    [0.651, 0.834],
    [0.727, 0.757],
    [0.815, 0.623],
    [0.901, 0.617],
    [0.971, 0.816],
  ];
  b.sheet(mint, 136, 26, (t, u) => {
    const [f, a] = spline(belly, t * (belly.length - 1));
    return tankPoint(tanks[0], f, PI + (2 * u - 1) * a, 0.011);
  });
  const nose = v(0, section(tanks[0], 0)[0] - 0.412, tanks[0].z - 0.118);
  // Rake the cap down into the rounded lower bow.
  b.deform((p) => {
    const { x, y, z } = p.subtract(nose),
      a = 0.443;
    return nose.add(v(x, y * cos(a) - z * sin(a), z * cos(a) + y * sin(a)));
  });
  ball(b, ivory, nose, 0.399, 0.393, 0.151);
  b.pipe(gold, 72, (t) => circle(nose, 0.391, t * tau), 0.028, 12);
  b.pipe(gold, 72, (t) => circle(nose.add(v(0, 0, 0.082)), 0.336, t * tau), 0.011, 10);
  for (let j = 0; j < 8; j++) stud(b, circle(nose, 0.391, (j * tau) / 8).add(v(0, 0, 0.026)), 0.012);
  b.deform((p) => p);
  const socket = (t, u) =>
    tankPoint(
      tanks[0],
      0.948 + 0.032 * u + 0.006 * cos(2 * t * tau),
      t * tau,
      0.05 - 0.014 * sin(PI * u),
    );
  b.sheet(ivory, 80, 12, socket);
  for (const u of [0, 1]) b.pipe(gold, 80, (t) => socket(t, u), 0.012);
}
// The same transverse axis carries the enamel arm, glass reservoir and
// outward-facing nozzle. Both engines are mirrored across the centreline.

function motor(b, tank) {
  const { x, y, z, length } = tank,
    s = Math.sign(x),
    center = Math.abs(x),
    cz = z - length / 2;
  const point = (d, r = 0, t = 0) => {
    const cant = d > center ? nozzleCant : 0;
    const radial = r * sin(t * tau),
      along = d - center;
    return v(
      s * (center + along * cos(cant) + radial * sin(cant)),
      y + r * cos(t * tau),
      cz + radial * cos(cant) - along * sin(cant),
    );
  };
  const band = (material, d0, d1, r0, r1, bevel = 0.012) => {
    b.sheet(material, 72, 10, (t, u) => point(mix(d0, d1, u), mix(r0, r1, u) + bevel * sin(u * PI), t));
  };
  const bead = (d, r, m = gold, w = 0.014) => b.pipe(m, 72, (t) => point(d, r, t), w, 10);
  const mount = section(tanks[0], (tanks[0].z - cz) / tanks[0].length)[1];
  ball(b, ivory, point(mount), 0.137, 0.34, 0.367);
  band(mint, mount + 0.046, mount + 0.145, 0.32, 0.279);
  bead(mount + 0.139, 0.279);
  for (let i = 0; i < 6; i++) stud(b, point(mount + 0.142, 0.24, i / 6), 0.021);
  const hub = center - length / 2;
  band(mint, mount + 0.116, hub, 0.188, 0.189);
  for (const a of [0.25, 0.75])
    b.sheet(ivory, 18, 8, (t, u) => point(mix(mount + 0.132, hub, t), 0.204, a + (u - 0.5) * 0.111));
  band(ivory, hub - 0.091, hub + 0.055, 0.221, 0.308);
  bead(hub - 0.09, 0.221);
  bead(hub + 0.044, 0.302, gold, 0.024);
  const d = center + 0.672;
  band(gold, d, d + 0.109, 0.48, 0.447);
  bead(d, 0.473, gold, 0.028);
  band(liner, d + 0.103, d + 0.285, 0.445, 0.39);
  band(gold, d + 0.113, d + 0.25, 0.451, 0.411, 0.016);
  bead(d + 0.118, 0.45);
  bead(d + 0.257, 0.41);
  bead(d + 0.293, 0.39, gold, 0.023);
  for (let j = 0; j < 12; j++) stud(b, point(d + 0.19, 0.448, j / 12), 0.013);
  band(liner, d + 0.294, d + 0.185, 0.38, 0.193);
  for (let j = 0; j < 28; j++) {
    b.sheet(neon, 8, 3, (t, u) =>
      point(d + 0.301 - 0.079 * t, 0.369 - 0.16 * t, j / 28 + 0.012 * u + 0.014 * t),
    );
  }
  for (const [depth, r] of [
    [0.299, 0.372],
    [0.277, 0.315],
    [0.259, 0.253],
  ])
    bead(d + depth, r, neon, 0.019);
  band(pink, d + 0.208, d + 0.239, 0.221, 0.179);
  bead(d + 0.24, 0.192, neon, 0.014);
  band(neon, d + 0.24, d + 0.198, 0.2, 0);
  b.glow(point(d + 0.323), 1.32, 1.34);
  // Sample the nozzle axis in the existing light batch. The glow
  // shader bends the overlapping sections aft as the jet accelerates.
  for (let i = 0; i < 56; i++) {
    const t = i / 55;
    const travel = 2.3 * t - .87 * t * t;
    const p = point(d + .317 + travel);
    p.z -= 2.35 * t * t;
    b.glow(p, .64 - .35 * t, t, 1);
  }
}
function bellyStraw(frame) {
  // Seat the socket normal to the belly and sweep the open end aft.
  const seat = (f) => tankPoint(tanks[0], f, PI, 0.011);
  const f = 0.603,
    base = seat(f);
  const slope = seat(f + 0.001).subtract(seat(f - 0.001)).normalize();
  const mount = ({ x, y, z }) => base.add(v(x, y * slope.z + z * slope.y, z * slope.z - y * slope.y));
  // Fit a flared socket to the skin without protruding into the clear tank.
  const r = 0.197;
  frame.sheet(mint, 80, 12, (t, u) => {
    const a = t * tau;
    const station = f - (0.395 * sin(a) * slope.z) / tanks[0].length;
    const radius = section(tanks[0], station)[1] + 0.011;
    const foot = tankPoint(tanks[0], station, PI - Math.asin((0.392 * cos(a)) / radius), 0.01);
    const lip = mount(along(v(0, 0.154, 0), 0.267, a));
    return lerp(foot, lip, u).add(v(0, slope.z, -slope.y).scale(0.042 * sin(PI * u)));
  });
  frame.deform(mount);
  collar(frame, v(0, 0.126, 0), 0.276, gold, 0.165);
  collar(frame, v(0, 0.245, 0), 0.216, gold, 0.181);
  frame.deform((p) => p);

  // Only the tube turns. The two collars stay seated against the hull.
  const b = dockyard();
  b.deform(mount);
  // Compensate for the slope so the mouth points straight back along -Z.
  const stem = 1.12,
    bend = 0.345,
    angle = Math.atan2(-slope.z, slope.y),
    arc = bend * angle,
    tip = 1.22;
  const path = (t, u, k = 1) => {
    const a = t * tau,
      length = u * (stem + arc + tip),
      d = Math.max(0, length - stem),
      theta = Math.min(angle, d / bend),
      run = Math.max(0, d - arc),
      radius = bend - k * r * sin(a);
    return v(
      k * r * cos(a),
      Math.min(stem, length) + radius * sin(theta) + run * cos(angle),
      bend - radius * cos(theta) + run * sin(angle),
    );
  };
  b.sheet(straw, 54, 96, path, (t, u) => t + 4.75 * u);
  b.sheet(tongue, 54, 10, (t, u) => path(t, 1 - 0.28 * u, 0.869));
  b.sheet(ivory, 54, 4, (t, u) => path(t, 1, 0.87 + 0.13 * u));
  b.pipe(pink, 54, (t) => path(t, 1), 0.009);
  b.deform((p) => p);
  ball(b, mouth, mount(path(0, 0.72, 0)), 0.175, 0.175, 0.05);
  return {
    data: b.finish().data,
    pivot: base,
    axis: v(0, slope.z, -slope.y),
    outlet: mount(path(0, 1, 0)),
  };
}
function cabin(b, dome) {
  const p = v(0, 1.255, 1.22);
  ball(b, ivory, p.add(v(0, -0.049, 0)), 1.156, 0.176, 1.156);
  collar(b, p.add(v(0, -0.044, 0)), 1.127, ivory, 0.083);
  collar(b, p.add(v(0, 0.046, 0)), 1.107, mint, 0.155);
  collar(b, p.add(v(0, 0.11, 0)), 1.045, gold, 0.055);
  ball(b, liner, p.add(v(0, 0.113, 0)), 1.031, 0.056, 1.031);
  for (const s of [-1, 1]) {
    const coaming = (t, u) =>
      along(v(0, 1.378 + 0.04 * sin(PI * u), 1.22), 0.676 + 0.345 * u, PI / 2 + s * mix(0.58, 2.77, t));
    b.sheet(leather, 46, 10, coaming);
    b.pipe(gold, 46, (t) => coaming(t, 0), 0.011);
    for (let j = 0; j < 8; j++)
      ball(b, j % 2 ? gold : neon, coaming(0.036 + j * 0.041, 0.44), 0.036, 0.012, 0.022);
  }
  for (let j = 0; j < 36; j++) {
    const a = (tau * j) / 36;
    if (j % 6 === 0) {
      const stripe = (t) => along(p.add(v(0, 0.048, 0)), 1.126, a + t * 0.327);
      b.pipe(gold, 10, stripe, 0.034, 12);
      b.pipe(neon, 10, (t) => along(p.add(v(0, 0.048, 0)), 1.153, a + 0.327 * t), 0.019, 10);
      b.glow(stripe(0.5), 0.34, 0.916);
    } else if (j % 6 > 1) stud(b, along(p.add(v(0, 0.044, 0)), 1.126, a), 0.018);
  }
  dome.sheet(glass, 100, 54, (t, u) =>
    along(p.add(v(0, 0.133 + 1.18 * sin((PI * u) / 2), 0)), 1.053 * cos((PI * u) / 2), t * tau),
  );
  // Cockpit bucket seat, twin sticks, curved flight console.
  ball(b, leather, v(0, 1.681, 0.735), 0.538, 0.498, 0.162);
  ball(b, mint, v(0, 1.69, 0.661), 0.555, 0.52, 0.145);
  for (const s of [-1, 1]) {
    ball(b, leather, v(s * 0.437, 1.51, 1.075), 0.141, 0.181, 0.369);
    const stick = (t) => v(s * 0.348, 1.375 + 0.31 * t, 1.878 - 0.235 * t);
    b.pipe(gold, 10, stick, 0.032, 16);
    for (const t of [0.25, 0.32, 0.9, 0.96]) collar(b, stick(t), 0.038, gold, 0.017);
    ball(b, mint, v(s * 0.348, 1.691, 1.64), 0.064, 0.04, 0.063);
    ball(b, neon, v(s * 0.348, 1.716, 1.64), 0.041, 0.021, 0.041);
  }
  const dash = (t, u, offset = 0) =>
    along(v(0, 1.39 + 0.22 * u, 1.22), 0.88 - 0.035 * u + offset, PI * 0.5 + (t - 0.5) * 1.215);
  b.sheet(liner, 48, 4, dash);
  for (const u of [0, 1]) b.pipe(gold, 48, (t) => dash(t, u), 0.016);
  for (let i = 0; i < 3; i++)
    b.sheet(
      dial,
      18,
      4,
      (t, u) => dash(0.022 + i / 3 + 0.291 * t, 0.083 + 0.825 * u, 0.006),
      (_, u) => u,
    );
  for (let i = 0; i < 11; i++) ball(b, i % 2 ? neon : mint, dash(i / 10, 1.05), 0.018, 0.008, 0.012);
}
// Keep the hands anchored to the two sticks while the head looks around.
function flightSuit(b) {
  ball(b, black, v(0, 1.531, 1.175), 0.32, 0.322, 0.275);
  ball(b, cream, v(0, 1.483, 1.265), 0.225, 0.231, 0.211);
  for (const s of [-1, 1]) {
    const arm = (t) => v(
      s * (0.226 + 0.137 * sin(t * PI * 0.54)),
      1.625 - 0.065 * sin(PI * t) - 0.025 * t,
      1.202 + 0.414 * t,
    );
    b.pipe(black, 28, arm, (t) => 0.097 + 0.021 * cos(t * PI), 24);
    const paw = v(0.359 * s, 1.586, 1.642);
    ball(b, black, paw, 0.093, 0.089, 0.098);
    for (let i = -1; i <= 1; i++) {
      ball(b, black, paw.add(v(s * (0.021 + i * 0.009), i * 0.041, 0.079 - i * i * 0.009)),
        0.065, 0.033, 0.041, -s * 0.21, 22);
    }
    ball(b, black, paw.add(v(-0.064 * s, 0.036, 0.021)), 0.045, 0.041, 0.057);
    // The folded scarf meets at a small, gold-edged star.
    const scarf = (t) => v(s * 0.248 * sin(t * PI / 2), 1.594 + 0.052 * t, 1.478 - 0.34 * t ** 2);
    b.pipe(pink, 30, scarf, 0.044, 16);
    b.pipe(gold, 30, (t) => scarf(t).add(v(0, -0.031, 0.028)), 0.005);
  }
  const pin = v(0, 1.59, 1.524);
  ball(b, gold, pin, 0.057, 0.057, 0.018);
  ball(b, mint, pin.add(v(0, 0, 0.012)), 0.048, 0.048, 0.015);
  b.sheet(star, 10, 2, (t, u) => circle(pin.add(v(0, 0, 0.028)), u * (0.03 + 0.011 * cos(5 * tau * t)), PI / 2 + tau * t));
}

function panda(b) {
  // Broader below the eyes, with a continuous pair of raised muzzle pads.
  const center = v(0, 1.982, 1.158);
  const width = (h) => 0.493 * (1 - 0.114 * h - 0.051 * h * h);
  const cheeks = (x, h) => {
    const cheek = (Math.abs(x) - 0.259) / 0.157;
    const pad = (Math.abs(x) - 0.058) / 0.089;
    return 1 + 0.118 * Math.exp(-cheek * cheek - (h + 0.28) ** 2 * 12)
      + 0.196 * Math.exp(-pad * pad - (h + 0.179) ** 2 * 27);
  };
  const face = (x, y, lift) => {
    const h = (y - center.y) / 0.388;
    const z = 0.4 * Math.sqrt(1 - h * h - (x / width(h)) ** 2);
    return v(x, y, center.z + z * cheeks(x, h) + lift);
  };
  b.deform((p) => {
    const h = (p.y - center.y) / 0.388;
    p.x *= width(h) / 0.493;
    if (p.z > center.z) p.z = center.z + (p.z - center.z) * cheeks(p.x, h);
    return p;
  });
  ball(b, cream, center, 0.493, 0.388, 0.4, 0, 120);
  b.deform((p) => p);
  for (const s of [-1, 1]) {
    // Rounded ears with recessed velvet centers and a rolled rim.
    const cup = v(0.339 * s, 2.233, 1.196);
    ball(b, black, cup, 0.149, 0.143, 0.108);
    b.pipe(black, 48, (t) => circle(cup.add(v(0, 0, 0.074)), 0.092, tau * t), 0.037, 16);
    ball(b, innerEar, cup.add(v(0, 0, 0.102)), 0.074, 0.073, 0.026);
    // Set the eyes into the curved face rather than standing them off the fur.
    const eyeX = 0.173 * s;
    b.deform((p) => {
      p.z -= 0.29 * s * (p.x - eyeX);
      return p;
    });
    ball(b, eye, v(eyeX, 2.006, 1.533), 0.078, 0.087, 0.049, 0, 52);
    ball(b, glint, v(eyeX - 0.021, 2.039, 1.576), 0.015, 0.017, 0.007, -0.4, 20);
    ball(b, glint, v(eyeX + 0.026, 1.985, 1.578), 0.0065, 0.0065, 0.004, 0, 16);
    b.deform((p) => p);
    // Ear pads, metallic trim and a tiny paw-print badge.
    const ear = v(0.49 * s, 1.956, 1.094);
    ball(b, liner, ear, 0.108, 0.237, 0.219);
    for (const [x, r, m] of [
      [0.053, 0.227, mint],
      [0.095, 0.2, gold],
      [0.11, 0.188, pink],
      [0.146, 0.132, gold],
      [0.158, 0.119, mint],
    ]) {
      ball(b, m, ear.add(v(s * x, 0, 0)), 0.037, r, r);
    }
    const badge = ear.add(v(s * 0.195, -0.024, 0));
    ball(b, gold, badge, 0.009, 0.035, 0.047);
    for (let j = -1; j < 2; j++)
      ball(b, gold, badge.add(v(0, 0.064 - 0.012 * j * j, 0.045 * j)), 0.009, 0.021, 0.016);
  }
  b.pipe(mint, 54, (t) => v(0.526 * cos(PI * t), 1.944 + 0.457 * sin(t * PI), 1.093), 0.039, 12);
  b.pipe(gold, 54, (t) => v(0.526 * cos(PI * t), 1.944 + 0.457 * sin(t * PI), 1.127), 0.011);
  // The mouth follows the muzzle surface in the pilot shader.
  b.deform((p) => {
    p.x *= 1 + 0.215 * (p.y - 1.935) / 0.035;
    return p;
  });
  ball(b, nose, v(0, 1.935, 1.607), 0.049, 0.035, 0.025, 0, 36);
  b.deform((p) => p);
  b.pipe(black, 8, (t) => face(0, 1.876 + 0.035 * t, 0.009), 0.006);
}
function fins(b, frame) {
  // Lengthwise splines define a flared, split tail. Folds and rib lines
  // share the same UV coordinates so the membrane flexes as one.
  function fan(inner, outer, amplitude, axis, mode) {
    const skin = (t, u) => {
      const low = v(...spline(inner, t * (inner.length - 1))),
        high = v(...spline(outer, t * (outer.length - 1)));
      const q = lerp(low, high, u);
      const ripples = sin(u * PI * 4 + t * 4) + 0.38 * sin(u * PI * 8 - t * 2);
      q.z += sin(PI * u) * (0.112 * sin(u * 15 + t * 6) - 0.24) * t;
      const tip = t ** 3;
      if (mode === 0) {
        q.z += tip * (0.848 * (1 - u) + 0.038 * sin(17 * u));
        q.y += Math.sign(outer[0][1] - 0.46) * tip * (0.125 * sin(PI * u) + 0.066 * u);
        // Turn the last few millimetres back like a translucent veil.
        q.z += 0.214 * t ** 12 * u ** 5;
        q.y += Math.sign(outer[0][1] - 0.46) * 0.295 * t ** 10 * u ** 5;
      } else if (mode === 2) {
        q.x += Math.sign(q.x) * 0.143 * sin(PI * u) * tip;
        q.y -= (1 - u) * (0.57 * sin(PI * t) + 0.29 * t);
        q.y += 0.15 * u * sin(PI * t);
        q.z += 0.483 * tip * (1 - u);
        q.y -= 0.27 * t ** 11 * u ** 5;
        q.y -= 0.103 * sin(u * PI) * t;
        q.z -= 0.165 * sin(u * PI) * tip;
      } else {
        const hull = tanks[0];
        const [cy, rad] = section(hull, (hull.z - q.z) / hull.length);
        q.z += 0.788 * tip * sin(u * PI);

        q.y = mix(cy + rad - 0.018, high.y, u);
      }
      q[axis] += (mode === 4 ? u : 1) * amplitude * t * (ripples * 0.41 + 0.63 * sin(t * 6 - 1.8 * u));
      return q;
    };
    const rows = 84,
      columns = 64;
    b.sheet(fin, rows, columns, skin, (t, u) => u);
    // UV.x holds the attachment and longitudinal coordinate.
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= columns; j++) uvs.push(mode + i / rows);
  }
  const uvs = [];
  for (const s of [1, -1]) {
    fan(
      [
        [0, 0.45, -3.28],
        [0, 0.45, -3.98],
        [0, 0.457, -4.73],
        [0, 0.45, -5.11],
        [0, 0.45, -5.59],
      ],
      [
        [0, 0.46 + s * 0.155, -3.33],
        [0, 0.45 + s * 0.596, -4.002],
        [0, 0.46 + s * 1.131, -4.514],
        [0, 0.48 + s * 1.314, -5.451],
        [0, 0.48 + s * 1.04, -7.096],
      ],
      0.224,
      'x',
      0,
    );
    fan(
      [
        [1.233 * s, -0.78, 0.98],
        [1.56 * s, -0.89, 0.457],
        [1.957 * s, -1.038, 0.219],
        [2.061 * s, -1.17, -0.022],
        [2.429 * s, -1.483, -0.548],
      ],
      [
        [1.32 * s, -0.804, 1.504],
        [1.77 * s, -0.636, 1.254],
        [2.12 * s, -0.688, 1.081],
        [2.566 * s, -0.796, 0.394],
        [3.017 * s, -1.127, -0.706],
      ],
      0.094,
      'y',
      2,
    );
    ball(frame, ivory, v(1.287 * s, -0.777, 1.236), 0.069, 0.123, 0.373, -s * 0.44);
    ball(frame, gold, v(1.321 * s, -0.809, 1.236), 0.056, 0.082, 0.326, -s * 0.44);
  }
  fan(
    [
      [0, 1, -0.71],
      [0, 1.04, -1.33],
      [0, 0.88, -1.98],
      [0, 0.71, -2.46],
      [0, 0.68, -2.98],
    ],
    [
      [0, 1.11, -0.68],
      [0, 1.55, -1.02],
      [0, 1.987, -1.49],
      [0, 2.026, -2.021],
      [0, 2.24, -2.992],
    ],
    0.223,
    'x',
    4,
  );
  const data = b.finish().data;
  uvs.forEach((x, i) => (data.uvs[i * 2] = x));
  return data;
}
export function build() {
  const b = dockyard(),
    pilot = dockyard(),
    dome = dockyard();
  frame(b, dome);
  for (const tank of tanks.slice(1)) motor(b, tank);
  flightSuit(b);
  cabin(b, dome);
  const strawTube = bellyStraw(b);
  panda(pilot);
  const silk = fins(dockyard(), b);
  const { data, glows } = b.finish();
  const beads = dockyard();
  ball(beads, pearl, v(0, 0, 0), 1, 1, 1, 0, 32);
  const wake = [];
  // Pearlescent bubbles slip off the dorsal fin. During thrust, each pod
  // also releases a smaller outward jet which bends into the slipstream.
  for (let j = 0; j < 51; j++) {
    wake.push({
      p: v(0, 1.45, -2.31),
      kind: 1,
      r: 0.026 + 0.163 * b.rand() ** 3,
      e: b.rand(),
      age: j / 51,
    });
  }
  for (const tank of tanks.slice(1)) {
    for (let j = 0; j < 26; j++) {
      wake.push({
        p: outlet(tank),
        kind: 3,
        r: 0.018 + 0.085 * b.rand() ** 2,
        e: b.rand(),
        age: j / 26,
      });
    }
  }
  for (const tank of tanks) {
    for (let j = 0; j < (tank.x ? 82 : 234); j++) {
      const f = 0.086 + 0.74 * b.rand(),
        [y, r] = section(tank, f);
      wake.push({
        p: v(tank.x + (b.rand() - 0.5) * 1.68 * r, y, tank.z - tank.length * f),
        kind: 2,
        r: 0.006 + 0.059 * b.rand() ** 4,
        e: r,
        age: b.rand(),
      });
    }
  }
  // Two mirrored currents just inside the main windows. Each seed
  // stores a launch point and a phase, with smaller bubbles between the
  // larger ones. Keep the exterior wake on its own original timing.
  for (const side of [-1, 1]) {
    const count = 49;
    for (let j = 0; j < count; j++) {
      const nearGlass = j % 3 === 1;
      const x = nearGlass ? 0.64 + 0.17 * b.rand() : 0.085 + 0.426 * b.rand();
      wake.push({
        p: v(side * x, -0.68 + 0.29 * b.rand(), (nearGlass ? 3.55 : 3.78) + 0.3 * b.rand()),
        kind: 4,
        r: j % 5 === 0 ? 0.045 + 0.026 * b.rand() : 0.011 + 0.028 * b.rand() ** 2,
        e: b.rand(),
        age: (j + b.rand() * 0.74) / count,
      });
    }
  }
  return {
    data,
    strawTube,
    pilot: combFur(pilot.finish().data, pilot.rand, [cream, black]),
    glass: dome.finish().data,
    silk,
    pearl: beads.finish().data,
    tanks: tanks.map(tankSkin),
    glow: lightGeometry(glows),
    wake: lightGeometry(wake),
    fit: { scale: 0.356 },
    shield: [3.8, 2.9, 5.9],
    pivot: [0, 0],
  };
}

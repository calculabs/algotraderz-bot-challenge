import { commandHub } from './command.js';
import {
  armor,
  v,
  lerp,
  plate,
  alloy,
  seam,
  steel,
  lamp,
  grid,
  beacon,
} from '../nightwatch/armor.js';

// +Z points out of the hangar. Deck level and the door jambs also define the
// clearances used by the interceptors.
export const deck = -0.21,
  gate = 1.48,
  jamb = 0.78;
const up = v(0, 1, 0),
  sides = [-1, 1];
const runway = 7,
  drive = 8,
  filament = 15,
  exchanger = 16,
  reflector = 17,
  deckVent = 18,
  bridgeLight = 19;

// Follow the actual bevels, leaving a short unlit break at each panel joint.
function pinstripe(a, start, end) {
  a.strip(lerp(start, end, 0.035), lerp(start, end, 0.965), 0.005, 0.096, filament);
}

// Build the throat in local +Z. Only the back wall emits light. The inclined
// vanes and the lip hide it progressively as the camera moves off axis.
function vent(a, origin, yaw, width, source) {
  const aft = source === drive;
  const rows = aft ? 5 : 3;
  const pitch = aft ? 0.13 : 0.086;
  const h = (rows * pitch) / 2,
    w = width / 2;
  const cut = aft ? 0.174 : 0.046;
  const depth = aft ? 0.136 : 0.077;
  const at = (x, y, z) => origin.add(v(x, y, z));
  const lip = (margin, z) => {
    const x = w + margin,
      y = h + margin,
      b = cut + margin * 0.4;
    return [
      [-x + b, y],
      [x - b, y],
      [x, y - b],
      [x, -y + b],
      [x - b, -y],
      [-x + b, -y],
      [-x, -y + b],
      [-x, y - b],
    ].map(([u, t]) => at(u, t, z));
  };
  a.mount(origin, 0, yaw, () => {
    const rim = aft ? 0.118 : 0.059;
    const base = lip(rim, aft ? -0.227 : -0.12);
    const shoulder = lip(rim, -0.024);
    const bevel = lip(rim - 0.018, 0);
    const mouth = lip(0.012, 0);
    const inner = lip(0, -0.018);
    const back = lip(0, -depth);
    a.bridge(plate, base, shoulder);
    a.bridge(alloy, shoulder, bevel);
    if (aft) {
      const collar = lip(0.073, 0);
      const throat = lip(0.058, -0.016);
      a.bridge(plate, bevel, collar);
      a.bridge(steel, collar, throat);
      a.bridge(seam, throat, mouth);
    } else a.bridge(seam, bevel, mouth);
    a.bridge(steel, mouth, inner);
    a.bridge(reflector, inner, back);
    a.face(source, back, width);

    for (let j = 1; j < rows; j++) {
      const y = j * pitch - h;
      const blade = (s) => {
        const tip = (dy, z) => {
          const height = y + dy * pitch;
          const span = w - Math.max(0, Math.abs(height) + cut - h);
          return at(s * span, height, z);
        };
        return [
          tip(0.21, -depth + 0.003),
          tip(0.06, -0.021),
          tip(-0.11, -0.012),
          tip(-0.23, -0.022),
          tip(-0.07, -depth + 0.003),
        ];
      };
      a.bridge([reflector, alloy, seam, reflector, seam], blade(-1), blade(1));
    }
    if (!aft) {
      for (const s of sides)
        a.box(plate, at(s * width * 0.198, 0, -depth * 0.49), 0.023, h * 2, depth);
    }
    for (let j = -2; j <= 2; j++) {
      a.glow(
        at(j * w * 0.32, 0, 0.004),
        aft ? 0.55 : 0.29,
        (aft ? 0.37 : 0.26) / (1 + j * j * 0.19),
      );
    }
  });
}

function fittings(a) {
  // Loft an armored slab between two chamfered edges. The plan is in XZ.
  function slab(id, plan, y, h, trim = 0.06, rise = 0) {
    const loop = plan.map(([x, z]) => v(x, y + rise * z, z));
    const lower = a.inset(loop, trim, v(0, -h * 0.15, 0));
    const belt = loop.map((p) => p.add(v(0, h * 0.68, 0)));
    const cap = a.inset(loop, trim, v(0, h, 0));
    a.face(seam, lower);
    a.bridge(alloy, lower, loop);
    a.bridge(seam, loop, belt);
    a.bridge(plate, belt, cap);
    a.face(id, cap);
    return cap;
  }
  function bar(id, x, y, z, w, h, d, energy = 0.3) {
    a.box(id, v(x, y, z), w, h, d, 0.23);
    if (!energy) return;
    const n = Math.ceil(Math.max(w, d) / 0.105);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n - 0.5;
      a.glow(v(x + (w > d ? t * w : 0), y, z + (w > d ? 0 : t * d)), 0.17 + h * 2, energy);
    }
  }
  return { slab, bar };
}

// Longitudinal stations for one mandible. Each chine changes sweep and
// thickness independently, leaving a dark gallery between upper and lower skins.
// z, inner x, outer x, ridge, outer lip
const frames = [
  [4.32, 0.816, 1.362, 0.043, -0.061],
  [3.82, 0.805, 1.684, 0.175, -0.005],
  [3.09, 0.8, 1.99, 0.31, 0.074],
  [2.79, 0.79, 2.12, 0.345, 0.08],
  [1.79, 0.815, 2.66, 0.51, 0.151],
  [1.29, 0.855, 2.83, 0.62, 0.18],
  [0.35, 0.91, 3.04, 0.745, 0.233],
  [-0.16, 0.94, 3.07, 0.785, 0.24],
  [-1.12, 1.03, 3.28, 0.794, 0.235],
  [-1.48, 1.32, 3.33, 0.71, 0.22],
  [-2.39, 1.93, 3.14, 0.525, 0.148],
  [-3.09, 2.63, 3.03, 0.32, 0.087],
  [-3.28, 2.75, 2.89, 0.214, 0.047],
];

function shoulder(a, s) {
  const { slab, bar } = fittings(a);
  const p = (x, y, z) => v(s * x, y, z);
  function shell(bottom) {
    let previous;
    for (const [j, [z, inner, outer, h, lip]] of frames.entries()) {
      const width = outer - inner;
      const at = (u, y) =>
        p(
          inner + width * u,
          bottom ? -0.26 - y * 0.53 : y,
          z + (j > 0 && j < 12 ? (0.39 - u) * 0.49 * width : 0),
        );
      const line = [
        at(0, lip - 0.08),
        at(0.055, h * 0.78),
        at(0.15, h),
        at(0.49 + 0.09 * Math.sin(j * 1.64), h * 0.89),
        at(0.86, h * 0.52 + lip * 0.48),
        at(1, lip),
        at(0.945, lip - 0.085),
        at(0.1, lip - 0.115),
      ];
      if (j === 0 || j === frames.length - 1) a.face(plate, line);
      if (previous) {
        a.bridge([seam, seam, seam, seam, seam, plate, seam, seam], previous, line);
        for (let i = 1; i <= 4; i++) {
          const f = [previous[i], previous[i + 1], line[i + 1], line[i]];
          const normal = v(s * [0, -0.72, 0, 0.37, 0.78][i], bottom ? -1 : 1, 0.05).normalize();
          const part = (start, end) => [
            lerp(f[0], f[1], start),
            lerp(f[0], f[1], end),
            lerp(f[3], f[2], end),
            lerp(f[3], f[2], start),
          ];
          const split = (i === 2 || i === 3) && j > 1 && j < 11 && (j + i) % 3 !== 0;
          const sections = split ? [part(0.008, 0.26), part(0.262, 0.992)] : [f];
          for (const piece of sections) {
            const lid = a.panel(
              i === 4 || j === 1 ? alloy : plate,
              a.inset(piece, 0.014),
              normal,
              0.018 + 0.004 * (j % 3),
              0.022,
            );
            if (!bottom && i === 1 && j <= 5) pinstripe(a, lid[1], lid[2]);
            if (i === 4 && j >= 2 && j <= 5) pinstripe(a, lid[0], lid[3]);
            if (!bottom && i === 3 && j > 2 && j < 11 && piece === sections.at(-1)) {
              const notch = [
                lerp(lid[0], lid[3], 0.18),
                lerp(lid[1], lid[2], 0.18),
                lerp(lid[1], lid[2], 0.255),
                lerp(lid[0], lid[3], 0.29),
              ];
              a.panel(seam, a.inset(notch, 0.34), normal, 0.007);
              const pad = lerp(lid[0], lid[2], 0.64);
              for (let k = 0; k < 3; k++) {
                const foot = pad.add(v(s * 0.033 * k, -0.009 * k, 0));
                a.rod(seam, foot, foot.add(normal.scale(0.014)), 0.011, 0.011, 6);
              }
            }
            if (!bottom && i === 2 && j > 1 && j < 11) {
              a.bolts(lid, normal, 0.009);
              if (j === 5 || j === 7) {
                const mid = a.inset(lid, 0.47);
                a.panel(grid, mid, normal, 0.009);
                for (let k = 1; k < 7; k++) {
                  const point = (r) =>
                    lerp(lerp(mid[0], mid[3], k / 7), lerp(mid[1], mid[2], k / 7), r).add(
                      normal.scale(0.014),
                    );
                  a.rod(plate, point(0.04), point(0.96), 0.012, 0.012, 4);
                }
              }
            }
          }
        }
      }
      previous = line;
    }
  }
  shell(false);
  shell(true);
  // Recessed belt with vertical braces, power conduits and segmented lamps.
  let prev;
  for (const [j, [z, inner, outer, , lip]] of frames.entries()) {
    const x = inner + 0.79 * (outer - inner);
    const line = [
      p(inner + 0.065, lip, z),
      p(x, lip, z),
      p(x, -0.29 - lip * 0.53, z),
      p(inner + 0.065, -0.29 - lip * 0.53, z),
    ];
    if (prev) {
      a.bridge([seam, grid, seam, grid], prev, line);
      const edge = (u, t) => lerp(lerp(prev[1], line[1], u), lerp(prev[2], line[2], u), t);
      const n = Math.ceil((frames[j - 1][0] - z) * 6);
      for (let k = 0; k < n; k++) {
        const u = k / n;
        a.panel(
          k % 3 ? seam : plate,
          [edge(u, 0.12), edge(u + 0.49 / n, 0.12), edge(u + 0.49 / n, 0.91), edge(u, 0.91)],
          v(s, 0, 0),
          0.06,
        );
      }
      for (const r of [0.35, 0.49, 0.72]) a.rod(alloy, edge(0, r), edge(1, r), 0.014, 0.014, 6);
      if (j === 2) {
        // The forward vent shares the belt's ribs as its outer grille.
        const led = (t) => edge(t, 0.596).add(v(0.024 * s, 0, 0));
        a.strip(led(0.035), led(0.982), 0.016, 0.12);
      }
    } else {
      a.face(seam, line);
      for (let k = 0; k < 5; k++)
        bar(lamp, s * (0.906 + 0.074 * k), -0.148, 4.327, 0.05, 0.031, 0.015, 0.31);
    }
    prev = line;
  }
  a.face(seam, prev);
  // Shield the ribbed power trunk with a low, notched cheek plate.
  const cheek = [
    [1.45, 3.32],
    [1.65, 3.15],
    [2.42, 1.62],
    [2.57, 0.78],
    [2.34, 0.82],
    [1.49, 2.78],
  ].map(([x, z]) => [s * x, z]);
  const guardLid = slab(plate, cheek, -0.236, 0.201, 0.091, -0.014);
  a.bolts(guardLid, up);
  for (let k = 0; k < 6; k++) {
    const z = 1.25 + 0.17 * k;
    a.box(plate, p(2.76 - 0.374 * z, -0.116, z), 0.144, 0.29, 0.052);
  }
  // Outboard hangar sponson and aft heat exchanger.
  for (const [x, z, w, d] of [
    [3.14, 0.218, 0.93, 1.42],
    [3.265, -1.96, 0.89, 1.15],
  ]) {
    const plan = [
      [x - w, z + d * 0.52],
      [x - 0.17, z + d * 0.47],
      [x, z + d * 0.33],
      [x, z - d * 0.35],
      [x - 0.14, z - d * 0.52],
      [x - w, z - d * 0.5],
    ].map(([u, t]) => [s * u, t]);
    // Set the side wall behind the louvers, leaving the armor above and below.
    const recess = plan.map(([u, t]) => [s * Math.min(Math.abs(u), x - 0.1), t]);
    slab(plate, recess, -0.42, 0.54);
    const cover = slab(plate, plan, 0.119, 0.128, 0.116);
    a.panel(alloy, a.inset(cover, 0.16), up, 0.047);
    a.bolts(cover, up);
    const ledge = plan.map(([x, z]) => [x + s * 0.043, z]);
    slab(plate, ledge, -0.439, 0.081, 0.099);
    for (const dir of [-1, 1])
      a.box(plate, p(x - 0.12, -0.134, z + dir * d * 0.39), 0.18, 0.36, 0.093);
    slab(alloy, plan, -0.41, 0.069);
    vent(a, p(x + 0.012, -0.14, z), (s * Math.PI) / 2, d * 0.68 - 0.089, exchanger);
  }
  // Floating chine guards with an exposed joint at the elbow.
  const guard = (plan, y, rise) => {
    const contour = plan.map(([x, z]) => [s * x, z]);
    slab(seam, contour, y - 0.247, 0.256, 0.04, rise);
    const edge = slab(plate, contour, y, 0.096, 0.081, rise);
    const cap = a.panel(alloy, a.inset(edge, 0.15), up, 0.029);
    pinstripe(a, cap[1], cap[2]);
    pinstripe(a, cap[2], cap[3]);
    a.bolts(edge, up, 0.011);
  };
  guard(
    [
      [1.86, 1.56],
      [2.11, 1.52],
      [2.727, 0.75],
      [2.864, -0.39],
      [2.647, -0.612],
      [2.313, 0.642],
    ],
    0.65,
    -0.091,
  );
  guard(
    [
      [2.36, -0.792],
      [2.84, -0.49],
      [3.027, -1.37],
      [2.88, -2.74],
      [2.57, -2.31],
    ],
    0.683,
    0.121,
  );
  for (const z of [0.672, 0.254, -0.092, -1.075, -1.45, -1.83]) {
    a.box(seam, p(2.62, 0.316, z), 0.255, 0.44, 0.123);
  }
  for (let j = 0; j < 7; j++) {
    const x = 1.164 + 0.105 * j;
    a.box(plate, p(x, 0.06, 1.54), 0.06, 0.43, 0.17);
  }
  for (let j = 0; j < 4; j++) {
    const z = 2.759 - j * 0.208;
    a.box(plate, p(0.846, 0.002, z), 0.179, 0.32, 0.071);
    a.box(steel, p(0.759, 0.048, z), 0.035, 0.195, 0.025);
  }
}

function hangar(a) {
  const { slab, bar } = fittings(a);
  const floor = [
    [-0.69, 3.36],
    [0.69, 3.36],
    [0.92, 3.13],
    [1.23, -1],
    [-1.23, -1],
    [-0.92, 3.13],
  ];
  slab(plate, floor, deck - 0.195, 0.195, 0.04);
  a.box(seam, v(0, 0.022, -0.63), 2.23, 0.57, 0.15);
  for (const s of sides) {
    a.box(grid, v(0.895 * s, 0.027, 0.74), 0.22, 0.55, 3.34);
    for (let j = 0; j < 9; j++) {
      const z = 2.21 - j * 0.297;
      a.box(plate, v(0.762 * s, 0, z), 0.105, 0.434, 0.064);
      a.rod(alloy, v(0.76 * s, 0.134, z), v(0.63 * s, 0.263, z), 0.057, 0.057, 6);
      if (j % 2 === 0) bar(beacon, 0.625 * s, 0.197, z, 0.075, 0.019, 0.058, 0.32);
    }
    for (let j = 0; j < 5; j++) {
      const z = 2.21 + j * 0.238;
      a.box(seam, v(0.68 * s, deck + 0.015, z), 0.116, 0.039, 0.219);
      bar(beacon, 0.646 * s, deck + 0.041, z, 0.017, 0.009, 0.065, 0.085);
    }
    for (let j = 0; j < 6; j++) {
      const z = 3.04 - j * 0.508;
      a.box(seam, v(0.49 * s, deck + 0.004, z), 0.038, 0.009, 0.509);
      a.box(alloy, v(0.437 * s, deck + 0.003, z), 0.015, 0.009, 0.455);
      bar(runway, 0.489 * s, deck + 0.012, z, 0.024, 0.009, 0.195, 0);
      const x = 0.57 * s;
      a.box(steel, v(x, deck + 0.006, z), 0.087, 0.01, 0.014);
    }
    for (let j = 0; j < 3; j++) {
      const z = 2.11 + j * 0.39;
      a.rod(runway, v(0, deck + 0.012, z + 0.098), v(0.145 * s, deck + 0.009, z), 0.016, 0.016, 4);
    }
  }
  for (let j = 0; j < 4; j++)
    bar(runway, 0, deck + 0.009, 3.04 + j * 0.051, 0.245, 0.009, 0.018, 0);
  // Flight control roof and fixed base of the command dome.
  slab(
    plate,
    [
      [-0.72, 2.13],
      [0.72, 2.13],
      [1, 1.89],
      [1, -0.4],
      [-1, -0.4],
      [-1, 1.89],
    ],
    0.253,
    0.143,
  );
  for (const s of sides) {
    slab(
      alloy,
      [
        [0.43, 1.87],
        [0.77, 1.99],
        [0.91, 0.29],
        [0.57, 0.25],
        [0.52, 1.56],
      ].map(([x, z]) => [s * x, z]),
      0.39,
      0.081,
    );
    for (let i = 0; i < 5; i++)
      a.box(seam, v(s * 0.695, 0.478, 0.51 + i * 0.065), 0.15, 0.014, 0.035);
  }
  const hub = (h) => v(commandHub.x, h, commandHub.z);
  a.rod(seam, hub(0.39), hub(0.452), 0.54, 0.52, 40);
  a.rod(alloy, hub(0.45), commandHub, 0.476, 0.445, 48);
  a.ring(steel, hub(0.489), up, 0.446, 0.008, 48);
  for (const p of a.circle(hub(0.516), 0.382, 20, up)) a.glow(p, 0.147, 0.19);
  a.glow(commandHub.add(v(0, 0.124, 0.026)), 0.143, 0.43);
  a.box(plate, v(0, 0.446, 0.209), 0.58, 0.137, 0.86);
  for (let i = 0; i < 6; i++)
    a.box(i === 0 ? steel : alloy, v(0, 0.52, 0.495 - i * 0.12), 0.48, 0.016, 0.063);
}

// Follow the bridge's tapered footprint down into each opening. Sharing the
// same corners between runs keeps the metal posts continuous around the bends.
function bridgeWindows(a, plan) {
  for (const [first, last, count] of [
    [7, 0, 6],
    [0, 1, 11],
    [1, 2, 6],
  ]) {
    const point = (index) => v(plan[index][0], 0, plan[index][1] + 2.2);
    const start = point(first),
      end = point(last);
    for (let j = 0; j < count; j++) {
      const at = (t, y, scale) =>
        lerp(start, end, (j + t) / count)
          .scale(scale)
          .add(v(0, 0.894 + y, -2.2));
      const frame = (margin, height, scale) => [
        at(margin, height, scale),
        at(1 - margin, height, scale),
        at(1 - margin, -height, scale),
        at(margin, -height, scale),
      ];
      const edge = frame(0, 0.068, 0.957);
      const mouth = frame(0.064, 0.043, 0.957);
      const bevel = frame(0.093, 0.036, 0.951);
      const pane = frame(0.115, 0.032, 0.919);
      a.bridge(seam, edge, mouth);
      a.bridge(alloy, mouth, bevel);
      a.bridge(reflector, bevel, pane);
      a.face(bridgeLight, pane, (pane[0].x + pane[1].x) / 2);
      a.glow(at(0.5, 0, 0.957), 0.179, 0.16);
      if (first === 7 && j === 0)
        a.face(plate, [edge[0], edge[3], at(0, -0.068, 0.914), at(0, 0.068, 0.914)]);
      if (last === 2 && j === count - 1)
        a.face(plate, [edge[1], edge[2], at(1, -0.068, 0.914), at(1, 0.068, 0.914)]);
    }
  }
}

function stern(a) {
  const { slab, bar } = fittings(a);
  const keel = [
    [-1.07, 1.79],
    [1.07, 1.79],
    [2.73, -1.64],
    [1.72, -3.47],
    [-1.72, -3.47],
    [-2.73, -1.64],
  ];
  slab(plate, keel, -0.565, 0.29);
  slab(plate, keel, -0.676, 0.112, 0.19);
  a.box(seam, v(0, -0.038, -1.944), 3.4, 0.84, 3.19, 0.21);
  a.box(grid, v(0, 0.376, -1.02), 2.1, 0.07, 1.45);
  for (const s of sides) {
    for (let j = 0; j < 4; j++) {
      const z = -0.5 - j * 0.25;
      const x = s * 0.501;
      if (j % 2 === 0) {
        a.box(plate, v(x, 0.44, z), 0.92, 0.09, 0.215);
        bar(steel, x, 0.49, z, 0.639, 0.011, 0.044, 0);
      } else {
        // Set the deck vents between two armored sills.
        a.box(seam, v(x, 0.423, z), 0.92, 0.064, 0.215);
        a.box(deckVent, v(x, 0.467, z), 0.65, 0.012, 0.078);
        for (const dir of sides) {
          a.box(plate, v(x, 0.468, z + dir * 0.073), 0.92, 0.034, 0.069);
          a.box(alloy, v(x + dir * 0.361, 0.468, z), 0.081, 0.034, 0.078);
        }
        a.glow(v(x, 0.483, z), 0.31, 0.27);
      }
    }
    a.box(alloy, v(0.895 * s, 0.48, -0.947), 0.081, 0.1, 1.29);
    // Main ion cassettes, with stepped octagonal cowls and five vanes.
    const c = (z) => v(1.17 * s, -0.057, z);
    for (const [id, w, h, z, d] of [
      [plate, 1.49, 1.13, -2.62, 1.8],
      [alloy, 1.34, 1.04, -3.55, 0.36],
      [seam, 1.23, 0.93, -3.78, 0.19],
    ])
      a.box(id, c(z), w, h, d, 0.24);
    vent(a, c(-4.095), Math.PI, 0.946, drive);
    for (let j = 0; j < 6; j++) a.box(plate, v(1.17 * s, 0.52, -2.06 - 0.23 * j), 0.8, 0.09, 0.119);
    for (let j = 0; j < 5; j++) {
      const x = (0.72 + 0.162 * j) * s;
      a.box(plate, v(x, -0.568, -1.53), 0.115, 0.126, 2.38);
      bar(lamp, x, -0.637, -2.28, 0.047, 0.01, 0.23, 0.105);
    }
    const haunch = [
      [1.46, -1.01],
      [2.28, -1.25],
      [2.86, -2.05],
      [2.58, -3.16],
      [1.7, -3.47],
    ].map(([x, z]) => [x * s, z]);
    slab(plate, haunch, -0.395, 0.66);
    slab(alloy, haunch, 0.25, 0.105, 0.15);
    for (let j = 0; j < 5; j++)
      a.box(plate, v(s * 2.14, 0.361, -2.3 - 0.09 * j), 0.54, 0.024, 0.045);
  }
  // Recessed ventral keel, service hatches and the centerline docking collar.
  for (const s of sides) {
    const rail = [
      [0.21, 1.3],
      [0.73, 1.51],
      [1.26, 0.44],
      [2.24, -1.84],
      [1.38, -3.12],
      [0.17, -2.66],
    ];
    slab(
      alloy,
      rail.map(([x, z]) => [s * x, z]),
      -0.742,
      0.091,
      0.19,
    );
    for (let k = 0; k < 9; k++) {
      const z = -0.12 - k * 0.212;
      a.box(plate, v(s * (0.777 - 0.148 * z), -0.762, z), 0.64, 0.075, 0.168);
      if (k === 0 || k === 8)
        bar(lamp, s * (0.777 - 0.148 * z), -0.803, z, 0.376, 0.011, 0.027, 0.121);
    }
    for (let j = 0; j < 5; j++) {
      a.box(seam, v(s * 2.451, -0.09, -1.141 - j * 0.3), 0.16, 0.382, 0.082);
    }
  }
  const dock = (y) => v(0, y, -1.25);
  a.rod(seam, dock(-0.662), dock(-0.84), 0.54, 0.489, 12);
  a.ring(steel, dock(-0.845), up, 0.45, 0.077);
  a.ring(lamp, dock(-0.849), up, 0.348, 0.014);
  a.rod(plate, dock(-0.842), dock(-0.862), 0.294, 0.255, 8);
  a.box(plate, v(0, -0.02, -3.54), 0.91, 0.81, 0.61, 0.14);
  for (let j = -2; j <= 2; j++) a.box(alloy, v(0, j * 0.133, -3.862), 0.61, 0.063, 0.068);
  // Low overhanging bridge with a continuous glazed observation slit.
  const bridge = [
    [-0.65, -1.26],
    [0.65, -1.26],
    [1.43, -1.87],
    [1.3, -2.8],
    [0.78, -3.17],
    [-0.78, -3.17],
    [-1.3, -2.8],
    [-1.43, -1.87],
  ];
  for (const [id, y, h, scale] of [
    [plate, 0.382, 0.321, 0.88],
    [alloy, 0.691, 0.139, 1],
    [seam, 0.817, 0.155, 0.917],
    [plate, 0.963, 0.132, 1.045],
    [alloy, 1.073, 0.078, 0.88],
  ]) {
    slab(
      id,
      bridge.map(([x, z]) => [x * scale, -2.2 + (z + 2.2) * scale]),
      y,
      h,
    );
  }
  bridgeWindows(a, bridge);
  for (const s of sides) {
    const fin = [
      [-2.85, 1.104],
      [-2.82, 1.54],
      [-2.67, 1.517],
      [-2.27, 1.104],
    ];
    const side = (x) => fin.map(([z, y]) => v(s * (x + 0.144 * (y - 1)), y, z));
    const roof = [
      [0.12, -1.51],
      [0.66, -1.572],
      [1.206, -1.99],
      [1.05, -2.32],
      [0.42, -2.104],
    ];
    const cap = slab(
      plate,
      roof.map(([x, z]) => [s * x, z]),
      1.135,
      0.071,
    );
    a.bolts(cap, up);
    pinstripe(a, cap[1], cap[2]);
    for (let i = 0; i < 3; i++)
      a.box(steel, v(0.47 * s, 1.216, -1.67 - i * 0.044), 0.167, 0.01, 0.02);
    for (let i = 0; i < 7; i++)
      bar(
        lamp,
        (0.244 + 0.116 * i) * s,
        0.895,
        -2.942 + 0.074 * Math.max(0, i - 3),
        0.063,
        0.022,
        0.044,
        0.14,
      );
    a.face(alloy, side(0.866));
    a.face(plate, side(0.932));
    a.bridge(steel, side(0.866), side(0.932));
    a.box(plate, v(0.898 * s, 1.15, -2.544), 0.216, 0.087, 0.775);
    for (let j = 0; j < 4; j++)
      a.box(seam, v(0.56 * s, 1.155, -2.19 - j * 0.105), 0.271, 0.016, 0.052);
  }
  a.box(plate, v(0, 1.152, -2.412), 0.6, 0.1, 1.19);
  a.box(alloy, v(0, 1.203, -2.38), 0.45, 0.05, 0.49);
}

export function carrier() {
  const a = armor();
  for (const s of sides) shoulder(a, s);
  hangar(a);
  stern(a);
  return a.finish();
}

export function door() {
  const a = armor();
  a.box(plate, v(0, 0.02, gate), jamb, 0.5, 0.074);
  for (let j = -2; j <= 2; j++)
    a.box(alloy, v(0, j * 0.084 + 0.02, gate + 0.041), 0.714, 0.063, 0.025);
  a.box(lamp, v(-0.346, 0.02, gate + 0.052), 0.018, 0.36, 0.018);
  return a.finish().data;
}

export function interceptor() {
  const a = armor();
  const { slab } = fittings(a);
  slab(
    alloy,
    [
      [0, 0.253],
      [0.144, -0.158],
      [0, -0.142],
      [-0.144, -0.158],
    ],
    -0.018,
    0.051,
  );
  for (const s of sides) {
    slab(
      plate,
      [
        [0.026, 0.151],
        [0.152, -0.017],
        [0.201, -0.189],
        [0.05, -0.141],
      ].map(([x, z]) => [s * x, z]),
      -0.023,
      0.043,
    );
    a.box(lamp, v(s * 0.094, 0, -0.158), 0.081, 0.031, 0.021);
  }
  a.box(lamp, v(0, 0.066, 0.01), 0.036, 0.011, 0.083);
  for (const side of sides) {
    a.box(plate, v(side * 0.083, 0.039, -0.108), 0.028, 0.09, 0.093);
    a.box(lamp, v(side * 0.149, 0.021, -0.134), 0.045, 0.012, 0.027);
  }
  a.rod(steel, v(0, 0.026, -0.118), v(0, 0.033, 0.125), 0.048, 0.009, 6);
  return a.finish().data;
}

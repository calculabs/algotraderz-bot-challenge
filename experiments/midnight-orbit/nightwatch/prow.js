import {
  v,
  lerp,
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
  vein,
  screen,
  glass,
} from './armor.js';

export function prow(tools) {
  const { face, bridge, inset, panel, box, rod, ring, glow, strip, bolts } = tools;
  const up = v(0, 1, 0);
  // The tip is a hollow truncated wedge. Its upper chine flares out before
  // the lower longeron, leaving a deep intake on either side of the keel.
  const stations = [
    // z, crown, chine width / height, waist width, keel width / height
    [3.43, -0.195, 0.226, -0.244, 0.157, 0.096, -0.806],
    [3.216, 0.055, 0.461, -0.048, 0.339, 0.24, -0.756],
    [2.84, 0.249, 0.795, 0.124, 0.53, 0.36, -0.673],
    [2.26, 0.358, 0.978, 0.19, 0.696, 0.479, -0.614],
    [1.41, 0.553, 1.255, 0.315, 0.846, 0.666, -0.592],
    [0.57, 0.712, 1.403, 0.402, 1.109, 0.777, -0.598],
    [-0.55, 0.685, 1.355, 0.316, 1.255, 0.819, -0.582],
    [-1.51, 0.501, 1.19, 0.29, 1.084, 0.778, -0.523],
    [-2.207, 0.305, 0.942, 0.117, 0.912, 0.675, -0.438],
  ];
  // Rake the chin forward, including the throat and its recessed vanes.
  const rake = (y) => -0.59 * (y + 0.195);
  const frames = stations.map(([z, y, w, h, m, k, b], i) => {
    const half = [
      [0.636 * w, y - 0.034],
      [w, h],
      [w * 0.978, h - 0.068],
      [m, b + 0.188],
      [k, b],
    ];
    return [
      [0, y],
      ...half,
      [0, b - 0.048],
      ...half
        .slice()
        .reverse()
        .map(([x, y]) => [-x, y]),
    ].map(([x, y], j) =>
      v(x, y, z + (i === 0 ? rake(y) : i === 1 ? 0.16 * (0.055 - y) : 0) - (j === 6 ? 0.035 : 0)),
    );
  });
  for (let i = 1; i < frames.length; i++) {
    const a = frames[i - 1],
      b = frames[i];
    bridge(seam, a, b);
    for (let j = 0; j < 12; j++) {
      const k = (j + 1) % 12;
      const edge = Math.min(j, 11 - j);
      const side = j < 6 ? 1 : -1;
      const poly = [a[j], a[k], b[k], b[j]];
      const n = [
        up,
        v(side * 0.41, 0.76, 0.28),
        v(side * 0.74, 0.24, 0.33),
        v(side * 0.8, -0.4, 0.22),
        v(side * 0.55, -0.74, 0.3),
        v(0, -1, 0),
      ][edge];
      const id = [plate, alloy, plate, i <= 4 ? grid : plate, plate, alloy][edge];
      const top = panel(id, inset(poly, 0.013), n, edge === 3 ? 0.012 : 0.024, 0.035);
      if (edge === 1 || edge === 4) bolts(top, n, 0.012);
    }
  }
  face(seam, frames.at(-1));
  const aperture = frames[0].map((pt) =>
    pt.add(v(-0.37 * pt.x, -0.012 - 0.18 * (pt.y + 0.526), 0.008)),
  );
  bridge(plate, frames[0], aperture);
  const inside = aperture.map((pt) => pt.add(v(-0.22 * pt.x, 0, -0.125)));
  bridge(vein, aperture, inside);
  face(seam, inside);
  for (let j = 0; j < 3; j++) {
    const y = -0.337 - 0.095 * j;
    box(plate, v(0, y, 3.346 + rake(y)), 0.162 - j * 0.014, 0.034, 0.051);
    strip(
      v(-0.055 + j * 0.005, y, 3.378 + rake(y)),
      v(0.055 - j * 0.005, y, 3.378 + rake(y)),
      0.007,
      0.169,
      j ? rim : lamp,
    );
  }
  // Glazing meets a continuous black gasket. The transverse stations are
  // staggered to make the two windscreen side windows pentagonal.
  const front = [
    [0.19, 0.324, 2.912],
    [0.395, 0.401, 2.566],
    [0.595, 0.548, 1.912],
    [0.851, 0.709, 1.124],
    [0.934, 0.818, 0.423],
    [0.804, 0.824, -0.179],
  ];
  const crown = [
    [0.19, 0.324, 2.912],
    [0.252, 0.583, 2.569],
    [0.388, 0.916, 1.918],
    [0.491, 1.132, 1.098],
    [0.535, 1.152, 0.441],
    [0.532, 1.047, -0.164],
  ];
  for (const s of [-1, 1]) {
    const p = (x, y, z) => v(s * x, y, z);
    const pts = (a) => a.map((b) => p(...b));
    const deck = (id, a, h = 0.035, d = 0.05) => panel(id, pts(a), up, h, d);
    const normal = p(0.87, 0.08, 0.48);
    const slab = (id, a, h = 0.029) => panel(id, pts(a), normal, h, 0.066);
    // Interlocking armor rails along the canopy.
    const rimPts = pts(front),
      arch = pts(crown);
    const middle = arch.map((a) => v(0, a.y + 0.009, a.z));
    const fold = pts([
      [0.19, 0.324, 2.912],
      [0.359, 0.474, 2.569],
      [0.535, 0.718, 1.918],
      [0.764, 0.939, 1.094],
      [0.746, 1.024, 0.37],
      [0.731, 0.893, -0.175],
    ]);
    for (let k = 1; k < arch.length; k++) {
      const j = k - 1;
      face(glass, [middle[j], arch[j], arch[k], middle[k]]);
      if (j === 0) {
        face(glass, [arch[j], arch[k], fold[k]]);
        face(glass, [rimPts[j], fold[k], rimPts[k]]);
      } else {
        face(glass, [arch[j], arch[k], fold[k], fold[j]]);
        face(glass, [fold[j], fold[k], rimPts[k], rimPts[j]]);
      }
      rod(seam, arch[j], arch[k], 0.013);
      rod(plate, rimPts[j], rimPts[k], 0.035);
      const skirt = [
        rimPts[j],
        rimPts[k],
        rimPts[k].add(v(0, -0.19, 0)),
        rimPts[j].add(v(0, -0.185, 0)),
      ];
      face(seam, skirt);
      const foot = skirt.slice(2).map((a) => a.add(p(0.113, 0.007, 0)));
      panel(vein, [rimPts[j], rimPts[k], foot[0], foot[1]], normal, 0.018);
      rod(steel, rimPts[j].add(v(0, 0.012, 0)), rimPts[k].add(v(0, 0.012, 0)), 0.009);
    }
    rod(plate, arch[3], fold[4], 0.016);
    rod(plate, fold[4], rimPts[4], 0.012);
    rod(seam, arch[3], middle[3], 0.009);
    rod(plate, arch.at(-1), middle.at(-1), 0.049);
    rod(plate, arch.at(-1), rimPts.at(-1), 0.044);
    rod(seam, arch[0], middle[0], 0.026);
    // Chamfered visor over the rear glass, folded down into the shoulder.
    const hood = pts([
      [0, 1.176, 0.618],
      [0.531, 1.166, 0.617],
      [0.794, 1.052, 0.596],
      [0.914, 0.811, 0.569],
    ]);
    const aft = pts([
      [0, 1.142, -0.296],
      [0.636, 1.12, -0.276],
      [0.951, 1.009, -0.141],
      [1.043, 0.834, -0.139],
    ]);
    for (let j = 0; j < 3; j++) {
      const n = [up, p(0.43, 0.9, 0), p(0.92, 0.39, 0)][j];
      const q = [hood[j], hood[j + 1], aft[j + 1], aft[j]];
      panel(plate, q, n, 0.045, 0.032);
      const lower = hood.slice(j, j + 2).map((a) => a.add(n.scale(-0.047)));
      face(seam, [hood[j], hood[j + 1], lower[1], lower[0]]);
      rod(alloy, hood[j], hood[j + 1], 0.012);
    }
    // Recessed, tapered running lights with a sharp change in sweep at the knee.
    const line = pts([
      [0.156, -0.159, 3.391],
      [0.282, 0.133, 3.122],
      [0.609, 0.267, 2.747],
    ]);
    for (let j = 0; j < 2; j++) {
      const a = line[j],
        b = line[j + 1],
        r = j ? 0.018 : 0.002,
        t = j ? 0.003 : 0.017;
      rod(seam, a, b, r + 0.019, t + 0.019);
      const shift = v(0, 0.024, 0.016);
      rod(lamp, a.add(shift), b.add(shift), r, t, 9);
      for (let k = 0; k < 9; k++)
        glow(lerp(a, b, k / 9).add(shift), 0.139, 0.69 * sin((j + k / 9) * tau * 0.25));
    }
    // Shallow embossed service mark on the crest.
    const emblem = pts([
      [0.012, 0.094, 3.188],
      [0.073, 0.138, 3.11],
      [0.04, 0.141, 3.106],
      [0.009, 0.12, 3.142],
    ]);
    panel(plate, emblem, up, 0.009, 0.11);
    rod(steel, emblem[0], emblem[1], 0.004, 0.003);
    // Broken ridgeline above the side intakes. The forward blade and the
    // rear cap overlap a narrow, recessed strip of service ports.
    const ridge = pts([
      [0.637, 0.213, 2.75],
      [0.799, 0.386, 2.248],
      [1.006, 0.548, 1.799],
      [1.115, 0.358, 1.561],
    ]);
    const chine = pts([
      [0.829, 0.158, 2.624],
      [1.052, 0.229, 2.199],
      [1.255, 0.335, 1.838],
      [1.231, 0.218, 1.49],
    ]);
    const foot = chine.map((a) => a.add(p(-0.049, -0.115, 0)));
    for (let j = 0; j < 3; j++) {
      const tile = [ridge[j], chine[j], chine[j + 1], ridge[j + 1]];
      const top = panel(j === 2 ? plate : alloy, tile, p(0.45, 0.84, 0.25), 0.036, 0.046);
      bolts(top, up, 0.013);
      panel(plate, [chine[j], foot[j], foot[j + 1], chine[j + 1]], normal, 0.018);
      const gutter = ridge.slice(j, j + 2).map((a) => a.add(p(-0.073, 0.026, 0)));
      face(grid, [ridge[j], ridge[j + 1], gutter[1], gutter[0]]);
      rod(plate, gutter[0], gutter[1], 0.018);
      for (let k = 0; k < 5; k++) {
        const t = (k + 0.5) / 5;
        rod(plate, lerp(gutter[0], gutter[1], t), lerp(ridge[j], ridge[j + 1], t), 0.012, 0.008, 5);
      }
    }
    slab(alloy, [
      [0.497, -0.463, 2.827],
      [0.828, -0.293, 2.385],
      [1.062, -0.214, 1.842],
      [0.936, -0.397, 2.042],
      [0.671, -0.484, 2.523],
    ]);
    // Raised triangular fairing above a deeply inset radiator.
    const fairing = pts([
      [0.873, 0.151, 2.621],
      [0.932, 0.421, 2.153],
      [1.071, 0.537, 1.873],
      [1.232, 0.317, 1.732],
      [1.16, 0.239, 2.081],
    ]);
    const capNormal = p(0.739, 0.568, 0.342);
    const cover = panel(alloy, fairing, capNormal, 0.051, 0.034);
    bolts(cover, capNormal, 0.017);
    rod(seam, lerp(cover[1], cover[2], 0.34), lerp(cover[3], cover[4], 0.347), 0.008, 0.005, 5);
    for (let j = 0; j < 3; j++) {
      const a = lerp(cover[1], cover[4], 0.18 + j * 0.092);
      rod(seam, a, a.add(p(0.006, 0.016, -0.042)), 0.008, 0.009, 5);
    }
    const vent = pts([
      [0.931, 0.079, 2.438],
      [1.23, 0.186, 1.776],
      [0.935, -0.238, 1.847],
      [0.677, -0.314, 2.435],
    ]);
    face(grid, vent);
    const bezel = inset(vent, -0.16, normal.scale(0.035));
    bridge(plate, vent, bezel);
    for (let i = 0; i < 3; i++) {
      const a = lerp(vent[0], vent[1], 0.31 + i * 0.174);
      const b = lerp(vent[3], vent[2], 0.128 + i * 0.174);
      rod(plate, a, b, 0.051, 0.049, 6);
      const start = lerp(a, b, 0.11).add(normal.scale(0.052)),
        end = lerp(a, b, 0.896).add(normal.scale(0.052));
      strip(start, end, 0.009, 0.115, red);
      for (let k = 0; k < 5; k++)
        strip(lerp(start, end, (k + 0.1) / 5), lerp(start, end, (k + 0.59) / 5), 0.006, 0.102);
    }
    slab(plate, [
      [0.115, -0.741, 3.693],
      [0.415, -0.46, 3.066],
      [0.697, -0.339, 2.39],
      [0.755, -0.326, 2.188],
      [0.619, -0.502, 2.135],
      [0.322, -0.694, 3.057],
    ]);
    slab(alloy, [
      [0.474, -0.553, 2.757],
      [0.839, -0.304, 2.203],
      [1.03, -0.201, 1.693],
      [0.857, -0.465, 1.524],
      [0.622, -0.584, 2.125],
    ]);
    slab(plate, [
      [0.266, -0.234, 3.402],
      [0.753, 0.059, 2.824],
      [0.866, 0.039, 2.507],
      [0.521, -0.183, 2.911],
    ]);
    strip(p(0.563, -0.534, 2.63), p(0.709, -0.466, 2.334), 0.011, 0.36);
    const fin = slab(alloy, [
      [0.314, -0.597, 3.127],
      [0.633, -0.341, 2.56],
      [0.841, -0.271, 2.287],
      [0.673, -0.417, 2.329],
    ]);
    bolts(fin, normal, 0.014);
    for (let i = 0; i < 7; i++) {
      const k = i / 7;
      rod(
        plate,
        lerp(p(0.514, -0.26, 2.99), p(0.726, -0.105, 2.516), k),
        lerp(p(0.372, -0.444, 3.057), p(0.562, -0.366, 2.596), k),
        0.018,
        0.023,
        5,
      );
    }
    // The lower splitter turns back up below the side vents.
    const lip = panel(
      alloy,
      pts([
        [0.621, -0.454, 2.906],
        [0.867, -0.319, 2.348],
        [1.037, -0.26, 1.881],
        [0.901, -0.301, 1.852],
        [0.707, -0.36, 2.364],
      ]),
      p(0.35, 0.88, 0.32),
      0.044,
    );
    bolts(lip, up, 0.014);
    slab(vein, [
      [0.344, -0.384, 3.247],
      [0.762, -0.099, 2.661],
      [0.631, -0.298, 2.659],
      [0.288, -0.573, 3.24],
    ]);
    // Canopy rails sink aft into the shoulders.
    deck(
      vein,
      [
        [0.604, 0.341, 2.377],
        [0.863, 0.563, 1.471],
        [1.093, 0.778, 0.465],
        [1.33, 0.656, 0.591],
        [1.038, 0.41, 1.568],
      ],
      0.024,
    );
    // Broad shoulder cap with a downturned leading edge over the canopy.
    // The upper and lower outlines are offset to leave an undercut.
    const shoulder = pts([
      [0.55, 1.217, 0.608],
      [0.627, 1.181, -0.257],
      [1.157, 1.062, -0.421],
      [1.431, 1.008, -0.064],
      [1.297, 1.083, 0.49],
      [0.974, 1.147, 0.671],
    ]);
    const fang = [
      shoulder[0],
      shoulder[5],
      p(1.081, 0.971, 0.986),
      p(0.827, 0.934, 1.163),
      p(0.697, 1.048, 0.952),
    ];
    const flank = [...shoulder.slice(1, 5), fang[2], fang[3], fang[4], shoulder[0]];
    face(alloy, [shoulder[4], fang[1], fang[2]]);
    const underside = flank.map((a) => a.add(p(-0.023, -0.119, -0.016)));
    bridge(plate, flank, underside);
    face(seam, underside);
    const n = p(0.197, 0.972, 0.119);
    const cap = panel(alloy, shoulder, n, 0.026, 0.032);
    const hinge = pts([
      [1.045, 0.954, 0.901],
      [1.263, 0.997, 0.481],
      [1.37, 0.816, 0.47],
      [1.168, 0.805, 0.901],
    ]);
    panel(seam, hinge, p(0.73, 0, 0.66), 0.017);
    for (let j = 0; j < 4; j++) {
      const t = (j + 0.5) / 4;
      const a = lerp(hinge[0], hinge[1], t).add(p(0.026, 0, 0.034));
      const b = lerp(hinge[3], hinge[2], t).add(p(0.026, 0, 0.034));
      rod(plate, a, b, 0.044, 0.033, 6);
      rod(steel, lerp(a, b, 0.45), lerp(a, b, 0.54), 0.045, 0.04, 6);
    }
    bolts(cap, n, 0.015);
    const knuckle = panel(alloy, fang, p(0.167, 0.734, 0.625), 0.026, 0.046);
    bolts(knuckle, p(0.167, 0.734, 0.625), 0.013);
    const slot = panel(grid, inset(cap, 0.44, n.scale(0.002)), n, 0.007, 0.07);
    for (let j = 1; j < 6; j++) {
      const t = j / 6;
      const a = lerp(slot[1], slot[2], t),
        b = lerp(slot[0], slot[4], t);
      rod(plate, lerp(a, b, 0.055), lerp(a, b, 0.87), 0.015, 0.012, 5);
    }
    const tag = inset(knuckle, 0.491, p(0.002, 0.003, 0.004));
    face(plate, tag);
    for (let i = 1; i < 4; i++) {
      const t = i / 5;
      const lift = p(0.003, 0.014, 0.013);
      rod(
        alloy,
        lerp(tag[0], tag[1], t).add(lift),
        lerp(tag[4], tag[2], t).add(lift),
        0.009,
        0.007,
        5,
      );
    }
    // Recessed couplings and service lights under the lip.
    for (let j = 0; j < 6; j++) {
      const a = lerp(underside[3], underside[4], (j + 0.5) / 6).add(p(0.006, 0, 0.028));
      const b = a.add(p(-0.059, -0.19, -0.057));
      rod(seam, a, b, 0.053, 0.047, 6);
      rod(steel, lerp(a, b, 0.34), lerp(a, b, 0.44), 0.056, 0.057, 6);
      if (j % 2) rod(rim, lerp(a, b, 0.47), lerp(a, b, 0.52), 0.051, 0.05, 6);
    }
    const shroud = pts([
      [0.958, 0.782, 0.967],
      [1.238, 0.836, 0.507],
      [1.433, 0.809, 0.052],
      [1.542, 0.748, 0.313],
      [1.331, 0.691, 0.862],
      [1.127, 0.702, 1.067],
    ]);
    const apron = panel(plate, shroud, up, 0.041, 0.036);
    bolts(apron, up, 0.014);
    for (let i = 1; i < 6; i++) {
      const t = i / 6;
      rod(plate, lerp(apron[0], apron[1], t), lerp(apron[5], apron[4], t), 0.013, 0.011, 5);
    }
    slab(vein, [
      [0.706, 0.414, 2.015],
      [0.878, 0.584, 1.425],
      [1.103, 0.739, 0.667],
      [1.212, 0.614, 0.654],
      [1.101, 0.449, 1.244],
      [0.842, 0.361, 1.982],
    ]);
    const fillet = pts([
      [0.516, 0.349, 2.408],
      [0.743, 0.486, 1.821],
      [0.932, 0.666, 1.158],
      [1.071, 0.735, 0.834],
      [1.225, 0.616, 0.772],
      [1.174, 0.501, 1.192],
      [0.926, 0.397, 1.766],
      [0.624, 0.269, 2.412],
    ]);
    for (let j = 0; j < 3; j++) {
      const q = [fillet[j], fillet[j + 1], fillet[6 - j], fillet[7 - j]];
      panel(vein, q, p(0.71, 0.54, 0.36), 0.039, 0.024);
    }
    // A continuous reflective edge above the shoulders.
    for (let i = 1; i < 4; i++) rod(steel, fillet[i - 1], fillet[i], 0.008, 0.006, 5);
    box(seam, p(1.034, 0.503, 0.135), 0.392, 0.388, 1.23, 0.24);
    box(plate, p(0.638, -0.456, 0.243), 0.338, 0.32, 2.7, 0.26);
    strip(p(0.64, -0.616, 0.94), p(0.64, -0.616, 1.412), 0.017, 0.28);
  }
  // Recessed flight instruments, visible through the smoked glazing.
  box(seam, v(0, 0.719, 0.557), 1.455, 0.148, 0.912, 0.31);
  for (const s of [-1, 1]) {
    const hub = v(0.527 * s, 0.676, 1.425);
    const n = v(0.5 * s, 0.64, 0.66).normalize();
    rod(seam, hub.subtract(n.scale(0.04)), hub, 0.199, 0.177, 30);
    for (const radius of [0.042, 0.113, 0.159])
      ring(red, hub.add(n.scale(0.003)), n, radius, 0.008, 48);
    for (let j = 0; j < 21; j++) {
      const t = (tau * j) / 21;
      const r = v(cos(t) * 0.65, sin(t) * 0.732, -0.57 * s * cos(t) - 0.7 * sin(t));
      rod(j % 3 ? red : lamp, hub.add(r.scale(0.121)), hub.add(r.scale(0.144)), 0.003, 0.003, 4);
    }
    box(screen, v(0.382 * s, 0.862, 0.92), 0.34, 0.092, 0.023);
    box(screen, v(0.303 * s, 0.514, 1.921), 0.19, 0.138, 0.019);
    for (let i = 0; i < 3; i++) {
      const y = 0.525 + 0.024 * i;
      rod(red, v(0.145 * s, y, 1.944), v(0.288 * s, y, 1.944), 0.005);
    }
    ring(rim, hub.add(n.scale(0.008)), n, 0.186, 0.004, 48);
    for (let i = 0; i < 5; i++) {
      const p = v(0.21 * s, 0.623 + 0.039 * i, 1.48 - 0.014 * i);
      box(plate, p, 0.066, 0.027, 0.085);
    }
    for (let j = 0; j < 4; j++)
      box(red, v(0.14 * s, 0.429 + 0.036 * j, 2.198 - 0.088 * j), 0.245, 0.009, 0.023);
  }
}

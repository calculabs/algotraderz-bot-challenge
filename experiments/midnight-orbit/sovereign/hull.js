import { Vector3 as V } from '@babylonjs/core/Maths/math.vector.js';
import { iceBuilder, iceMaterials } from '../frost/hull.js';
import { bridge } from './bridge.js';
import { inlay, sapphire } from './inlay.js';

const v = (x, y, z) => new V(x, y, z);
const { ice, blue, navy, gold, cyan, steel } = iceMaterials;
const rime = -2;
const { cos, sin, PI } = Math;
const end = 5.37;
const deck = (z) => 0.053 * (end - z);
export const beam = (z) => 0.243 * (end - z);
const lerp = (p, q, t) => V.Lerp(p, q, t);
const up = (p, h) => v(p.x, p.y + h, p.z);
const height = (y, z) => (typeof y === 'number' ? y : y(z));

// Octagonal footprints give stepped terraces a clipped, machined perimeter.
function rect(x, z, w, d, c = 0.06) {
  const k = Math.min(c, w * 0.48, d * 0.48);
  return [
    [x - w + k, z - d],
    [x + w - k, z - d],
    [x + w, z - d + k],
    [x + w, z + d - k],
    [x + w - k, z + d],
    [x - w + k, z + d],
    [x - w, z + d - k],
    [x - w, z - d + k],
  ];
}
export function flagship() {
  const tools = iceBuilder();
  const { tri, quad, pipe, thruster, glimmer, finish } = tools;
  let seed = 288;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  // Cabin lights follow each individual facade, including diagonal and slanted ones.
  function windows(a, b, rows = 1, spacing = 0.051) {
    const length = V.Distance(a, b);
    const n = Math.floor(length / spacing);
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < n; i++) {
        if (random() < 0.24 || i % 12 === 0) continue;
        const y = -0.021 - j * 0.032 - 0.006 * random();
        const p = up(lerp(a, b, (i + 0.13) / n), y),
          q = up(lerp(a, b, (i + 0.43 + 0.45 * random()) / n), y);
        const h = 0.009 + 0.009 * random();
        quad(p, q, up(q, -h), up(p, -h), random() < 0.06 ? rime : gold);
        if (random() < 0.19) glimmer(p, 0.093, 1, 0.69);
      }
    }
  }
  // Radial icicles grow from the lip in uneven clusters. Each is a separate
  // tapered crystal within the same static vertex buffer as the ship.
  function frost(a, b, scale = 1) {
    const n = Math.floor(V.Distance(a, b) / 0.037);
    for (let i = 0; i < n; i++) {
      if (random() < 0.25) continue;
      const base = lerp(a, b, (i + random()) / n);
      const l = scale * (0.036 + 0.219 * random() ** 3 + (i % 13 === 3 ? 0.098 : 0));
      const w = Math.min(0.024, 0.007 + 0.108 * l);
      const tip = base.add(v((random() - 0.5) * l * 0.095, -l, -l * 0.09));
      const left = base.add(v(w, 0, 0)),
        right = base.add(v(-w, 0, 0));
      const fore = base.add(v(0, 0, w)),
        back = base.add(v(0, 0, -w));
      tri(left, tip, fore, 8);
      tri(fore, tip, right, 8);
      tri(right, tip, back, 8);
      tri(back, tip, left, 8);
      if (l > 0.186) glimmer(tip, 0.113, 0, 0.63);
    }
  }
  // Convex plates have an ice lip projecting over a recessed, inhabited band.
  function plate(path, y, h, top = blue, side = steel, rows = 0, icicles = 0, trim = 0.012) {
    const cx = path.reduce((n, p) => n + p[0], 0) / path.length,
      cz = path.reduce((n, p) => n + p[1], 0) / path.length;
    const center = v(cx, height(y, cz), cz);
    const edge = path.map(([x, z]) => v(x, height(y, z), z));
    const shrink = (p, d) => lerp(p, center, Math.min(0.34, d / V.Distance(p, center)));
    const t = Math.min(h * 0.32, trim);
    for (let i = 0; i < edge.length; i++) {
      const a = edge[i],
        b = edge[(i + 1) % edge.length],
        c = shrink(a, t * 1.42),
        d = shrink(b, t * 1.42);
      const e = up(a, -t),
        f = up(b, -t);
      tri(c, d, center, top);
      quad(c, d, f, e, top === steel ? navy : ice);
      const p = up(a, -t * 2),
        q = up(b, -t * 2);
      quad(e, f, q, p, top === steel ? steel : blue);
      const u = shrink(p, t * 0.83),
        w = shrink(q, t * 0.83);
      quad(p, q, w, u, navy);
      const bottom = up(u, -h + t * 2),
        opposite = up(w, -h + t * 2);
      quad(u, w, opposite, bottom, side);
      tri(bottom, opposite, up(center, -h), steel);
      if (rows) windows(shrink(p, t * 0.58), shrink(q, t * 0.58), rows);
      if (icicles) frost(p, q, icicles);
      if (trim >= 0.015) {
        pipe([e, f], 0.004, rime, 4);
        if (i % 2 === 0) glimmer(e, 0.21, 0, 0.94);
      }
    }
    return edge;
  }
  const box = (x, z, w, d, y, h, ...rest) => plate(rect(x, z, w, d), y, h, ...rest);

  // A low diamond-section keel supports two banks of stepped wedge armor.
  // The hangar is recessed inside the gap between the upper and lower shelves.
  const stations = [
    -4.55, -4.14, -3.67, -3.15, -2.65, -2.46, -1.34, -1.06, -0.33, 0.36, 0.998, 1.582, 2.17, 2.71,
    3.23, 3.72, 4.23, 4.68, 5.02, 5.34,
  ];
  const width = (z) => (z < -3.67 ? 2.197 + (z + 3.67) * 0.83 : beam(z));
  for (const s of [-1, 1]) {
    function frame(z) {
      const w = width(z),
        h = deck(z);
      const at = (x, y) => v(s * w * x, y * h, z);
      return [
        at(0, 1),
        at(0.713, 1),
        at(0.87, 0.65),
        at(0.744, 0.36),
        at(0.744, -0.42),
        at(0.924, -0.369),
        at(0.662, -0.705),
        at(0.218, -0.984),
        at(0, -1.107),
      ];
    }
    for (let i = 1; i < stations.length; i++) {
      const z = stations[i - 1],
        next = stations[i],
        a = frame(z),
        b = frame(next);
      for (let j = 0; j < a.length - 1; j++)
        quad(
          a[j],
          a[j + 1],
          b[j + 1],
          b[j],
          [z < -1.34 ? navy : sapphire, blue, steel, steel, navy, navy, blue, navy][j],
        );
      if (i === 1 || i === stations.length - 1) {
        const edge = i === 1 ? a : b,
          center = v(0, 0, edge[0].z);
        for (let j = 1; j < edge.length; j++) tri(center, edge[j - 1], edge[j], steel);
      }
      const hangar = z === -2.46;
      const section = (along, x, h) => {
        const w = width(along);
        return v(s * w * x, h * deck(along), along);
      };
      // Armored stringers and inset service panels on the underside.
      const span = next - z;
      for (let j = 5; j < 8; j++) {
        const corner = (t, k) =>
          up(lerp(lerp(a[j], b[j], t), lerp(a[j + 1], b[j + 1], t), k), -0.008);
        quad(
          corner(0.032, 0.022),
          corner(0.968, 0.022),
          corner(0.968, 0.978),
          corner(0.032, 0.978),
          j === 6 ? navy : i % 3 ? blue : steel,
        );
        if (i < 13 && j === 6) {
          for (const t of [0.213, 0.363, 0.513, 0.663, 0.813])
            pipe([corner(t, 0.163), corner(t + 0.056, 0.68)], 0.007, steel, 4);
          pipe([corner(0.084, 0.822), corner(0.916, 0.822)], 0.005, i % 4 ? gold : cyan, 4);
        }
      }
      const offset = [0.021, 0.073, 0.146, 0.038, -0.023, 0.075][i % 6];
      const panel = (a, b, k, l, m, n) => [
        [s * width(a) * k, a],
        [s * width(a) * l, a],
        [s * width(b) * n, b],
        [s * width(b) * m, b],
      ];
      const start = z + 0.002,
        stop = next - 0.002;
      const lip = 1 + offset;
      // Alternating, interlocking blocks along both edges of the dark flight deck.
      const inner = z >= -1.06 && z < 1.582 ? 0.732 : i % 3 === 1 ? 0.607 : 0.672;
      const cap = panel(start, stop, inner, i % 2 ? 0.906 : 0.849, inner - 0.052, 0.881);
      const plating = plate(
        cap,
        (t) => deck(t) * 1.01 + 0.005,
        deck(z) * 0.583,
        i % 4 === 1 ? blue : ice,
        steel,
        i < 13 ? 1 : 0,
        0,
        0.016,
      );
      if (i < 14) {
        pipe([plating[0], plating[3]], 0.005, rime, 4);
        if (i % 3 === 1) glimmer(plating[3], 0.22);
      }
      const shelf = panel(start, stop, 0.789, lip, 0.75, lip - 0.039);
      const side = plate(
        shelf,
        (t) => deck(t) * 0.625,
        deck(z) * 0.34,
        ice,
        steel,
        i < 13 ? 1 : 0,
        0,
        0.019,
      );
      frost(side[1], side[2], hangar ? 0.35 : 0.67 + 0.399 * random());
      if (!hangar) {
        const outer = lip - 0.062;
        const above = panel(start, stop, 0.73, outer, 0.721, outer - 0.04);
        plate(
          above,
          (t) => deck(t) * 0.318,
          deck(z) * 0.515,
          navy,
          steel,
          i < 12 ? 2 : i < 16 ? 1 : 0,
          0,
          0.008,
        );
        const chine = (t, d) =>
          section(z + span * t, outer - 0.04 * t - 0.167 * d, -0.127 - 0.496 * d);
        quad(chine(0, 0), chine(1, 0), chine(1, 1), chine(0, 1), navy);
        if (i < 16) {
          for (let j = 0; j < 5; j++) {
            const t = 0.038 + j * 0.19;
            quad(
              chine(t, 0),
              chine(t + 0.173, 0),
              chine(t + 0.153, 1),
              chine(t, 1),
              i % 3 === 0 ? steel : blue,
            );
            if ([2, 4, 8, 11].includes(i)) {
              const p = up(chine(t + 0.04, 0.14), -0.008),
                q = up(chine(t + 0.14, 0.74), -0.008);
              pipe([p, q], 0.013, cyan, 5);
              glimmer(p, 0.282, 2, 2.21);
            }
          }
        }
      }
      const lower = hangar ? 1.009 : lip - 0.081;
      const underside = plate(
        panel(start, stop, 0.708, lower, 0.705, lower - 0.017),
        (t) => (hangar ? -0.144 : -deck(t) * 0.224),
        deck(z) * 0.141,
        blue,
        navy,
        0,
        0,
        0.012,
      );
      frost(underside[1], underside[2], 0.56 + 0.54 * random());
      glimmer(underside[1], 0.324, 0, 0.99);
      if (i < 13) {
        if (i % 3 === 1 || i === 2) {
          const ledge = plate(
            panel(start + 0.044, stop - 0.05, 0.841, lip + 0.053, 0.834, lip + 0.018),
            (t) => deck(t) * 0.783,
            0.101,
            blue,
            steel,
            1,
            0,
            0.018,
          );
          frost(ledge[1], ledge[2], 0.965);
        }
        frost(plating[1], plating[2], 0.46 + 0.25 * random());
        glimmer(plating[1], 0.281, 0, 1.01);
        if (i % 4 === 0) {
          const block = plate(
            panel(start + 0.043, stop - 0.085, 0.691, 0.837, 0.652, 0.817),
            (t) => deck(t) + 0.046,
            0.092,
            blue,
            steel,
            1,
          );
          pipe([block[1], block[2]], 0.007, rime);
        }
      }
      if (hangar) bay(s, z, next);
      // Slanted light strips lead into the launch bay.
      if (i === 4 || i === 8) {
        for (let k = 0; k < 3; k++) {
          const f = 0.17 + k * 0.24;
          const strip = (u, y) => section(z + span * u, lip - 0.054 - 0.04 * u, y);
          const a = strip(f, 0.18),
            b = strip(f + 0.071, 0.18),
            c = strip(f + 0.167, -0.102),
            d = strip(f + 0.092, -0.102);
          quad(a, b, c, d, cyan);
          glimmer(lerp(a, c, 0.5), 0.352, 2, 2.12);
        }
      }
    }
    // Aft flying buttresses end in a low outboard point.
    const wing = plate(
      [
        [-4.51, 1.283],
        [-4.073, 2.46],
        [-3.085, 2.144],
        [-2.596, 1.794],
        [-3.476, 1.211],
      ].map(([z, x]) => [s * x, z]),
      0.267,
      0.176,
      ice,
      steel,
      2,
      0,
      0.018,
    );
    frost(wing[1], wing[2], 1.05);
    const edge = plate(
      [
        [-4.434, 1.238],
        [-4.022, 2.265],
        [-3.473, 2.069],
        [-3.165, 1.421],
      ].map(([z, x]) => [s * x, z]),
      0.363,
      0.107,
      blue,
      steel,
      1,
      0,
      0.014,
    );
    pipe([edge[1], edge[2]], 0.006, rime);
    glimmer(wing[1], 0.404, 0, 1.56);
    // Ice shelves around the stern, converging on the raised command decks.
    for (let i = 0; i < 4; i++) {
      const z = -3.92 + 0.656 * i;
      const x = width(z) * 0.717;
      const y = deck(z) + 0.119 + (i === 2 ? 0.06 : 0);
      box(s * x, z, 0.233, 0.276, y, 0.242, blue, steel, 2, 0.45, 0.017);
      box(s * (x - 0.052), z, 0.121, 0.203, y + 0.036, 0.052, navy, steel);
      for (let k = -1; k <= 1; k++)
        box(s * (x - 0.052), z + 0.082 * k, 0.105, 0.019, y + 0.057, 0.026, blue, steel);
    }
    // Black-blue ventral keel fins and icy guide rails.
    pipe(
      stations.map((z) => v(s * width(z) * 0.19, -deck(z) * 1.036, z)),
      0.011,
      blue,
    );
    pipe(
      stations.slice(0, 16).map((z) => v(s * width(z) * 0.683, -deck(z) * 0.755, z)),
      0.009,
      cyan,
    );
  }
  inlay(tools, deck, end);
  glimmer(v(0, 0, end), 0.42, 0, 1.2);
  bridge({ ...tools, rect, plate, box });
  for (const sign of [-1, 1]) {
    for (const side of [-1, 1]) {
      const rim = (x, y, z = -4.59) => v(sign * x, side * y - 0.035, z);
      const shell = [
        rim(0, 0.525),
        rim(0.413, 0.461),
        rim(0.642, 0.374),
        rim(1.148, 0.342),
        rim(1.497, 0.16),
      ];
      for (let j = 0; j < shell.length - 1; j++) {
        const a = shell[j],
          b = shell[j + 1];
        quad(
          a,
          b,
          b.add(v(sign * 0.127, side * 0.21, 0.319)),
          a.add(v(sign * 0.127, side * 0.21, 0.319)),
          blue,
        );
        quad(a, b, up(b, -side * 0.153), up(a, -side * 0.153), navy);
        pipe([a, b], 0.012, rime);
        if (side > 0) windows(a, b);
        glimmer(a, 0.253, 0, 0.84);
      }
    }
  }
  for (const s of [-1, 0, 1]) {
    const x = s * 1.016,
      r = s ? 0.333 : 0.471,
      z = s ? -4.819 : -5.018;
    thruster(v(x, -0.036, z), r, s ? 1.35 : 1.89);
    const ring = (a, q, d) => v(x + r * q * cos(a), -0.036 + r * q * sin(a), z + r * d);
    for (let j = 0; j < 24; j++) {
      const a = (j * PI) / 12,
        b = ((j + 0.87) * PI) / 12;
      quad(
        ring(a, 1, 0.26),
        ring(b, 1, 0.26),
        ring(b, 1.101, 1.48),
        ring(a, 1.101, 1.48),
        j % 4 ? navy : blue,
      );
      if (j % 6 === 0) pipe([ring(a, 0.107, -0.083), ring(a, 0.885, -0.042)], 0.007, rime, 4);
    }
    glimmer(v(x, -0.036, z - 0.046), r * 4.32, 2, 1.15);
  }
  return finish();

  function bay(s, a, b) {
    const point = (z, w, y) => v(s * width(z) * w, y, z);
    const p = (z, y) => point(z, 1.008, y);
    const floor = -0.146,
      ceiling = 0.126;
    quad(p(a, floor), p(b, floor), point(b, 0.738, floor), point(a, 0.738, floor), navy);
    quad(p(a, ceiling), p(b, ceiling), point(b, 0.738, ceiling), point(a, 0.738, ceiling), steel);
    for (const z of [a, b]) {
      quad(p(z, floor), p(z, ceiling), point(z, 0.739, ceiling), point(z, 0.739, floor), navy);
      for (let j = 0; j < 4; j++) {
        const w = 0.822 + j * 0.058;
        pipe([point(z, w, 0.15), point(z, w + 0.027, 0.017), point(z, w, -0.145)], 0.011, cyan);
      }
    }
    pipe([p(a, floor), p(b, floor)], 0.01, cyan);
    pipe([p(a, ceiling), p(b, ceiling)], 0.008, rime);
    for (let i = 0; i < 6; i++) {
      const z = a + 0.113 + i * 0.173;
      pipe([point(z, 0.752, 0.116), point(z, 1.024, 0.116)], 0.023, cyan);
      pipe([point(z, 0.749, floor + 0.007), point(z, 1, floor + 0.007)], 0.007, rime);
      glimmer(point(z, 1.004, 0.101), 0.49, 2, 1.09);
    }
  }
}

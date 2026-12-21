import {
  armor,
  v,
  tau,
  plate,
  alloy,
  steel,
  seam,
  glass,
  lamp,
  beacon,
} from '../nightwatch/armor.js';

const up = v(0, 1, 0);
const track = 20,
  display = 21,
  field = 22;
const axis = (y) => v(0, y, 0);
export const commandHub = v(0, 0.488, 1.25);

// Everything here is local to the bearing. A fixed instrument deck sits inside
// the turning collar, with a telescoping canopy just inside the teeth.
function bearing() {
  const a = armor();
  const loop = (r, y) => a.circle(axis(y), r, 64, up);
  a.bridge(seam, loop(0.432, 0), loop(0.432, 0.006));
  a.bridge(track, loop(0.429, 0.006), loop(0.429, 0.014));
  a.bridge(plate, loop(0.429, 0.014), loop(0.432, 0.017));
  a.bridge(alloy, loop(0.432, 0.017), loop(0.418, 0.028));
  a.bridge(steel, loop(0.418, 0.028), loop(0.411, 0.028));
  a.bridge(seam, loop(0.411, 0.028), loop(0.402, 0.016));
  a.bridge(track, loop(0.402, 0.016), loop(0.329, 0.016));
  for (let i = 0; i < 32; i++) {
    const key = i % 8 === 0;
    const tooth = (r, y, half) =>
      [-half, half].map((offset) => {
        const t = ((i + offset) * tau) / 32;
        return v(r * Math.sin(t), y, r * Math.cos(t));
      });
    const section = (r, y) => {
      const bottom = tooth(r, 0.004, 0.32),
        top = tooth(r, y, 0.276);
      return [bottom[0], top[0], top[1], bottom[1]];
    };
    const inner = section(0.331, 0.023),
      outer = section(0.405, key ? 0.048 : 0.034);
    a.bridge([seam, key ? steel : plate, alloy, seam], inner, outer);
    a.face(alloy, inner);
    a.face(seam, outer);
    if (key) {
      a.face(seam, [...tooth(0.35, 0.03, 0.2), ...tooth(0.393, 0.045, 0.2).reverse()]);
      a.face(lamp, [...tooth(0.358, 0.034, 0.1), ...tooth(0.386, 0.044, 0.1).reverse()]);
    }
  }
  return a.finish().data;
}

function station() {
  const a = armor();
  a.rod(seam, axis(0.001), axis(0.017), 0.309, 0.297, 32);
  // Raised chart table with a recessed tactical display and small key banks.
  const table = (y) => v(0, y, 0.026);
  a.rod(alloy, table(0.017), table(0.072), 0.098, 0.114, 16);
  a.ring(steel, table(0.073), up, 0.112, 0.008, 32);
  a.face(display, a.circle(table(0.074), 0.104, 48, up));
  // A projected orbital plot, suspended just above the sweep of the dial.
  const focus = table(0.124);
  a.ring(lamp, focus, v(0.41, 1, 0.18), 0.038, 0.0025, 32);
  a.ring(beacon, focus, v(-0.34, 0.57, 0.66), 0.03, 0.0016, 32);
  a.rod(beacon, table(0.119), table(0.129), 0.006, 0.004);
  for (const s of [-1, 1]) {
    const desk = v(s * 0.163, 0.044, 0.014);
    a.mount(desk, 0, s * 0.25, () => {
      a.box(plate, desk, 0.082, 0.064, 0.162);
      a.box(seam, desk.add(v(0, 0.033, 0)), 0.071, 0.003, 0.149);
      for (let j = 0; j < 7; j++) {
        const z = 0.014 + (j - 3) * 0.019;
        a.box(j === 3 ? beacon : lamp, v(s * 0.153, 0.079, z), j % 3 ? 0.023 : 0.036, 0.002, 0.007);
        a.box(alloy, v(s * 0.187, 0.079, z), 0.012, 0.009, 0.012);
      }
    });
    const screen = v(s * 0.107, 0.098, -0.126);
    a.mount(screen, -0.22, s * 0.58, () => {
      a.box(seam, screen, 0.122, 0.086, 0.018);
      a.box(alloy, screen.add(v(0, 0, 0.009)), 0.112, 0.076, 0.005);
      a.box(seam, screen.add(v(0, 0, 0.013)), 0.103, 0.067, 0.004);
      for (let j = 0; j < 4; j++) {
        const line = screen.add(v(-0.019, 0.019 - j * 0.013, 0.016));
        a.box(j === 0 ? beacon : lamp, line, 0.049 - j * 0.007, 0.005, 0.002);
      }
      a.ring(lamp, screen.add(v(0.027, 0, 0.017)), v(0, 0, 1), 0.019, 0.004, 16);
    });
  }
  a.box(plate, v(0, 0.075, -0.167), 0.089, 0.121, 0.046, 0.2);
  a.box(alloy, v(0, 0.136, -0.167), 0.079, 0.035, 0.045, 0.24);
  a.box(lamp, v(0, 0.125, -0.143), 0.046, 0.005, 0.003);
  return a.finish().data;
}

function canopy() {
  const a = armor();
  const ring = (r, y) => a.circle(axis(y), r, 12, up, Math.PI / 12);
  const sill = ring(0.323, 0.026);
  a.bridge(seam, ring(0.323, -0.049), sill);
  a.bridge(steel, sill, ring(0.316, 0.035));
  a.bridge(alloy, ring(0.316, 0.035), ring(0.306, 0.037));
  const panes = [ring(0.306, 0.037), ring(0.275, 0.112), ring(0.189, 0.186), ring(0.108, 0.209)];
  for (let i = 1; i < panes.length; i++) {
    const lo = panes[i - 1],
      hi = panes[i];
    a.bridge(glass, lo, hi);
    for (let j = 0; j < lo.length; j++) {
      const r = j % 3 === 1 ? 0.006 : 0.0017;
      a.rod(j % 3 === 1 ? alloy : seam, lo[j], hi[j], r, r * 0.87, 5);
    }
  }
  a.face(glass, panes.at(-1));
  a.bridge(alloy, ring(0.111, 0.209), ring(0.106, 0.211));
  return a.finish();
}

// The shield has its own curvature, leaving an air gap above the raised glass.
function shield() {
  const a = armor();
  let previous;
  for (let j = 0; j < 14; j++) {
    const t = (j * Math.PI) / 28;
    const loop = a.circle(axis(0.018 + 0.346 * Math.sin(t)), 0.394 * Math.cos(t), 48, up);
    if (previous) a.bridge(field, previous, loop);
    previous = loop;
  }
  a.face(field, previous);
  return a.finish().data;
}

export function commandDome() {
  const { data, window } = canopy();
  return { bearing: bearing(), station: station(), canopy: data, glass: window, shield: shield() };
}

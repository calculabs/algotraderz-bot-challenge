import { Vector3 as V } from '@babylonjs/core/Maths/math.vector.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
export const v = (x, y, z) => new V(x, y, z);
export const tau = 2 * Math.PI;
export const { sin, cos } = Math;
export const lerp = (a, b, t) => V.Lerp(a, b, t);
export const center = (pts) => pts.reduce((a, b) => a.add(b), V.Zero()).scale(1 / pts.length);
export const plate = 0,
  alloy = 1,
  seam = 2,
  steel = 3,
  glass = 4,
  red = 5,
  lamp = 6,
  vein = 7,
  screen = 8,
  grid = 9,
  rotor = 10,
  core = 11,
  beacon = 12,
  rim = 13,
  radar = 14;
export function armor() {
  const panes = [];
  const positions = [],
    normals = [],
    uvs = [],
    indices = [],
    glows = [];
  let seed = 779;
  const random = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
  // One face normal per machined facet. The second channel varies the finish by panel.
  function face(id, pts, shade = random()) {
    const start = positions.length / 3;
    const n = V.Cross(pts[1].subtract(pts[0]), pts[pts.length - 1].subtract(pts[0])).normalize();
    for (const p of pts) {
      positions.push(p.x, p.y, p.z);
      normals.push(n.x, n.y, n.z);
      uvs.push(id, shade);
    }
    const target = id === glass ? panes : indices;
    // Carry a distance-to-edge weight in the fractional part of the material
    // index. Only large plates need a center vertex for the worn metal border.
    if (
      (id === plate || id === alloy || id === glass) &&
      pts.length >= 4 &&
      V.DistanceSquared(pts[0], pts[2]) > 0.036
    ) {
      const c = center(pts);
      positions.push(c.x, c.y, c.z);
      normals.push(n.x, n.y, n.z);
      uvs.push(id + 0.375, shade);
      for (let j = 0; j < pts.length; j++)
        target.push(start + j, start + ((j + 1) % pts.length), start + pts.length);
    } else for (let j = 2; j < pts.length; j++) target.push(start, start + j - 1, start + j);
  }
  function bridge(id, a, b) {
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length;
      face(Array.isArray(id) ? id[i % id.length] : id, [a[i], a[j], b[j], b[i]]);
    }
  }
  function inset(pts, amount, move = V.Zero()) {
    const c = center(pts);
    return pts.map((p) => lerp(p, c, amount).add(move));
  }
  function panel(id, pts, up, depth = 0.03, trim = 0.055) {
    const base = pts.map((p) => p.add(up.scale(depth * 0.63)));
    const lid = inset(pts, trim, up.scale(depth));
    bridge(seam, pts, base);
    bridge(id === seam ? plate : steel, base, lid);
    face(id, lid);
    return lid;
  }
  function box(id, c, w, h, d, cut = 0.08) {
    const b = Math.min(w, h) * cut;
    const loop = (z) =>
      [
        [-w / 2 + b, h / 2],
        [w / 2 - b, h / 2],
        [w / 2, h / 2 - b],
        [w / 2, -h / 2 + b],
        [w / 2 - b, -h / 2],
        [-w / 2 + b, -h / 2],
        [-w / 2, -h / 2 + b],
        [-w / 2, h / 2 - b],
      ].map(([x, y]) => c.add(v(x, y, z)));
    const a = loop(-d / 2),
      f = loop(d / 2);
    bridge(id, a, f);
    face(id, a);
    face(id, f);
    return f;
  }
  function circle(c, r, n, axis = V.Forward(), phase = 0) {
    const dir = axis.normalizeToNew();
    const u = V.Cross(Math.abs(dir.y) > 0.9 ? V.Forward() : V.Up(), dir).normalize();
    const w = V.Cross(dir, u);
    return Array.from({ length: n }, (_, i) => {
      const t = (i * tau) / n + phase;
      return c.add(u.scale(r * cos(t))).add(w.scale(r * sin(t)));
    });
  }
  function rod(id, a, b, r, end = r, n = 8) {
    const axis = b.subtract(a);
    const start = circle(a, r, n, axis),
      finish = circle(b, end, n, axis);
    bridge(id, start, finish);
    face(id, start);
    face(id, finish);
  }
  function ring(id, p, axis, r, width, segments = 40) {
    bridge(id, circle(p, r, segments, axis), circle(p, r - width, segments, axis));
  }
  function glow(p, r, e = 0.65, kind = 0, age = 0) {
    glows.push({ p, r, e, kind, age });
  }
  function strip(a, b, r, amount = 0.23, id = lamp) {
    rod(id, a, b, r, r, 6);
    if (!amount) return;
    const steps = Math.ceil(V.Distance(a, b) / (0.055 + r * 2));
    for (let i = 0; i < steps; i++) glow(lerp(a, b, (i + 0.5) / steps), 0.106 + r * 4, amount);
  }
  function bolts(pts, normal, size = 0.012) {
    for (const p of inset(pts, 0.165)) {
      const top = p.add(normal.scale(0.004));
      rod(seam, p, top, size, size, 6);
      face(alloy, circle(top.add(normal.scale(0.001)), size * 0.58, 6, normal));
    }
  }
  // Keep instruments and their light emitters in the same mounting frame.
  function mount(origin, pitch, yaw, build) {
    const base = positions.length,
      first = glows.length;
    build();
    const rotate = ({ x, y, z }) => {
      const u = y * cos(pitch) - z * sin(pitch),
        t = z * cos(pitch) + y * sin(pitch);
      return v(cos(yaw) * x + sin(yaw) * t, u, cos(yaw) * t - sin(yaw) * x);
    };
    const point = (p) => rotate(p.subtract(origin)).add(origin);
    for (let i = base; i < positions.length; i += 3) {
      point(v(positions[i], positions[i + 1], positions[i + 2])).toArray(positions, i);
      rotate(v(normals[i], normals[i + 1], normals[i + 2])).toArray(normals, i);
    }
    for (let j = first; j < glows.length; j++) glows[j].p = point(glows[j].p);
  }
  function finish() {
    const data = Object.assign(new VertexData(), {
      positions: new Float32Array(positions),
      normals: new Float32Array(normals),
      uvs: new Float32Array(uvs),
      indices: positions.length / 3 < 65536 ? new Uint16Array(indices) : new Uint32Array(indices),
    });
    const window = new VertexData();
    window.positions = [];
    window.uvs = [];
    window.normals = [];
    window.indices = [];
    for (const i of panes) {
      window.indices.push(window.indices.length);
      window.positions.push(...positions.slice(3 * i, 3 * i + 3));
      window.normals.push(...normals.slice(3 * i, 3 * i + 3));
      window.uvs.push(...uvs.slice(2 * i, 2 * i + 2));
    }
    return { data, window, glows };
  }
  return { face, bridge, inset, panel, box, circle, rod, ring, glow, strip, bolts, mount, finish };
}

export function lightGeometry(glows) {
  const positions = [],
    colors = [],
    uvs = [],
    indices = [];
  for (const { p, r, e, kind, age } of glows) {
    const start = positions.length / 3;
    for (const [x, y] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      positions.push(p.x, p.y, p.z);
      colors.push(r, e, kind, age);
      uvs.push(x, y);
    }
    indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
  }
  return Object.assign(new VertexData(), { positions, colors, uvs, indices });
}

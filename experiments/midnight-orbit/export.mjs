// Build step only. Bake the original procedural assemblies in ship space.
// Keep independent paint IDs, mirrored normals, exhaust ports and fin pivots.
import fs from 'node:fs';
import * as T from '../../src/vendor/three/three.module.min.js';
import { createCraft } from '../../src/podium-craft.mjs';
import { hulls, options } from '../../src/fleet.mjs';
import { gzipSync } from 'node:zlib';
const colors = {
  primary: 'cobalt',
  accent: 'rose',
  canopy: 'amber',
  lights: 'lagoon',
  engine: 'iris',
  underbelly: 'brushed-copper',
};
const swatches = Object.entries(colors)
  .map(([k, v]) => options[k][v].slice(1))
  .concat(['172032', 'c3d1de', '566980', 'ffbf40']);
const db = {};
for (const hull of Object.keys(hulls)) {
  const { ship, fit } = createCraft({ name: 'export', ship: { ...colors, hull }, record: { wins: 4 } });
  ship.updateMatrixWorld(true);
  const points = [],
    idx = [],
    ports = [],
    channels = new Set();
  let pivot, shield;
  ship.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material,
      g = o.geometry;
    if (m.isShaderMaterial) {
      if (m.vertexShader.includes('varying vec2 plume'))
        ports.push(o.getWorldPosition(new T.Vector3()).toArray());
      if (m.uniforms.room) shield = o.scale.toArray();
      return;
    }
    let id = swatches.indexOf(m.color.getHexString());
    if (id < 0 && m.color.getHexString() === '78513e') id = 10;
    if (id < 0) throw Error('Unknown ' + m.color.getHexString());
    channels.add(id);
    const fin = o.parent.position.z === -0.85;
    if (fin) pivot = o.parent.getWorldPosition(new T.Vector3()).toArray().map(Math.abs);
    const base = points.length / 7;
    const normalMatrix = new T.Matrix3().getNormalMatrix(o.matrixWorld);
    for (let j = 0; j < g.attributes.position.count; j++) {
      const v = new T.Vector3()
        .fromBufferAttribute(g.attributes.position, j)
        .applyMatrix4(o.matrixWorld);
      const n = new T.Vector3()
        .fromBufferAttribute(g.attributes.normal, j)
        .applyMatrix3(normalMatrix)
        .normalize();
      points.push(
        ...v.toArray().map((x) => Math.round(x * 10000)),
        ...n.toArray().map((x) => Math.round(x * 32767)),
        id + (fin ? 32 : 0),
      );
    }
    const flip = o.matrixWorld.determinant() < 0;
    for (let j = 0; j < (g.index?.count ?? g.attributes.position.count); j += 3) {
      for (let k of flip ? [0, 2, 1] : [0, 1, 2]) idx.push(base + (g.index?.getX(j + k) ?? j + k));
    }
  });
  const count = points.length / 7;
  if (
    [...channels].length < 10 ||
    ports.length !== (hull === 'titan' ? 4 : 2) ||
    points.some((x) => !Number.isFinite(x) || Math.abs(x) > 32767)
  )
    throw Error('Bad geometry ' + hull);
  const indices = count < 65536 ? new Uint16Array(idx) : new Uint32Array(idx);
  const data = gzipSync(
    Buffer.concat([Buffer.from(new Int16Array(points).buffer), Buffer.from(indices.buffer)]),
    { level: 9 },
  );
  db[hull] = { count, ports, pivot, fit, shield, mesh: data.toString('base64') };
  console.log(
    hull,
    count,
    'verts',
    idx.length / 3,
    'triangles',
    ports.length,
    'ports',
    data.length,
    'gzip bytes',
    Array.from(channels),
  );
}
fs.writeFileSync('fleet.json', JSON.stringify(db));

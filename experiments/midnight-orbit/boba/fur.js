import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';

// Scatter short tapered fibers on the pilot mesh once, keeping its existing
// material and draw call. The face markings shade the hairs and skin together.
export function combFur(data, rand, materials) {
  const positions = [], normals = [], uvs = [], indices = [];
  const point = (i) => Vector3.FromArray(data.positions, i * 3);
  const normal = (i) => Vector3.FromArray(data.normals, i * 3);
  const start = data.positions.length / 3;
  function vertex(p, n, m, tone) {
    indices.push(start + indices.length);
    positions.push(p.x, p.y, p.z);
    normals.push(n.x, n.y, n.z);
    uvs.push(m, tone);
  }
  for (let i = 0; i < data.indices.length; i += 3) {
    const a = data.indices[i], b = data.indices[i + 1], c = data.indices[i + 2];
    const m = data.uvs[2 * a];
    if (!materials.includes(m)) continue;
    const origin = point(a), ab = point(b).subtract(origin), ac = point(c).subtract(origin);
    const count = Math.floor(Vector3.Cross(ab, ac).length() * 3400 + rand());
    for (let j = 0; j < count; j++) {
      const u = Math.sqrt(rand()), w = u * rand();
      const root = origin.add(ab.scale(u - w)).add(ac.scale(w));
      const x = Math.abs(root.x);
      if (root.z > 1.39 && ((x < 0.137 && root.y < 1.96) ||
        Math.hypot(x - 0.173, root.y - 2.006) < 0.088)) continue;
      const n = normal(a).scale(1 - u).add(normal(b).scale(u - w)).add(normal(c).scale(w)).normalize();
      const tuft = 0.5 + 0.5 * Math.sin(72 * root.x + 34 * root.y + 21 * root.z);
      const comb = new Vector3(1.9 * root.x + 0.27 * tuft, -0.59 + 0.39 * tuft, -0.18);
      const tangent = comb.subtract(n.scale(Vector3.Dot(comb, n))).normalize();
      const across = Vector3.Cross(n, tangent);
      const tip = root.add(n.scale(0.005 + 0.012 * rand()))
        .add(tangent.scale(0.011 + 0.017 * rand())).add(across.scale(0.01 * (rand() - 0.5)));
      const side = across.scale(0.0011 + 0.0014 * rand());
      const tone = rand() - 0.56;
      vertex(root.subtract(side), n, m, tone);
      vertex(root.add(side), n, m, tone);
      vertex(tip, n, m, tone + 0.38);
    }
  }
  function append(buffer, extra) {
    const result = new buffer.constructor(buffer.length + extra.length);
    result.set(buffer);
    result.set(extra, buffer.length);
    return result;
  }
  data.positions = append(data.positions, positions);
  data.normals = append(data.normals, normals);
  data.uvs = append(data.uvs, uvs);
  data.indices = append(data.indices, indices);
  data.flightIndices = append(data.flightIndices, indices);
  return data;
}

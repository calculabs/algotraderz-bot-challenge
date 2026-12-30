import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { CreateIcoSphereVertexData } from '@babylonjs/core/Meshes/Builders/icoSphereBuilder.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import fragmentSource from './dome.frag';

// One half of the twenty-sided sill, seated along the ribbon's roll axis.
// From the shoulder behind the bridge to the stern seam, mirrored across x.
const sill = [
  [0, 0.1, 2.74],
  [0.86, 0.11, 2.36],
  [1.29, 0.11, 1.56],
  [1.59, 0.06, 0.7],
  [1.82, -0.03, -0.18],
  [1.99, -0.05, -1.07],
  [2.06, 0.05, -1.98],
  [1.97, 0.22, -2.87],
  [1.62, 0.37, -3.55],
  [0.89, 0.52, -4.16],
  [0, 0.58, -4.38],
];

function canopy() {
  const sphere = CreateIcoSphereVertexData({ subdivisions: 12 });
  const data = new VertexData();
  data.positions = [];
  data.indices = [];
  // Put a fivefold vertex at the zenith so the equator follows triangle edges.
  const phi = (1 + Math.sqrt(5)) / 2;
  const length = Math.hypot(1, phi);
  const points = [];
  for (let i = 0; i < sphere.positions.length; i += 3) {
    const [x, y, z] = sphere.positions.slice(i, i + 3);
    const h = (y + phi * z) / length;
    const forward = (z - phi * y) / length;
    if (h < -1e-6) {
      points.push(null);
      continue;
    }
    const u = Math.atan2(Math.abs(x), forward) * 10 / Math.PI;
    const j = Math.min(9, Math.floor(u));
    const [w, base, depth] = sill[j].map((v, k) => v + (sill[j + 1][k] - v) * (u - j));
    // A fuller arch aft clears the spreading plates while the forward
    // glass slopes into the nose. Retain a smooth tangent at the crown.
    const r = Math.hypot(x, forward);
    const shoulder = 0.36 - 0.17 * forward;
    const radius = r * (1 + h * h * shoulder);
    const longitudinal = -1.08 + (depth + 1.08) * radius;
    const height = base * (1 - h) + 4.06 * h;
    points.push([Math.sign(x) * w * radius * (1 + 0.31 * h * (2 - h)), height, longitudinal]);
  }
  for (let i = 0; i < sphere.indices.length; i += 3) {
    const triangle = sphere.indices.slice(i, i + 3).map((index) => points[index]);
    if (triangle.includes(null)) continue;
    const start = data.positions.length / 3;
    data.positions.push(...triangle.flat());
    data.indices.push(start, start + 1, start + 2);
  }
  return data;
}

export function addDome(scene, ship) {
  const mesh = new Mesh('Geodesic canopy', scene);
  mesh.parent = ship;
  const data = canopy();
  data.applyToMesh(mesh);
  const vertexSource = `precision highp float;
    attribute vec3 position;
    uniform mat4 world, worldViewProjection;
    varying vec3 point, local, normal;
    void main(){
      point = (world * vec4(position,1.)).xyz;
      local = position;
      normal = mat3(world) * vec3(position.x, (position.y-.08)*.34, (position.z+1.08)*.46);
      gl_Position = worldViewProjection * vec4(position,1.);
    }`;
  const glass = new ShaderMaterial(
    'Dichroic liquid glass',
    scene,
    { vertexSource, fragmentSource },
    {
      attributes: ['position'],
      uniforms: ['world', 'worldViewProjection', 'clock', 'light', 'drive'],
      needAlphaBlending: true,
    },
  );
  glass.backFaceCulling = false;
  glass.disableDepthWrite = true;
  mesh.material = glass;
  return {
    positions: data.positions,
    animate(time, light, drive) {
      glass.setFloat('clock', time).setFloat('light', light).setFloat('drive', drive);
    },
  };
}

import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { ribbon } from './hull.js';
import { wake } from './wake.js';
import { mobiusHull } from '../../../src/fleet.mjs';
import { cachedHull } from '../hull-cache.mjs';
import { applyGeometry } from '../geometry.mjs';
import { buildGuardian, guardian } from './guardian.js';
import { addDome } from './dome.js';
import fragmentSource from './titanium.frag';

const vertexSource = `
  precision highp float;
  attribute vec3 position, normal;
  attribute vec2 uv,uv2;
  uniform mat4 world, worldViewProjection;
  varying vec3 N, P;
  varying vec3 coord;
  void main() {
    coord = vec3(uv,uv2.x);
    P = (world * vec4(position,1.)).xyz;
    N = mat3(world)*normal;
    gl_Position = worldViewProjection*vec4(position,1.);
  }`;

const model = cachedHull(mobiusHull, () => ({
  data: Object.assign(new VertexData(), ribbon()),
  parts: buildGuardian(),
  fit: { scale: 0.36 },
  pivot: [0, 0],
  shield: [3.65, 4.65, 6.35],
  previewPose: { yaw: -1.09, pitch: 0.52 },
}));

export function createMobius(scene, occlusion) {
  const ship = new Mesh('Foldwalker hull', scene);
  const shared = model();
  const { data, parts } = shared;
  applyGeometry(ship, data);
  const mat = (ship.material = new ShaderMaterial(
    'Anodized titanium',
    scene,
    { vertexSource, fragmentSource },
    {
      attributes: ['position', 'normal', 'uv', 'uv2'],
      uniforms: ['world', 'worldViewProjection', 'clock', 'pulse', 'light', 'drive'],
    },
  ));
  mat.backFaceCulling = false;
  const { positions: canopy, animate: shimmer } = addDome(scene, ship);
  const fitPositions = new Float32Array(data.positions.length + canopy.length);
  fitPositions.set(data.positions);
  fitPositions.set(canopy, data.positions.length);
  const meditate = guardian(scene, ship, parts, occlusion);
  const trail = wake(scene, ship, data);
  let over = false,
    watching = false,
    handling = false,
    boost = false,
    last = 0,
    pulse = 0,
    light = 0,
    drive = 0;
  function setBoost(on, instant = false) {
    boost = on;
    if (instant) drive = Number(on);
  }
  return {
    ship,
    model: { ...shared, fitPositions },
    get drive() {
      return drive;
    },
    hover(on, hovered = on) {
      over = on;
      watching = hovered;
    },
    setHandling(on) {
      handling = on;
    },
    setBoost,
    setTrick: setBoost,
    animate(time, power, off = false) {
      const dt = Math.min(0.06, Math.max(0, time - last));
      last = time;
      const cool = time === 0 ? 1 : 1 - Math.exp(-dt * 3);
      light += (Number(!off && (boost || over)) - light) * cool;
      drive += (Number(!off && boost) - drive) * cool;
      if (drive < 0.001) drive = 0;
      pulse = (pulse + dt * (0.105 + 0.12 * light + drive * 0.32)) % 1;
      mat
        .setFloat('clock', time)
        .setFloat('pulse', pulse)
        .setFloat('light', light)
        .setFloat('drive', drive);
      meditate(time, light, drive, !off && (watching || handling || boost), dt);
      shimmer(time, light, drive);
      trail(time, light);
    },
  };
}

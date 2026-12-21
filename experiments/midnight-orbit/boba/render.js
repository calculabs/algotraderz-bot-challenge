import { cachedHull } from '../hull-cache.mjs';
import { bobaHull as hullKey } from '../../../src/fleet.mjs';
import { Engine } from '@babylonjs/core/Engines/engine.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { applyGeometry } from '../geometry.mjs';
import { build } from './hull.js';
import { tanks } from './shape.mjs';
import { motion } from './motion.mjs';
import vert from './boba.vert';
import frag from './boba.frag';
import wave from './wave.glsl';
import dots from './bubbles.vert';
import shine from './bubbles.frag';

function pearls(one, count) {
  const result = {};
  for (const key of ['positions', 'normals', 'indices', 'uvs']) {
    const a = one[key],
      all = new a.constructor(a.length * count);
    for (let i = 0; i < count; i++) {
      all.set(a, i * a.length);
      if (key === 'indices')
        for (let j = 0; j < a.length; j++) all[i * a.length + j] += (i * one.positions.length) / 3;
      if (key === 'uvs') for (let j = 0; j < a.length; j += 2) all[i * a.length + j] = i;
    }
    result[key] = all;
  }
  return Object.assign(new VertexData(), result);
}
const getModel = cachedHull(hullKey, () => {
  const model = build();
  // Include the fins, cockpit and straw in both viewers' silhouette measurements.
  const parts = [model.data, model.silk, model.glass, model.strawTube.data];
  model.fitPositions = new Float32Array(parts.reduce((n, part) => n + part.positions.length, 0));
  let offset = 0;
  for (const part of parts) {
    model.fitPositions.set(part.positions, offset);
    offset += part.positions.length;
  }
  return model;
});
export function createBoba(scene) {
  const model = getModel();
  const physics = motion(model.strawTube);
  const pearlsToDraw = physics.beads.concat(physics.shots);
  model.beads ??= pearls(model.pearl, pearlsToDraw.length);
  const colors = [];
  function part(name, data, mode = '', order = 0, tank = null) {
    const mesh = new Mesh(name, scene);
    applyGeometry(mesh, data);
    const sprite = mode === 'GLOW' || mode === 'BUBBLES';
    const mat = (mesh.material = new ShaderMaterial(
      name,
      scene,
      {
        vertexSource: (sprite ? dots : vert).replace('WAVE', wave),
        fragmentSource: sprite ? shine : frag.replace('WAVE', wave),
      },
      {
        attributes: ['position', sprite ? 'color' : 'normal', 'uv'],
        uniforms: ['world', 'worldViewProjection', 'viewProjection', 'motion', 'tank', 'beads', 'pod'],
        defines: [
          '#define BEAD_COUNT ' + pearlsToDraw.length,
          '#define TANK_BEADS ' + physics.beads.length,
          ...(mode ? ['#define ' + mode] : []),
        ],
        needAlphaBlending: order > 0,
      },
    ));
    mat.backFaceCulling = false;
    if (mode === 'BUBBLES' || mode === 'BEADS') {
      const { x, y, z, length } = tanks[2];
      mat.setArray4('pod', [x, y, z - length * 0.5, 0]);
    }
    if (tank)
      mat.setArray4('tank', [tank.x, tank.y, tank.z - tank.length * (tank.x ? 0.5 : 0.35), tank.scale]);
    if (order) {
      mesh.alphaIndex = order;
      mat.disableDepthWrite = true;
      if (sprite) mat.alphaMode = Engine.ALPHA_ADD;
    }
    if (mode === 'BEADS' || sprite) mesh.alwaysSelectAsActiveMesh = true;
    colors.push(mat);
    return mesh;
  }
  const ship = part('Boba', model.data);
  function mount(...args) {
    const mesh = part(...args);
    mesh.parent = ship;
    return mesh;
  }
  const straw = mount('Boba straw', model.strawTube.data);
  straw.setPivotPoint(model.strawTube.pivot);
  straw.rotationQuaternion = physics.strawRotation;
  const pilot = mount('Pilot', model.pilot, 'PILOT');
  pilot.setPivotPoint(pilot.position.clone().set(0, 1.78, 1.16));
  const beads = mount('Tapioca', model.beads, 'BEADS');
  const coords = new Float32Array(pearlsToDraw.length * 4);
  tanks.forEach((tank, i) => {
    const { wall, top, shell } = model.tanks[i];
    mount('Tea interior', wall, 'BACK', 0, tank);
    mount('Meniscus', top, 'POOL', 0, tank);
    mount('Milk tea', wall, 'WALL', 3, tank);
    mount('Crystal', shell, 'GLASS', 4);
  });
  mount('Head bubble', model.glass, 'GLASS', 4);
  mount('Veiltail', model.silk, 'SILK', 5);
  mount('Bubbles', model.wake, 'BUBBLES', 2, tanks[0]).isPickable = false;
  mount('Running lights', model.glow, 'GLOW', 6).isPickable = false;
  const movement = new Float32Array(4);
  let hovered = false,
    last,
    previous;
  return {
    ship,
    model,
    hover(on) {
      hovered = on;
    },
    animate(t, intensity = 1, off = false) {
      const dt = Math.min(0.1, Math.max(0, t - (last ?? t)));
      last = t;
      let yaw = 0,
        pitch = 0;
      const q = ship.rotationQuaternion;
      if (q) {
        if (previous && dt > 0) {
          const delta = previous.conjugate().multiply(q);
          const velocity = (Math.sign(delta.w) * 2) / dt;
          yaw = delta.y * velocity;
          pitch = delta.x * velocity;
        }
        previous = q.clone();
      }
      const { lat, surge, power, clock } = physics.step(dt, yaw, pitch, hovered && !off);
      movement.set([lat, surge, clock, power]);
      pilot.rotation.y = 0.265 - 0.33 * lat + 0.043 * Math.sin(clock * 1.36);
      pilot.rotation.z = 0.32 * lat + 0.041 * Math.sin(clock * 1.86);
      pilot.rotation.x = 0.11 * power + 0.026 * Math.sin(clock * 2.94);
      pilot.position.y = 0.011 * Math.sin(clock * 3) - 0.026 * power;
      pearlsToDraw.forEach(({ x, y, z, r }, i) => coords.set([x, y, z, r], 4 * i));
      beads.material.setArray4('beads', coords);
      for (const mat of colors) mat.setArray4('motion', movement);
    },
  };
}

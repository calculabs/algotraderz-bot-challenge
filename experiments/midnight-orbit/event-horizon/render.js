import { Engine } from '@babylonjs/core/Engines/engine.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { Matrix } from '@babylonjs/core/Maths/math.vector.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { applyGeometry } from '../geometry.mjs';
import { zandobotHull } from '../zandobot/hull.js';
import { curve } from '../surface.js';
import flow from './flow.glsl';
import vertex from './horizon.vert';
import metal from './mercury.frag';
import plasma from './plasma.vert';
import sparks from './plasma.frag';
import veil from './veil.vert';
import aurora from './veil.frag';

// The two sheets rise along the gull wings and fold into the trailing plasma.
function effects({ data, lights }) {
  const particles = { positions: [], colors: [], uvs: [], indices: [] };
  const sheets = { positions: [], uvs: [], indices: [] };
  function spark(x, y, z, radius, power, kind = 0, age = 0) {
    const { positions, colors, uvs, indices } = particles;
    const k = positions.length / 3;
    for (const [u, v] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      positions.push(x, y, z);
      colors.push(radius, power, kind, age);
      uvs.push(u, v);
    }
    indices.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  for (const { point, radius, intensity, kind } of lights) {
    if (!kind) spark(point.x, point.y, point.z, radius, intensity);
  }
  // Emit from the actual blade surfaces as the inset melts away.
  for (let i = 0; i < data.uvs.length / 2; i += 7) {
    if (data.uvs[2 * i] !== 40) continue;
    const phase = (i * 0.61803399) % 1;
    spark(
      data.positions[3 * i],
      data.positions[3 * i + 1],
      data.positions[3 * i + 2],
      0.015 + 0.028 * phase,
      0.47,
      3,
      phase,
    );
  }
  const wing = [
    [1.24, 0.16, 0.49],
    [1.53, 0.095, 0.198],
    [1.93, 0.097, -0.32],
    [2.38, 0.226, -0.797],
    [2.71, 0.36, -1.174],
    [2.975, 0.568, -1.626],
    [3.2, 0.82, -2.086],
    [3.37, 1.16, -2.65],
  ];
  for (const side of [-1, 1]) {
    for (let j = 0; j < 7; j++) {
      const twist = j * 2.39996;
      for (let i = 0; i < 235; i++) {
        const age = i / 235;
        spark(side, twist, 0.46 + 0.106 * j, 0.094 + 0.016 * j, 0.051 - 0.004 * j, 1, age);
      }
    }
    for (let i = 0; i < 84; i++) spark(side, 0, 0.03, 0.88, 0.059, 2, i / 84);
    for (let j = 0; j < 3; j++) {
      const { positions, indices, uvs } = sheets;
      for (let i = 0; i <= 96; i++) {
        const t = i / 96;
        const [x, y, z] = curve(wing, t);
        const offset = (j - 1) * Math.sin(t * Math.PI);
        for (let k = 0; k <= 24; k++) {
          const base = positions.length / 3;
          positions.push(
            side * (x + 0.067 * offset),
            y - 0.044 * Math.abs(offset),
            z - 0.33 * offset,
          );
          uvs.push(t, k / 24);
          if (i < 96 && k < 24)
            indices.push(base, base + 1, base + 25, base + 1, base + 26, base + 25);
        }
        if (j === 1) {
          spark(side * x, y, z, 0.51, 0.042 * Math.sin(t * Math.PI));
          spark(side * x, y, z, 0.017 + 0.023 * ((i * 0.651) % 1), i % 4, 4, (i * 0.61803399) % 1);
        }
      }
    }
  }
  return [particles, sheets].map((d) => Object.assign(new VertexData(), d));
}

let geometry;
export function createHorizon(scene) {
  if (!geometry) {
    const hull = zandobotHull();
    const [particles, sheets] = effects(hull);
    geometry = { ...hull, particles, sheets };
  }
  const mesh = (name, data, material, parent = null) => {
    const m = new Mesh(name, scene);
    applyGeometry(m, data);
    m.material = material;
    m.parent = parent;
    m.isPickable = !material.disableDepthWrite;
    m.alwaysSelectAsActiveMesh = true;
    return m;
  };
  function shader(name, vert, frag, attributes, add = false) {
    const m = new ShaderMaterial(
      name,
      scene,
      { vertexSource: flow + vert, fragmentSource: frag },
      {
        attributes,
        uniforms: ['world', 'worldViewProjection', 'viewProjection', 'time', 'charge', 'thrust'],
        needAlphaBlending: add,
      },
    );
    m.backFaceCulling = false;
    if (add) {
      m.disableDepthWrite = true;
      m.alphaMode = Engine.ALPHA_ADD;
    }
    return m;
  }
  const hull = shader('Black mercury', vertex, flow + metal, ['position', 'normal', 'uv']);
  const ship = mesh('Event Horizon', geometry.data, hull);
  mesh('Glass', geometry.window, hull, ship);
  const jets = shader('Vortices', plasma, sparks, ['position', 'uv', 'color'], true);
  const streams = mesh('Ion streams', geometry.particles, jets, ship);
  const wing = shader('Aurora', veil, flow + aurora, ['position', 'uv'], true);
  const wings = mesh('Plasma wings', geometry.sheets, wing, ship);
  const sky = scene.getMeshByName('orbit').material;
  const projection = Matrix.Identity();
  const lens = scene.onBeforeCameraRenderObservable.add(() => {
    if (!ship.isEnabled() || !ship.isVisible || !ship.scaling.x) return;
    ship.computeWorldMatrix(true).multiplyToRef(scene.getTransformMatrix(), projection);
    sky.setMatrix('lensTransform', projection);
  });
  ship.onDisposeObservable.add(() => scene.onBeforeCameraRenderObservable.remove(lens));
  let target = 0,
    charge = 0;
  return {
    ship,
    model: geometry,
    hover: (on) => (target = Number(on)),
    animate(time, intensity = 1, breached = false) {
      jets.setFloat('thrust', intensity);
      streams.setEnabled(!breached);
      wings.setEnabled(!breached);
      charge += (target - charge) * 0.12;
      hull.setFloat('time', time);
      jets.setFloat('time', time).setFloat('charge', charge);
      wing.setFloat('time', time);
    },
  };
}

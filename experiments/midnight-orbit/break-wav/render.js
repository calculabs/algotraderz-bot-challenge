import { Engine } from '@babylonjs/core/Engines/engine.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { cachedHull } from '../hull-cache.mjs';
import { options, waveHull } from '../../../src/fleet.mjs';
import paint from '../afterglow/paint.glsl';
import liquid from '../afterglow/sunset.frag';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { applyGeometry } from '../geometry.mjs';
import { build } from './hull.js';
import vertexSource from './break.vert';
import fragmentSource from './break.frag';

function spray(foam) {
  const positions = [],
    uvs = [],
    colors = [],
    indices = [];
  for (const [p, seed, t, u, size] of foam) {
    const i = positions.length / 3;
    for (const [x, y] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      positions.push(p.x, p.y, p.z);
      colors.push(seed, t, u, size);
      uvs.push(x, y);
    }
    indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
  }
  return Object.assign(new VertexData(), { positions, uvs, colors, indices });
}
// Build billboard buffers before worker transfer so the hangar never needs
// to clone thousands of individual foam particles on the main thread.
const geometry = cachedHull(waveHull, () => {
  const { foam, glows, ...model } = build();
  const thrust = glows.map(({ p, r, e, kind }) => [p, r, 2, e, kind]);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 170; i++)
      thrust.push([{ x: 0.465 * s, y: -0.115, z: -3.91 }, i / 170, 0, s, 0]);
    thrust.push([{ x: 0.465 * s, y: -0.115, z: -3.96 }, 0, 1, s, 0]);
  }
  return { ...model, spray: spray(foam), wake: spray(thrust) };
});

export function createBreakWav(scene) {
  const model = geometry();

  const mats = [];
  function part(name, data, mode, order = 0) {
    const mesh = new Mesh(name, scene);
    applyGeometry(mesh, data);
    const mat = (mesh.material = new ShaderMaterial(
      name,
      scene,
      { vertexSource, fragmentSource: mode === 'CLOAK' ? paint + liquid : fragmentSource },
      {
        attributes: ['position', 'uv', order > 1 ? 'color' : 'normal'],
        uniforms: [
          'world',
          'viewProjection',
          'motion',
          'trick',
          ...(mode === 'CLOAK' ? ['liquidTint', 'time'] : []),
        ],
        defines: ['#define ' + mode],
        needAlphaBlending: order > 0,
      },
    ));
    mat.backFaceCulling = false;
    if (order) {
      mat.disableDepthWrite = true;
      mesh.alphaIndex = order;
      if (order > 1) {
        mat.alphaMode = Engine.ALPHA_ADD;
        mesh.isPickable = false;
      }
    }
    mats.push(mat);
    return mesh;
  }
  const ship = part('BREAK.WAV', model.data, 'HULL');
  // Match Stealthscape's obsidian color normalization and liquid surface.
  const tint = Color3.FromHexString(options.primary.obsidian).toLinearSpace();
  const cloak = part('Obsidian', model.cloak, 'CLOAK');
  cloak.parent = ship;
  cloak.material.setColor3('liquidTint', tint.scale(1 / Math.max(0.24, tint.r, tint.g, tint.b)));
  part('Rider', model.rider, 'RIDER').parent = ship;
  part('Barrel', model.water, 'OCEAN', 1).parent = ship;
  part('Sea spray', model.spray, 'SPRAY', 2).parent = ship;
  const wake = part('Wake', model.wake, 'WAKE', 3);
  wake.parent = ship;
  let on = false,
    boost = 0,
    age = 9,
    last = 0,
    flow = 0;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  return {
    ship,
    model,
    framing() {
      return reduced.matches ? 1 : 1 + 0.42 * Math.sin(Math.PI * Math.min(age / 2.23, 1)) ** 2;
    },
    roll() {
      if (age >= 2.23) age = 0;
    },
    hover(value) {
      on = value;
    },
    animate(time, intensity, breached = false) {
      wake.setEnabled(!breached);
      const dt = Math.max(0, Math.min(0.07, time - last));
      last = time;
      boost = reduced.matches ? +on : boost + (+on - boost) * (1 - Math.exp(-dt * (on ? 7 : 3)));
      age = reduced.matches ? 9 : age + dt;
      flow += dt * (1 + 1.18 * boost);
      const f = reduced.matches ? 1 : Math.min(1, Math.max(0, (age - 0.3) / 1.62));
      const lift = Math.sin(Math.PI * f) ** 2;
      const roll = 2 * Math.PI * (f * f * (3 - 2 * f));
      cloak.material.setFloat('time', flow * 0.69);
      for (const mat of mats) {
        mat.setArray4('motion', [
          time,
          flow,
          boost,
          Math.pow(Math.max(0, Math.cos(4 * Math.PI * time)), 5),
        ]);
        mat.setArray4('trick', [roll, lift, Math.sin(2 * Math.PI * f), 0]);
      }
    },
  };
}

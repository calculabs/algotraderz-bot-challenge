import { Engine } from '@babylonjs/core/Engines/engine.js';
import { arms, palms, surfPose } from './surf.mjs';
import { cachedHull } from '../hull-cache.mjs';
import { waveHull } from '../../../src/fleet.mjs';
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
  const { foam, glows, ripples, ...model } = build();
  const thrust = glows.map(({ p, r, e, kind }) => [p, r, 2, e, kind]);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 170; i++)
      thrust.push([{ x: 0.465 * s, y: -0.115, z: -3.91 }, i / 170, 0, s, 0]);
    thrust.push([{ x: 0.465 * s, y: -0.115, z: -3.96 }, 0, 1, s, 0]);
  }
  // Negative wave coordinates attach these droplets to the wrists instead of the crest.
  for (const { index, hand } of arms) {
    const palm = palms[index];
    for (let i = 0; i < 240; i++)
      foam.push([palm, i / 240, -hand, (i * 0.618034) % 1, (i * 0.414214) % 1]);
  }
  return { ...model, spray: spray(foam), wake: spray(thrust.concat(ripples)) };
});

export function createBreakWav(scene, showcase = false) {
  const model = geometry();

  const mats = [];
  function part(name, data, mode, order = 0) {
    const mesh = new Mesh(name, scene);
    applyGeometry(mesh, data);
    const mat = (mesh.material = new ShaderMaterial(
      name,
      scene,
      { vertexSource, fragmentSource },
      {
        attributes: ['position', 'uv', order > 1 ? 'color' : 'normal'],
        uniforms: [
          'world',
          'viewProjection',
          'motion',
          'trick',
          'follow',
          ...(mode === 'CLOAK' || mode === 'RIDER' || mode === 'SPRAY' ? ['joints'] : []),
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
  const cloak = part('Obsidian', model.cloak, 'CLOAK');
  const rider = part('Rider', model.rider, 'RIDER');
  cloak.parent = rider.parent = ship;
  const joints = new Float32Array(15 * 8);
  let stance = 0,
    rise = 0;
  part('Barrel', model.water, 'OCEAN', 1).parent = ship;
  const mist = part('Sea spray', model.spray, 'SPRAY', 2);
  mist.parent = ship;
  surfPose(joints, 0, 0);
  for (const mesh of [cloak, rider, mist]) mesh.material.setArray4('joints', joints);
  const wake = part('Wake', model.wake, 'WAKE', 3);
  wake.parent = ship;
  let on = false,
    manual = false,
    boost = 0,
    age = 9,
    last = 0,
    flow = 0;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  return {
    ship,
    model,
    framing(standalone = false) {
      const spin = reduced.matches ? 0 : 0.42 * Math.sin(Math.PI * Math.min(age / 2.23, 1)) ** 2;
      // The showcase already reserves space for the controls around the hull.
      if (!standalone) return 0.95 + spin + 0.26 * rise;
      // Tall screens have extra headroom for the levitating rider.
      const engine = scene.getEngine();
      const portrait = engine.getRenderHeight() > engine.getRenderWidth() * 1.25;
      return spin + (portrait ? 1.03 + 0.05 * rise : 0.98 + 0.46 * rise);
    },
    get rise() {
      return rise;
    },
    // Arrival thrust and pointer hover light the suit. Only a deliberate
    // Boost lifts the rider. Reset cached craft before carousel reuse.
    setTrick(active, instant = false) {
      if (instant) {
        age = 9;
        stance = rise = 0;
        surfPose(joints, 0, 0);
      } else if (active && !manual && !stance && age >= 2.23) age = 0;
      manual = active;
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
      // Tuck through the spin, then come up onto the beat as the board levels.
      const levitate = manual && !breached && age > 1.58;
      const previous = stance;
      stance = reduced.matches
        ? +levitate
        : Math.min(1, Math.max(0, stance + dt * (levitate ? 0.65 : -0.87)));
      if (previous || stance) rise = surfPose(joints, stance, reduced.matches ? 0 : time);
      for (const mat of mats) {
        mat.setArray4('motion', [
          time,
          flow,
          boost,
          Math.pow(Math.max(0, Math.cos(4 * Math.PI * time)), 5),
        ]);
        mat.setArray4('trick', [roll, lift, Math.sin(2 * Math.PI * f), rise]);
        mat.setFloat('follow', showcase ? rise : 0);
      }
    },
  };
}

import { Vector2, Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { Engine } from '@babylonjs/core/Engines/engine.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { applyGeometry } from '../geometry.mjs';
import { build, buildCompanion } from './hull.js';
import companion from './companion.frag';
import bubblesVertex from './bubbles.vert';
import bubblesFragment from './bubbles.frag';
import vertexSource from './shell.vert';
import fragmentSource from './shell.frag';

function sprites() {
  const positions = [],
    colors = [],
    uvs = [],
    indices = [];
  for (let i = 0; i < 580; i++) {
    const k = positions.length / 3;
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      positions.push(0, -1.33, -3);
      colors.push(0.024, 0.94, i / 580, 1);
      uvs.push(a, b);
    }
    indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
  }
  return Object.assign(new VertexData(), { positions, colors, uvs, indices });
}

// Each escort has its own altitude. Even at opposite peaks their paths stay separate.
const lift = 0.21;
const dancePeriod = 7.4;
const wings = [
  {
    name: 'Violet',
    x: -2.35,
    y: -3.47,
    z: -4.8,
    ink: [0.109, 0.026, 0.28],
    neon: [0.73, 0.32, 1],
    shine: [1, 0.72, 1],
    halo: [0.69, 0.18, 1],
  },
  {
    name: 'Turquoise',
    x: 1.52,
    y: 2.24,
    z: -4.05,
    ink: [0.013, 0.16, 0.31],
    neon: [0.056, 1, 0.89],
    shine: [0.66, 1, 1],
    halo: [0.04, 0.91, 1],
  },
  {
    name: 'Gold',
    x: -2.2,
    y: 0.02,
    z: -7.45,
    ink: [0.3, 0.12, 0.012],
    neon: [1, 0.74, 0.08],
    shine: [1, 0.97, 0.64],
    halo: [1, 0.61, 0.04],
  },
  {
    name: 'Coral',
    x: 1.85,
    y: -2.14,
    z: -6.65,
    ink: [0.32, 0.022, 0.063],
    neon: [1, 0.23, 0.26],
    shine: [1, 0.79, 0.68],
    halo: [1, 0.17, 0.23],
  },
];
function smooth(t) {
  t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t);
}

function bubbles() {
  const positions = [],
    uvs = [],
    indices = [];
  const count = 24; // Trail bubbles, two halos and one iridescent launch bubble.
  for (let i = 0; i < count + 3; i++) {
    const k = 4 * i;
    for (let corner = 0; corner < 4; corner++) {
      positions.push(i / count, ((i * 13) % count) / count, i - count);
      uvs.push((corner & 1) * 2 - 1, (corner & 2) - 1);
    }
    indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
  }
  return Object.assign(new VertexData(), { positions, uvs, indices });
}

function partner(scene, ship, model, { name, x, y, z, ink, neon, shine, halo }) {
  const side = Math.sign(x);
  const altitude = Math.sign(y + 1.28);
  model.companion ??= buildCompanion();
  model.bubbles ??= bubbles();
  const body = new Mesh(name, scene);
  const trail = new Mesh('Bubble trail', scene);
  body.parent = ship;
  trail.parent = body;
  applyGeometry(body, model.companion);
  applyGeometry(trail, model.bubbles);
  for (const part of [body, trail]) {
    const isTrail = part === trail;
    const mat = new ShaderMaterial(
      part.name,
      scene,
      isTrail
        ? { vertexSource: bubblesVertex, fragmentSource: bubblesFragment }
        : { vertexSource, fragmentSource: companion },
      {
        attributes: isTrail ? ['position', 'uv'] : ['position', 'uv', 'normal'],
        uniforms: [
          'world',
          'viewProjection',
          'motion',
          'duet',
          'emergence',
          ...(isTrail ? ['halo'] : ['headYaw', 'ink', 'neon', 'shine']),
        ],
        defines: ['#define COMPANION'],
        needAlphaBlending: true,
      },
    );
    mat.backFaceCulling = false;
    // Resolve only the nearest surface of the glass figure, including its eyewear.
    mat.needDepthPrePass = !isTrail;
    if (isTrail) {
      mat.alphaMode = Engine.ALPHA_ADD;
      mat.disableDepthWrite = true;
      mat.setVector3('halo', Vector3.FromArray(halo));
    } else {
      mat
        .setVector3('ink', Vector3.FromArray(ink))
        .setVector3('neon', Vector3.FromArray(neon))
        .setVector3('shine', Vector3.FromArray(shine));
    }
    part.alphaIndex = isTrail ? 4 : 3;
    part.isPickable = false;
    part.material = mat;
  }
  const duet = new Vector2(side, 0);
  const emergence = new Vector2();
  let travel = 0;
  body.setEnabled(false);
  body.position.set(x, y, z);
  // Scale by resting distance from Snailboat so bobbing never changes their size.
  const scale = 0.265 + 0.065 * Math.tanh(6.75 - body.position.length());
  body.scaling.setAll(scale);
  body.rotation.y = -0.13 * side;
  return {
    origin: body.position.clone(),
    scale,
    move(progress, beat, sway, motion) {
      if (progress <= 0) {
        if (travel) body.setEnabled(false);
        travel = 0;
        return;
      }
      if (!travel) body.setEnabled(true);
      // Leave the wake on a curved path. On release, dissolve where we are
      // without rewinding the flight or jumping on a quick re-hover.
      travel = Math.max(travel, smooth(progress / 0.93));
      const arc = 4 * travel * (1 - travel);
      body.position.set(
        x * travel + side * 0.55 * arc,
        -1.28 + (y + 1.28 + altitude * lift * beat) * travel + altitude * 0.64 * arc,
        -4.35 + (z + 4.35) * travel - 1.25 * arc,
      );
      emergence.set(smooth(progress / 0.22), smooth((progress - 0.32) / 0.6));
      body.rotation.x = 0.045 * side * beat;
      body.rotation.z = 0.07 * side * sway;
      duet.y = 0.23 * side * sway;
      body.material
        .setVector2('emergence', emergence)
        .setVector2('duet', duet)
        .setVector3('motion', motion)
        .setFloat('headYaw', 0.09 + 0.23 * side * beat);
      trail.material
        .setVector2('emergence', emergence)
        .setVector2('duet', duet)
        .setVector3('motion', motion);
    },
  };
}

let hull;
export function createSnailboat(scene) {
  const model = (hull ??= build());
  model.light ??= sprites();
  const materials = [];
  function mesh(name, data, mode) {
    const part = new Mesh(name, scene);
    applyGeometry(part, data);
    const mat = new ShaderMaterial(
      name,
      scene,
      { vertexSource, fragmentSource },
      {
        attributes: ['position', 'uv', mode === 2 ? 'color' : 'normal'],
        uniforms: ['world', 'viewProjection', 'motion', 'headYaw', 'expression'],
        defines: mode === 2 ? ['#define LIGHTS'] : [],
        needAlphaBlending: mode > 0,
      },
    );
    mat.backFaceCulling = mode === 1;
    if (mode) {
      part.alphaIndex = mode;
      mat.disableDepthWrite = true;
    }
    if (mode === 2) {
      mat.alphaMode = Engine.ALPHA_ADD;
      part.isPickable = false;
    }
    part.material = mat;
    materials.push(mat);
    return part;
  }
  const ship = mesh('SNAILBOAT', model.data, 0);
  mesh('Opal foot', model.water, 1).parent = ship;
  mesh('Opal wake', model.light, 2).parent = ship;
  const motion = new Vector3();
  const expression = new Vector2();
  const partners = wings.map((wing) => partner(scene, ship, model, wing));
  // Include the full dance in the showroom's every-eleventh-vertex fit so the
  // camera stays steady while the four companions bob.
  const stride = 33;
  const offset = Math.ceil(model.fitPositions.length / stride) * stride;
  const fitPositions = new Float32Array(offset + partners.length * 8 * stride);
  fitPositions.set(model.fitPositions);
  const corners = [];
  for (const { origin, scale } of partners) {
    for (const dx of [-2.3 * scale, 2.3 * scale])
      for (const dy of [-3.5 * scale - lift, 3.5 * scale + lift])
        for (const dz of [-6 * scale, 4.6 * scale]) {
          corners.push(new Vector3(origin.x + dx, origin.y + dy, origin.z + dz));
        }
  }
  const stagger = 0.095;
  const duration = 1 + stagger * (partners.length - 1);
  // The modal fits both endpoints before takeoff. The standalone perspective
  // viewer still samples the moving fitPositions array directly.
  const formation = {
    solo: model.fitPositions,
    corners,
    get mix() {
      return smooth(frame);
    },
    prepareArrival(boost) {
      launch = boost ? duration : 0;
      frame = heat = dance = Number(boost);
      phase = lookTime = turn = headYaw = 0;
      ship.material.setVector2('expression', expression.set(0, heat));
      updateBounds();
      // Enable the whole group before the viewer checks shader readiness.
      partners.forEach((partner, i) => partner.move(launch - i * stagger, 0, dance, motion));
    },
  };
  // Ease out to the full formation a little ahead of the bubbles, then let
  // them disappear before returning the camera to the solo view.
  let launch = 0,
    frame = 0;
  function frameFormation(target, dt) {
    if (!target && launch > 0) return;
    const next = reduced.matches
      ? target
      : Math.max(0, Math.min(1, frame + dt * (target ? 1.12 : -1.05)));
    if (next === frame) return;
    frame = next;
    updateBounds();
  }
  function updateBounds() {
    const spread = 0.51 + 0.49 * smooth(frame);
    let i = offset;
    for (const corner of corners) {
      fitPositions[i] = corner.x * spread;
      fitPositions[i + 1] = corner.y * spread;
      fitPositions[i + 2] = corner.z * spread;
      i += stride;
    }
  }
  updateBounds();
  let phase = 0,
    dance = 0;
  let lookTime = 0,
    turn = 0,
    headYaw = 0;
  let manual = false,
    over = false,
    heat = 0,
    last = 0,
    flow = 0;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  return {
    ship,
    model: { ...model, fitPositions, formation },
    setTrick(value) {
      manual = value;
    },
    hover(active) {
      over = active;
    },
    animate(time, intensity, breached = false) {
      const dt = Math.min(0.08, Math.max(0, time - last));
      last = time;
      const target = Number(!breached && (manual || over));
      heat = reduced.matches ? target : heat + (target - heat) * (1 - Math.exp(-dt * 5));
      flow += dt * (1 + heat * 1.73);
      // Start each look from the resting three-quarter pose. Ease through interruptions.
      if (reduced.matches) {
        lookTime = turn = headYaw = 0;
      } else {
        lookTime = target ? lookTime + dt : 0;
        // Glance toward the showcase camera first, then look across the bow.
        const desired = target ? 0.25 - 0.75 * Math.cos(0.67 * lookTime - 1.23) : 0;
        const ease = 1 - Math.exp(-dt * 4);
        turn += (desired - turn) * ease;
        headYaw += (turn - headYaw) * ease;
      }
      ship.material.setFloat('headYaw', headYaw);
      motion.set(time, flow, heat);
      for (const mat of materials) mat.setVector3('motion', motion);
      if (reduced.matches) {
        phase = dance = 0;
      } else {
        dance += (target - dance) * (1 - Math.exp(-dt * 3.8));
        if (dance < 0.001) phase = dance = 0;
        else phase += (dt * 2 * Math.PI) / dancePeriod;
      }
      const beat = dance * Math.sin(phase);
      const sway = dance * Math.cos(phase);
      const before = launch;
      launch = reduced.matches
        ? target * duration
        : Math.max(0, Math.min(duration, launch + dt * (target ? 1 : -2.1)));
      // Whistle the quartet out, then hold a grin. On release ease directly
      // back to the crooked smile, including when a hover is cut short.
      const grin = smooth((launch - 0.52) / 0.58);
      const whistle = target * smooth(launch / 0.28) * (1 - grin);
      const ease = reduced.matches ? 1 : 1 - Math.exp(-dt * 14);
      expression.x += (whistle - expression.x) * ease;
      expression.y += (grin * target - expression.y) * ease;
      ship.material.setVector2('expression', expression);
      frameFormation(target, dt);
      if (launch || before) {
        for (let i = 0; i < partners.length; i++) {
          partners[i].move(launch - i * stagger, beat, sway, motion);
        }
      }
    },
  };
}

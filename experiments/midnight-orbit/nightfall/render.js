import { cachedHull } from '../hull-cache.mjs';
import { nightfallHull as hullKey } from '../../../src/fleet.mjs';
import { Engine } from '@babylonjs/core/Engines/engine.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { applyGeometry } from '../geometry.mjs';
import { lightGeometry, v } from '../nightwatch/armor.js';
import vertex from '../nightwatch/metal.vert';
import lights from '../nightwatch/lights.vert';
import alloy from './alloy.frag';
import glow from './glow.frag';
import canopy from './canopy.frag';
import { commandDome, commandHub } from './command.js';
import { carrier, door, jamb, interceptor } from './hull.js';
import { duration, doorPosition, formation } from './flight.mjs';

// Stretch both the signature violet wake and the shared boost core along Z.
const idleLength = 2.6;
const boostReach = 1.32;

function exhaust(x, z, r, length) {
  return Array.from({ length: 22 }, (_, i) => ({
    p: v(x, 0, z - (i / 22) * length),
    r,
    e: 0.64,
    kind: 2,
    age: i / 22,
  }));
}
function build() {
  const { data, glows } = carrier();
  const boosters = [-1, 1].map((s) => ({
    position: v(s * 1.17, -0.057, -4.1),
    tint: [0.425, 0.044, 1],
    scale: 0.81,
    reach: boostReach,
  }));
  for (const { position: p } of boosters) glows.push(...exhaust(p.x, p.z, 0.7, idleLength));
  return {
    data,
    command: commandDome(),
    lights: lightGeometry(glows),
    gate: door(),
    scout: interceptor(),
    trail: lightGeometry(exhaust(0, -0.17, 0.11, 0.85)),
    deployment: { label: 'Deploy', title: 'Deploy or recall three interceptors' },
    boosters,
    fit: { scale: 0.315 },
    pivot: [0, 0],
    shield: [3.98, 2.1, 5.23],
  };
}

const getModel = cachedHull(hullKey, build);
export function createNightfall(scene) {
  const model = getModel();
  const paint = new ShaderMaterial(
    'Nightfall obsidian',
    scene,
    { vertexSource: vertex, fragmentSource: alloy },
    {
      attributes: ['position', 'normal', 'uv'],
      uniforms: ['world', 'worldViewProjection', 'time', 'boost', 'power', 'bay'],
    },
  );
  paint.backFaceCulling = false;
  const lit = new ShaderMaterial(
    'Nightfall violet',
    scene,
    { vertexSource: lights, fragmentSource: glow },
    {
      attributes: ['position', 'color', 'uv'],
      uniforms: ['world', 'viewProjection', 'time', 'thrust', 'boost', 'extension'],
      needAlphaBlending: true,
    },
  );
  lit.alphaMode = Engine.ALPHA_ADD;
  lit.backFaceCulling = false;
  lit.disableDepthWrite = true;
  function part(name, data, parent, material = paint) {
    const mesh = new Mesh(name, scene);
    applyGeometry(mesh, data);
    mesh.parent = parent;
    mesh.material = material;
    mesh.isPickable = material === paint;
    return mesh;
  }
  const ship = part('Nightfall', model.data, null);
  const dome = model.command;
  const station = part('Command station', dome.station, ship);
  station.position.copyFrom(commandHub);
  const bearing = part('Shield bearing', dome.bearing, station);
  const frame = part('Telescoping canopy', dome.canopy, station);
  const glass = new ShaderMaterial(
    'Smoked violet glass',
    scene,
    { vertexSource: vertex, fragmentSource: canopy },
    {
      attributes: ['position', 'normal', 'uv'],
      uniforms: ['world', 'worldViewProjection', 'time', 'boost'],
      needAlphaBlending: true,
    },
  );
  glass.backFaceCulling = false;
  glass.disableDepthWrite = true;
  part('Command glazing', dome.glass, frame, glass);
  const field = glass.clone('Violet deflector');
  field.alphaMode = Engine.ALPHA_ADD;
  const shield = part('Cockpit shield', dome.shield, station, field);
  shield.alphaIndex = 1;
  const radiance = part('Violet ion drive', model.lights, ship, lit);
  radiance.alphaIndex = 2;
  const doors = [-1, 1].map((s) => {
    const leaf = part('Hangar shutter', model.gate, ship);
    leaf.scaling.x = s;
    return leaf;
  });
  let wing,
    wake,
    clock = 0,
    engaged = false,
    hovered = false,
    boost = 0,
    last = 0;
  function animate(time, intensity = 1, off = false) {
    const dt = Math.min(0.1, Math.max(0, time - last));
    last = time;
    const target = engaged ? duration : 0;
    clock = time === 0 ? target : Math.max(0, Math.min(duration, clock + (engaged ? dt : -dt)));
    const open = doorPosition(clock);
    for (const leaf of doors) leaf.position.x = leaf.scaling.x * jamb * (0.5 + open);
    if (clock > 0 && !wing) {
      // Scouts have their own throttle even when the carrier is at rest.
      wake = lit.clone('Interceptor exhaust');
      wake.setFloat('thrust', 1.17).setFloat('boost', 0).setFloat('extension', 0);
      wing = [0, 1, 2].map(() => {
        const fighter = part('Nightfall interceptor', model.scout, ship);
        const trail = part('Ion wake', model.trail, fighter, wake);
        return { fighter, trail };
      });
    }
    wake?.setFloat('time', time);
    wing?.forEach(({ fighter, trail }, index) => {
      const f = formation(clock, index);
      fighter.setEnabled(f.burn > 0);
      fighter.position.set(f.x, f.y + 0.025 * f.burn * Math.sin(2.4 * time + index * 2.6), f.z);
      fighter.rotation.set(f.pitch, f.yaw, f.roll);
      trail.scaling.z = f.burn;
      trail.position.z = -0.17 * (1 - f.burn);
      trail.isVisible = !off && f.burn > 0;
    });
    boost += (Number(hovered && !off) - boost) * (time === 0 ? 1 : 1 - Math.exp(-5 * dt));
    frame.position.y = 0.052 * boost;
    bearing.rotation.y += dt * boost * 0.44;
    glass.setFloat('boost', boost);
    shield.setEnabled(!off && boost > 0.01);
    field.setFloat('time', time).setFloat('boost', boost);
    radiance.setEnabled(!off);
    paint
      .setFloat('time', time)
      .setFloat('boost', boost)
      .setFloat('power', intensity)
      .setFloat('bay', open);
    lit
      .setFloat('time', time)
      .setFloat('boost', boost)
      .setFloat('extension', idleLength * (boostReach - 1) * boost)
      .setFloat('thrust', 0.62 * intensity + boost);
  }
  // Widen the view before the first launch, then ease back once all three dock.
  return {
    ship,
    model,
    animate,
    framing: (perspective = false) => 1 + (perspective ? 0.215 : 0.13) * doorPosition(clock * 0.4),
    deploy(on) {
      engaged = on;
    },
    hover(on) {
      hovered = on;
    },
  };
}

import { cachedHull } from '../hull-cache.mjs';
import { aevumHull as hullKey } from '../../../src/fleet.mjs';
import { Engine } from '@babylonjs/core/Engines/engine.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { applyGeometry } from '../geometry.mjs';
import { lightGeometry } from '../nightwatch/armor.js';
import vertex from '../nightwatch/metal.vert';
import lightVertex from './light.vert';
import opal from './pearl.frag';
import light from './light.frag';
import lens from './lens.frag';
import { cityShip } from './city.js';
import { dockyard, v, sin, cos, tau, pearl, gold, bronze, light as lamp } from './dockyard.js';

const center = v(0, 0.84, 0);
function orbital(radius) {
  const b = dockyard();
  const pt = (t, h = 0, r = 0) => v(sin(t * tau) * (radius + r), h, cos(t * tau) * (radius + r));
  b.pipe(bronze, 224, (t) => pt(t), 0.039, 10);
  for (const s of [-1, 1]) b.pipe(gold, 224, (t) => pt(t, 0.034 * s), 0.012);
  for (let i = 0; i < 120; i++) {
    const t = i / 120;
    b.pipe(
      i % 5 === 0 ? gold : lamp,
      2,
      (u) => pt(t + 0.002 * u, 0, 0.04),
      i % 5 === 0 ? 0.018 : 0.006,
      5,
      i % 3 === 0 ? 1 : 0,
    );
    if (i % 5 === 0) {
      b.pipe(gold, 1, (u) => pt(t, 0.055 * (2 * u - 1)), 0.018);
      b.glow(pt(t, 0.055), i % 15 === 0 ? 0.176 : 0.073, 0.73, i % 2, t);
    }
  }
  return b.finish();
}
// Small commuter craft run out from both luminous harbours.
function ferry() {
  const b = dockyard();
  b.sheet(pearl, 16, 10, (t, u) =>
    v(
      0.025 * cos(t * tau) * sin(u * Math.PI),
      0.014 * sin(t * tau) * sin(u * Math.PI),
      0.16 * (u - 0.5),
    ),
  );
  for (const side of [-1, 1]) {
    b.sheet(gold, 8, 3, (t, u) =>
      v(side * (0.012 + 0.048 * t), 0.005 * t * t, (u - 0.5) * 0.06 * (1 - t) - 0.052 * t),
    );
  }
  b.pipe(
    lamp,
    5,
    (t) => v(0, 0, -0.062 - 0.35 * t),
    (t) => 0.004 * (1 - t),
    4,
    1,
  );
  b.glow(v(0, 0, -0.06), 0.107, 0.7, 1);
  return b.finish();
}
function build() {
  const { data, glows } = cityShip();
  const rings = [2.25, 2.03, 1.81].map(orbital);
  const scout = ferry();
  return {
    data,
    lights: lightGeometry(glows),
    rings,
    ferry: scout.data,
    wake: lightGeometry(scout.glows),
    disk: lightGeometry([{ p: center, r: 1.63, e: 1, kind: 0, age: 0 }]),
    fit: { scale: 0.226 },
    pivot: [0, 0],
    shield: [6.93, 2.96, 8.8],
    sweepRadius: 2.5,
  };
}
const getModel = cachedHull(hullKey, build);
export function createAevum(scene) {
  const model = getModel();
  function material(name, fragmentSource, alphaMode) {
    const transparent = alphaMode !== undefined;
    const m = new ShaderMaterial(
      name,
      scene,
      { vertexSource: transparent ? lightVertex : vertex, fragmentSource },
      {
        attributes: ['position', transparent ? 'color' : 'normal', 'uv'],
        uniforms: [
          'world',
          transparent ? 'viewProjection' : 'worldViewProjection',
          'time',
          'boost',
          'surgeTime',
        ],
        needAlphaBlending: transparent,
      },
    );
    if (transparent) {
      m.alphaMode = alphaMode;
      m.disableDepthWrite = true;
    }
    m.backFaceCulling = false;
    return m;
  }
  const shell = material('Mother of pearl', opal);
  const radiance = material('Harbour lights', light, Engine.ALPHA_ADD);
  const corona = material('Einstein ring', lens, Engine.ALPHA_PREMULTIPLIED_PORTERDUFF);
  function part(name, data, parent, paint = shell) {
    const mesh = new Mesh(name, scene);
    applyGeometry(mesh, data);
    mesh.parent = parent;
    mesh.material = paint;
    mesh.isPickable = paint === shell;
    return mesh;
  }
  const ship = part('Aevum', model.data, null);
  // Draw the corona after the city so the shadow occludes distant lamps.
  part('Civic lights', model.lights, ship, radiance).alphaIndex = 0;
  part('Singularity', model.disk, ship, corona).alphaIndex = 1;
  const rings = model.rings.map(({ data, glows }) => {
    const hoop = part('Orbital rail', data, ship);
    hoop.position.copyFrom(center);
    part('Beacons', lightGeometry(glows), hoop, radiance).alphaIndex = 0;
    return hoop;
  });
  const ferries = Array.from({ length: 6 }, (_, i) => {
    const shuttle = part('Shuttle', model.ferry, ship);
    part('Wake', model.wake, shuttle, radiance).alphaIndex = 0;
    return shuttle;
  });
  let last = 0,
    boost = 0,
    hovered = false,
    surgeStart = 0,
    phase = 0;
  function animate(time, intensity = 1, off = false) {
    const dt = Math.min(0.1, Math.max(0, time - last));
    last = time;
    boost += (Number(hovered && !off) - boost) * (time === 0 ? 1 : 1 - Math.exp(-dt * 3));
    phase += dt * (0.11 + boost * 0.68);
    rings[0].rotation.set(-0.087 + 0.027 * sin(phase), 0.13 * sin(phase), -0.036);
    rings[1].rotation.set(0.13 + 0.36 * sin(phase * 0.57), 0.23 + phase * 0.43, -0.59);
    rings[2].rotation.set(0.112 + 0.115 * cos(phase), 0.82 - phase * 0.39, 1.01);
    ferries.forEach((shuttle, i) => {
      const side = i < 3 ? 1 : -1,
        lane = (i % 3) - 1;
      const t = (time * 0.091 + 0.042 + 0.093 * (i % 3)) % 1;
      const a = 0.88 + lane * 0.18;
      shuttle.rotation.set(0.32, side * a, 0);
      shuttle.position.set(
        side * (3.18 + lane * 0.14 + sin(a) * t * 2.88),
        -0.467 - t * 1.05,
        2.37 + cos(a) * t * 2.88,
      );
      shuttle.scaling.setAll(Math.max(0.001, Math.min(1, 14 * t, 6 * (1 - t))));
    });
    shell.setFloat('surgeTime', time - surgeStart);
    for (const mat of [shell, radiance, corona])
      mat.setFloat('time', time).setFloat('boost', boost);
  }
  return {
    ship,
    model,
    animate,
    hover(on) {
      if (on && !hovered) surgeStart = last;
      hovered = on;
    },
  };
}

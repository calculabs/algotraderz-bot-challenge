import { Engine } from '@babylonjs/core/Engines/engine.js';
import { Scene } from '@babylonjs/core/scene.js';
import { Vector2, Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector.js';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color.js';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { applyGeometry, useFlightGeometry } from './geometry.mjs';
import { eye } from './hangar.mjs';
import { prepareSky, skybox } from './bab-sky.js';
import { createMobius } from './mobius/render.js';
import foldLighting from './dist/foldwalker-light.js';
import { createAfterglow } from './afterglow/render.js';
import { createAevum } from './aevum/render.js';
import { createNightfall } from './nightfall/render.js';
import { createNightwatch } from './nightwatch/render.js';
import { createSnailboat } from './snailboat/render.js';
import { createBreakWav } from './break-wav/render.js';
import { createBoba } from './boba/render.js';
import { createPatch } from './patch/render.js';
import { createMochi } from './mochi/render.js';
import { createInfinity } from './infinity/render.js';
import { createSedonia } from './sedonia/render.js';
import { createSovereign } from './sovereign/render.js';
import { createFrost } from './frost/render.js';
import lens from './event-horizon/lens.glsl';
import { createZandobot } from './zandobot/render.js';
import { options, designOf, frostHull, infinityHull, sovereignHull, sedoniaHull, mochiHull, patchHull, waveHull, snailHull, bobaHull, aevumHull, nightfallHull, nightwatchHull, afterglowHull, mobiusHull, zandoHull } from '../../src/fleet.mjs';
import { active, fuelReserve } from './telemetry.mjs';
import fleet from './fleet.json';
import { unpackMesh } from './fleet-codec.mjs';
import vs from './hull.vert';
import fs from './hull.frag';
import tv from './thrust.vert';
import tf from './thrust.frag';
const hex = Color3.FromHexString;
// The showcase boost and pointer hover use the same ignition and cooldown.
export function hoverHeat(heat, lit, dt, instant) {
  const delta = Number(lit) - heat;
  return instant || Math.abs(delta) < 0.001
    ? Number(lit)
    : heat + delta * (1 - Math.exp(-(lit ? 8 : 5) * dt));
}
let ready;
export function unpack() {
  return (ready ??= Promise.all([prepareSky(), decodeFleet()]));
}
async function decodeFleet() {
  await Promise.all(
    Object.values(fleet).map(async (m) => {
      const binary = atob(m.mesh);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      const packed = await new Response(
        new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')),
      ).arrayBuffer();
      const n = m.count,
        raw = unpackMesh(new Uint8Array(packed), n),
        src = new Int16Array(raw, 0, n * 7),
        data = new VertexData();
      data.indices = new Uint16Array(raw, n * 14);
      data.positions = new Float32Array(n * 3);
      data.normals = new Float32Array(n * 3);
      data.uvs = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < 3; j++) {
          data.positions[i * 3 + j] = src[i * 7 + j] / 10000;
          data.normals[i * 3 + j] = src[i * 7 + 3 + j] / 32767;
        }
        data.uvs[i * 2] = src[i * 7 + 6] & 31;
        data.uvs[i * 2 + 1] = src[i * 7 + 6] >> 5;
      }
      m.data = data;
      delete m.mesh;
    }),
  );
}
let singlePlume;
function exhaust(ports) {
  const data = new VertexData(),
    p = [],
    c = [],
    idx = [];
  function rect(port, x1, x2, mode, seed) {
    const i = p.length / 3;
    for (const [u, v] of [
      [x1, -1],
      [x2, -1],
      [x2, 1],
      [x1, 1],
    ]) {
      p.push(...port);
      c.push(u, v, mode, seed);
    }
    idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  for (const port of ports) {
    for (let i = 0; i < 24; i++) rect(port, i / 24, (i + 1) / 24, 0, 0);
    rect(port, -1, 1, 1, 0);
    for (let i = 0; i < 54; i++) rect(port, -1, 1, 2, (i * 0.61803399 + port[0] + 2) % 1);
  }
  data.positions = p;
  data.indices = idx;
  data.colors = c;
  return data;
}
const shieldVert = `precision highp float;
 attribute vec3 position,normal; uniform mat4 world,worldViewProjection; varying vec3 n,v;
 void main(){ n=normalize(mat3(world)*normal);v=-(world*vec4(position,1.)).xyz;gl_Position=worldViewProjection*vec4(position,1.);}`;
const shieldFrag = `precision highp float;
 varying vec3 n,v;uniform float time,critical;
 void main(){float k=abs(dot(normalize(n),normalize(v)));
 float b=smoothstep(-.43,.43,n.y+.42*n.x);
 vec3 tint=mix(vec3(1.,.43,.15),vec3(1.,.065,.12),critical);
 float pulse=mix(.74+.22*sin(time*4.),.87+.31*sin(time*2.6),critical);
 gl_FragColor=vec4(tint*(.1+.9*b)*pulse*(exp(-k*6.)+.035),1.);}`;
const mirrorFrag = `precision highp float;
 varying vec3 N,P,obj;
 varying float paintId;
 uniform vec3 basePaint,accent;
 uniform float strength;
 void main(){
   vec3 n=normalize(N),v=normalize(-P);
   float rim=pow(1.-abs(dot(n,v)),2.);
   vec3 tint=mix(basePaint,accent,step(.5,paintId));
   vec3 c=.12*vec3(.4,.55,1.)+.5*sqrt(tint)+rim*vec3(.35,.49,.7);
   gl_FragColor=vec4(c,strength*(.75+.25*sin(gl_FragCoord.y*2.3)));
 }`;
export function makeWorld(canvas, exhibit = false) {
  const engine = new Engine(
    canvas,
    true,
    { alpha: exhibit, stencil: false, powerPreference: 'high-performance' },
    false,
  );
  const scene = new Scene(engine);
  if (!exhibit) useFlightGeometry(scene);
  scene.useRightHandedSystem = true;
  scene.clearColor = new Color4(0.009, 0.012, 0.04, exhibit ? 0 : 1);
  const cam = new FreeCamera('pilot', Vector3.Zero(), scene);
  cam.setTarget(new Vector3(0, 0, -1));
  cam.fov = (Math.PI * 48) / 180;
  cam.minZ = 0.1;
  cam.maxZ = 260;
  const sky = skybox(scene, exhibit, lens);
  function mesh(name, data, vertexSource, fragmentSource, attributes, uniforms, glow = false) {
    const m = new Mesh(name, scene);
    applyGeometry(m, data);
    const s = new ShaderMaterial(
      name,
      scene,
      { vertexSource, fragmentSource },
      { attributes, uniforms, needAlphaBlending: glow },
    );
    s.backFaceCulling = false;
    if (glow) {
      s.alphaMode = Engine.ALPHA_ADD;
      s.disableDepthWrite = true;
    }
    m.material = s;
    m.alwaysSelectAsActiveMesh = true;
    m.isPickable = false;
    return m;
  }
  function standard(d, row) {
    const model = fleet[d.hull];
    const ship = mesh(
      d.hull,
      model.data,
      vs,
      fs,
      ['position', 'normal', 'uv'],
      'world worldViewProjection pivot bank basePaint accent glass belly lightColor jetColor trim pulse glint wins brushed off exhibit'.split(
        ' ',
      ),
    );
    const mat = ship.material;
    for (const [key, field] of Object.entries({
      basePaint: 'primary',
      accent: 'accent',
      glass: 'canopy',
      belly: 'underbelly',
      lightColor: 'lights',
      jetColor: 'engine',
    }))
      mat.setColor3(key, hex(options[field][d[field]]).toLinearSpace());
    mat.setColor3('trim', hex(row.record?.best >= 2 ? '#ffbe48' : '#c3d1de').toLinearSpace());
    mat
      .setFloat('wins', row.record?.wins || 0)
      .setFloat('brushed', +d.underbelly.startsWith('brushed'))
      .setFloat('exhibit', +exhibit);
    mat.setVector2('pivot', new Vector2(...model.pivot));
    return { ship, model };
  }
  function plume(ship, data, fuel, reach = 1) {
    const jet = mesh(
      'plumes',
      data,
      tv,
      tf,
      ['position', 'color'],
      ['world', 'viewProjection', 'lag', 'time', 'speed', 'power', 'fuel', 'exhibit', 'reachScale'],
      true,
    );
    jet.parent = ship;
    jet.material.alphaMode = Engine.ALPHA_PREMULTIPLIED_PORTERDUFF;
    jet.material.setFloat('exhibit', +exhibit).setFloat('reachScale', reach).setColor3('fuel', fuel);
    return jet;
  }
  function create(row) {
    const d = designOf(row);
    const { ship, model, animate, setCloudIntensity, hover, deploy, framing, setTrick } =
      d.hull === zandoHull ? createZandobot(scene, d) :
      d.hull === mobiusHull ? createMobius(scene, foldLighting) :
      d.hull === afterglowHull ? createAfterglow(scene, d) :
      d.hull === aevumHull ? createAevum(scene) :
      d.hull === nightfallHull ? createNightfall(scene) :
      d.hull === nightwatchHull ? createNightwatch(scene) :
      d.hull === snailHull ? createSnailboat(scene) :
      d.hull === waveHull ? createBreakWav(scene, exhibit) :
      d.hull === bobaHull ? createBoba(scene) :
      d.hull === patchHull ? createPatch(scene) :
      d.hull === mochiHull ? createMochi(scene) :
      d.hull === infinityHull ? createInfinity(scene, d) :
      d.hull === sedoniaHull ? createSedonia(scene, d) :
      d.hull === sovereignHull ? createSovereign(scene, d) :
      d.hull === frostHull ? createFrost(scene, d) : standard(d, row);
    const fuel = hex(options.engine[d.engine]).toLinearSpace();
    fuel.scaleInPlace(1 / Math.max(fuel.r, fuel.g, fuel.b));
    // Standard models have one packed exhaust mesh. Signature models keep
    // their idle effects and add the shared plume only while hovered.
    const jet = model.ports && plume(ship, (model.exhaust ??= exhaust(model.ports)), fuel);
    let boosters;
    function attachBooster({ position, axis, tint, scale = 1, reach }) {
      singlePlume ??= exhaust([[0, 0, 0]]);
      const nozzle = plume(ship, singlePlume, tint ? new Color3(...tint) : fuel, reach);
      nozzle.position.copyFrom(position);
      if (axis) {
        nozzle.rotationQuaternion = Quaternion.FromUnitVectorsToRef(
          new Vector3(0, 0, -1),
          axis,
          new Quaternion(),
        );
      }
      // The hulls use different local units. Match plume length in scene space.
      nozzle.scaling.setAll((0.93 * scale) / model.fit.scale);
      nozzle.alphaIndex = 3;
      return nozzle;
    }
    const mat = ship.material;
    const lag = Vector3.Zero();
    let reflection;
    function mirror(position, rotation, scale, strength) {
      if (strength < 0.008) return;
      if (!reflection) {
        reflection = new Mesh('floor reflection', scene);
        ship.geometry.applyToMesh(reflection);
        reflection.isPickable = false;
        const material = (reflection.material = new ShaderMaterial(
          'polished floor',
          scene,
          { vertexSource: vs, fragmentSource: mirrorFrag },
          {
            attributes: ['position', 'normal', 'uv'],
            uniforms: [
              'world',
              'worldViewProjection',
              'pivot',
              'bank',
              'basePaint',
              'accent',
              'strength',
            ],
            needAlphaBlending: true,
          },
        ));
        material
          .setVector2('pivot', new Vector2(...model.pivot))
          .setFloat('bank', 0.08)
          .setColor3('basePaint', hex(options.primary[d.primary]).toLinearSpace())
          .setColor3('accent', hex(options.accent[d.accent]).toLinearSpace());
        material.backFaceCulling = false;
        material.disableDepthWrite = true;
      }
      reflection.setEnabled(true);
      reflection.position.set(position.x, position.y, -position.depth);
      reflection.rotationQuaternion = rotation;
      reflection.scaling.set(scale, -scale, scale);
      reflection.material.setFloat('strength', strength);
    }
    let shield,
      trail,
      prevTime = 0;
    function setTelemetry(next) {
      row = next;
      setCloudIntensity?.(row.ship?.cloudIntensity);
      const state = fuelReserve(row)?.state;
      const low = state === 'low' || state === 'critical';
      if (low && !shield) {
        shield = CreateSphere('reserve', { diameter: 2, segments: 32 }, scene);
        shield.parent = ship;
        shield.isPickable = false;
        const s = (shield.material = new ShaderMaterial(
          'arc',
          scene,
          { vertexSource: shieldVert, fragmentSource: shieldFrag },
          {
            attributes: ['position', 'normal'],
            uniforms: ['world', 'worldViewProjection', 'time', 'critical'],
            needAlphaBlending: true,
          },
        ));
        s.alphaMode = Engine.ALPHA_ADD;
        s.disableDepthWrite = true;
      }
      if (low) shield.material.setFloat('critical', Number(state === 'critical'));
      shield?.setEnabled(low);
      mat.setFloat('off', +!!row.drawdown?.breached);
    }
    setTelemetry(row);
    function fire(nozzle, time, power, speed) {
      nozzle.material
        .setFloat('time', time)
        .setFloat('power', power)
        .setFloat('speed', speed)
        .setVector3('lag', lag);
    }
    function update(t, bank, speed, throttle, heat = 0, leader = false, transit = 0, hovered) {
      // Departures use transit thrust alone. Arrivals also run the ship's boost effects.
      const thrust = heat + transit;
      const competing = active(row);
      const burning = competing || (thrust > 0.01 && !row.drawdown?.breached && row.source !== 'error');
      jet?.setEnabled(burning);
      const burst = Math.max(0, 1 - (Date.now() - (row.flight?.ignition || 0)) / 1800);
      const peak = Math.max(0, 1 - (Date.now() - (row.flight?.pulse || 0)) / 1100);
      mat
        .setFloat('bank', Math.abs(bank))
        .setFloat('pulse', peak * peak * 0.48)
        .setFloat('glint', leader ? ((t + 0.45) % 6.5) * 3.8 - 3 : -5);
      const power =
        (competing
          ? throttle + 0.11 * Math.min(2, Math.max(0, row.return_pct || 0)) + 0.72 * burst
          : 0) +
        thrust * 0.98;
      const dt = t - prevTime;
      if (!trail) trail = ship.position.clone();
      else if (dt > 0.16 || dt < 0 || exhibit) trail.copyFrom(ship.position);
      prevTime = t;
      Vector3.LerpToRef(trail, ship.position, 1 - Math.exp(-dt * 12), trail);
      ship.position.subtractToRef(trail, lag);
      lag.z = 0;
      if (lag.length() > 0.55) lag.normalize().scaleInPlace(0.55);
      const flicker = row.return_pct < 0 ? 0.84 + 0.16 * Math.sin(t * 7) : 1;
      // Crossfade the signature exhaust into full fleet thrust.
      const blend = burning && heat > 0.01 ? heat : 0;
      if (animate) {
        const intensity = burning ? (0.61 + power * 0.46) * flicker * (1 - 0.75 * blend) : 0;
        hover?.(blend > 0.1, hovered);
        animate(t, intensity, !!row.drawdown?.breached);
      }
      if (jet && burning) fire(jet, t, power * flicker, speed);
      if (blend && model.boosters) boosters ??= model.boosters.map(attachBooster);
      if (boosters) {
        for (const nozzle of boosters) {
          nozzle.setEnabled(blend > 0);
          if (blend) fire(nozzle, t, power * flicker * blend, speed);
        }
      }
      if (shield) {
        shield.material.setFloat('time', t);
        shield.scaling.set(...model.shield).scaleInPlace(1 + 0.021 * Math.sin(5 * t));
      }
    }
    return {
      ship,
      model,
      deploy,
      framing,
      setTrick,
      update,
      setTelemetry,
      mirror,
      hide() {
        ship.setEnabled(false);
        reflection?.setEnabled(false);
      },
      dispose() {
        reflection?.dispose(false, true);
        ship.dispose(false, true);
      },
    };
  }
  let rotation;
  function orient(camera) {
    rotation = Quaternion.RotationAxis(Vector3.Right(), camera.pitch)
      .multiply(Quaternion.RotationAxis(Vector3.Up(), camera.yaw));
  }
  function fly(m, dist, x, y, pitch, roll, yaw, strength, scale, speed, t, heat, leader) {
    const s = m.ship;
    s.setEnabled(true);
    s.position.set(x * dist, y * dist, -dist / Math.tan(cam.fov / 2) / 2);
    s.scaling.setAll(scale * m.model.fit.scale);
    s.rotationQuaternion = Quaternion.RotationAxis(Vector3.Forward(), roll)
      .multiply(Quaternion.RotationAxis(Vector3.Right(), pitch))
      .multiply(Quaternion.RotationAxis(Vector3.Up(), Math.PI + yaw));
    s.rotationQuaternion = rotation.multiply(s.rotationQuaternion);
    m.update(t, roll, speed, strength, heat, leader);
  }
  // Face each pad toward its own line of sight. Outboard ships would otherwise
  // show their sides and the lower row would appear to stand on its nose.
  function dock(m, dist, x, y, yaw, worldYaw, t, pitch, camera, berth, height, heat, lift) {
    const s = m.ship;
    s.setEnabled(true);
    s.position.set(x * dist, y * dist, -dist / Math.tan(cam.fov / 2) / 2);
    const axis = s.position.negate().normalize();
    const horizontal = Math.atan2(axis.x, axis.z);
    const vertical = -Math.asin(axis.y);
    s.rotationQuaternion = Quaternion.RotationAxis(Vector3.Up(), horizontal)
      .multiply(Quaternion.RotationAxis(Vector3.Right(), vertical + pitch))
      .multiply(Quaternion.RotationAxis(Vector3.Up(), yaw));
    s.scaling.setAll(m.model.fit.scale / Math.sqrt(1 + 0.58 * x * x));
    const nose = Quaternion.RotationAxis(Vector3.Right(), -0.39 * lift);
    s.rotationQuaternion.multiplyInPlace(nose);
    if (camera) {
      const p = eye(camera, berth.x, height, berth.z);
      const q = Quaternion.RotationAxis(Vector3.Right(), camera.pitch).multiply(
        Quaternion.RotationAxis(Vector3.Up(), worldYaw - camera.yaw),
      );
      q.multiplyInPlace(nose);
      const k = camera.blend,
        scale = m.model.fit.scale;
      Vector3.LerpToRef(s.position, new Vector3(p.x, p.y, -p.depth), k, s.position);
      s.rotationQuaternion = Quaternion.Slerp(s.rotationQuaternion, q, k);
      s.scaling.setAll((1 - k) * s.scaling.x + k * scale);
      const near = Math.max(0, Math.min(1, (-s.position.z - 1.75) / 1.85));
      if (near === 0) {
        s.setEnabled(false);
        return;
      }
      s.scaling.scaleInPlace(near);
      m.mirror(
        eye(camera, berth.x, -height, berth.z),
        q,
        scale * near,
        Math.max(0, 1 - camera.down * 1.2) * 0.115 * k * k * near,
      );
    }
    m.update(t, 0.08, 0, 0.29, heat);
  }
  function resize(w, h) {
    const ratio = Math.min(1.8, devicePixelRatio, Math.sqrt(2630000 / (w * h)));
    engine.setSize(Math.floor(w * ratio), Math.floor(h * ratio));
  }
  return { engine, scene, cam, create, sky, orient, fly, dock, resize };
}

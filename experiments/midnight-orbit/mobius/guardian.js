import { Camera } from '@babylonjs/core/Cameras/camera.js';
import { Matrix, Vector2, Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { applyGeometry } from '../geometry.mjs';
import { thread } from './thread.js';
import fragmentSource from './guardian.frag';

import {
  dais,
  torso,
  head,
  eyes,
  plates,
  scute,
  headPosition,
  headScale,
  headAngles,
} from './sculpt.js';
const { sin, cos } = Math;
export function buildGuardian() {
  return { base: dais(), body: torso(), skull: head(), gaze: eyes(), folds: plates.map(p => scute(p)) };
}

export function guardian(scene, ship, parts, occlusion = {}) {
  const vertexSource = `precision highp float;
    attribute vec3 position,normal;
    attribute vec2 uv;
    uniform mat4 world,worldViewProjection;
    varying vec3 P,N,local;
    varying float id, exposure;
    void main(){
      id=uv.x; exposure=uv.y;
      P=(world*vec4(position,1.)).xyz;
      local=position;
      N=mat3(world)*normal;
      gl_Position=worldViewProjection*vec4(position,1.);
    }`;
  const mat = new ShaderMaterial(
    'Foldwalker',
    scene,
    { vertexSource, fragmentSource },
    {
      attributes: ['position', 'normal', 'uv'],
      uniforms: ['world', 'worldViewProjection', 'light', 'drive', 'clock', 'gazeOffset'],
    },
  );
  mat.backFaceCulling = false;
  function part(name, geometry, parent, x, y, z) {
    const mesh = new Mesh(name, scene);
    mesh.parent = parent;
    mesh.position.set(x, y, z);
    mesh.material = mat;
    const light = occlusion[name] && atob(occlusion[name]);
    const uv = geometry.uvs;
    if (light && light.length !== uv.length / 2) throw Error('Stale vertex lighting for ' + name);
    for (let i = 0; i < uv.length / 2; i++) uv[i * 2 + 1] = light ? light.charCodeAt(i) / 255 : 1;
    applyGeometry(mesh, geometry);
    return mesh;
  }
  const base = part('Suspended dais', parts.base, ship, 0, -0.045, -0.68);
  const body = part('Foldwalker', parts.body, base, -0.14, 0, 0);
  const scale = 2;
  body.scaling.setAll(scale);
  body.rotation.y = 1.06;
  const skull = part('Oni', parts.skull, body, ...headPosition);
  skull.scaling.setAll(headScale);
  const gaze = part('Gaze', parts.gaze, skull, 0, 0, 0);
  const folds = plates.map((plate, i) =>
    part('Fold ' + i, parts.folds[i], body, ...plate.center.asArray()),
  );
  const weave = thread(scene, body);
  const look = cameraGaze(body, skull, mat);
  return (time, light, drive, watching, dt) => {
    const breath = sin(time * 1.45);
    body.position.y = drive * (0.22 + 0.03 * breath);
    body.scaling.y = scale * (1 + 0.006 * breath);
    look(time, breath, watching, dt);
    gaze.scaling.y = 1 - 0.96 * Math.pow(Math.max(0, cos(time * 1.18 + 2)), 460);
    gaze.position.y = 0.027 * (1 - gaze.scaling.y);
    folds.forEach((plate, i) => {
      const { x, y, z } = plates[i].center;
      const pulse = sin(time * 1.95 + i * 1.36);
      plate.position.set(
        x + drive * (0.142 * x + 0.042 * pulse),
        y + drive * ((y - 1) * 0.156 + 0.032 * pulse),
        z + drive * (z + 0.08) * 0.36,
      );
      plate.rotation.set(
        0.145 * drive * pulse,
        drive * 0.176 * cos(time * 1.64 + i),
        drive * (0.087 + 0.105 * pulse),
      );
    });
    weave(time, light, drive);
    mat.setFloat('clock', time).setFloat('light', light).setFloat('drive', drive);
  };
}

// The portrait camera has a position, while the mirrored showcase has parallel
// sight lines. Work in torso space so the same gaze follows both kinds of orbit.
function cameraGaze(body, skull, mat) {
  const wrap = angle => Math.atan2(sin(angle), cos(angle));
  const inverse = Matrix.Identity();
  const target = Vector3.Zero();
  const pupils = new Vector2(0.014, 0.04);
  mat.setVector2('gazeOffset', pupils);
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
  let yaw = 0, pitch = 0, focus = 0;
  return (time, breath, watching, dt) => {
    const camera = body.getScene().activeCamera;
    const idleYaw = headAngles[1] + 0.034 * sin(time * 0.77);
    const idlePitch = headAngles[0] - 0.024 * breath;
    let weight = 0, aimYaw = idleYaw, aimPitch = idlePitch;
    if (watching && camera) {
      body.computeWorldMatrix(true).invertToRef(inverse);
      const view = camera.getViewMatrix().m;
      if (camera.mode === Camera.ORTHOGRAPHIC_CAMERA) {
        target.set(view[2], view[6], view[10]);
        Vector3.TransformNormalToRef(target, inverse, target);
      } else {
        Vector3.TransformCoordinatesToRef(camera.globalPosition, inverse, target);
        target.subtractInPlace(skull.position);
      }
      target.normalize();
      const horizontal = Math.hypot(target.x, target.z);
      // Facing the camera can require a full turn because he sits sideways.
      // Directly overhead the azimuth is undefined, so hold the last heading.
      aimYaw = horizontal < 0.02 ? idleYaw + yaw : Math.atan2(target.x, target.z);
      aimPitch = -Math.atan2(target.y, horizontal);
      weight = 1;
    }
    const ease = dt ? 1 - Math.exp(-dt * (watching ? 9 + 4 * focus : 5)) : 1;
    focus += (weight - focus) * ease;
    // Follow the short arc across the ±π seam, including on release.
    yaw = wrap(yaw + wrap(aimYaw - idleYaw - yaw) * ease);
    pitch += (clamp(aimPitch, -0.78, 0.48) - idlePitch - pitch) * ease;
    const roll = headAngles[2] + 0.022 * breath - 0.21 * focus;
    skull.rotation.set(idlePitch + pitch, idleYaw + yaw, roll);

    // The irises lead the neck on a turn, then settle between the eyelids.
    const dx = wrap(aimYaw - skull.rotation.y), dy = skull.rotation.x - aimPitch;
    const x = clamp(0.042 * (dx * cos(roll) + dy * sin(roll)), -0.018, 0.018);
    const y = clamp(0.03 * (dy * cos(roll) - dx * sin(roll)), -0.009, 0.009);
    const glance = dt ? 1 - Math.exp(-dt * 17) : 1;
    pupils.x += (0.014 * (1 - focus) + x * weight - pupils.x) * glance;
    pupils.y += (0.04 + y * weight - pupils.y) * glance;
  };
}

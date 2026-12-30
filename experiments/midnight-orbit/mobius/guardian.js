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
      uniforms: ['world', 'worldViewProjection', 'light', 'drive', 'clock'],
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
  return (time, light, drive) => {
    const breath = sin(time * 1.45);
    body.position.y = drive * (0.22 + 0.03 * breath);
    body.scaling.y = scale * (1 + 0.006 * breath);
    skull.rotation.y = headAngles[1] + 0.034 * sin(time * 0.77) + light * 0.058;
    skull.rotation.x = headAngles[0] - 0.024 * breath - 0.049 * light;
    skull.rotation.z = headAngles[2] + 0.022 * breath;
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

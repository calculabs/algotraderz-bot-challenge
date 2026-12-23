import { cachedHull } from '../hull-cache.mjs';
import { afterglowHull as hullKey } from '../../../src/fleet.mjs';
import { Engine } from '@babylonjs/core/Engines/engine.js';
import '@babylonjs/core/Engines/Extensions/engine.rawTexture.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { afterglowDefault, options } from '../../../src/fleet.mjs';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { RawTexture3D } from '@babylonjs/core/Materials/Textures/rawTexture3D.js';
import { Texture } from '@babylonjs/core/Materials/Textures/texture.js';
import { applyGeometry } from '../geometry.mjs';
import { afterglowHull } from './hull.js';
import { bakeClouds, size } from './clouds.js';
import waveShader from './current.glsl';
import liquid from './liquid.vert';
import paint from './paint.glsl';
import fragmentSource from './sunset.frag';
import cloudVertex from './cloud.vert';
import cloudFragment from './cloud.frag';
import flareVertex from './light.vert';
import flareFragment from './light.frag';

function build() {
  const { data, boosters, lights } = afterglowHull();
  const positions = [],
    uvs = [],
    indices = [],
    colors = [];
  for (const { p, radius, energy, kind, age } of lights) {
    const i = positions.length / 3;
    for (const [u, v] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      positions.push(p.x, p.y, p.z);
      uvs.push(u, v);
      colors.push(radius, energy, kind, age);
    }
    indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  const flares = Object.assign(new VertexData(), { positions, uvs, indices, colors });
  return {
    data,
    boosters,
    flares,
    clouds: bakeClouds(),
    fit: { scale: 0.66 },
    pivot: [0, 0],
    shield: [6.1, 2.83, 4.7],
  };
}
// These swatches use the original shader gradients without an extra tint.
// They stay independent of the pilot's starting palette.
const nativeColors = { primary: 'rose', accent: 'solar', lights: 'iris', canopy: 'violet', engine: 'solar' };
const getModel = cachedHull(hullKey, build);
export function createAfterglow(scene, design = afterglowDefault) {
  const shared = getModel();
  // Only geometry is shared. A different account or preview can use another palette.
  const color = (key) => {
    if (design[key] === nativeColors[key]) return Color3.Black();
    const c = Color3.FromHexString(options[key][design[key]]).toLinearSpace();
    return c.scale(1 / Math.max(0.24, c.r, c.g, c.b));
  };
  const liquidTint = color('primary');
  const exhaustTint = color('engine');
  const model = design.engine === nativeColors.engine ? shared : {
    ...shared,
    boosters: shared.boosters.map((b) => ({ ...b, tint: exhaustTint.asArray() })),
  };
  const ship = new Mesh('Stealthscape', scene);
  applyGeometry(ship, model.data);
  const hull = (ship.material = new ShaderMaterial(
    'Liquid sunset',
    scene,
    { vertexSource: waveShader + liquid, fragmentSource: paint + fragmentSource },
    {
      attributes: ['position', 'normal', 'uv'],
      uniforms: ['world', 'worldViewProjection', 'time', 'liquidTint', 'glassTint', 'exhaustTint'],
      needAlphaBlending: true,
    },
  ));
  hull.setColor3('liquidTint', liquidTint)
    .setColor3('glassTint', color('canopy'))
    .setColor3('exhaustTint', exhaustTint);
  hull.backFaceCulling = false;
  hull.forceDepthWrite = true;
  ship.alphaIndex = -1;
  const { bytes, slices, origin, rate } = model.clouds;
  const volume = new RawTexture3D(
    bytes,
    ...size,
    Engine.TEXTUREFORMAT_RG,
    scene,
    false,
    false,
    Texture.BILINEAR_SAMPLINGMODE,
  );
  volume.wrapU = volume.wrapV = volume.wrapR = Texture.CLAMP_ADDRESSMODE;
  const vapour = new ShaderMaterial(
    'Sunlit vapour',
    scene,
    { vertexSource: cloudVertex, fragmentSource: paint + cloudFragment },
    {
      attributes: ['position'],
      uniforms: ['worldViewProjection', 'time', 'opacity', 'origin', 'rate', 'dimensions', 'sunlit', 'shadow', 'exhaustTint'],
      samplers: ['vapour'],
      needAlphaBlending: true,
    },
  );
  vapour
    .setColor3('sunlit', color('accent'))
    .setColor3('shadow', color('lights'))
    .setColor3('exhaustTint', exhaustTint)
    .setTexture('vapour', volume)
    .setVector3('origin', new Vector3(...origin))
    .setFloat('rate', rate)
    .setVector3('dimensions', new Vector3(...size));
  vapour.backFaceCulling = false;
  vapour.disableDepthWrite = true;
  const banks = slices.map((data) => {
    const mesh = new Mesh('Cloud bank', scene);
    applyGeometry(mesh, data);
    mesh.material = vapour;
    mesh.parent = ship;
    mesh.isPickable = false;
    mesh.alphaIndex = 1;
    return mesh;
  });
  const light = new Mesh('Solar wind', scene);
  applyGeometry(light, model.flares);
  light.parent = ship;
  light.isPickable = false;
  light.alphaIndex = 0;
  const glow = (light.material = new ShaderMaterial(
    'Sunlight',
    scene,
    { vertexSource: waveShader + flareVertex, fragmentSource: paint + flareFragment },
    {
      attributes: ['position', 'uv', 'color'],
      uniforms: ['world', 'viewProjection', 'time', 'power', 'liquidTint', 'exhaustTint'],
      needAlphaBlending: true,
    },
  ));
  glow.setColor3('liquidTint', liquidTint).setColor3('exhaustTint', exhaustTint);
  glow.backFaceCulling = false;
  glow.disableDepthWrite = true;
  glow.alphaMode = Engine.ALPHA_ADD;
  let current, density;
  function setCloudIntensity(value = afterglowDefault.cloudIntensity) {
    const level = value / 5;
    // Reuse the baked banks while dragging. Level 5 is the original volume.
    density = level ** 1.4;
    for (const bank of banks) bank.scaling.y = 0.5 + 0.5 * level;
  }
  setCloudIntensity(design.cloudIntensity);
  function animate(time, power = 1, off = false) {
    hull.setFloat('time', time);
    glow.setFloat('time', time).setFloat('power', off ? 0 : power);
    if (!density) {
      if (current !== -1) banks.forEach((mesh) => mesh.setEnabled(false));
      current = -1;
      return;
    }
    const m = ship.computeWorldMatrix(true).m;
    let axis = 0;
    for (let i = 1; i < 3; i++) if (Math.abs(m[i * 4 + 2]) > Math.abs(m[axis * 4 + 2])) axis = i;
    const depth = m[axis * 4 + 2];
    const next = axis * 2 + Number(depth < 0);
    if (current !== next) {
      banks.forEach((mesh, i) => mesh.setEnabled(i === next));
      current = next;
    }
    // Only horizontal slices move farther apart when the cloud bank grows.
    const spacing = axis === 1 ? banks[next].scaling.y : 1;
    vapour.setFloat('time', time).setFloat('opacity', (0.405 * density * spacing * ship.scaling.x) / Math.abs(depth));
  }
  return { ship, model, animate, setCloudIntensity };
}

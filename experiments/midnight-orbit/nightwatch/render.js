import { cachedHull } from '../hull-cache.mjs';
import { nightwatchHull as hullKey } from '../../../src/fleet.mjs';
import { Engine } from '@babylonjs/core/Engines/engine.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { applyGeometry } from '../geometry.mjs';
import { v, lightGeometry } from './armor.js';
import { nightwatchHull } from './hull.js';
import vertex from './metal.vert';
import metal from './metal.frag';
import lights from './lights.vert';
import flares from './lights.frag';

function build() {
  const { data, window, glows } = nightwatchHull();
  return {
    data,
    window,
    fit: { scale: 0.34 },
    pivot: [0, 0],
    shield: [5.05, 3.08, 4.14],
    boosters: [-1, 1].map(side => ({
      position: v(side * 1.74, -0.073, -2.114),
      tint: [1, 0.012, 0.023],
    })),
    lights: lightGeometry(glows),
  };
}
const getModel = cachedHull(hullKey, build);
export function createNightwatch(scene) {
  const model = getModel();
  const ship = new Mesh('Nightwatch', scene);
  applyGeometry(ship, model.data);
  const paint = (ship.material = new ShaderMaterial(
    'Carbon ceramic',
    scene,
    {
      vertexSource: vertex,
      fragmentSource: metal,
    },
    {
      attributes: ['position', 'normal', 'uv'],
      uniforms: ['world', 'worldViewProjection', 'time'],
    },
  ));
  paint.backFaceCulling = false;
  const canopy = new Mesh('Smoke glass', scene);
  canopy.parent = ship;
  applyGeometry(canopy, model.window);
  const glass = (canopy.material = paint.clone('Sapphire laminate'));
  glass.alphaMode = Engine.ALPHA_COMBINE;
  glass.alpha = 0.9;
  glass.backFaceCulling = false;
  glass.needDepthPrePass = true;
  canopy.alphaIndex = 0;
  const glow = new Mesh('Scarlet radiance', scene);
  applyGeometry(glow, model.lights);
  glow.parent = ship;
  glow.alphaIndex = 1;
  glow.isPickable = false;
  glow.alwaysSelectAsActiveMesh = true;
  const lit = (glow.material = new ShaderMaterial(
    'Signal',
    scene,
    { vertexSource: lights, fragmentSource: flares },
    {
      attributes: ['position', 'color', 'uv'],
      uniforms: ['world', 'viewProjection', 'time', 'thrust'],
      needAlphaBlending: true,
    },
  ));
  lit.backFaceCulling = false;
  lit.disableDepthWrite = true;
  lit.alphaMode = Engine.ALPHA_ADD;
  let power = 0,
    hovered = false;
  return {
    ship,
    model,
    hover(on) {
      hovered = on;
    },
    animate(time, intensity = 1, breached = false) {
      glow.setEnabled(!breached);
      power += 0.12 * (+hovered - power);
      paint.setFloat('time', time);
      glass.setFloat('time', time);
      lit.setFloat('time', time).setFloat('thrust', intensity * 0.67 + power);
    },
  };
}

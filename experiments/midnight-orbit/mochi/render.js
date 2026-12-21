import { cachedHull } from '../hull-cache.mjs';
import { mochiHull as hullKey } from '../../../src/fleet.mjs';
import { Engine } from '@babylonjs/core/Engines/engine.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { applyGeometry } from '../geometry.mjs';
import { mochiHull } from './hull.js';
import fragmentSource from './candy.frag';
import vertexSource from '../hull.vert';

function build() {
  const { data, window, lights, boosters } = mochiHull();
  const flares = new VertexData(),
    positions = [],
    indices = [],
    colors = [],
    uvs = [];
  for (const { point, radius, energy, age } of lights) {
    const k = positions.length / 3;
    for (const [u, v] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      positions.push(point.x, point.y, point.z);
      uvs.push(u, v);
      colors.push(radius, energy, age, 0);
    }
    indices.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  Object.assign(flares, { positions, indices, colors, uvs });
  return { data, window, flares, boosters, fit: { scale: 0.57 }, pivot: [0, 0], shield: [5.6, 2.7, 3.6] };
}
const getModel = cachedHull(hullKey, build);
export function createMochi(scene) {
  const model = getModel();
  const ship = new Mesh('Mochi', scene);
  applyGeometry(ship, model.data);
  const window = new Mesh('Bubble canopy', scene);
  applyGeometry(window, model.window);
  window.parent = ship;
  function paint(name, transparent) {
    const mat = new ShaderMaterial(
      name,
      scene,
      { vertexSource, fragmentSource },
      {
        attributes: ['position', 'normal', 'uv'],
        uniforms: ['world', 'worldViewProjection', 'time'],
        needAlphaBlending: transparent,
      },
    );
    mat.backFaceCulling = false;
    mat.disableDepthWrite = transparent;
    return mat;
  }
  const candy = (ship.material = paint('Candy shell', false));
  const glass = (window.material = paint('Plum glass', true));
  const jets = new Mesh('Mochi light spill', scene);
  jets.parent = ship;
  applyGeometry(jets, model.flares);
  jets.alphaIndex = 2;
  jets.isPickable = false;
  const glow = (jets.material = new ShaderMaterial(
    'Cherry jets',
    scene,
    {
      vertexSource: `precision highp float;
    attribute vec3 position;
    attribute vec2 uv;
    attribute vec4 color;
    uniform mat4 world,viewProjection;
    uniform float time,thrust;
    varying vec2 st;
    varying float energy,age;
    void main(){
      vec4 p=world*vec4(position,1.);
      float scale=length(world[0].xyz);
      st=uv;
      age=color.z;
      energy=color.y;
      if(age>=0.){
        // Fade near head-on so the projected exhaust does not wash out the blades.
        float alignment=abs(dot(normalize(world[2].xyz),normalize(p.xyz)));
        energy*=thrust*(.79+.21*sin(21.*age-5.*time))*(1.-.994*smoothstep(.69,.973,alignment));
      }else if(position.y>.42)energy*=.88+.38*sin(time*2.71);
      p.xy+=uv*scale*color.x;
      p.z+=.023*scale;
      gl_Position=viewProjection*p;
    }`,
      fragmentSource: `precision highp float;
    varying vec2 st;
    varying float energy,age;
    void main(){
      float r=length(st);
      vec3 c=vec3(1.,.048,.459)*(exp(-r*4.)+.38*exp(-r*r*8.));
      if(age>=0.)c=(vec3(1.,.33,.71)*exp(-r*r*59.)+vec3(.285,.011,.163)*exp(-r*r*7.))*pow(1.-age,1.6);
      gl_FragColor=vec4(c*energy*(1.-smoothstep(.75,1.,r)),1.);
    }`,
    },
    {
      attributes: ['position', 'uv', 'color'],
      uniforms: ['world', 'viewProjection', 'time', 'thrust'],
      needAlphaBlending: true,
    },
  ));
  glow.backFaceCulling = false;
  glow.disableDepthWrite = true;
  glow.alphaMode = Engine.ALPHA_ADD;
  return {
    ship,
    model,
    animate(t, intensity = 1, breached = false) {
      candy.setFloat('time', t);
      glass.setFloat('time', t);
      jets.setEnabled(!breached);
      glow.setFloat('time', t).setFloat('thrust', intensity);
    },
  };
}

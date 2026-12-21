import { cachedHull } from '../hull-cache.mjs';
import { frostHull as hullKey } from '../../../src/fleet.mjs';
import { Engine } from '@babylonjs/core/Engines/engine.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js';
import { Texture } from '@babylonjs/core/Materials/Textures/texture.js';
import { applyGeometry } from '../geometry.mjs';
import { frostHelix } from './hull.js';
import crystal from './crystal.frag';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { options } from '../../../src/fleet.mjs';
let grainBytes;
const getModel = cachedHull(hullKey, () => iceGeometry(frostHelix()));
export function iceGeometry({ data, lights, boosters }) {
  // The shared floor-reflection shader uses UVs for the paint and wing hinges.
  data.uvs = new Float32Array((data.positions.length / 3) * 2);
  const flares = new VertexData(),
    positions = [],
    colors = [],
    uvs = [],
    indices = [];
  function quad(p, size, type, intensity, t = 0) {
    const start = positions.length / 3;
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      positions.push(...p.asArray());
      colors.push(size, type, intensity, t);
      uvs.push(a, b);
    }
    indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
  }
  for (const { p, size, kind, alpha, t } of lights) quad(p, size, kind, alpha, t);
  Object.assign(flares, { positions, indices, colors, uvs });

  if (!grainBytes?.length) {
    grainBytes = new Uint8Array(256 * 256 * 4);
    let seed = 191;
    for (let i = 0; i < grainBytes.length; i++)
      grainBytes[i] = (seed = Math.imul(1664525, seed) + 1013904223) >>> 24;
  }
  return {
    bytes: grainBytes,
    data,
    flares,
    boosters,
    fit: { scale: 0.93 },
    pivot: [0, 0],
    shield: [1.92, 1.53, 2.82],
  };
}
export function createFrost(scene, design = { canopy: 'sapphire', engine: 'ice' }) {
  return createIce(scene, getModel(), design, 'Frost Helix');
}

export function createIce(scene, model, design, name, fragmentSource = crystal) {
  const { data, flares, bytes } = model;
  const ship = new Mesh(name, scene);
  applyGeometry(ship, data);
  const shader = new ShaderMaterial(
    'Glacial enamel',
    scene,
    {
      vertexSource: `precision highp float;
 attribute vec3 position,normal;
 attribute vec4 color;
 uniform mat4 world,worldViewProjection;
 uniform float time;
 varying vec3 N,V,local,edge,surface;
 varying float metal;
 void main(){
   local=position;surface=normal;
   N=mat3(world)*normal;
   if(color.w>8.5){
     vec3 base=color.xyz;
     float seed=fract(dot(base,vec3(5.69,3.78,1.83)));
     float phase=fract(time/(4.8+2.6*seed)+seed*.84);
     float fall=smoothstep(.85,1.,phase);
     float grow=smoothstep(0.,.84,phase);
     vec3 d=(position-base)*grow*(1.-smoothstep(.72,1.,fall));
     d.y*=1.+.58*smoothstep(.71,.86,phase)-.85*smoothstep(.86,.93,phase);
     local=base+d-vec3(0.,.65*fall*fall,0.);
   }
   V=(world*vec4(local,1.)).xyz;
   metal=color.w;edge=color.xyz;
   gl_Position=worldViewProjection*vec4(local,1.);
 }`,
      fragmentSource,
    },
    {
      attributes: ['position', 'normal', 'color'],
      uniforms: [
        'world',
        'worldViewProjection',
        'time',
        'canopyTint',
        'jetTint',
        'off',
        'pulse',
        'glint',
      ],
      samplers: ['grain'],
    },
  );
  const grain = RawTexture.CreateRGBATexture(
    bytes,
    256,
    256,
    scene,
    false,
    false,
    Texture.BILINEAR_SAMPLINGMODE,
  );
  grain.wrapU = grain.wrapV = Texture.WRAP_ADDRESSMODE;
  shader.setTexture('grain', grain);
  ship.material = shader;
  shader.backFaceCulling = false;

  const dust = new Mesh('Refractions', scene);
  applyGeometry(dust, flares);
  dust.parent = ship;
  dust.hasVertexAlpha = true;
  const halo = new ShaderMaterial(
    'Frost glow',
    scene,
    {
      vertexSource: `
precision highp float;
attribute vec3 position;
attribute vec4 color;
attribute vec2 uv;
uniform mat4 world,viewProjection;
uniform float time,drive;
varying vec2 st;varying float type,energy,t;
void main(){
  vec3 p=(world*vec4(position,1.)).xyz;
  type=color.y;t=color.w;
  energy=color.z*(.84+.16*sin(3.*time+position.z*12.));
  st=uv;
  float scale=length(world[0].xyz);
  if(type>2.5){
    p+=world[2].xyz*(-drive*t*.93);
    p.xy+=uv*scale*color.x*(.75-.33*t);
  }else{
    if(type>.5 && type<1.5 && t>0.){
      float phase=fract(t-time*.21);
      energy*=.58+2.1*exp(-abs(phase-.5)*18.);
    }
    p.xy+=uv*scale*color.x*.5;
    p.z+=.038*scale;
  }
  gl_Position=viewProjection*vec4(p,1.);
}`,
      fragmentSource: `
precision highp float;
uniform float time,power,off;
uniform vec3 jetTint;
varying vec2 st;varying float type,energy,t;
void main(){
 float r=length(st);
 vec3 c;
 if(type<.5){
   float line=exp(-abs(st.x)*58.)+exp(-abs(st.y)*58.);
   c=vec3(.52,.86,1.)*(2.*exp(-r*11.)+.72*line*exp(-r*3.)+.24*exp(-r*3.3));
 }else if(type<1.5){
   c=vec3(1.,.48,.102)*(1.1*exp(-r*9.)+.29*exp(-r*3.6));
 }else if(type<2.5){
   c=vec3(.05,.56,1.)*(.66*exp(-r*r*4.)+.68*exp(-r*7.));
 }else{
   c=vec3(.18,.57,1.)*(.34*exp(-r*r*154.)+.045*exp(-r*r*15.))*pow(max(0.,1.-t),.66)*(.86+.14*sin(21.*t-time*4.));
 }
 if(type>1.5) c*=jetTint*power;
 gl_FragColor=vec4(c*energy*(1.-off)*(1.-smoothstep(.82,1.,r)),1.);
}`,
    },
    {
      attributes: ['position', 'color', 'uv'],
      uniforms: ['world', 'viewProjection', 'time', 'power', 'jetTint', 'off', 'drive'],
      needAlphaBlending: true,
    },
  );
  halo.backFaceCulling = false;
  halo.disableDepthWrite = true;
  halo.alphaMode = Engine.ALPHA_ADD;
  dust.material = halo;

  const canopy = Color3.FromHexString(options.canopy[design.canopy]);
  const jet = Color3.FromHexString(options.engine[design.engine]).toLinearSpace();
  jet.scaleInPlace(1 / Math.max(jet.r, jet.g, jet.b));
  const tint =
    design.engine === 'ice' ? Color3.White() : new Color3(jet.r / 0.18, jet.g / 0.57, jet.b);
  shader
    .setColor3('canopyTint', canopy)
    .setColor3('jetTint', tint)
    .setFloat('glint', -5)
    .setFloat('pulse', 0)
    .setFloat('off', 0);
  halo.setFloat('drive', 0).setColor3('jetTint', tint).setFloat('off', 0).setFloat('power', 1);
  ship.isPickable = dust.isPickable = false;
  ship.alwaysSelectAsActiveMesh = dust.alwaysSelectAsActiveMesh = true;
  function animate(time, power = 1, off = false) {
    shader.setFloat('time', time);
    halo.setFloat('time', time).setFloat('power', power).setFloat('off', +off);
  }
  return { ship, model, animate, halo, grain };
}

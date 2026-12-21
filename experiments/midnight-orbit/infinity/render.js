import { cachedHull } from '../hull-cache.mjs';
import { infinityHull as hullKey } from '../../../src/fleet.mjs';
import { Engine } from '@babylonjs/core/Engines/engine.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { applyGeometry } from '../geometry.mjs';
import { createIce, iceGeometry } from '../frost/render.js';
import { core, infinityHull, rotor, sweepRadius } from './hull.js';
import crystal from './core.frag';

function build() {
  const { frame, faces } = core();
  const model = iceGeometry(infinityHull());
  model.fit.scale = 0.575;
  model.sweepRadius = sweepRadius;
  model.shield = [2.27, 1.72, 4.657];
  const parts = [rotor(true), rotor(false), frame].map(iceGeometry);
  return { model, parts, faces };
}

function atmosphere(scene, ship) {
  const data = { positions: [], indices: [], uvs: [], colors: [] };
  function sprite(x, y, z, size, seed) {
    const n = data.positions.length / 3;
    for (const [u, v] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      data.positions.push(x, y, z);
      data.uvs.push(u, v);
      data.colors.push(size, seed, 0, 1);
    }
    data.indices.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  sprite(0, 0, 0, 0.676, -1);
  for (let i = 1; i <= 174; i++) {
    const t = i * 2.39996,
      r = 0.65 + 1.21 * (((i * 37) % 173) / 173);
    sprite(
      r * Math.cos(t),
      r * Math.sin(t),
      1.67 * Math.sin(72 * i),
      0.024 + 0.038 * (0.5 + 0.5 * Math.sin(i * 27)),
      i / 175,
    );
  }
  const mesh = new Mesh('Fibonacci light and frost', scene);
  mesh.setVerticesData('position', data.positions);
  mesh.setVerticesData('color', data.colors);
  mesh.setVerticesData('uv', data.uvs);
  mesh.setIndices(data.indices);
  mesh.parent = ship;
  mesh.isPickable = false;
  const material = new ShaderMaterial(
    'Fibonacci light',
    scene,
    {
      vertexSource: `
 precision highp float;
 attribute vec3 position;
 attribute vec4 color;
 attribute vec2 uv;
 uniform mat4 world,viewProjection;
 uniform float time,boost;
 varying vec2 st;
 varying float fade,seed;
 void main(){
   seed=color.y;
   st=uv;
   vec3 p=position;
   fade=1.;
   if(seed>0.){
     float phase=fract(seed*25.+time*(.11+.076*seed));
     float t=seed*452.+time*.7;
     p.xy+=vec2(cos(t),sin(t))*.19;
     p.z+=.82-phase*1.77;
     fade=sin(phase*3.14159)*(.59+.39*sin(time*3.1+t*2.));
   }
   vec3 q=(world*vec4(p,1.)).xyz;
   q.xy+=uv*color.x*length(world[0].xyz);
   gl_Position=viewProjection*vec4(q,1.);
 }`,
      fragmentSource: `
 precision highp float;
 varying vec2 st;
 varying float fade,seed;
 uniform float time,boost;
 void main(){
   float r=length(st);
   if(seed>0.){
      vec2 uv=abs(st);
      float shine=exp(-r*6.5)+.2*exp(-min(uv.x,uv.y)*22.-2.6*r);
      gl_FragColor=vec4(vec3(.47,.84,1.)*fade*shine*(1.78+boost),1.);
   }else{
      // One quarter turn grows by phi. Fade out the outermost arc inside the cube.
      float a=atan(st.y,st.x)-time*.22;
      float b=log(1.618034)/1.5707963;
      float turn=(log(max(.001,r)/.674)/b-a)/6.2831853;
      float d=abs(fract(turn+.5)-.5)*r*1.84;
      float spiral=(1.-smoothstep(.48,.74,r))*(2.58*exp(-d*76.)+1.28*exp(-d*15.));
      vec3 c=vec3(1.,.417,.063)*(spiral+.28*exp(-r*2.7));
      c+=vec3(1.,.83,.62)*(2.*exp(-r*38.)+.076*pow(spiral*.5,3.));
      gl_FragColor=vec4(c*(1.+.24*boost),1.);
   }
 }`,
    },
    {
      attributes: ['position', 'color', 'uv'],
      uniforms: ['time', 'boost', 'viewProjection', 'world'],
      needAlphaBlending: true,
    },
  );
  material.backFaceCulling = false;
  material.disableDepthWrite = true;
  material.alphaMode = Engine.ALPHA_ADD;
  mesh.material = material;
  mesh.alphaIndex = 3;
  return material;
}

const getModel = cachedHull(hullKey, build);
export function createInfinity(scene, design = { canopy: 'sapphire', engine: 'ice' }) {
  const { model, parts, faces } = getModel();
  const base = createIce(scene, model, design, 'Frost Infinity');
  const { ship, halo, grain } = base;
  const child = (name, parent, geometry, material) => {
    const m = new Mesh(name, scene);
    applyGeometry(m, geometry);
    m.parent = parent;
    m.material = material;
    m.isPickable = material === ship.material;
    return m;
  };
  const [outer, inner, cube] = parts.map(({ data, flares }, i) => {
    const mesh = child(
      ['Polar rotor', 'Equatorial rotor', 'Crystal frame'][i],
      ship,
      data,
      ship.material,
    );
    child('Ice glints', mesh, flares, halo);
    return mesh;
  });
  const glass = new ShaderMaterial(
    'Fissured crystal',
    scene,
    {
      vertexSource: `precision highp float;
 attribute vec3 position,normal;
 uniform mat4 world,worldViewProjection;
 varying vec3 P,N,local;
 void main(){
   local=position;
   P=(world*vec4(position,1.)).xyz;
   N=mat3(world)*normal;
   gl_Position=worldViewProjection*vec4(position,1.);
 }`,
      fragmentSource: crystal,
    },
    {
      attributes: ['position', 'normal'],
      uniforms: ['world', 'worldViewProjection'],
      samplers: ['grain'],
      needAlphaBlending: true,
    },
  );
  glass.setTexture('grain', grain);
  glass.backFaceCulling = false;
  glass.disableDepthWrite = true;
  const shell = child('Optical ice', ship, faces, glass);
  shell.isPickable = true;
  const frost = atmosphere(scene, ship);
  const axis = Vector3.Right(),
    roll = Vector3.Forward(),
    up = Vector3.Up();
  let over = false,
    boost = 0,
    last = 0,
    locked = false;
  const animate = (time, power = 1, off = false) => {
    const dt = Math.max(0, Math.min(0.08, time - last));
    last = time;
    const target = locked || over || power > 1.2 ? 1 : 0;
    boost += (target - boost) * (time === 0 ? 1 : 1 - Math.exp(-dt * (target ? 3.7 : 2.3)));
    const aligned = boost * boost * (3 - 2 * boost);
    function turn(mesh, angle, lean, rate) {
      mesh.rotationQuaternion = Quaternion.RotationAxis(up, lean * (1 - aligned))
        .multiply(Quaternion.RotationAxis(roll, angle + (Math.PI / 2 - angle) * aligned))
        .multiply(Quaternion.RotationAxis(axis, time * rate));
    }
    turn(
      outer,
      0.053 + 0.126 * Math.sin(0.49 * time),
      -0.904 + 0.121 * Math.sin(0.36 * time),
      0.32,
    );
    turn(inner, -1.034 + 0.081 * Math.cos(0.58 * time), 0.14 * Math.cos(0.49 * time), -0.51);
    cube.rotationQuaternion = Quaternion.RotationYawPitchRoll(
      0.54 + 0.35 * time,
      0.39 + 0.24 * Math.sin(time * 0.66),
      0.11 + 0.24 * Math.sin(0.38 * time),
    );
    shell.rotationQuaternion = cube.rotationQuaternion;
    halo.setFloat('drive', boost);
    frost.setFloat('time', time).setFloat('boost', boost);
    base.animate(time, power * (0.42 + boost * 0.52), off);
  };
  return {
    ship,
    model,
    animate,
    hover: (value) => {
      over = value;
    },
    flight: (value) => {
      locked = value;
    },
  };
}

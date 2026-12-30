import { Engine } from '@babylonjs/core/Engines/engine.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { steps, stride } from './hull.js';

// Follow the underside as the cross-section rolls from horizontal to vertical.
export function keel({ positions }, side) {
  const start = Math.round(steps * 0.35);
  const end = Math.round(steps * 0.86);
  const points = [];
  for (let row = start; row <= end; row++) {
    const first = (side * (steps + 1) + row) * stride * 3;
    let low = first;
    for (let j = first + 3; j < first + stride * 3; j += 3) {
      if (positions[j + 1] < positions[low + 1]) low = j;
    }
    points.push(positions.slice(low, low + 3));
  }
  return points;
}

const vertexSource = `precision highp float;
  attribute vec3 position;
  attribute vec2 uv,uv2;
  uniform mat4 world,viewProjection;
  uniform float clock,drive;
  varying vec3 tint;
  varying vec2 sprite;
  void main(){
    float u=uv.x, seed=uv.y;
    bool dust=seed>=1.;
    float noise=fract(seed*83.21);
    float depth=sin(147.31*seed);
    float t=fract(seed+clock*(.23+.02*depth));
    float side=sign(position.x);
    float swell=smoothstep(0.,.62,t);
    float phase=t*8.-clock*1.65+side*1.1;
    float wave=sin(u*7.+phase)+.43*sin(u*17.-phase*.74+depth);
    float drift=(1.-exp(-6.*t))*(.46+.77*u+.15*depth);
    vec3 p=position;
    // Leave the keel almost vertically, then shear into the slipstream.
    p.y-=drift+swell*(.16*wave-.32*t);
    p.z-=t*(1.05+5.62*t);
    p.x+=side*((.25*depth+.13*wave)*smoothstep(0.,.42,t)-swell*(.76+.64*u));
    vec4 pos=world*vec4(p,1.);
    // Stretch soft motes down the projected flow, keeping their volume
    // as the camera moves from the broadside to the stern.
    vec3 tangent=vec3(-side*swell, -5.*exp(-6.*t)+.52*swell,-1.05-11.24*t);
    vec3 dir=mat3(world)*normalize(tangent);
    vec2 axis=dir.xy-dir.z*pos.xy/pos.z;
    float scale=length(world[0].xyz);
    float size=dust?.01+.016*noise:.10+.177*noise;
    pos.xy+=scale*size*uv2;
    if(!dust)pos.xy+=size*(1.42+2.3*swell)*axis*dot(uv2,axis)/scale;
    float lift=smoothstep(.0,.26,u)*(1.-smoothstep(.67,1.,u));
    float fade=smoothstep(.0,.052,t)*(1.-smoothstep(.30,1.,t));
    float power=lift*fade*smoothstep(.03,.9,drive)*(1.-smoothstep(drive,drive+.31,t));
    vec3 mist=mix(vec3(.22,.97,.82),vec3(.59,.47,1.),smoothstep(.14,.88,t+.16*sin(7.*u)));
    float band=.5+.5*cos(u*26.+1.5*sin(u*12.+phase*.7)+depth*.74);
    float ray=.5+.5*cos(u*79.+phase*.8+depth);
    float strength=.009+.033*band*band+.011*ray;
    if(dust){
      mist=mix(mist,vec3(.94,1.,1.),.69);
      strength=.47+.26*sin(seed*21.+t*12.);
    }
    tint=mist*strength*power;
    sprite=uv2;
    gl_Position=viewProjection*pos;
  }`;

const fragmentSource = `precision highp float;
  varying vec3 tint;
  varying vec2 sprite;
  void main(){
    gl_FragColor=vec4(tint*exp(-6.*dot(sprite,sprite)),1.);
  }`;

export function wake(scene, ship, hull) {
  const mesh = new Mesh('Aurora', scene);
  mesh.parent = ship;
  mesh.isPickable = false;
  mesh.alwaysSelectAsActiveMesh = true;
  const data = new VertexData();
  data.positions = [];
  data.uvs = [];
  data.uvs2 = [];
  data.indices = [];
  for (const side of [0, 1]) {
    const line = keel(hull, side);
    for (let i = 0; i < 1650; i++) {
      const k = data.positions.length / 3;
      const row = (i * 37) % line.length;
      const seed = ((i + side * 1650) * 0.618034) % 1 + (i < 200 ? 1 : 0);
      for (const x of [-1, 1]) {
        for (const y of [-1, 1]) {
          data.positions.push(...line[row]);
          data.uvs.push(row / (line.length - 1), seed);
          data.uvs2.push(x, y);
        }
      }
      data.indices.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
    }
  }
  data.applyToMesh(mesh);
  const mat = (mesh.material = new ShaderMaterial(
    mesh.name,
    scene,
    { vertexSource, fragmentSource },
    {
      attributes: ['position', 'uv', 'uv2'],
      uniforms: ['world', 'viewProjection', 'clock', 'drive'],
      needAlphaBlending: true,
    },
  ));
  mat.backFaceCulling = false;
  mat.disableDepthWrite = true;
  mat.alphaMode = Engine.ALPHA_ADD;
  return (time, drive) => {
    mesh.isVisible = drive > 0.03;
    mat.setFloat('clock', time).setFloat('drive', drive);
  };
}

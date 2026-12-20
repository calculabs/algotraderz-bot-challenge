import { Engine } from '@babylonjs/core/Engines/engine.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { createHorizon } from '../event-horizon/render.js';
import { finishes, defaultFinish, horizonFinish } from '../../../src/fleet.mjs';
import { applyGeometry } from '../geometry.mjs';
import { zandobotHull } from './hull.js';
import enamel from './enamel.frag';
import vertexSource from '../hull.vert';

let geometry;
function build() {
  const { lights, ...model } = zandobotHull();
  const flares = new VertexData(),
    positions = [],
    indices = [],
    colors = [],
    uvs = [];
  for (const { point, radius, intensity, kind, age } of lights) {
    const k = positions.length / 3;
    for (const [u, v] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      positions.push(point.x, point.y, point.z);
      uvs.push(u, v);
      colors.push(radius, intensity, kind, age);
    }
    indices.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  Object.assign(flares, { positions, indices, colors, uvs });
  return { ...model, flares };
}
export function createZandobot(scene, { finish = defaultFinish } = {}) {
  if (finish === horizonFinish) return createHorizon(scene);
  const model = (geometry ??= build());
  const shader = new ShaderMaterial(
    'Midnight clearcoat',
    scene,
    { vertexSource, fragmentSource: enamel },
    {
      attributes: ['position', 'normal', 'uv'],
      uniforms: ['world', 'worldViewProjection', 'time', 'finish'],
    },
  );
  shader.setFloat('finish', finishes[finish][1]);
  shader.backFaceCulling = false;
  const ship = new Mesh('Zandobot', scene);
  const windshield = new Mesh('Panoramic glass', scene);
  applyGeometry(ship, model.data);
  applyGeometry(windshield, model.window);
  windshield.parent = ship;
  ship.material = windshield.material = shader;
  const light = new Mesh('Twin wakes', scene);
  light.parent = ship;
  applyGeometry(light, model.flares);
  const glow = (light.material = new ShaderMaterial(
    'Ion wakes',
    scene,
    {
      vertexSource: `precision highp float;
    attribute vec3 position;
    attribute vec2 uv;
    attribute vec4 color;
    uniform mat4 world,viewProjection;
    uniform float time,thrust;
    varying vec2 st;
    varying vec3 tint;
    varying float energy,kind,age;
    void main(){
      vec3 p=(world*vec4(position,1.)).xyz;
      float scale=length(world[0].xyz);
      st=uv;age=color.w;kind=color.z;energy=color.y;
      tint=position.x>0.?vec3(1.,.138,.45):vec3(.031,1.,.88);
      if(kind==2.)tint=vec3(1.,.58,.28);
      if(kind==3.){
        // Advect each wisp in hull space before expanding the camera-facing quad.
        float seed=color.y;
        age=fract(age+time*(.316+.031*seed)+.24*seed);
        float phase=time*1.64-age*6.5+seed*2.12;
        vec3 drift=vec3(.198*age*sin(phase)+.064*sin(phase*2.4)*sqrt(age),
          age*(.79+.095*sin(phase*1.2)), -age*(.59+.14*cos(phase)));
        p=(world*vec4(position+drift,1.)).xyz;
        tint=mix(vec3(.69,.77,.96),mix(vec3(.40,.83,1.),vec3(.95,.52,.82),.5*seed),smoothstep(0.,.55,age));
        energy=.127*smoothstep(0.,.071,age)*pow(1.-age,1.28);
        p.xy+=uv*scale*vec2(.044+.185*age,.091+.155*age);
        gl_Position=viewProjection*vec4(p,1.);
        return;
      }
      if(kind==1.){
        energy*=thrust;
        p.y+=age*scale*.047*sin(age*15.-time*2.);
        float away=abs(normalize(world[2].xyz).z);
        energy*=(.76+.24*sin(age*27.-time*5.))*(1.-.975*smoothstep(.90,.999,away));
        p.x+=.026*scale*sin(age*28.-time*2.3);
      }
      p.xy+=uv*scale*color.x;
      p.z+=.021*scale;
      gl_Position=viewProjection*vec4(p,1.);
    }`,
      fragmentSource: `precision highp float;
    varying vec2 st;
    varying vec3 tint;
    varying float energy,kind,age;
    float hash(vec2 p){
      vec3 h=fract(p.xyx*vec3(.1031,.103,.0973));
      h+=dot(h,h.yzx+33.33);
      return fract((h.x+h.y)*h.z);
    }
    float noise(vec2 p){
      vec2 i=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                 mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
    }
    void main(){
      float r=length(st);
      if(kind==3.){
        vec2 q=st*vec2(1.6,1.1)+vec2(age*4.,age*2.);
        float curl=noise(q)+.5*noise(q*2.37)+.25*noise(q*5.3);
        float mist=exp(-3.6*r*r)*smoothstep(.4,1.27,curl)*(1.-smoothstep(.65,1.,r));
        gl_FragColor=vec4(tint*energy*mist,1.);
        return;
      }
      float luminance=exp(-r*5.)+.31*exp(-r*r*8.);
      if(kind==1.)luminance=(.72*exp(-r*r*64.)+.13*exp(-r*r*8.))*pow(1.-age,1.45);
      if(kind==2.)luminance=1.67*exp(-r*13.)+.15*exp(-r*3.)+.22*exp(-abs(st.y)*55.-abs(st.x)*4.);
      gl_FragColor=vec4(tint*energy*luminance*(1.-smoothstep(.74,1.,r)),1.);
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
  for (const mesh of [ship, windshield, light]) {
    mesh.isPickable = false;
    mesh.alwaysSelectAsActiveMesh = true;
  }
  return {
    ship,
    model,
    animate(t, intensity = 1, breached = false) {
      light.setEnabled(!breached);
      glow.setFloat('thrust', intensity);
      shader.setFloat('time', t);
      glow.setFloat('time', t);
    },
  };
}

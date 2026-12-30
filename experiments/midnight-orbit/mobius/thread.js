import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { Engine } from '@babylonjs/core/Engines/engine.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { surface } from '../surface.js';
import { fingers, thumbs } from './sculpt.js';

// Start with the middle pair. The neighbours resonate on hover and the thumbs
// pick up a fourth harmonic on Boost. All coordinates are local to the torso.
const contacts = [fingers[1], fingers[0], fingers[2], thumbs];
const point = (xyz) => 'vec3(' + xyz.map((x) => x.toFixed(6)).join(',') + ')';
const vertexSource = `
  precision highp float;
  attribute vec3 position;
  attribute vec2 uv;
  uniform mat4 worldViewProjection;
  uniform float clock,light,drive;
  varying vec3 coord;
  varying float strength;
  const float tau=6.28318530718;
  const float count=${contacts.length}.;
  vec3 anchor(float id,float t){
    ${contacts.map(({ bottom, top }, i) =>
      `if(id<${i}.5)return mix(${point(bottom)},${point(top)},t);`).join('\n')}
    return vec3(0.);
  }
  vec3 strand(float t){
    float a=t*tau;
    float w=sin(a+.44*sin(clock*1.8))*sin(t*3.14159);
    return vec3(-.65+.118*t-.149*w,.739+t*.36+.026*sin(a),.405-.445*t+.064*w);
  }
  vec3 stringAt(float id,float t,float f){
    float a=t*tau, phase=clock*2.4+id*2.1;
    float envelope=4.*t*(1.-t);
    // A slow standing wave carries small, faster discharges. Every mode
    // vanishes at the two endpoints, even when Boost is released mid-pulse.
    float bow=.077*sin(a+id*1.65+.47*sin(phase))+.028*cos(phase+a*1.5);
    float twist=.039*cos(a+phase)+.024*sin(2.*a-phase);
    float ripple=.009*sin(a*4.+phase*2.)+.004*cos(a*9.-phase*4.)
                +.002*sin(a*21.+phase*6.);
    vec3 bend=vec3(bow+ripple,twist+.43*ripple,.63*twist);
    vec3 p=anchor(id,t)+envelope*bend*(1.+.35*drive);
    return mix(strand(t),p,f);
  }
  float energy(float id,float f){
    if(id<.5)return mix(.98,.69+.23*drive,f);
    if(id>2.5)return .52*smoothstep(.15,.94,drive);
    return (.47+.17*drive)*smoothstep(.06,.94,f);
  }
  void main(){
    float f=smoothstep(.04,.88,light);
    // The fleet and modal render at different scales. Derive clip-space
    // widths from the projected axes so the arcs stay fine at every zoom.
    vec2 scale=vec2(length(vec3(worldViewProjection[0].x,worldViewProjection[1].x,worldViewProjection[2].x)),
                    length(vec3(worldViewProjection[0].y,worldViewProjection[1].y,worldViewProjection[2].y)));
    if(uv.x<count){
      float id=uv.x, t=position.x;
      vec4 p=worldViewProjection*vec4(stringAt(id,t,f),1.);
      vec3 tangent=stringAt(id,t+.001,f)-stringAt(id,t-.001,f);
      vec2 d=(worldViewProjection*vec4(tangent,0.)).xy/scale;
      p.xy+=normalize(vec2(-d.y,d.x)+vec2(.0000001))*position.y*scale*mix(.038,.025,f);
      gl_Position=p;
      coord=vec3(position.y,t,id);
      strength=energy(id,f);
    }else{
      float i=uv.x-count;
      float seed=fract(i*.618034);
      float age=fract(seed+clock*.52);
      float id=mod(i,count);
      bool contact=i>=72.;
      float t=contact?step(72.+count,i):seed+.065*f*sin(clock*3.+i)*sin(seed*3.14159);
      vec3 p=stringAt(id,t,f);
      if(!contact){
        float radius=step(.5,i)*(.01+.058*age)*.5;
        p+=radius*vec3(sin(i*87.+clock),cos(i*35.+clock),sin(i*23.));
      }
      vec4 clip=worldViewProjection*vec4(p,1.);
      float size=contact?.051+.01*drive:.003+.007*seed;
      clip.xy+=position.xy*size*scale;
      gl_Position=clip;
      coord=vec3(position.xy,contact?6.:5.);
      strength=contact?energy(id,f)*f*(1.2+.32*sin(clock*6.+i)):
        step(.5,i)*mix(.34,1.33*energy(id,f),f)*sin(age*3.14159);
    }
  }`;
const fragmentSource = `
  precision highp float;
  varying vec3 coord;
  varying float strength;
  uniform float clock,light,drive;
  void main(){
    vec3 amber=vec3(1.,.61,.31);
    vec3 c;
    if(coord.z<4.){
      float d=coord.x*coord.x;
      float sweep=pow(.5+.5*cos(coord.y*6.2831853-clock*3.-coord.z*2.1),5.);
      vec3 idle=(amber+vec3(.47))*exp(-46.*d)*1.26+amber*exp(-5.*d)*.26;
      vec3 arc=vec3(1.,.91,.76)*exp(-114.*d)*1.84+amber*(.66*exp(-24.*d)+.25*exp(-4.*d));
      c=mix(idle,arc,smoothstep(.04,.88,light))*(1.+sweep*(1.+drive));
    }else{
      float d=dot(coord.xy,coord.xy);
      if(coord.z>5.5){
        vec2 q=abs(coord.xy);
        float flare=exp(-65.*min(q.x,q.y)-5.*max(q.x,q.y));
        c=amber*(.71*exp(-5.*d)+flare)+vec3(1.,.92,.78)*exp(-72.*d)*2.;
      }else c=mix(amber,vec3(1.,.95,.85),.65)*exp(-4.*d);
    }
    gl_FragColor=vec4(strength*c,1.);
  }`;

export function thread(scene, parent) {
  const geometry = surface();
  for (let i = 0; i < contacts.length; i++)
    geometry.grid(i, 144, 1, (t, u) => new Vector3(t, 2 * u - 1, 0));
  for (let i = 0; i < 72 + 2 * contacts.length; i++)
    geometry.grid(i + contacts.length, 1, 1, (x, y) => new Vector3(2 * x - 1, 2 * y - 1, 0));
  const mesh = new Mesh('Resonant strings', scene);
  mesh.parent = parent;
  mesh.isPickable = false;
  geometry.finish().applyToMesh(mesh);
  mesh.alwaysSelectAsActiveMesh = true;
  const mat = (mesh.material = new ShaderMaterial(
    mesh.name,
    scene,
    { vertexSource, fragmentSource },
    {
      attributes: ['position', 'uv'],
      uniforms: ['worldViewProjection', 'clock', 'light', 'drive'],
      needAlphaBlending: true,
    },
  ));
  mat.backFaceCulling = false;
  mat.disableDepthWrite = true;
  mat.alphaMode = Engine.ALPHA_ADD;
  return (time, light, drive) => {
    mat.setFloat('clock', time).setFloat('light', light).setFloat('drive', drive);
  };
}

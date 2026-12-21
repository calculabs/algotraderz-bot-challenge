import { cachedHull } from '../hull-cache.mjs';
import { patchHull as hullKey } from '../../../src/fleet.mjs';
import { Vector2, Vector4 } from '@babylonjs/core/Maths/math.vector.js';
import { Engine } from '@babylonjs/core/Engines/engine.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { applyGeometry } from '../geometry.mjs';
import { patchHull } from './hull.js';
import fragmentSource from './cloth.frag';
import vertexSource from './cloth.vert';

function puffs(lights) {
  const positions = [],
    indices = [],
    colors = [],
    uvs = [];
  for (const { point, radius, energy, age } of lights) {
    const i = positions.length / 3;
    for (const [x, y] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      positions.push(point.x, point.y, point.z);
      colors.push(radius, energy, age, 0);
      uvs.push(x, y);
    }
    indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  return Object.assign(new VertexData(), { positions, indices, colors, uvs });
}
const getModel = cachedHull(hullKey, patchHull);
export function createPatch(scene) {
  const model = getModel();
  function painted(name, data, transparent = false) {
    const mesh = new Mesh(name, scene);
    applyGeometry(mesh, data);
    const paint = new ShaderMaterial(
      name,
      scene,
      { vertexSource, fragmentSource },
      {
        attributes: ['position', 'normal', 'uv'],
        uniforms: [
          'world',
          'worldViewProjection',
          'time',
          'keyAngle',
          'keyZ',
          'motor',
          'rotorAngle',
          'darkEye',
          'lightEye',
          'hoverGlow',
          'hoverTime',
          'drip',
        ],
        needAlphaBlending: transparent,
      },
    );
    paint.setFloat('keyZ', model.keyZ);
    const { x, y } = model.boosters[0].position;
    paint.setVector2('motor', new Vector2(Math.abs(x), y));
    paint.setVector3('drip', model.drip);
    paint.setVector4('darkEye', Vector4.FromArray(model.eyes[0]));
    paint.setVector4('lightEye', Vector4.FromArray(model.eyes[1]));
    paint.backFaceCulling = false;
    paint.disableDepthWrite = transparent;
    mesh.material = paint;
    return mesh;
  }
  const ship = painted('Patch', model.data);
  const bubble = painted('Rose canopy', model.window, true);
  bubble.parent = ship;
  const jets = new Mesh('Candy floss', scene);
  jets.parent = ship;
  jets.alphaIndex = 2;
  jets.isPickable = false;
  applyGeometry(jets, (model.flares ??= puffs(model.lights)));
  const glow = (jets.material = new ShaderMaterial(
    'Pink vapour',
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
    vec3 local=position;
    st=uv;
    age=color.z;
    energy=color.y;
    float size=color.x;
    if(age>=0.){
      float phase=age*31.-time*6.+sign(local.x);
      local.x+=age*.12*sin(phase);
      local.y+=age*(.23+.16*cos(phase*.7));
      size*=.93+.17*sin(phase*1.6);
      energy*=thrust*(.75+.25*cos(phase));
      energy*=1.-.94*smoothstep(.81,.99,abs(normalize(world[2].xyz).z));
    }else if(local.y>.5)energy*=.7+.45*sin(3.*time);
    vec4 p=world*vec4(local,1.);
    p.xy+=uv*size*length(world[0].xyz);
    gl_Position=viewProjection*p;
   }`,
      fragmentSource: `precision highp float;
   varying vec2 st;
   varying float energy,age;
   void main(){
     float r=length(st);
     vec3 tint=vec3(1.,.095,.514);
     vec3 c=tint*(exp(-5.*r)+.59*exp(-r*r*13.));
     if(age>=0.)c=(vec3(1.,.47,.812)*exp(-r*r*29.)+.48*tint*exp(-r*r*6.))*pow(1.-age,1.28);
     gl_FragColor=vec4(c*energy*(1.-smoothstep(.7,1.,r)),1.);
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
  let hovering = false;
  let lastTime = 0,
    hoverTime = 0,
    keyAngle = 0,
    power = 0,
    rotorAngle = 0;
  return {
    ship,
    model,
    hover(on) {
      hovering = on;
    },
    animate(t, intensity = 1, breached = false) {
      const dt = Math.max(0, Math.min(0.1, t - lastTime));
      lastTime = t;
      const target = hovering && !breached ? 1 : 0;
      // Restart the bead, but let the key resume from its last angle.
      hoverTime = target && t > 0 ? hoverTime + dt : 0;
      // The showroom holds time at zero when reduced motion is enabled.
      power += (target - power) * (t === 0 ? 1 : 1 - Math.exp(-dt * (target ? 8 : 5)));
      rotorAngle = (rotorAngle + dt * power * 3.2) % (2 * Math.PI);
      if (target && t > 0) keyAngle = (keyAngle + dt * Math.PI / 10) % (2 * Math.PI);
      ship.material
        .setFloat('time', t)
        .setFloat('keyAngle', keyAngle)
        .setFloat('hoverTime', hoverTime)
        .setFloat('hoverGlow', power)
        .setFloat('rotorAngle', rotorAngle);
      jets.setEnabled(!breached);
      glow.setFloat('time', t).setFloat('thrust', intensity * (1 + 0.7 * power));
    },
  };
}

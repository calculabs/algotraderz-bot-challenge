import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { applyGeometry } from '../geometry.mjs';
import { bays, tender, launchPose } from './tenders.js';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js';
import { Texture } from '@babylonjs/core/Materials/Textures/texture.js';
import { sedoniaHull as hullKey } from '../../../src/fleet.mjs';
import { cachedHull } from '../hull-cache.mjs';
import { createIce, iceGeometry } from '../frost/render.js';
import { sedoniaHull } from './hull.js';
import fragment from './sedonia.frag';

const model = cachedHull(hullKey, () => {
  const hull = iceGeometry(sedoniaHull());
  const shuttle = iceGeometry(tender());
  hull.shuttle = { data: shuttle.data, flares: shuttle.flares };
  hull.fit.scale = 0.375;
  hull.shield = [2.24, 2.21, 7.35];
  hull.previewPose = { yaw: 0.992, pitch: 0.082 };
  return hull;
});

// Two channels encode the white enamel and the light diffusing into the ice.
function crest(scene) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 224;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, 1024, 224);
  ctx.shadowColor = '#0f0';
  ctx.shadowBlur = 18;
  ctx.fillStyle = ctx.strokeStyle = '#ff0';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.save();
  ctx.translate(172, 112);
  ctx.beginPath();
  for (let j = 0; j < 6; j++) {
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 96);
    for (const h of [39, 64]) {
      ctx.moveTo(-20, h + 19);
      ctx.lineTo(0, h);
      ctx.lineTo(20, h + 19);
    }
    ctx.rotate(Math.PI / 3);
  }
  ctx.stroke();
  ctx.restore();
  ctx.font = 'italic 500 114px Arial, sans-serif';
  ctx.fillText('ChilledAffect', 307, 151, 646);
  const texture = RawTexture.CreateRGBATexture(
    new Uint8Array(ctx.getImageData(0, 0, 1024, 224).data.buffer),
    1024,
    224,
    scene,
    true,
    false,
    Texture.TRILINEAR_SAMPLINGMODE,
  );
  texture.wrapU = texture.wrapV = Texture.CLAMP_ADDRESSMODE;
  return texture;
}
export function createSedonia(scene, design = { engine: 'ice', canopy: 'sapphire' }) {
  const base = createIce(scene, model(), design, 'Sedonia', fragment);
  const mat = base.ship.material;
  mat.setTexture('insignia', crest(scene)).setFloat('surge', 0).setFloat('glint', -12);
  const tenders = bays.map((_, i) => {
    const boat = new Mesh('Sedonia tender ' + (i + 1), scene);
    applyGeometry(boat, base.model.shuttle.data);
    boat.parent = base.ship;
    boat.material = mat;
    boat.isPickable = false;
    const runningLights = new Mesh('Tender running lights', scene);
    applyGeometry(runningLights, base.model.shuttle.flares);
    runningLights.parent = boat;
    runningLights.material = base.halo;
    runningLights.isPickable = false;
    runningLights.hasVertexAlpha = true;
    boat.setEnabled(false);
    return boat;
  });
  let deployment = 0;
  let over = false,
    boost = false,
    heat = 0,
    last = 0;
  return {
    ship: base.ship,
    model: base.model,
    hover(value) {
      over = value;
    },
    setBoost(value) {
      boost = value;
    },
    animate(time, power = 1, off = false) {
      const dt = Math.max(0, Math.min(0.1, time - last));
      last = time;
      const active = (over || boost) && !off;
      heat += (Number(active) - heat) * (time === 0 ? 1 : 1 - Math.exp(-dt * (active ? 4 : 2.3)));
      if (deployment !== Number(active)) {
        deployment =
          time === 0 ? Number(active) : Math.max(0, Math.min(1, deployment + ((active ? 1 : -1) * dt) / 2.1));
      }
      for (let i = 0; i < tenders.length; i++) {
        const boat = tenders[i];
        if (deployment === 0 && !boat.isEnabled()) continue;
        const pose = launchPose(i, deployment, time);
        boat.setEnabled(pose.visible);
        boat.position.set(pose.x, pose.y, pose.z);
        boat.rotation.z = pose.roll;
      }
      mat.setFloat('surge', heat);
      base.halo.setFloat('drive', heat * 2.4);
      base.animate(time, power * (0.68 + heat * 1.32), off);
    },
  };
}

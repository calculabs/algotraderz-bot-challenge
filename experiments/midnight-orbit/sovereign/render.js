import { cachedHull } from '../hull-cache.mjs';
import { sovereignHull as hullKey } from '../../../src/fleet.mjs';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { applyGeometry } from '../geometry.mjs';
import { createIce, iceGeometry } from '../frost/render.js';
import { flagship } from './hull.js';
import { escortHull, escortPose } from './escort.js';
import glacier from './glacier.frag';

let escort, exhaust;
function squadron(scene, { ship, halo }) {
  if (!escort) {
    escort = escortHull();
    const lights = [];
    for (let j = 0; j <= 17; j++) {
      const t = j / 18;
      lights.push({
        p: new Vector3(0, 0, -0.128 - 0.518 * t),
        size: 0.321,
        kind: 2,
        alpha: 1.11 * (1 - t) ** 1.65,
      });
    }
    exhaust = iceGeometry({ data: escort, lights }).flares;
  }
  const group = [];
  for (const side of [-1, 1])
    for (let index = 0; index < 3; index++) {
      const wing = new Mesh('Glacial escort', scene);
      applyGeometry(wing, escort);
      wing.parent = ship;
      wing.material = ship.material;
      wing.isPickable = false;
      const burn = new Mesh('Escort drive', scene);
      applyGeometry(burn, exhaust);
      burn.material = halo;
      burn.parent = wing;
      burn.isPickable = false;
      group.push({ wing, burn, side, index });
    }
  return (progress) => {
    for (const { wing, burn, side, index } of group) {
      const pose = escortPose(side, index, progress);
      wing.position.set(pose.x, pose.y, pose.z);
      wing.rotation.set(0, pose.yaw, pose.bank);
      burn.isVisible = pose.burn > 0;
      burn.scaling.setAll(pose.burn);
      burn.position.z = -0.128 * (1 - pose.burn);
    }
  };
}

const getModel = cachedHull(hullKey, () => {
  const cached = iceGeometry(flagship());
  cached.fit.scale = 0.5;
  cached.shield = [2.51, 2.08, 5.53];
  return cached;
});
export function createSovereign(scene, design = { canopy: 'sapphire', engine: 'ice' }) {
  const cached = getModel();
  const base = createIce(scene, cached, design, 'Glacial Sovereign', glacier);
  const position = squadron(scene, base);
  let boost = 0,
    last = 0,
    over = false,
    deployed = false,
    progress = 0;
  position(0);
  function animate(time, power = 1, off = false) {
    const elapsed = Math.max(0, Math.min(0.1, time - last));
    if (progress !== Number(deployed)) {
      progress =
        time === 0
          ? Number(deployed)
          : Math.min(1, Math.max(0, progress + ((deployed ? 1 : -1) * elapsed) / 4.25));
      position(progress);
    }
    boost +=
      (Number(over) - boost) * (time === 0 ? 1 : 1 - Math.exp(-elapsed * (over ? 3.7 : 1.9)));
    last = time;
    base.halo.setFloat('drive', boost * 1.15);
    base.animate(time, power * (0.44 + 0.48 * boost), off);
  }
  return {
    ship: base.ship,
    model: cached,
    animate,
    hover: (value) => {
      over = value;
    },
    deploy: (value) => {
      deployed = value;
    },
  };
}

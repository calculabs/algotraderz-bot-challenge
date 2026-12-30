import occlusion from '../dist/foldwalker-light.js';
import { Matrix } from '@babylonjs/core/Maths/math.vector.js';
import lens from './lens.frag';
import { showroom } from '../showroom/viewer.js';
import { createMobius } from './render.js';

showroom(
  (scene) => {
    const hull = createMobius(scene, occlusion);
    // The showroom clears the sky lens before each camera draw. Supply
    // view-to-ship rays only while boosting, without a second scene render.
    const sky = scene.getMeshByName('orbit').material;
    const rays = Matrix.Zero();
    const observer = scene.onBeforeCameraRenderObservable.add(() => {
      if (!hull.drive || !hull.ship.isEnabled()) return;
      hull.ship.computeWorldMatrix(true).multiplyToRef(scene.getViewMatrix(), rays);
      rays.invert();
      // The affine matrix's spare bottom row carries focal length and power.
      rays.setRowFromFloats(3, rays.m[12], rays.m[13], rays.m[14], hull.drive);
      rays.setRowFromFloats(0, rays.m[0], rays.m[1], rays.m[2], scene.getProjectionMatrix().m[5] / 2);
      sky.setMatrix('lensTransform', rays);
    });
    hull.ship.onDisposeObservable.add(() => scene.onBeforeCameraRenderObservable.remove(observer));
    const button = document.querySelector('#boost');
    button.onclick = () => {
      const on = button.getAttribute('aria-pressed') !== 'true';
      button.setAttribute('aria-pressed', on);
      hull.setBoost(on);
    };
    return hull;
  },
  {
    hero: [-1.09, 0.57],
    top: [Math.PI, Math.PI / 2],
    front: [0, 0.055],
    side: [-Math.PI / 2, 0.03],
    guardian: [-1.06, 0.29, 1.48, [0.056, 1.60, -0.78]],
    aft: [-Math.PI, 0.08],
  },
  { lens, perspective: true, distance: 19, bankAngle: 0.175, framing: 0.99 },
);

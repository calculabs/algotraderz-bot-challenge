import * as T from './vendor/three/three.module.min.js';
import { createCraft } from './podium-craft.mjs';
import { hangarLight, disposeGroup } from './podium-arena.mjs';
import { craftKey } from './fleet.mjs';

// Reuse one context across both dialogs. No animation loop while closed.
export function createViewer() {
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.24;
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  const scene = new T.Scene();
  scene.environment = hangarLight();
  const camera = new T.OrthographicCamera(-3, 3, 2, -2, 0.1, 50);
  camera.position.set(0, 4.7, 7.9);
  camera.lookAt(0, 0, 0);
  scene.add(new T.HemisphereLight('#b7daff', '#6e809c', 1.1));
  for (const [x, y, z, color, intensity] of [
    [-4, 5, 4, '#fff3df', 3.6],
    [4, 2, -3, '#79caff', 4.7],
    [1, 0, 4, '#9fbcff', 1.6],
  ]) {
    const light = new T.DirectionalLight(color, intensity);
    light.position.set(x, y, z);
    scene.add(light);
  }
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let model,
    key,
    host,
    row,
    frame,
    last = 0,
    drag,
    yaw = -0.94,
    spinning = true;
  function render(now = performance.now()) {
    if (!host || !model || !host.clientWidth) return;
    const dt = Math.min(70, now - last);
    last = now;
    const time = motion.matches ? 0 : now / 1000;
    if (!drag && !motion.matches && spinning) yaw += dt * 0.00032;
    const off = row.drawdown?.breached;
    model.ship.rotation.set(off ? -0.09 : 0, yaw, off ? 0.21 : 0.03 * Math.sin(time), 'YXZ');
    model.ship.position.y = 0.059 * Math.sin(time * 1.5);
    model.updateEngines(0.36, time, 0.09);
    renderer.render(scene, camera);
  }
  function loop(now) {
    frame = 0;
    if (!host || document.hidden) return;
    if (now - last >= 32) render(now);
    schedule();
  }
  function schedule() {
    if (host && !frame && !motion.matches && !document.hidden) frame = requestAnimationFrame(loop);
  }
  function resize() {
    const w = host?.clientWidth,
      h = host?.clientHeight;
    if (!w || !h) return;
    const height = Math.max(3.68, (5.64 * h) / w);
    Object.assign(camera, {
      left: (-height * w) / h / 2,
      right: (height * w) / h / 2,
      top: height / 2,
      bottom: -height / 2,
    });
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    render();
  }
  const observer = new ResizeObserver(resize);
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, yaw };
  };
  canvas.onpointermove = (e) => {
    if (!drag || !e.isPrimary) return;
    yaw = drag.yaw + (e.clientX - drag.x) * 0.016;
    render();
  };
  canvas.onlostpointercapture = () => {
    drag = null;
  };
  motion.addEventListener('change', () => {
    render();
    schedule();
  });
  document.addEventListener('visibilitychange', schedule);
  return {
    show(target, next) {
      if (host !== target) {
        observer.disconnect();
        host = target;
        host.append(canvas);
        observer.observe(host);
        yaw = -0.94;
        spinning = true;
      }
      row = next;
      const id = JSON.stringify(craftKey(row));
      if (id !== key) {
        if (model) disposeGroup(model.ship);
        model = createCraft(row);
        // Keep additive light in RGB without covering the transparent grid
        // with the alpha of the rectangular exhaust billboards.
        model.ship.traverse(({ material: m }) => {
          if (m?.blending !== T.AdditiveBlending) return;
          m.blending = T.CustomBlending;
          m.blendSrc = T.SrcAlphaFactor;
          m.blendDst = T.OneFactor;
          m.blendSrcAlpha = T.ZeroFactor;
          m.blendDstAlpha = T.OneFactor;
        });
        disposeGroup(model.spill);
        scene.add(model.ship);
        key = id;
      }
      model.setTelemetry(row);
      resize();
      schedule();
    },
    turn(step) {
      yaw += step;
      spinning = false;
      render();
    },
    hide() {
      observer.disconnect();
      cancelAnimationFrame(frame);
      frame = 0;
      host = null;
      drag = null;
      canvas.remove();
    },
  };
}

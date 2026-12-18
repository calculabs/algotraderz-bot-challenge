import * as T from './vendor/three/three.module.min.js';
import { createCraft } from './podium-craft.mjs';
import { horizon } from './orbital-sky.mjs';
import { nightSky, seededRandom, hangarLight, disposeGroup } from './podium-arena.mjs';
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
  const points = new Map();
  // Evaluate the solid hull in the camera's frame, excluding the variable
  // exhaust, engine halos and shield. Swept wings can extend well past the
  // model origin, so a centered camera alone clips them at three-quarter view.
  const bounds = new T.Box3(), size = new T.Vector3(), center = new T.Vector3();
  const opening = new T.Vector3();
  function frameHull() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h || !model) return;
    const aspect = w / h;
    model.ship.position.set(0, 0, 0);
    model.ship.rotation.set(pitch, yaw, 0, 'XYZ');
    model.ship.updateMatrixWorld(true);
    bounds.makeEmpty();
    model.ship.traverseVisible(mesh => {
      if (mesh.isMesh && !mesh.material.transparent) bounds.expandByObject(mesh, true);
    });
    bounds.getCenter(center);
    bounds.getSize(size);
    if (!opening.x) opening.copy(size);
    const height = Math.max(opening.y / 0.55, opening.x / (aspect * 0.73),
      size.y / 0.8, size.x / (aspect * 0.82));
    const width = height * aspect;
    camera.left = center.x - width / 2;
    camera.right = center.x + width / 2;
    camera.top = center.y + height / 2;
    camera.bottom = center.y - height / 2;
    camera.updateProjectionMatrix();
  }
  const { clamp } = T.MathUtils;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let model,
    key,
    host,
    row,
    frame,
    last = 0,
    showcase,
    sky,
    yaw,
    pitch,
    spinning;
  function zoom(value) {
    camera.zoom = clamp(value, 0.65, 2.5);
    camera.updateProjectionMatrix();
    if (!showcase) return;
    showcase.querySelector('output').textContent = Math.round(camera.zoom * 100) + '%';
    showcase.querySelector('[data-view=in]').disabled = camera.zoom >= 2.5;
    showcase.querySelector('[data-view=out]').disabled = camera.zoom <= 0.65;
  }
  function reset() {
    points.clear();
    spinning = !showcase;
    yaw = showcase ? -0.78 : -0.94;
    pitch = showcase ? 0.61 : Math.atan2(4.7, 7.9);
    zoom(1);
    opening.set(0, 0, 0);
  }
  function orbit(dx, dy) {
    yaw += dx;
    pitch = clamp(pitch + dy, -1.53, 1.53);
    if (showcase) frameHull();
    render();
  }
  function render(now = performance.now()) {
    if (!host || !model || !host.clientWidth) return;
    const dt = Math.min(70, now - last);
    last = now;
    const time = motion.matches ? 0 : now / 1000;
    if (!points.size && !motion.matches && spinning) yaw += dt * 0.00032;
    camera.position.set(0, Math.sin(pitch) * 9.2, Math.cos(pitch) * 9.2);
    camera.lookAt(0, 0, 0);
    if (showcase) {
      sky.offset.x = 0.05 + 0.044 * Math.sin(yaw + 0.78);
      sky.offset.y = 0.06 - 0.036 * Math.sin(pitch - 0.61);
    }
    const off = row.drawdown?.breached;
    model.ship.rotation.set(off ? -0.09 : 0, yaw, off ? 0.21 : 0.03 * Math.sin(time), 'YXZ');
    model.ship.position.y = 0.059 * Math.sin(time * 1.5);
    model.updateEngines(showcase ? 0.76 : 0.36, time, 0.09);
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
    if (showcase) frameHull();
    else {
      const height = pitch < 0 ? Math.max(5.25, (6.18 * h) / w) : Math.max(3.68, (5.64 * h) / w);
      Object.assign(camera, {
        left: (-height * w) / h / 2,
        right: (height * w) / h / 2,
        top: height / 2,
        bottom: -height / 2,
      });
      camera.updateProjectionMatrix();
    }
    renderer.setSize(w, h, false);
    render();
  }
  const observer = new ResizeObserver(resize);
  function distance() {
    const [a, b] = points.values();
    return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
  }
  canvas.onpointerdown = (e) => {
    if ((!showcase && !e.isPrimary) || e.button !== 0 || points.size >= 2) return;
    canvas.setPointerCapture(e.pointerId);
    points.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  canvas.onpointermove = (e) => {
    const point = points.get(e.pointerId);
    if (!point) return;
    const span = points.size === 2 && distance();
    const dx = e.clientX - point.x, dy = e.clientY - point.y;
    point.x = e.clientX;
    point.y = e.clientY;
    if (span) {
      zoom(camera.zoom * distance() / span);
      render();
    } else if (showcase) {
      orbit((dx / canvas.clientWidth) * 5.6, (dy / canvas.clientHeight) * 3.5);
    } else orbit(dx * 0.016, 0);
  };
  canvas.onlostpointercapture = (e) => points.delete(e.pointerId);
  canvas.addEventListener('wheel', (e) => {
    if (!showcase || e.metaKey) return;
    e.preventDefault();
    const pixels = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? canvas.clientHeight : 1);
    zoom(camera.zoom * Math.exp(-pixels * (e.ctrlKey ? 0.009 : 0.0015)));
    render();
  }, { passive: false });
  motion.addEventListener('change', () => {
    render();
    schedule();
  });
  document.addEventListener('visibilitychange', schedule);
  return {
    show(target, next) {
      const switched = host !== target;
      if (switched) {
        observer.disconnect();
        host = target;
        host.append(canvas);
        observer.observe(host);
        showcase = host.closest('.display-case');
        if (showcase && !sky) {
          const night = nightSky();
          sky = horizon(night, seededRandom(7368), true);
          night.dispose();
          sky.repeat.set(0.9, 0.88);
        }
        scene.background = showcase ? sky : null;
      }
      const id = JSON.stringify(craftKey(next));
      if (switched || (showcase && key !== id)) reset();
      if (!showcase) pitch = host.classList.contains('underside') ? -1.16 : Math.atan2(4.7, 7.9);
      row = next;
      if (id !== key) {
        if (model) disposeGroup(model.ship);
        model = createCraft(row);
        // Keep the cool planetary reflection under the hull as it rotates.
        const bounce = new T.DirectionalLight('#aed6ff', 2.35);
        bounce.position.set(-2, -5, 1);
        bounce.target = model.ship;
        model.ship.add(bounce);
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
    adjust(action) {
      if (!showcase) return;
      switch (action) {
        case 'left': return orbit(-0.22, 0);
        case 'right': return orbit(0.22, 0);
        case 'up': return orbit(0, 0.18);
        case 'down': return orbit(0, -0.18);
        case 'in': zoom(camera.zoom + 0.15); break;
        case 'out': zoom(camera.zoom - 0.15); break;
        case 'reset': reset(); frameHull(); break;
      }
      render();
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
      points.clear();
      showcase = null;
      canvas.remove();
    },
  };
}

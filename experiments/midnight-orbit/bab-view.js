import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector.js';
import { Camera } from '@babylonjs/core/Cameras/camera.js';
import { makeWorld } from './babylon.js';
import { craftKey } from '../../src/fleet.mjs';

const startYaw = -0.78,
  startPitch = 0.61;
const qx = (a) => Quaternion.RotationAxis(Vector3.Right(), a);
const qy = (a) => Quaternion.RotationAxis(Vector3.Up(), a);
const qz = (a) => Quaternion.RotationAxis(Vector3.Forward(), a);
const clamp = (x, min, max) => Math.min(max, Math.max(min, x));

export function createViewer() {
  const canvas = document.createElement('canvas'),
    w = makeWorld(canvas, true),
    cam = w.cam;
  cam.mode = Camera.ORTHOGRAPHIC_CAMERA;
  let host,
    item,
    key,
    zoom = 1,
    yaw,
    pitch,
    W,
    H,
    t = 0,
    last,
    output,
    dirty,
    opening,
    pose,
    disabled;
  const touches = new Map();
  function reset() {
    touches.clear();
    yaw = startYaw;
    pitch = startPitch;
    opening = null;
    setZoom(1);
  }
  function setZoom(z) {
    zoom = clamp(z, 0.65, 2.5);
    dirty = true;
    output.textContent = Math.round(zoom * 100) + '%';
    const panel = host.closest('.display-case');
    panel.querySelector('[data-view=in]').disabled = zoom >= 2.5;
    panel.querySelector('[data-view=out]').disabled = zoom <= 0.65;
  }
  function orbit(dx, dy) {
    yaw += dx;
    pitch = clamp(pitch + dy, -1.53, 1.53);
    dirty = true;
  }
  function adjust(act) {
    if (!item) return;
    switch (act) {
      case 'reset':
        return reset();
      case 'left':
        return orbit(-0.22, 0);
      case 'right':
        return orbit(0.22, 0);
      case 'up':
        return orbit(0, 0.18);
      case 'down':
        return orbit(0, -0.18);
      case 'in':
        return setZoom(zoom + 0.15);
      case 'out':
        return setZoom(zoom - 0.15);
    }
  }
  function gap() {
    const [a, b] = touches.values();
    return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
  }
  canvas.onpointerdown = (e) => {
    if (e.button !== 0 || touches.size > 1) return;
    canvas.setPointerCapture(e.pointerId);
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  canvas.onpointercancel = canvas.onlostpointercapture = (e) => touches.delete(e.pointerId);
  canvas.onpointermove = (e) => {
    const p = touches.get(e.pointerId);
    if (!p) return;
    const old = touches.size === 2 ? gap() : 0;
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    if (old) return setZoom((zoom * gap()) / old);
    orbit((dx / canvas.clientWidth) * 5.6, (dy / canvas.clientHeight) * 3.5);
  };
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (e.metaKey) return;
      e.preventDefault();
      const pixels = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? canvas.clientHeight : 1);
      setZoom(zoom * Math.exp(-pixels * (e.ctrlKey ? 0.009 : 0.0015)));
    },
    { passive: false },
  );

  // Keep initial camera distance through the turn. Only widen for a wing
  // that would otherwise leave the safe area. Exhaust never affects framing.
  function orient() {
    const s = item.ship;
    pose = qx(pitch).multiply(qy(yaw));
    s.rotationQuaternion = pose;
    const mat = s.computeWorldMatrix(true).m,
      pts = item.model.data.positions;
    let l = 99,
      r = -99,
      b = 99,
      top = -99;
    for (let i = 0; i < pts.length; i += 3) {
      const x = pts[i] * mat[0] + pts[i + 1] * mat[4] + pts[i + 2] * mat[8],
        y = pts[i] * mat[1] + pts[i + 1] * mat[5] + pts[i + 2] * mat[9];
      l = Math.min(l, x);
      r = Math.max(r, x);
      b = Math.min(b, y);
      top = Math.max(top, y);
    }
    opening ??= { width: r - l, height: top - b };
    const ar = W / H,
      h =
        Math.max(
          opening.height / 0.55,
          opening.width / (ar * 0.73),
          (r - l) / (ar * 0.82),
          (top - b) / 0.8,
        ) / zoom;
    const cx = (r + l) / 2,
      cy = (b + top) / 2;
    cam.orthoTop = cy + h / 2;
    cam.orthoBottom = cy - h / 2;
    cam.orthoLeft = cx - (h * ar) / 2;
    cam.orthoRight = cx + (h * ar) / 2;
    dirty = false;
  }
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  function render() {
    if (!item || document.hidden || !host.clientWidth || !host.clientHeight) return;
    if (W !== host.clientWidth || H !== host.clientHeight) {
      W = host.clientWidth;
      H = host.clientHeight;
      w.resize(W, H);
      dirty = true;
    }
    if (dirty) orient();
    const now = performance.now();
    if (!reduced.matches) t += Math.min(0.06, (now - last) / 1000);
    last = now;
    const bob = reduced.matches ? 0 : 0.059 * Math.sin(1.5 * t);
    item.ship.position.set(0, bob * Math.cos(pitch), -10 + bob * Math.sin(pitch));
    item.ship.rotationQuaternion = disabled
      ? pose.multiply(qx(-0.09)).multiply(qz(0.21))
      : pose.multiply(qz(reduced.matches ? 0 : 0.03 * Math.sin(t)));
    w.sky(W / H, t, 0, t, Math.sin(yaw - startYaw), -Math.sin(pitch - startPitch), 1);
    item.update(t, 0.09, 0, 0.76);
    w.scene.render();
  }
  function hide() {
    w.engine.stopRenderLoop(render);
    item?.dispose();
    item = null;
    touches.clear();
    canvas.remove();
  }
  function show(target, next) {
    const nextKey = JSON.stringify(craftKey(next));
    disabled = !!next.drawdown?.breached;
    if (item && key === nextKey && host === target) {
      item.setTelemetry(next);
      return;
    }
    hide();
    key = nextKey;
    host = target;
    output = host.closest('.display-case').querySelector('output');
    host.replaceChildren(canvas);
    item = w.create(next);
    reset();
    last = performance.now();
    w.engine.runRenderLoop(render);
  }
  return { show, hide, adjust };
}

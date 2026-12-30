import { Engine } from '@babylonjs/core/Engines/engine.js';
import { Scene } from '@babylonjs/core/scene.js';
import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector.js';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js';
import { Camera } from '@babylonjs/core/Cameras/camera.js';

import '@babylonjs/core/Culling/ray.js';
import { prepareSky, skybox } from '../bab-sky.js';

export async function showroom(
  create,
  views,
  {
    perspective = false,
    bankAngle = 0,
    framing = 1,
    distance = perspective ? 9 : 12,
    lens,
    sweepRadius = 0,
    skyGrade,
  } = {},
) {
  // Share the seeded sky across previews. skybox can still generate it synchronously.
  const ready = prepareSky().catch(() => {});
  const canvas = document.querySelector('canvas'),
    engine = new Engine(canvas, true, { preserveDrawingBuffer: false, stencil: false });
  const scene = new Scene(engine);
  scene.useRightHandedSystem = true;
  const camera = new FreeCamera('Showroom', Vector3.Zero(), scene);
  camera.setTarget(new Vector3(0, 0, -1));
  if (!perspective) camera.mode = Camera.ORTHOGRAPHIC_CAMERA;
  camera.minZ = 0.1;
  await ready;
  const sky = skybox(scene, true, lens, skyGrade);
  const {
    ship,
    model: { data, fitPositions },
    animate,
    framing: formationFrame,
    hover,
    setHandling,
  } = create(scene);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let [yaw, pitch] = views.hero,
    goal = yaw,
    tilt = pitch,
    zoom = 1,
    target = 1,
    spin = false,
    time = 0,
    last = performance.now(),
    angle = 'hero';
  let width, height, aspect, span;
  let bank = bankAngle;
  let focus = 0;
  const focalPoint = Vector3.Zero();
  function resize() {
    span = null;
    width = innerWidth;
    height = innerHeight;
    aspect = width / height;
    const scale = Math.min(devicePixelRatio, 2, Math.sqrt(3500000 / (width * height)));
    engine.setSize(Math.round(width * scale), Math.round(height * scale));
  }
  resize();
  addEventListener('resize', resize);
  const $ = (s) => document.querySelector(s);
  function highlight(name) {
    angle = name;
    document
      .querySelectorAll('[data-camera]')
      .forEach((b) => b.setAttribute('aria-pressed', b.dataset.camera === name));
  }
  function rotate(on) {
    spin = on;
    $('#spin').setAttribute('aria-pressed', on);
    if (on) highlight('');
  }
  function preset(name) {
    rotate(false);
    highlight(name);
    const [a, b, magnification = 1] = views[name];
    goal = yaw + Math.atan2(Math.sin(a - yaw), Math.cos(a - yaw));
    tilt = b;
    setZoom(magnification);
  }
  function setZoom(value) {
    target = Math.max(0.6, Math.min(2.6, value));
    $('output').textContent = Math.round(100 * target) + '%';
  }
  document
    .querySelectorAll('[data-camera]')
    .forEach((b) => (b.onclick = () => preset(b.dataset.camera)));
  $('#reset').onclick = () => preset('hero');
  $('#spin').onclick = () => rotate(!spin);
  $('#in').onclick = () => setZoom(target + 0.16);
  $('#out').onclick = () => setZoom(target - 0.16);
  canvas.ondblclick = () => preset('hero');
  const fingers = new Map();
  function gap() {
    const [a, b] = fingers.values();
    return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
  }
  canvas.onpointerleave = () => hover?.(false);
  canvas.onpointerdown = (e) => {
    if (e.button !== 0 || fingers.size >= 2) return;
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    setHandling?.(true);
    rotate(false);
  };
  canvas.onpointermove = (e) => {
    const p = fingers.get(e.pointerId);
    if (hover && !p) {
      const box = canvas.getBoundingClientRect();
      // The render buffer can be larger than the CSS canvas on a Retina display.
      const x = ((e.clientX - box.left) * canvas.width) / box.width;
      const y = ((e.clientY - box.top) * canvas.height) / box.height;
      hover(
        scene.pick(x, y, (mesh) => mesh === ship || (mesh.parent === ship && mesh.isPickable), true)
          .hit,
      );
    }
    if (!p) return;
    const old = fingers.size === 2 ? gap() : 0,
      dx = e.clientX - p.x,
      dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    if (old) return setZoom((target * gap()) / old);
    highlight('');
    goal += (dx * 5) / width;
    tilt = Math.max(-1.57, Math.min(1.57, tilt + (dy * 4) / height));
  };
  canvas.onpointerup = canvas.onlostpointercapture = canvas.onpointercancel = (e) => {
    if (fingers.delete(e.pointerId) && !fingers.size) setHandling?.(false);
  };
  addEventListener('blur', () => {
    fingers.clear();
    setHandling?.(false);
    hover?.(false);
  });
  canvas.onwheel = (e) => {
    e.preventDefault();
    setZoom(target * Math.exp(-e.deltaY * (e.ctrlKey ? 0.008 : 0.0016)));
  };
  addEventListener('keydown', (e) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
      e.preventDefault();
      rotate(false);
      highlight('');
      goal += e.key === 'ArrowLeft' ? -0.22 : e.key === 'ArrowRight' ? 0.22 : 0;
      tilt = Math.max(
        -1.57,
        Math.min(1.57, tilt + (e.key === 'ArrowUp' ? 0.18 : e.key === 'ArrowDown' ? -0.18 : 0)),
      );
    }
    if (e.key === '0') preset('hero');
    if (e.key === '+' || e.key === '=') setZoom(target + 0.16);
    if (e.key === '-') setZoom(target - 0.16);
  });
  function render() {
    const now = performance.now(),
      dt = Math.min(0.06, (now - last) / 1000);
    last = now;
    if (!reduced.matches) time += dt;
    if (spin) goal += 0.28 * dt;
    const ease = reduced.matches ? 1 : 1 - Math.exp(-dt * (fingers.size ? 20 : 7));
    yaw += (goal - yaw) * ease;
    pitch += (tilt - pitch) * ease;
    zoom += (target - zoom) * ease;
    const q = Quaternion.RotationAxis(Vector3.Right(), pitch).multiply(
      Quaternion.RotationAxis(Vector3.Up(), yaw),
    );
    const targetBank =
      perspective && angle === 'hero' ? bankAngle + 0.018 * Math.sin(time * 1.8) : 0;
    bank += (targetBank - bank) * ease;
    ship.rotationQuaternion = perspective
      ? Quaternion.RotationAxis(Vector3.Forward(), bank).multiply(q)
      : q;
    const m = ship.computeWorldMatrix(true).m,
      pts = fitPositions ?? data.positions;
    let l = 10,
      r = -10,
      b = 10,
      h = -10;
    for (let i = 0; i < pts.length; i += perspective ? 33 : 3) {
      const scale = perspective
        ? distance / (distance - pts[i] * m[2] - pts[i + 1] * m[6] - pts[i + 2] * m[10])
        : 1;
      const x = pts[i] * m[0] + pts[i + 1] * m[4] + pts[i + 2] * m[8],
        y = pts[i] * m[1] + pts[i + 1] * m[5] + pts[i + 2] * m[9];
      l = Math.min(l, x * scale);
      r = Math.max(r, x * scale);
      b = Math.min(b, y * scale);
      h = Math.max(h, y * scale);
    }
    // A spinning subassembly can extend beyond the fixed hull in any direction.
    if (sweepRadius) {
      const edge = perspective
        ? sweepRadius / Math.sqrt(1 - (sweepRadius / distance) ** 2)
        : sweepRadius;
      l = Math.min(l, -edge);
      r = Math.max(r, edge);
      b = Math.min(b, -edge);
      h = Math.max(h, edge);
    }
    const mobile = width < 740;
    const safeH = mobile
      ? Math.max(height * 0.44, height - 319)
      : height - Math.min(height * 0.33, 208);
    const wanted = Math.max((r - l) / aspect / (mobile ? 0.94 : 0.865), ((h - b) * height) / safeH);
    if (!span || !spin) span = wanted;
    else
      span +=
        (Math.max(wanted, 5.65 / aspect, (3.53 * height) / safeH) - span) * (1 - Math.exp(-dt * 4));
    const size = (span * framing * (formationFrame?.(perspective) ?? 1)) / zoom;
    if (perspective) camera.fov = 2 * Math.atan(size / (2 * distance));
    else {
      camera.orthoTop = size / 2;
      camera.orthoBottom = -size / 2;
      camera.orthoLeft = (-size * aspect) / 2;
      camera.orthoRight = (size * aspect) / 2;
    }
    // Detail presets may specify a local point to centre as the camera zooms.
    const anchor = views[angle]?.[3];
    focus += ((anchor ? 1 : 0) - focus) * ease;
    if (anchor) focalPoint.copyFromFloats(...anchor);
    const { x, y, z } = focalPoint;
    ship.position.set(
      -(r + l) / 2 * (1 - focus) - (x * m[0] + y * m[4] + z * m[8]) * focus,
      -(h + b) / 2 * (1 - focus) - (x * m[1] + y * m[5] + z * m[9]) * focus +
        size * (mobile ? 0.076 : 0.036) +
        (angle === 'hero' ? 0.023 * Math.sin(time * 1.45) : 0),
      -distance,
    );
    sky(aspect, time, 0, time, 0.26 * Math.sin(yaw - 0.946), -0.7 * (pitch - 0.47), 1);
    animate(time);
    scene.render();
  }
  const view = new URLSearchParams(location.search).get('view');
  if (Object.hasOwn(views, view)) {
    preset(view);
    yaw = goal;
    pitch = tilt;
    zoom = target;
    if (view !== 'hero') bank = 0;
  }
  engine.runRenderLoop(render);
}

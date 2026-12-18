import { Engine } from '@babylonjs/core/Engines/engine.js';
import { Scene } from '@babylonjs/core/scene.js';
import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector.js';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js';
import { Camera } from '@babylonjs/core/Cameras/camera.js';
import { createFrost } from './render.js';
import { skybox } from '../bab-sky.js';

const canvas = document.querySelector('canvas'),
  engine = new Engine(canvas, true, { preserveDrawingBuffer: false, stencil: false });
const scene = new Scene(engine);
scene.useRightHandedSystem = true;
const camera = new FreeCamera('Showroom', Vector3.Zero(), scene);
camera.setTarget(new Vector3(0, 0, -1));
camera.mode = Camera.ORTHOGRAPHIC_CAMERA;
camera.minZ = 0.1;
const sky = skybox(scene, true);
const {
  ship,
  model: { data },
  animate,
} = createFrost(scene);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const views = {
  hero: [0.88, 0.57],
  top: [Math.PI, Math.PI / 2],
  front: [0, 0],
  aft: [Math.PI - 0.32, 1.15],
  side: [Math.PI / 2, 0],
};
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
  const [a, b] = views[name];
  goal = yaw + Math.atan2(Math.sin(a - yaw), Math.cos(a - yaw));
  tilt = b;
  setZoom(1);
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
canvas.onpointerdown = (e) => {
  if (e.button !== 0 || fingers.size >= 2) return;
  canvas.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  rotate(false);
};
canvas.onpointermove = (e) => {
  const p = fingers.get(e.pointerId);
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
canvas.onlostpointercapture = canvas.onpointercancel = (e) => fingers.delete(e.pointerId);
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
  ship.rotationQuaternion = q;
  const m = ship.computeWorldMatrix(true).m,
    pts = data.positions;
  let l = 10,
    r = -10,
    b = 10,
    h = -10;
  for (let i = 0; i < pts.length; i += 3) {
    const x = pts[i] * m[0] + pts[i + 1] * m[4] + pts[i + 2] * m[8],
      y = pts[i] * m[1] + pts[i + 1] * m[5] + pts[i + 2] * m[9];
    l = Math.min(l, x);
    r = Math.max(r, x);
    b = Math.min(b, y);
    h = Math.max(h, y);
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
  const size = span / zoom;
  camera.orthoTop = size / 2;
  camera.orthoBottom = -size / 2;
  camera.orthoLeft = (-size * aspect) / 2;
  camera.orthoRight = (size * aspect) / 2;
  ship.position.set(
    -(r + l) / 2,
    -(h + b) / 2 +
      size * (mobile ? 0.076 : 0.036) +
      (angle === 'hero' ? 0.023 * Math.sin(time * 1.45) : 0),
    -12,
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
}
engine.runRenderLoop(render);

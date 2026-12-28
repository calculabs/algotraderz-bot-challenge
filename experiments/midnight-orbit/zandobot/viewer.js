import { Engine } from '@babylonjs/core/Engines/engine.js';
import { Scene } from '@babylonjs/core/scene.js';
import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector.js';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js';
import { finishes as materials } from '../../../src/fleet.mjs';
import { createZandobot } from './render.js';
import { prepareSky, skybox } from '../bab-sky.js';

const canvas = document.querySelector('canvas'),
  engine = new Engine(canvas, true, { preserveDrawingBuffer: false, stencil: false });
const scene = new Scene(engine);
scene.useRightHandedSystem = true;
const camera = new FreeCamera('Showroom', Vector3.Zero(), scene);
camera.setTarget(new Vector3(0, 0, -1));
camera.minZ = 0.1;
const ready = prepareSky().catch(() => {});
let sky;
const {
  ship,
  model: { data },
  animate,
} = createZandobot(scene, { finish: 'mercury' });
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const views = {
  get hero() {
    return innerWidth < 740 && innerHeight > 480 ? [0.5, 0.77] : [0.73, 0.45];
  },
  top: [0, Math.PI / 2],
  front: [0, 0.055],
  aft: [Math.PI, 0.09],
  deck: [Math.PI, 0.62],
  side: [Math.PI / 2, 0],
  belly: [0.54, -0.95],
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
const $ = (s) => document.querySelector(s);
const samples = $('#samples'),
  picker = $('#finish');
const query = new URLSearchParams(location.search);
const options = Array.from(picker.options);
const finishes = options.slice(1);
const layers = finishes.slice(0, -1).map(({ text, value }, index) => {
  const article = document.createElement('article');
  const stage = document.createElement('div');
  stage.className = 'stage';
  const label = document.createElement('button');
  label.innerHTML = '<span>0' + (index + 1) + '</span>' + text;
  label.onclick = () => select(value);
  article.append(stage, label);
  if (!index) {
    const summary = document.createElement('p');
    summary.innerHTML = 'Iridescent black titanium<br>Carbon underwings';
    article.append(summary);
  }
  samples.append(article);
  const cam = new FreeCamera(value, Vector3.Zero(), scene);
  cam.setTarget(new Vector3(0, 0, -1));
  cam.minZ = 0.1;
  return { cam, stage };
});
const skyLayer = 0x10000000;
const allLayers = camera.layerMask | skyLayer;
let comparing = false,
  selected = 'original';
scene.onBeforeCameraRenderObservable.add((cam) => {
  const finish = comparing ? cam.name : selected;
  ship.material.setFloat('finish', materials[finish]?.[1] ?? 0);
});
function select(value) {
  const index = options.findIndex((o) => o.value === value);
  picker.value = index < 0 ? 'original' : value;
  comparing = index === 0;
  selected = picker.value;
  samples.hidden = !comparing;
  $('#compare').setAttribute('aria-pressed', comparing);
  camera.layerMask = comparing ? skyLayer : allLayers;
  scene.activeCameras = comparing ? [camera, ...layers.map((l) => l.cam)] : [camera];
  if (value !== null) {
    const url = new URL(location.href);
    url.searchParams.set('finish', picker.value);
    history.replaceState(null, '', url);
  }
  resize();
}
function cycle(step) {
  const i = picker.selectedIndex - 1;
  select(
    finishes[
      i < 0 ? (step > 0 ? 0 : finishes.length - 1) : (i + step + finishes.length) % finishes.length
    ].value,
  );
}
$('#compare').onclick = () => select(comparing ? 'signature' : 'all');
$('#previous').onclick = () => cycle(-1);
$('#next').onclick = () => cycle(1);
picker.onchange = () => select(picker.value);
function resize() {
  span = null;
  width = innerWidth;
  height = innerHeight;
  aspect = width / height;
  const scale = Math.min(devicePixelRatio, 2, Math.sqrt(3500000 / (width * height)));
  engine.setSize(Math.round(width * scale), Math.round(height * scale));
  if (comparing)
    for (const { cam, stage } of layers) {
      const rect = stage.getBoundingClientRect();
      Object.assign(cam.viewport, {
        x: rect.left / width,
        y: 1 - rect.bottom / height,
        width: rect.width / width,
        height: rect.height / height,
      });
    }
}
select(query.get('finish'));
addEventListener('resize', resize);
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
  setZoom(name === 'deck' ? 1.71 : 1);
}
function setZoom(value) {
  target = Math.max(0.6, Math.min(2.6, value));
  $('output').textContent = Math.round(100 * target) + '%';
}
document.querySelectorAll('[data-camera]').forEach((b) => (b.onclick = () => preset(b.dataset.camera)));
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
  if (e.target === picker) return;
  if (e.key === 'Escape' && !comparing) select('all');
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
  sky(aspect, time, 0, time, 0.26 * Math.sin(yaw - 0.946), -0.7 * (pitch - 0.47), 1);
  animate(time);
  const roll = -0.055 * Math.sin(2 * yaw) * Math.sin(2 * pitch);
  const q = Quaternion.RotationAxis(Vector3.Forward(), roll)
    .multiply(Quaternion.RotationAxis(Vector3.Right(), pitch))
    .multiply(Quaternion.RotationAxis(Vector3.Up(), yaw));
  ship.rotationQuaternion = q;
  const m = ship.computeWorldMatrix(true).m,
    pts = data.positions;
  const mobile = width < 740 && height > 480;
  const distance = 7.65 + 5 * Math.abs(Math.sin(pitch)) ** 4;
  let l,
    r,
    b,
    h,
    dx = 0,
    dy = 0;
  // Fit the projected hull including perspective foreshortening. Use a sparse
  // subset of the stations, ignoring the free exhaust beyond the trailing edge.
  for (let k = 0; k < 3; k++) {
    l = b = Infinity;
    r = h = -Infinity;
    for (let i = 0; i < pts.length; i += 27) {
      const x = pts[i],
        y = pts[i + 1],
        z = pts[i + 2];
      const scale = distance / (distance - x * m[2] - y * m[6] - z * m[10]);
      const u = (x * m[0] + y * m[4] + z * m[8] + dx) * scale;
      const w = (x * m[1] + y * m[5] + z * m[9] + dy) * scale;
      l = Math.min(l, u);
      r = Math.max(r, u);
      b = Math.min(b, w);
      h = Math.max(h, w);
    }
    dx -= (r + l) * 0.45;
    dy -= (h + b) * 0.45;
  }
  const safeH = mobile ? Math.max(height * 0.44, height - 319) : height - Math.min(height * 0.33, 208);
  const wanted = Math.max((r - l) / aspect / (mobile ? 0.94 : 0.884), ((h - b) * height) / safeH);
  if (!span || !spin) span = wanted;
  else
    span += (Math.max(wanted, 5.65 / aspect, (3.53 * height) / safeH) - span) * (1 - Math.exp(-dt * 4));
  const size = span / zoom;
  camera.fov = 2 * Math.atan(size / (2 * distance));
  ship.position.set(
    dx,
    dy + size * (mobile ? 0.06 : 0.028) + (angle === 'hero' ? 0.018 * Math.sin(time * 1.45) : 0),
    -distance,
  );
  if (comparing) {
    // Each viewport shares the original mesh, lighting, animation and pose.
    // The sky renders once behind all five independently clipped cameras.
    ship.position.set(dx, dy, -distance);
    for (const { cam } of layers) {
      const ratio = (aspect * cam.viewport.width) / cam.viewport.height;
      const fit = Math.max((r - l) / ratio, h - b) / 0.927;
      cam.fov = 2 * Math.atan(fit / (2 * distance * zoom));
    }
  }
  scene.render();
}
const view = query.get('view');
if (Object.hasOwn(views, view)) {
  preset(view);
  yaw = goal;
  pitch = tilt;
  zoom = target;
}
ready.then(() => {
  sky = skybox(scene, true);
  scene.getMeshByName('orbit').layerMask = skyLayer;
  engine.runRenderLoop(render);
});

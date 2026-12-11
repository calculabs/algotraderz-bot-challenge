import * as THREE from './vendor/three/three.module.min.js';
import { createCraft } from './podium-craft.mjs';

const places = [
  { x: 0, z: 0.18, height: 0.88, heading: THREE.MathUtils.degToRad(177), color: '#ffb451' },
  { x: -5.12, z: -0.9, height: 0.5, heading: THREE.MathUtils.degToRad(174), color: '#8ee5f2' },
  { x: 5.12, z: -0.9, height: 0.32, heading: THREE.MathUtils.degToRad(-174), color: '#dc9078' },
];
const TAU = Math.PI * 2;
const IGNITION_HOLD_MS = 320;
const RING_SEGMENTS = 96;
function add(parent, geometry, material, x, y, z) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}
const solid = (color, metalness = 0.25) =>
  new THREE.MeshStandardMaterial({ color, metalness, roughness: 0.51 });
const lit = (color) => new THREE.MeshBasicMaterial({ color });
function seededRandom(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}

// Paint the reflection map like a dark studio: long narrow softboxes trace the curved panels.
function hangarLight() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#06090e';
  ctx.fillRect(0, 0, 1024, 512);
  function softbox(x, y, w, h, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(w, h);
    const g = ctx.createRadialGradient(0, 0, 0.36, 0, 0, 1);
    g.addColorStop(0, color);
    g.addColorStop(0.63, color);
    g.addColorStop(1, 'transparent');
    ctx.fillStyle = g;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  softbox(320, 145, 210, 34, '#eff6ff');
  softbox(750, 90, 170, 58, '#d0e3ff');
  softbox(55, 226, 140, 12, '#fff2d8');
  softbox(500, 236, 138, 8, '#aeceff');
  softbox(980, 165, 84, 40, '#849fc1');
  const texture = new THREE.CanvasTexture(canvas);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Bake the faint dust band once. Additive plasma then blends over an opaque night sky.
function nightSky() {
  const canvas = document.createElement('canvas');
  canvas.width = 896;
  canvas.height = 320;
  const ctx = canvas.getContext('2d'),
    pixels = ctx.createImageData(canvas.width, canvas.height);
  const random = seededRandom(2371);
  const field = Float32Array.from({ length: 128 * 128 }, random);
  const sample = (x, y) => {
    const ix = Math.floor(x),
      iy = Math.floor(y),
      xf = x - ix,
      yf = y - iy;
    const u = xf * xf * (3 - 2 * xf),
      v = yf * yf * (3 - 2 * yf);
    const at = (dx, dy) => field[((iy + dy) & 127) * 128 + ((ix + dx) & 127)];
    return (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v;
  };
  const dust = (x, y) =>
    0.48 * sample(x, y) +
    0.29 * sample(x * 2.13, y * 2.13) +
    0.15 * sample(x * 4.37, y * 4.37) +
    0.08 * sample(x * 9.1, y * 9.1);
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const u = x / canvas.width,
        v = y / canvas.height;
      const cloud = dust(3.2 + u * 13.8, 5.1 + v * 7.3);
      const wisp = (v - 0.27 + 0.21 * u - 0.2 * (cloud - 0.5)) / 0.105;
      const band = Math.exp(-wisp * wisp) * Math.exp(-Math.pow((u - 0.33) / 0.37, 2));
      const gas = band * Math.pow(Math.max(0, cloud - 0.28) * 2.0, 1.7);
      const haze = Math.exp(-Math.pow((v - 0.38) / 0.22, 2));
      const k = 4 * (y * canvas.width + x);
      pixels.data[k] = 3 + haze * 2 + gas * 25;
      pixels.data[k + 1] = 5 + haze * 4 + gas * 34;
      pixels.data[k + 2] = 10 + haze * 8 + gas * 48;
      pixels.data[k + 3] = 255;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function landscape(scene) {
  // A thin atmosphere catches the light beyond the terminator. The world stays in
  // perspective as the camera orbits inside the surrounding star field.
  const world = new THREE.Group();
  world.position.set(15.5, 5.2, -59.2);
  world.scale.setScalar(1.8);
  world.rotation.z = -0.27;
  const atmosphere = new THREE.ShaderMaterial({
    vertexShader: `varying vec3 vNormal, vView;
      void main() {
        vec4 mv=modelViewMatrix*vec4(position,1.);
        vNormal=normalize(normalMatrix*normal); vView=-mv.xyz;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: `varying vec3 vNormal, vView;
      void main() {
        vec3 n=normalize(vNormal), v=normalize(vView);
        vec3 light=normalize(vec3(-.77,.45,-.62));
        float sun=max(0.,dot(n,light));
        float rim=pow(1.-max(0.,dot(n,v)),2.6);
        float cloud=.72+.15*sin(43.*n.y+3.8*sin(7.*n.x+n.z*3.))+
                    .09*sin(86.*n.y+5.*sin(8.*n.x+2.*n.z));
        vec3 surface=vec3(.014,.026,.045)+sun*cloud*vec3(.16,.28,.49);
        vec3 air=rim*(.09+1.7*sun)*vec3(.39,.69,1.);
        gl_FragColor=vec4(surface+air,1.);
      }`,
  });
  add(world, new THREE.SphereGeometry(4.0, 112, 72), atmosphere, 0, 0, 0);
  const rings = new THREE.Group();
  rings.rotation.x = 1.44;
  for (const [inner, outer, opacity] of [
    [4.45, 4.54, 0.18],
    [4.65, 5.52, 0.13],
    [5.56, 5.73, 0.21],
    [5.86, 5.9, 0.27],
  ]) {
    add(
      rings,
      new THREE.RingGeometry(inner, outer, 192),
      new THREE.MeshBasicMaterial({
        color: '#8bacca',
        transparent: true,
        opacity,
        side: THREE.DoubleSide,
        depthWrite: false,
        fog: false,
      }),
      0,
      0,
      0,
    );
  }
  world.add(rings);
  scene.add(world);

  const random = seededRandom(188);
  const positions = [],
    colors = [],
    sizes = [];
  for (let i = 0; i < 9000; i++) {
    const angle = random() * TAU;
    const radius = 82 + random() * 14;
    const y =
      i % 3 === 0 ? (random() + random() + random() - 1.5) * 5.7 + 8 + 11 * Math.sin(angle) : random() * 48 - 3;
    positions.push(radius * Math.sin(angle), y, -radius * Math.cos(angle));
    const strength = 0.14 + Math.pow(random(), 4) * 0.73;
    colors.push(strength * (0.76 + random() * 0.24), strength * 0.86, strength);
    sizes.push(i % 91 === 0 ? 2.9 : 0.68 + random() * 0.85);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setAttribute('size', new THREE.Float32BufferAttribute(sizes, 1));
  const starlight = new THREE.ShaderMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `attribute float size; varying vec3 tint;
      void main(){ tint=color; gl_PointSize=size; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec3 tint;void main(){float r=length(gl_PointCoord-.5)*2.;
      gl_FragColor=vec4(tint,exp(-2.6*r*r)*(1.-smoothstep(.6,1.,r)));}`,
  });
  scene.add(new THREE.Points(g, starlight));

  const floorMaterial = solid('#090f19', 0.52);
  floorMaterial.envMapIntensity = 0.08;
  floorMaterial.roughness = 0.78;
  const floor = add(scene, new THREE.PlaneGeometry(170, 112), floorMaterial, 0, -0.06, 7);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  // Fine orbital tracks on the deck disappear into the dark.
  for (const radius of [8.7, 8.78, 13.4, 18.75, 18.84, 26.6]) {
    const track = add(
      scene,
      new THREE.RingGeometry(radius, radius + 0.014, 240),
      new THREE.MeshBasicMaterial({ color: '#293d50', transparent: true, opacity: 0.5, depthWrite: false }),
      1.4,
      -0.048,
      -3.3,
    );
    track.rotation.x = -Math.PI / 2;
  }
}

function platform(scene, place, active) {
  const group = new THREE.Group();
  group.position.set(place.x, 0, place.z);
  scene.add(group);
  const h = active ? place.height : 0.16;
  const height = 0.28 + 0.64 * h;
  const profile = [
    [0, 0.02],
    [1.45, 0.02],
    [1.54, 0.045],
    [1.57, 0.1],
    [1.52, height * 0.48],
    [1.57, height * 0.65],
    [1.78, height * 0.73],
    [1.84, height * 0.82],
    [1.85, height * 0.9],
    [1.81, height * 0.97],
    [1.72, height],
    [0, height],
  ];
  const shell = solid('#18212c', 0.76);
  shell.roughness = 0.28;
  const base = add(
    group,
    new THREE.LatheGeometry(
      profile.map(([r, y]) => new THREE.Vector2(r, y)),
      128,
    ),
    shell,
    0,
    0,
    0,
  );
  base.receiveShadow = true;
  base.castShadow = true;
  const trim = lit(active ? place.color : '#384855');
  const dark = lit('#1b2831');
  function ring(rad, width, level, material) {
    const m = add(
      group,
      new THREE.RingGeometry(rad - width, rad, RING_SEGMENTS, 1, -Math.PI / 2),
      material,
      0,
      level,
      0,
    );
    m.rotation.x = -Math.PI / 2;
    return m;
  }
  const edge = add(group, new THREE.TorusGeometry(1.824, 0.013, 8, 128), trim, 0, height * 0.955, 0);
  edge.rotation.x = -Math.PI / 2;
  ring(1.46, 0.05, height + 0.005, dark);
  const gauge = ring(1.46, 0.05, height + 0.009, trim);
  gauge.visible = false;
  const collar = add(
    group,
    new THREE.TorusGeometry(1.56, 0.012, 8, 128),
    lit(active ? '#617079' : '#25323c'),
    0,
    0.089,
    0,
  );
  collar.rotation.x = -Math.PI / 2;
  const marks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.016, 0.008, 0.071), lit('#71808b'), 60);
  const tick = new THREE.Object3D();
  for (let i = 0; i < 60; i++) {
    const a = (i * TAU) / 60;
    tick.position.set(Math.sin(a) * 1.61, height + 0.005, Math.cos(a) * 1.61);
    tick.rotation.y = a;
    tick.scale.z = i % 5 === 0 ? 1.45 : 0.62;
    tick.updateMatrix();
    marks.setMatrixAt(i, tick.matrix);
  }
  group.add(marks);
  return { group, gauge, base };
}

function disposeGroup(group) {
  const geometries = new Set(),
    materials = new Set();
  group.traverse((o) => {
    if (o.isInstancedMesh) o.dispose();
    if (o.geometry) geometries.add(o.geometry);
    if (o.material) for (const m of [].concat(o.material)) materials.add(m);
  });
  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => {
    m.map?.dispose();
    m.dispose();
  });
  group.removeFromParent();
}

export function createArena(host, openShip, showTrader) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65));
  renderer.setClearColor(0x04070d);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  host.prepend(canvas);
  const scene = new THREE.Scene();
  scene.background = nightSky();
  scene.environment = hangarLight();
  scene.fog = new THREE.FogExp2('#040812', 0.034);
  scene.add(new THREE.HemisphereLight('#a9c1e4', '#182233', 0.95));
  const sun = new THREE.DirectionalLight('#fff1dc', 2.85);
  sun.position.set(-4, 10, 5);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 6, bottom: -6, near: 1, far: 26 });
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.015;
  scene.add(sun);
  const fill = new THREE.DirectionalLight('#80baff', 3.9);
  fill.position.set(5, 4, -4);
  scene.add(fill);
  landscape(scene);
  const camera = new THREE.PerspectiveCamera(27, 1, 0.1, 150);
  const deck = new THREE.Group();
  scene.add(deck);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const tag = host.querySelector('.ship-tag');
  const canopy = new THREE.Vector3();
  let hitTargets = [];
  let entries = [],
    signature,
    solo = false,
    yaw = 0,
    drag = null,
    tappedPlace,
    frame = 0,
    visible = false;
  let lastFrame = 0,
    poseTime = 0,
    hovered,
    plateFocus,
    readoutEntry;
  function activePlace() {
    return hovered ?? plateFocus;
  }
  function updateReadout() {
    const engaged = activePlace();
    readoutEntry = entries.find(({ i }) => i === (engaged ?? 0));
    showTrader(readoutEntry?.i, engaged !== undefined);
  }
  function setHover(index) {
    if (index === hovered) return;
    hovered = index;
    updateReadout();
    render(performance.now());
    schedule();
  }
  function render(time = 0) {
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    const aspect = w / h;
    const span = solo ? 8.6 : 15;
    const distance = Math.max(
      solo ? 9.3 : 11,
      span / (2 * Math.tan(THREE.MathUtils.degToRad(27) / 2) * aspect),
    );
    camera.position.set(Math.sin(yaw) * distance, 2.9 + distance * 0.035, Math.cos(yaw) * distance);
    camera.lookAt(0, solo ? 2.4 : 1.92, 0);
    // On narrow screens the card needs a clear strip under the orbit controls.
    const headerRoom = THREE.MathUtils.clamp(640 - w, 0, 40);
    camera.setViewOffset(w, h, 0, -headerRoom, w, h);
    const dt = Math.min(0.08, Math.max(0, (time - poseTime) / 1000));
    poseTime = time;
    const seconds = motion.matches ? 0 : time / 1000;
    for (const entry of entries) {
      const { ship, spill, place, i, updateEngines } = entry;
      const target = i === activePlace() ? 1 : 0;
      entry.throttle = motion.matches
        ? target
        : THREE.MathUtils.damp(entry.throttle, target, target ? 6.2 : 4.8, dt);
      const throttle = entry.throttle;
      const bank = motion.matches ? 0 : throttle;
      const igniting = drag?.ignited && !drag.moved && hovered === i ? 1 : 0;
      entry.boost = motion.matches ? igniting : THREE.MathUtils.damp(entry.boost, igniting, igniting ? 8 : 5, dt);
      const boost = entry.boost;
      // All noses point downrange (-Z). The outer ships toe in from that shared heading.
      const heading = place.heading;
      const direction = Math.sign(heading);
      let lift, pitch, roll, advance, idleThrust;
      if (i === 0) {
        // The leader tips its nose up just before rising, then settles back onto thrust.
        const phase = seconds * TAU / 5.6;
        const rise = motion.matches ? 0 : Math.sin(phase);
        const noseLift = motion.matches ? 0 : Math.sin(phase + 0.52);
        lift = 1.55 + 0.23 * rise + 0.36 * bank;
        pitch = -0.30 - 0.105 * noseLift - 0.10 * bank;
        roll = 0.025 + 0.10 * bank;
        advance = 0.05 * rise + 0.23 * bank;
        idleThrust = 0.10 + 0.09 * noseLift;
      } else {
        // Both challengers lean into the centre. Each makes a short feint, then holds back.
        const beat = seconds * TAU / (i === 1 ? 3.8 : 4.3) + 2.6 * i;
        const feint = motion.matches ? 0 : ((1 + Math.cos(beat)) / 2) ** 4;
        lift = 0.99 + 0.035 * feint + 0.26 * bank;
        pitch = -0.23 + 0.035 * feint - 0.03 * bank;
        roll = -direction * (0.13 + 0.045 * feint + 0.18 * bank);
        advance = 0.15 + 0.14 * feint + 0.29 * bank;
        idleThrust = 0.06 + 0.17 * feint;
      }
      // Size the lift in screen pixels so the held hull clears a thumb even on a narrow phone.
      const depth = distance - place.x * Math.sin(yaw) - place.z * Math.cos(yaw);
      const unitsPerPixel = 2 * depth * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / h;
      lift += boost * Math.min(72, h * 0.27) * unitsPerPixel;
      pitch -= boost * 0.42;
      ship.scale.setScalar((i === 0 ? 1.18 : 1.01) * (1 + boost * 0.22));
      ship.position.set(Math.sin(heading) * advance, place.height * 0.66 + lift, Math.cos(heading) * advance);
      const yawOnHover = direction * 0.018;
      ship.rotation.set(pitch, heading + bank * yawOnHover, roll, 'YXZ');
      spill.position.x = -Math.sin(heading) * 0.74;
      spill.position.z = -Math.cos(heading) * 0.42;
      spill.scale.setScalar(1 + boost * 0.65);
      updateEngines(idleThrust + (1 - idleThrust) * throttle + boost * 1.5, seconds, bank);
    }
    renderer.render(scene, camera);
    // Project the moving canopy after Three has updated its world matrix. The
    // card stays upright in CSS pixels, including on high-DPI touchscreens.
    if (readoutEntry) {
      canopy.set(0, 0.63, -0.12).applyMatrix4(readoutEntry.ship.matrixWorld).project(camera);
      const x = (canopy.x + 1) * w / 2;
      const y = (1 - canopy.y) * h / 2;
      const width = tag.offsetWidth, height = tag.offsetHeight;
      const left = THREE.MathUtils.clamp(x - width / 2, 8, w - width - 8);
      const top = Math.max(8, y - height - (w < 520 ? 16 : 30));
      tag.style.transform = `translate3d(${left.toFixed(1)}px,${top.toFixed(1)}px,0)`;
      tag.style.setProperty('--pin-x', `${(x - left).toFixed(1)}px`);
      tag.style.setProperty('--stem', `${Math.max(0, y - top - height).toFixed(1)}px`);
    }
  }
  function tick(time) {
    frame = 0;
    if (time - lastFrame >= 15) {
      render(time);
      lastFrame = time;
    }
    schedule();
  }
  function schedule() {
    if (!frame && visible && !document.hidden && !motion.matches && entries.length)
      frame = requestAnimationFrame(tick);
  }
  function visibility() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    if (!document.hidden && visible) {
      render(performance.now());
      schedule();
    }
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    visibility();
  }).observe(host);
  new ResizeObserver(() => {
    renderer.setSize(host.clientWidth, host.clientHeight, false);
    render(performance.now());
  }).observe(host);
  document.addEventListener('visibilitychange', visibility);
  motion.addEventListener('change', visibility);
  function pick(e) {
    const rect = canvas.getBoundingClientRect();
    pointer.set(
      ((e.clientX - rect.left) * 2) / rect.width - 1,
      1 - ((e.clientY - rect.top) * 2) / rect.height,
    );
    ray.setFromCamera(pointer, camera);
    const hit = ray.intersectObjects(hitTargets, false)[0];
    let object = hit?.object;
    while (object && object.parent !== deck) object = object.parent;
    return object?.userData.place;
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (drag || !e.isPrimary || e.button !== 0) return;
    tappedPlace = undefined;
    drag = { started: performance.now(), id: e.pointerId, x: e.clientX, y: e.clientY, yaw, moved: false };
    setHover(pick(e));
    if (e.pointerType === 'touch' && hovered !== undefined) {
      drag.timer = setTimeout(() => {
        drag.ignited = true;
        render(performance.now());
        schedule();
      }, IGNITION_HOLD_MS);
    }
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('dragging');
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) {
      const index = pick(e);
      setHover(index);
      canvas.classList.toggle(
        'over-craft',
        entries.some((entry) => entry.i === index && entry.linked),
      );
      return;
    }
    if (drag.id !== e.pointerId) return;
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 5) drag.moved = true;
    if (!drag.moved) return;
    clearTimeout(drag.timer);
    setHover(undefined);
    yaw = (drag.yaw - ((e.clientX - drag.x) / host.clientWidth) * Math.PI) % TAU;
    render(performance.now());
  });
  canvas.addEventListener('pointerup', (e) => {
    if (drag?.id !== e.pointerId) return;
    clearTimeout(drag.timer);
    if (
      !drag.moved &&
      (e.pointerType !== 'touch' || performance.now() - drag.started < IGNITION_HOLD_MS)
    ) {
      tappedPlace = pick(e);
    }
  });
  // Open on click so the tap that selected the ship can't also hit the dialog.
  canvas.addEventListener('click', () => {
    if (tappedPlace !== undefined) openShip(tappedPlace);
    tappedPlace = undefined;
  });
  canvas.addEventListener('pointerleave', () => {
    setHover(undefined);
    canvas.classList.remove('over-craft');
  });
  canvas.addEventListener('lostpointercapture', (e) => {
    if (drag?.id !== e.pointerId) return;
    clearTimeout(drag.timer);
    if (e.pointerType === 'touch' || drag?.moved) setHover(undefined);
    drag = null;
    canvas.classList.remove('dragging');
  });
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    host.closest('.arena').classList.remove('rendered');
    visible = false;
    visibility();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    host.closest('.arena').classList.add('rendered');
    renderer.shadowMap.needsUpdate = true;
    visible = host.getBoundingClientRect().bottom > 0;
    visibility();
  });
  return {
    focusPlace(index) {
      if (index === plateFocus) return;
      plateFocus = index;
      updateReadout();
      render(performance.now());
      schedule();
    },
    orbit(step) {
      yaw = (yaw + step) % TAU;
      render(performance.now());
    },
    update(rows, champion) {
      const key = JSON.stringify([champion, rows.map((r) => [r.name, r.url])]);
      if (key !== signature) {
        signature = key;
        hovered = plateFocus = undefined;
        solo = champion;
        for (const obj of [...deck.children]) disposeGroup(obj);
        entries = [];
        hitTargets = [];
        for (const [i, place] of places.entries()) {
          if (solo && i > 0) break;
          const row = rows[i];
          const { group, gauge, base } = platform(deck, place, !!row);
          if (!row) continue;
          group.userData.place = i;
          const { ship, spill, updateEngines } = createCraft(place.color, row.name || '', i + 1);
          // The same pick volume spans the resting and banked poses, so lifting a ship
          // cannot move its click target away from a stationary pointer.
          const hit = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), new THREE.MeshBasicMaterial());
          hit.material.visible = false;
          hit.scale.set(i === 0 ? 2.2 : 1.82, i === 0 ? 1.18 : 0.85, 1.45);
          hit.position.y = place.height * 0.66 + (i === 0 ? 1.75 : 1.22);
          group.add(hit);
          hitTargets.push(hit, base);
          group.add(ship, spill);
          spill.position.y = 0.28 + 0.64 * place.height + 0.015;
          ship.traverse((o) => {
            if (o.isMesh && !o.material.transparent) o.castShadow = true;
          });
          entries.push({ ship, spill, place, i, gauge, updateEngines, throttle: 0, boost: 0, linked: !!row.url });
        }
        renderer.shadowMap.needsUpdate = true;
      }
      updateReadout();
      for (const { i, gauge } of entries) {
        const dd = rows[i].drawdown;
        gauge.visible = Number.isFinite(dd?.cushion) && dd.mll > 0;
        if (gauge.visible) {
          const fraction = THREE.MathUtils.clamp(dd.cushion / dd.mll, 0, 1);
          gauge.geometry.setDrawRange(0, Math.round(fraction * RING_SEGMENTS) * 6);
        }
      }
      render(performance.now());
      schedule();
    },
  };
}

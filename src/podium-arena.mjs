import { worldCamera } from './world-camera.mjs';
import { craftKey } from './fleet.mjs';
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

  // The deck and its tracks drop away when the champion leaves for open space.
  const ground = new THREE.Group();
  scene.add(ground);
  const floorMaterial = solid('#090f19', 0.52);
  floorMaterial.envMapIntensity = 0.08;
  floorMaterial.roughness = 0.78;
  const floor = add(ground, new THREE.PlaneGeometry(170, 112), floorMaterial, 0, -0.06, 7);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  // Fine orbital tracks on the deck disappear into the dark.
  for (const radius of [8.7, 8.78, 13.4, 18.75, 18.84, 26.6]) {
    const track = add(
      ground,
      new THREE.RingGeometry(radius, radius + 0.014, 240),
      new THREE.MeshBasicMaterial({ color: '#293d50', transparent: true, opacity: 0.5, depthWrite: false }),
      1.4,
      -0.048,
      -3.3,
    );
    track.rotation.x = -Math.PI / 2;
  }
  return ground;
}

// Star streaks rush past the champion along +Z, the way its exhaust points. Each streak
// wraps from far ahead to behind the camera, so the flight never ends. `travel` is the
// integrated distance, which lets the warp factor ramp without the field jumping.
const WARP_SPEED = 64;
function hyperspace(scene, seed = 9157) {
  const random = seededRandom(seed);
  const count = 1500;
  const positions = [],
    ends = [],
    speeds = [],
    lengths = [],
    tints = [];
  const cool = new THREE.Color('#cfe1ff'),
    warm = new THREE.Color('#ffd29a');
  for (let i = 0; i < count; i++) {
    // Keep a clear tube around the hull, then thin out toward the edge of the field.
    const angle = random() * TAU;
    const radius = 2.3 + Math.pow(random(), 1.7) * 42;
    const x = Math.cos(angle) * radius,
      y = 2.35 + Math.sin(angle) * radius * 0.78;
    const z = random(),
      speed = 0.65 + random() * 0.7,
      length = 3 + random() * 11;
    const tint = (random() < 0.08 ? warm : cool).clone().multiplyScalar(0.3 + Math.pow(random(), 2) * 0.85);
    for (const end of [0, 1]) {
      positions.push(x, y, z);
      ends.push(end);
      speeds.push(speed);
      lengths.push(length);
      tints.push(tint.r, tint.g, tint.b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('aEnd', new THREE.Float32BufferAttribute(ends, 1));
  g.setAttribute('aSpeed', new THREE.Float32BufferAttribute(speeds, 1));
  g.setAttribute('aLength', new THREE.Float32BufferAttribute(lengths, 1));
  g.setAttribute('aTint', new THREE.Float32BufferAttribute(tints, 3));
  const uniforms = { travel: { value: 0 }, warp: { value: 0 } };
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `uniform float travel,warp;
      attribute float aEnd,aSpeed,aLength; attribute vec3 aTint;
      varying vec3 tint; varying float glow;
      const float AHEAD=-118.,BEHIND=28.;
      void main(){
        float span=BEHIND-AHEAD;
        float head=AHEAD+mod(position.z*span+travel*aSpeed,span);
        float z=head-aEnd*aLength*(.03+warp);
        vec4 world=modelMatrix*vec4(position.xy,z,1.);
        float d=distance(world.xyz,cameraPosition);
        float arrive=smoothstep(AHEAD,AHEAD+38.,head)*(1.-smoothstep(BEHIND-10.,BEHIND,head));
        glow=arrive*smoothstep(1.2,5.,d)*exp(-d*.011)*(1.-aEnd)*min(1.,.25+warp);
        tint=aTint;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader: `varying vec3 tint; varying float glow;
      void main(){ gl_FragColor=vec4(tint,glow); }`,
  });
  const streaks = new THREE.LineSegments(g, material);
  streaks.frustumCulled = false;
  streaks.visible = false;
  scene.add(streaks);
  return { streaks, uniforms };
}

// Out in open space a ship holds a straight course and weaves gently in the stream,
// banking into each drift. A faint rumble rides on top, stronger at a faster warp.
function cruise(ship, seconds, still, warp, phase = 0, boost = 0) {
  const t = seconds + phase;
  const weave = still ? 0 : Math.sin((t * TAU) / 7.4);
  const swell = still ? 0 : Math.sin((t * TAU) / 5.1 + 0.8);
  const lean = still ? 0 : Math.cos((t * TAU) / 7.4);
  const rumble = still ? 0 : 0.006 * Math.min(warp, 1) * Math.sin(t * 71) * Math.sin(t * 23);
  ship.scale.setScalar(1.24);
  ship.position.set(0.34 * weave, 2.2 + 0.16 * swell + rumble, -0.18 + 0.2 * Math.min(warp, 1.3));
  ship.rotation.set(-0.05 - 0.05 * swell - 0.06 * boost, Math.PI - 0.05 * lean, 0.2 * lean + rumble * 4, 'YXZ');
}

// The runners-up chase in their own windows, on slower lanes than the champion.
const CHASE_PACE = { 1: 0.5, 2: 0.36 };
const CHASE_THRUST = { 1: 0.62, 2: 0.5 };
function chaseLane(row, i, sky, env) {
  const scene = new THREE.Scene();
  scene.background = sky;
  scene.environment = env;
  scene.add(new THREE.HemisphereLight('#a9c1e4', '#182233', 0.95));
  const key = new THREE.DirectionalLight('#fff1dc', 2.6);
  key.position.set(-4, 10, 5);
  const rim = new THREE.DirectionalLight('#80baff', 3.6);
  rim.position.set(5, 4, -4);
  scene.add(key, rim);
  const lane = hyperspace(scene, 9157 + 811 * i);
  lane.streaks.visible = true;
  const { ship, spill, fit, updateEngines, setTelemetry } = createCraft(row, i + 1);
  disposeGroup(spill);
  scene.add(ship);
  return { i, scene, lane, ship, fit, updateEngines, setTelemetry, camera: new THREE.PerspectiveCamera(27, 1, 0.1, 150) };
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

// Shared studio lighting, geometry and disposal for the opening fleet.
export { hangarLight, nightSky, landscape, platform, places, seededRandom, disposeGroup };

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
  const sky = nightSky(),
    env = hangarLight();
  scene.background = sky;
  scene.environment = env;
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
  const ground = landscape(scene);
  const flight = hyperspace(scene);
  let chase = [],
    chaseRenderer;
  const chaseSeen = new Set();
  const chaseWatch = new IntersectionObserver((list) => {
    for (const e of list) e.isIntersecting ? chaseSeen.add(e.target) : chaseSeen.delete(e.target);
    visibility();
  });
  const chaseSize = new THREE.Vector2();
  let warp = 0;
  const camera = new THREE.PerspectiveCamera(27, 1, 0.1, 150);
  const deck = new THREE.Group();
  scene.add(deck);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const tags = host.querySelectorAll('.ship-tag');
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
    plateFocus;
  const controls = worldCamera(host, {
    tiltRange: [-0.14, 1.08],
    zoomRange: [0.76, 1.65],
    turn(step) {
      yaw = (yaw + step * Math.PI / 12) % TAU;
      render(performance.now());
    },
    resetYaw() { yaw = solo ? 0.5 : 0; },
    redraw: () => render(performance.now()),
    cancelDrag() {
      if (drag) clearTimeout(drag.timer);
      drag = null;
      tappedPlace = undefined;
      canvas.classList.remove('dragging');
      setHover(undefined);
    },
  });
  function positionCamera(view, distance, aimY) {
    const rise = 2.9 + distance * 0.035 - aimY;
    const radius = Math.hypot(distance, rise) / controls.zoom;
    // Keep the camera above the deck at long mobile viewing distances.
    const angle = Math.max(Math.asin((0.4 - aimY) / radius), Math.atan2(rise, distance) + controls.tilt);
    const flat = radius * Math.cos(angle);
    view.position.set(Math.sin(yaw) * flat, aimY + radius * Math.sin(angle), Math.cos(yaw) * flat);
    view.lookAt(0, aimY, 0);
    return radius;
  }
  function activePlace() {
    return hovered ?? plateFocus;
  }
  function updateReadout() {
    const index = activePlace();
    showTrader(index, index !== undefined);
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
    const radius = positionCamera(camera, distance, solo ? 2.4 : 1.92);
    // On narrow screens the card needs a clear strip under the orbit controls.
    const headerRoom = THREE.MathUtils.clamp(640 - w, 0, 40);
    camera.setViewOffset(w, h, 0, -headerRoom, w, h);
    const dt = Math.min(0.08, Math.max(0, (time - poseTime) / 1000));
    poseTime = time;
    const seconds = motion.matches ? 0 : time / 1000;
    if (solo) {
      // Engaging the champion pushes the jump a little harder.
      const champ = entries[0];
      const surge = 1 + 0.3 * (champ?.throttle ?? 0) + 0.7 * (champ?.boost ?? 0);
      warp = motion.matches ? 1 : THREE.MathUtils.damp(warp, surge, warp < 0.9 ? 1.5 : 3, dt);
      if (!motion.matches) flight.uniforms.travel.value = (flight.uniforms.travel.value + dt * WARP_SPEED * warp) % 1e5;
      flight.uniforms.warp.value = warp;
    }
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
      if (solo) {
        cruise(ship, seconds, motion.matches, warp, 0, boost);
        updateEngines(0.95 + 0.35 * Math.min(warp, 1) + 0.45 * throttle + boost * 1.2, seconds, 0.4 + 0.3 * throttle);
        continue;
      }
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
      const depth = radius - place.x * Math.sin(yaw) - place.z * Math.cos(yaw);
      const unitsPerPixel = 2 * depth * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / h;
      lift += boost * Math.min(72, h * 0.27) * unitsPerPixel;
      pitch -= boost * 0.42;
      ship.scale.setScalar(entry.fit.scale * (i === 0 ? 1.18 : 1.01) * (1 + boost * 0.22));
      ship.position.set(Math.sin(heading) * advance, place.height * 0.66 + lift + entry.fit.clearance, Math.cos(heading) * advance);
      const yawOnHover = direction * 0.018;
      ship.rotation.set(pitch, heading + bank * yawOnHover, roll, 'YXZ');
      spill.position.x = -Math.sin(heading) * 0.74;
      spill.position.z = -Math.cos(heading) * 0.42;
      spill.scale.setScalar(1 + boost * 0.65);
      updateEngines(idleThrust + (1 - idleThrust) * throttle + boost * 1.5, seconds, bank);
    }
    renderer.render(scene, camera);
    renderChase(seconds, dt);
    // Project the canopies in rank order so the leader keeps its card when
    // two ships line up during an orbit.
    const occupied = [];
    for (const entry of entries) {
      const card = tags[entry.i];
      canopy.set(0, entry.fit.tagHeight, -0.12).applyMatrix4(entry.ship.matrixWorld).project(camera);
      const rect = pinTag(card, canopy, w, h, entry.i !== 0);
      const blocked = Math.abs(canopy.x) > 1.05 || occupied.some(r =>
        r.right + 4 > rect.left && r.left < rect.right + 4 &&
        r.bottom + 4 > rect.top && r.top < rect.bottom + 4
      );
      card.style.visibility = blocked ? 'hidden' : 'visible';
      if (!blocked) occupied.push(rect);
    }
  }
  // Hang a card over a projected canopy. It stays upright in CSS pixels, including on
  // high-DPI touchscreens, and clamps inside its view.
  function pinTag(card, point, w, h, side = false, chase = false) {
    const x = (point.x + 1) * w / 2;
    const y = (1 - point.y) * h / 2;
    const width = card.offsetWidth, height = card.offsetHeight;
    const margin = !solo && w < 520 ? 3 : 8;
    const left = THREE.MathUtils.clamp(x - width / 2, margin, w - width - margin);
    // Stagger the gold card above the blue ones on phones.
    const gap = solo ? (w < 520 ? 16 : 30)
      : side ? (w < 520 ? 14 : 25) : (w < 460 ? 60 : 30);
    // Tall hulls can push the leader card into the orbit hint on phones.
    const underTools = !chase && (w < 640 || left + width > w - 250 || left < 120);
    const top = Math.max(underTools ? (w < 490 ? 43 : 48) : 8, y - height - gap);
    card.style.transform = `translate3d(${left.toFixed(1)}px,${top.toFixed(1)}px,0)`;
    card.style.setProperty('--pin-x', `${(x - left).toFixed(1)}px`);
    card.style.setProperty('--stem', `${Math.max(0, y - top - height).toFixed(1)}px`);
    return { left, top, right: left + width, bottom: top + height };
  }
  function tick(time) {
    frame = 0;
    if (time - lastFrame >= 15) {
      render(time);
      lastFrame = time;
    }
    schedule();
  }
  // One offscreen renderer draws both chase windows, then copies each frame into its
  // window's 2D canvas, so the runners-up cost one extra WebGL context, not two.
  function renderChase(seconds, dt) {
    if (!chase.length || !chaseSeen.size) return;
    if (!chaseRenderer) {
      chaseRenderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
      chaseRenderer.setClearColor(0x04070d);
      chaseRenderer.toneMapping = THREE.ACESFilmicToneMapping;
      chaseRenderer.toneMappingExposure = 1.04;
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    for (const lane of chase) {
      const { canvas, ctx, camera: view, i } = lane;
      if (!ctx || !chaseSeen.has(canvas)) continue;
      const w = Math.round(canvas.clientWidth * dpr),
        h = Math.round(canvas.clientHeight * dpr);
      if (!w || !h) continue;
      if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
      chaseRenderer.getSize(chaseSize);
      if (chaseSize.x !== w || chaseSize.y !== h) chaseRenderer.setSize(w, h, false);
      // The runners punch in with the champion, then settle onto their slower lanes.
      const pace = CHASE_PACE[i] * Math.min(warp, 1);
      const uniforms = lane.lane.uniforms;
      if (!motion.matches) uniforms.travel.value = (uniforms.travel.value + dt * WARP_SPEED * pace) % 1e5;
      uniforms.warp.value = pace;
      cruise(lane.ship, seconds, motion.matches, pace, i * 2.3);
      lane.updateEngines(CHASE_THRUST[i], seconds, 0.4);
      const aspect = w / h;
      const distance = Math.max(6.6, 6.4 / (2 * Math.tan(THREE.MathUtils.degToRad(27) / 2) * aspect));
      view.aspect = aspect;
      view.updateProjectionMatrix();
      positionCamera(view, distance, 2.62);
      chaseRenderer.render(lane.scene, view);
      ctx.drawImage(chaseRenderer.domElement, 0, 0, w, h);
      if (lane.tag) {
        canopy.set(0, lane.fit.tagHeight, -0.12).applyMatrix4(lane.ship.matrixWorld).project(view);
        pinTag(lane.tag, canopy, canvas.clientWidth, canvas.clientHeight, false, true);
      }
    }
  }
  function schedule() {
    if (!frame && (visible || chaseSeen.size) && !document.hidden && !motion.matches && entries.length)
      frame = requestAnimationFrame(tick);
  }
  function visibility() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    if (!document.hidden && (visible || chaseSeen.size)) {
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
    drag = { started: performance.now(), id: e.pointerId, x: e.clientX, y: e.clientY, yaw, tilt: controls.tilt, moved: false };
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
    controls.drag(drag.tilt, e.clientY - drag.y);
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
    update(rows, champion, chaseCanvases = []) {
      const key = JSON.stringify([champion, rows.map(craftKey)]);
      if (key !== signature) {
        signature = key;
        hovered = plateFocus = undefined;
        if (solo !== champion) {
          // Open the flight on a three-quarter view; the podium returns to straight on.
          solo = champion;
          controls.reset();
          warp = 0;
        }
        ground.visible = !solo;
        flight.streaks.visible = solo;
        for (const obj of [...deck.children]) disposeGroup(obj);
        entries = [];
        hitTargets = [];
        for (const [i, place] of places.entries()) {
          if (solo && i > 0) break;
          const row = rows[i];
          // The champion flies free of the deck, so it gets no platform or loss gauge.
          const { group, gauge, base } = solo ? { group: new THREE.Group() } : platform(deck, place, !!row);
          if (solo) deck.add(group);
          if (!row) continue;
          group.userData.place = i;
          const { ship, spill, fit, updateEngines, setTelemetry } = createCraft(row, i + 1);
          // The same pick volume spans the resting and banked poses, so lifting a ship
          // cannot move its click target away from a stationary pointer.
          const hit = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), new THREE.MeshBasicMaterial());
          hit.material.visible = false;
          hit.scale.set(i === 0 ? 2.2 : 1.82, i === 0 ? 1.18 : 0.85, 1.45);
          hit.position.y = place.height * 0.66 + (i === 0 ? 1.75 : 1.22);
          group.add(hit);
          hitTargets.push(hit, ...(base ? [base] : []));
          group.add(ship);
          if (!solo) group.add(spill);
          else disposeGroup(spill);
          spill.position.y = 0.28 + 0.64 * place.height + 0.015;
          ship.traverse((o) => {
            if (o.isMesh && !o.material.transparent) o.castShadow = true;
          });
          entries.push({ ship, spill, fit, place, i, gauge, updateEngines, setTelemetry, throttle: 0, boost: 0, linked: !!row.url });
        }
        renderer.shadowMap.needsUpdate = true;
        for (const lane of chase) disposeGroup(lane.scene);
        chase = solo ? rows.slice(1, 3).map((row, k) => row && chaseLane(row, k + 1, sky, env)).filter(Boolean) : [];
      }
      // The page may rebuild the chase windows, so rebind whenever their canvases change.
      if (chase.some((lane, k) => lane.canvas !== chaseCanvases[k]) || chaseSeen.size > chaseCanvases.length) {
        chaseWatch.disconnect();
        chaseSeen.clear();
        chase.forEach((lane, k) => {
          lane.canvas = chaseCanvases[k];
          lane.ctx = lane.canvas?.getContext('2d');
          lane.tag = lane.canvas?.parentElement.querySelector('.ship-tag');
          if (lane.canvas) chaseWatch.observe(lane.canvas);
        });
      }
      updateReadout();
      for (const lane of chase) lane.setTelemetry(rows[lane.i]);
      for (const { i, gauge, setTelemetry } of entries) {
        setTelemetry(rows[i]);
        if (!gauge) continue;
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

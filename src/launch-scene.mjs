import * as T from './vendor/three/three.module.min.js';
import {
  hangarLight,
  nightSky,
  landscape,
  platform,
  places,
  disposeGroup,
  seededRandom,
} from './podium-arena.mjs';
import { createCraft } from './podium-craft.mjs';
import { fleetRows } from './launch-bay.mjs';

const { lerp, damp, clamp, smoothstep } = T.MathUtils;
const TAU = Math.PI * 2;
const rand = seededRandom(7368);
function horizon(sky) {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 1024;
  const g = c.getContext('2d');
  g.drawImage(sky.image, 0, 0, c.width, c.height);
  function glow(x, y, r, rgb, v, sy = 1) {
    g.save();
    g.translate(x, y);
    g.scale(1, sy);
    const grad = g.createRadialGradient(0, 0, 0, 0, 0, r);
    for (const [k, a] of [
      [0, 1],
      [0.1, 0.85],
      [0.42, 0.29],
      [1, 0],
    ])
      grad.addColorStop(k, `rgba(${rgb},${v * a})`);
    g.fillStyle = grad;
    g.fillRect(-r, -r, r * 2, r * 2);
    g.restore();
  }
  for (let i = 0; i < 2450; i++) {
    const x = rand() * 2048,
      y = rand() * 430;
    g.fillStyle = 'rgba(216,235,255,' + (0.2 + rand() * 0.75) + ')';
    g.fillRect(x, y, rand() * 2.4, rand() * 2.4);
    if (i % 67 === 0) glow(x, y, 10, '118,169,255', 0.65);
  }
  // A huge blue limb, lit along one edge by the rising sun.
  const radius = 5180,
    center = 1120;
  const rim = (x) => radius + 191 - Math.sqrt(radius ** 2 - (x - center) ** 2);
  const grad = g.createRadialGradient(center, 5371, 0, center, 5371, 5480);
  for (const [h, clr] of [
    [-600, '#01030a'],
    [-140, '#051023'],
    [-68, '#102348'],
    [-18, '#245483'],
    [-5, '#498ecf'],
    [0, '#bef6ff'],
    [3, '#64c9ff'],
    [9, '#3d97fcbd'],
    [34, '#1c6ecb6e'],
    [123, '#1555cf16'],
    [300, '#03071500'],
  ])
    grad.addColorStop((radius + h) / 5480, clr);
  g.fillStyle = grad;
  g.fillRect(0, 0, 2048, 1024);
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4900; i++) {
    const x = rand() * 2048,
      y = rim(x) + 6 + rand() ** 1.3 * 170;
    if (Math.cos(x * 0.027 + Math.sin(y * 0.13) * 2) + Math.sin(y * 0.09 + x * 0.02) > 0.05)
      glow(x, y, 6 + rand() * 37, '100,175,249', rand() * 0.1, 0.04 + rand() * 0.15);
  }
  const sun = 550,
    y = rim(sun);
  glow(sun, y, 330, '255,125,39', 0.44, 0.55);
  glow(sun, y, 100, '255,155,73', 0.93, 0.77);
  glow(sun, y, 540, '254,199,130', 0.75, 0.015);
  glow(sun, y, 44, '255,252,203', 1, 0.48);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

function buildDock(scene) {
  const dock = new T.Group();
  scene.add(dock);
  const floor = new T.Mesh(
    new T.PlaneGeometry(75, 32),
    new T.ShaderMaterial({
      uniforms: { scan: { value: -10 }, fade: { value: 1 } },
      vertexShader: `varying vec2 at;void main(){at=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 at;uniform float scan,fade;
  float line(float d,float w){return 1.-smoothstep(w,w+max(fwidth(d),.001),abs(d));}
  void main(){
    vec2 p=vec2(at.x,5.-at.y);
    float r=length(p);
    vec2 q=abs(mod(p+1.,2.)-1.);
    vec3 col=vec3(.025,.049,.083)+vec3(.042,.064,.084)*exp(-abs(p.y+8.)*.13);
    col+=vec3(.02,.029,.042)*sin(dot(floor(p/2.),vec2(18.,52.)));
    col*=1.-.78*line(1.-max(q.x,q.y),.008);
    col+=vec3(.06,.13,.17)*line(1.-max(q.x,q.y),.002);
    float rails=abs(p.x)-8.45;
    float deck=abs(p.x)-3.;
    col+=vec3(.1,.27,.41)*(.35*line(rails,.16)+line(rails+.15,.01)+line(rails-.15,.01)+.45*line(deck,.01));
    col+=vec3(.1,.24,.30)*(.7*line(r-8.,.009)+.42*line(r-8.15,.01)+.24*line(mod(r,2.),.006));
    float marks=step(.84,fract(p.y*.96));
    col+=vec3(.3,.49,.64)*marks*(line(rails-.3,.045)+.54*line(deck-.055,.038));
    float front=p.y-scan+.038*p.x*p.x;
    col+=vec3(.08,.58,.68)*fade*(.85*line(front,.018)+.32*exp(-abs(front)*3.)+.32*exp(-abs(front)*1.2)*step(front,0.));
    col+=vec3(.1,.28,.41)*exp(-abs(p.y+11.));
    col*=.94+.06*fract(sin(dot(floor(p*130.),vec2(12.3,33.8)))*4433.);
    gl_FragColor=vec4(col,1.);
  }`,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = 5;
  dock.add(floor);
  // Structural ribs, landing rail panels and inset lamp strips are batched by finish.
  const steel = new T.MeshStandardMaterial({
    color: '#283647',
    roughness: 0.41,
    metalness: 0.81,
    envMapIntensity: 0.29,
  });
  const dark = new T.MeshStandardMaterial({ color: '#0c1722', metalness: 0.68, roughness: 0.55 });
  const lit = (color) => new T.MeshBasicMaterial({ color, toneMapped: false });
  const ice = lit('#ade7ff'),
    amber = lit('#ff964f'),
    slate = lit('#344d62'),
    black = lit('#050a0e');
  const parts = new Map();
  const box = (mat, x, y, z, w, h, d, tilt = 0) => {
    const ref = new T.Object3D();
    ref.position.set(x, y, z);
    ref.scale.set(w, h, d);
    ref.rotation.z = tilt;
    ref.updateMatrix();
    if (!parts.has(mat)) parts.set(mat, []);
    parts.get(mat).push(ref.matrix);
  };
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const z = 8 - i * 2.4,
        x = side * 10.6;
      box(dark, x, 0.36, z, 3.65, 0.69, 2.34);
      box(steel, x, 0.78, z, 3.2, 0.25, 2.19);
      box(slate, side * 9.08, 0.24, z, 0.065, 0.26, 2.2);
      box(black, side * 9.11, 0.96, z, 0.39, 0.21, 2.31);
      box(ice, side * 9.09, 1.08, z, 0.09, 0.03, 1.78);
      box(amber, side * 8.82, 0.48, z, 0.025, 0.1, 0.87);
      for (let k = -3; k <= 3; k++) box(black, side * 10, 0.93, z + k * 0.25, 1.11, 0.055, 0.13);
      if (i % 2 === 0) {
        box(steel, side * 11.7, 3.6, z, 0.87, 7.1, 0.66);
        box(black, side * 11.68, 3.6, z, 1, 7, 0.29);
        box(ice, side * 11.14, 3.8, z, 0.08, 3.35, 0.16);
        box(steel, side * 10.91, 1.83, z, 0.43, 3.32, 0.49, -side * 0.46);
        box(amber, side * 10.66, 1.66, z + 0.25, 0.1, 1.23, 0.05, -side * 0.46);
      }
    }
    for (let i = 0; i < 3; i++) {
      const z = -10.8 - i * 1.28;
      box(steel, side * 12.46, 2.6, z, 0.99, 6.1, 0.72);
      box(dark, side * 11.36, 6.1, z, 0.89, 4.47, 0.77, side * 0.64);
      box(ice, side * 10.78, 5.91, z, 0.066, 4.12, 0.78, side * 0.64);
      box(steel, side * 8.85, 8, z, 3.27, 0.96, 0.75);
      box(amber, side * 8.76, 7.47, z, 2.47, 0.07, 0.8);
    }
  }
  box(dark, 0, 0.28, -10.88, 28, 0.62, 0.52);
  box(ice, 0, 0.63, -10.81, 24, 0.046, 0.06);
  for (let i = -22; i <= 22; i++) {
    box(steel, i * 0.54, 0.33, -10.52, 0.49, 0.49, 0.19);
    box(i % 4 ? slate : amber, i * 0.54, 0.36, -10.4, 0.33, 0.07, 0.035);
  }
  const geo = new T.BoxGeometry();
  for (const [mat, ms] of parts) {
    const mesh = new T.InstancedMesh(geo, mat, ms.length);
    ms.forEach((m, i) => mesh.setMatrixAt(i, m));
    dock.add(mesh);
  }
  const particles = new T.BufferGeometry(),
    coords = [];
  for (let i = 0; i < 430; i++) coords.push((rand() - 0.5) * 34, rand() * 7, rand() * 17 - 11);
  particles.setAttribute('position', new T.Float32BufferAttribute(coords, 3));
  const dust = new T.Points(
    particles,
    new T.PointsMaterial({
      color: '#a4deff',
      size: 0.028,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  dock.add(dust);
  return { dock, dust, uniforms: floor.material.uniforms };
}

export function createScene(bay, initialPhase) {
  const compact = bay.classList.contains('compact');
  const stage = bay.querySelector('.stage'),
    bottom = bay.querySelector('.bay-bottom strong');
  const tracking = bay.querySelector('.tracking'),
    labels = bay.querySelector('.idents');
  const flare = bay.querySelector('.flare'),
    head = bay.querySelector('.bay-head');
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(32, 1, 0.1, 150);
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.14;
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  stage.prepend(canvas);
  const night = nightSky(),
    sky = horizon(night);
  scene.environment = hangarLight();
  scene.background = sky;
  const bayFog = new T.FogExp2('#142136', 0.014),
    flightFog = new T.FogExp2('#040812', 0.034);
  const ambient = new T.HemisphereLight('#cae3ff', '#1b3346', 1.18);
  scene.add(ambient);
  function sun(color, x, y, z, intensity) {
    const s = new T.DirectionalLight(color, intensity);
    s.position.set(x, y, z);
    scene.add(s);
    return s;
  }
  sun('#fff2dc', -4, 10, 5, 3.05);
  sun('#79b9ff', 5, 4, -4, 4.3);
  const fill = sun('#ffb585', -7, 2, -9, 1.45);
  const { dock, dust, uniforms } = buildDock(scene);
  let champion;
  const theater = new T.Group();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let last = performance.now(),
    t = 0,
    opened = -10,
    chosen = -1,
    hover = -1,
    mode = initialPhase,
    launchStart = 0;
  let yaw = 0,
    targetYaw = 0,
    drag,
    frame = 0,
    inView = false,
    disposed = false,
    finishTimer;
  let fleet = [];
  let wideRows, narrowRows;
  function setFigures(rows) {
    const scored = rows.filter((r) => r.figures).length;
    wideRows = fleetRows(rows.length, scored, true);
    narrowRows = fleetRows(rows.length, scored, false);
    fleet.forEach(({ label, name, figures }, i) => {
      const values = rows[i].figures;
      figures.hidden = !values;
      figures.textContent = values ? `${values.percent} · ${values.pnl}` : '';
      figures.className = values?.tone ?? '';
      if (label.dataset.share) {
        const stats = values ? `, weekly return ${values.percent}, weekly P&L ${values.pnl}` : '';
        label.setAttribute('aria-label', name + ' account stats' + stats);
      }
    });
    schedule();
  }
  function setFleet(rows) {
    for (const { ship, pad, spill } of fleet) {
      disposeGroup(ship);
      disposeGroup(pad);
      disposeGroup(spill);
    }
    labels.replaceChildren();
    hover = -1;
    fleet = rows.map(({ name, url }, i) => {
      const color = [
        '#ac95ff',
        '#83c5ff',
        '#79e6fa',
        '#8bf9d8',
        '#ffa657',
        '#ff8764',
        '#60b6ed',
        '#9fa5ff',
        '#ffc07a',
      ][i % 9];
      const craft = createCraft(color, name, 11 + i);
      const { ship, spill } = craft;
      scene.add(ship);
      dock.add(spill);
      const label = document.createElement(url ? 'button' : 'span');
      label.className = 'ident';
      const card = document.createElement('span');
      const tag = document.createElement('b');
      const figures = document.createElement('small');
      tag.textContent = name;
      card.append(tag, figures);
      label.appendChild(card);
      if (url) {
        label.type = 'button';
        label.dataset.account = name;
        label.dataset.share = url;
        label.setAttribute('aria-haspopup', 'dialog');
        label.setAttribute('aria-controls', 'flightPanel');
      }
      labels.append(label);
      label.onpointerenter = label.onfocus = () => {
        hover = i;
        schedule();
      };
      label.onpointerleave = label.onblur = () => {
        if (hover === i) hover = -1;
        schedule();
      };
      label.onclick = (e) => {
        if (mode === 'launch' || (drag?.moved && e.detail)) e.preventDefault();
      };
      const pad = new T.Group();
      dock.add(pad);
      const mat = new T.MeshBasicMaterial({
        color: '#5a9ebe',
        transparent: true,
        opacity: 0.44,
        depthWrite: false,
        blending: T.AdditiveBlending,
      });
      for (const [r, w, arc] of [
        [1.95, 0.018, TAU],
        [1.87, 0.053, 1.02],
        [1.87, 0.053, 1.02],
      ]) {
        const a = new T.Mesh(
          new T.RingGeometry(r - w, r, 96, 1, pad.children.length === 1 ? 0.26 : 3.4, arc),
          mat,
        );
        a.rotation.x = -Math.PI / 2;
        pad.add(a);
      }
      const shade = new T.Mesh(
        new T.PlaneGeometry(4.3, 3.6),
        new T.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          vertexShader: `varying vec2 p;void main(){p=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
          fragmentShader: `varying vec2 p;void main(){gl_FragColor=vec4(.002,.008,.022,.86*exp(-dot(p,p)*13.));}`,
        }),
      );
      shade.rotation.x = -Math.PI / 2;
      pad.add(shade);
      return { ...craft, mat, pad, label, tag, figures, name, i, heat: 0 };
    });
    setFigures(rows);
    paint();
    schedule();
  }
  const project = new T.Vector3(),
    aim = new T.Vector3(),
    from = new T.Vector3(),
    to = new T.Vector3();
  function paint(now = performance.now()) {
    const w = stage.clientWidth,
      h = stage.clientHeight;
    if (disposed || !w || !h || !fleet.length) return;
    const dt = clamp((now - last) / 1000, 0, 0.09);
    last = now;
    if (!reduce.matches) t += dt;
    const firing = mode === 'launch',
      elapsed = firing ? Math.max(0, (now - launchStart) / 1000) : 0;
    const lift = smoothstep(elapsed, 0.04, 0.95),
      dive = smoothstep(elapsed, 0.67, 1.94),
      cut = smoothstep(elapsed, 1.49, 2.1);
    const settle = smoothstep(elapsed, 1.8, 3.5),
      fly = smoothstep(elapsed, 1.35, 3.5);
    const narrow = clamp(1.8 - w / h, 0, 1);
    if (firing) {
      const size =
        innerWidth <= 520 ? clamp(innerHeight * 0.35, 286, 330) : clamp(innerWidth * 0.36, 310, 450);
      const h0 =
        innerWidth <= 540
          ? clamp(innerWidth * 1.11, 382, 460)
          : innerWidth <= 820
            ? 450
            : clamp(innerWidth * 0.46, 445, 568);
      stage.style.height = Math.round(lerp(h0, size, settle)) + 'px';
      bay.querySelector('.bay-bottom').style.height = Math.round(lerp(50, 69, settle)) + 'px';
    }
    const fov = lerp(32, 27, fly),
      aspect = w / h;
    const takeoff = mode === 'active' ? Math.exp(-Math.max(0, t - opened) * 1.85) : 0;
    yaw = damp(yaw, targetYaw, 6, dt);
    if (Math.abs(yaw - targetYaw) < 0.0005) yaw = targetYaw;
    const wide = compact && aspect > 2.1;
    const az = yaw * (1 - dive) * (1 - 0.76 * narrow) * (wide ? 0.42 : 1);
    const elevation = lerp(0.548, 0.826, narrow),
      distance = lerp(22, 22.8, narrow);
    const aimY = lerp(1.995, 3.24, narrow) - (compact ? 0.48 : 0);
    from.set(
      distance * Math.cos(elevation) * Math.sin(az),
      aimY + distance * Math.sin(elevation),
      distance * Math.cos(elevation) * Math.cos(az),
    );
    const finishDistance = Math.max(11, 15 / (2 * Math.tan((27 * Math.PI) / 360) * aspect));
    to.set(0, 2.9 + finishDistance * 0.035, finishDistance);
    camera.position.lerpVectors(from, to, fly);
    camera.position.z -= Math.sin(fly * Math.PI) * 3;
    camera.fov = fov;
    camera.aspect = aspect;
    camera.setViewOffset(w, h, 0, -clamp(640 - w, 0, 40) * fly, w, h);
    camera.lookAt(aim.set(0, lerp(aimY, 1.92, fly) + 1.04 * lift * (1 - fly), -1.3 * dive * (1 - fly)));
    camera.updateMatrixWorld();
    const scan = (t * 0.156 + 0.14) % 1;
    const at = -10.5 + scan * 18.4;
    uniforms.scan.value = at;
    uniforms.fade.value = mode === 'pre' ? 0.38 : 1;
    dust.position.y = 0.5 * Math.sin(t * 0.36);
    dust.position.x = 1.28 * Math.sin(t * 0.18);
    scene.background = elapsed < 1.8 ? sky : night;
    scene.fog = elapsed < 1.8 ? bayFog : flightFog;
    dock.visible = elapsed < 1.8;
    theater.visible = !dock.visible;
    dock.position.y = -6 * dive;
    dock.position.z = dive * 5;
    dock.scale.z = 1 - narrow * 0.17;
    dock.scale.x = wide ? aspect / 1.88 : 1;

    theater.position.y = -4.5 * (1 - settle);
    fill.intensity = 1.45 * (1 - fly);
    flare.style.opacity = (0.95 * Math.exp(-(((elapsed - 1.8) / 0.17) ** 2))).toFixed(3);
    head.style.opacity = String(1 - smoothstep(elapsed, 0.9, 1.54));
    const tracked = reduce.matches ? 0 : Math.floor(t / 1.5) % fleet.length;
    const focus = firing ? chosen : hover >= 0 ? hover : tracked;
    if (bottom.textContent !== fleet[focus].name) bottom.textContent = fleet[focus].name;
    const caption = firing ? 'Launching' : hover >= 0 ? 'In focus' : 'Tracking';
    if (tracking.textContent !== caption) tracking.textContent = caption;
    // The shorter window below the podium fits two broad rows on desktop.
    const sizes = wide ? wideRows : narrowRows;
    const rowCount = sizes.length;
    let line = 0, start = 0;
    for (const e of fleet) {
      const { i, ship, pad, label, spill } = e;
      if (i === start + sizes[line]) start += sizes[line++];
      const row = rowCount === 1 ? 1 : Math.round((2 * line) / (rowCount - 1));
      const n = sizes[line];
      const col = i - start - (n - 1) / 2;
      const x = wide
        ? (col * dock.scale.x * (row === 0 ? 19 : 16)) / Math.max(3, n)
        : col * lerp([6.17, 5.36, 4.64][row], [3.62, 3.36, 3.03][row], narrow);
      const z = wide
        ? (rowCount === 3 ? [-6.5, -1.1, 3.2] : [-4.5, -0.4, 2.95])[row] + 0.1 * col * col
        : rowCount === 4
          ? lerp([-7, -2.5, 1.2, 4.4][line], [-6.6, -2.9, 0.2, 3.05][line], narrow) + 0.2 * col * col
          : lerp([-5.42, -0.19, 4.41][row], [-3.85, -0.25, 3.05][row], narrow) + 0.2 * col * col;
      const scale = wide ? [0, 1.25, 1.01, 0.8][rowCount]
        : lerp(0.875, 0.584, narrow) * (1 - 0.028 * row) * (rowCount === 4 ? 0.85 : 1);
      const hit = reduce.matches ? 0 : Math.exp(-(((z - at + 0.038 * x * x) / 1.13) ** 2));
      const selected = i === chosen;
      const amt = hover === i ? 1.0 : i === focus ? 0.61 : 0;
      e.heat = reduce.matches ? amt : damp(e.heat, amt, 5, dt);
      const power = e.heat + hit * 0.4;
      const pulse = reduce.matches ? 0 : Math.sin(t * 2.35 + 2.4 * i);
      const resting = 1.1 + 0.08 * pulse + 0.25 * e.heat;
      const lane = yaw * 0.08 + col * 0.18;
      pad.position.set(x / dock.scale.x, 0.014, z / dock.scale.z);
      pad.scale.set(scale / dock.scale.x, scale, scale / dock.scale.z);
      e.mat.opacity = 0.25 + 0.56 * power;
      e.mat.color.set(selected ? '#ffac5c' : '#7ccff3');
      spill.position.set(x / dock.scale.x, 0.042, (z + 0.72 * scale) / dock.scale.z);
      spill.scale.set((1.55 * scale) / dock.scale.x, (1.55 * scale) / dock.scale.z, 1);
      ship.visible = elapsed < 1.8;
      if (selected) champion.ship.visible = elapsed >= 1.8;
      let sx = x,
        sy = resting,
        sz = z,
        s = scale;
      let pitch = -0.06 + 0.023 * pulse - 0.12 * e.heat;
      let roll = 0.025 * Math.sin(t * 1.35 + i) - 0.07 * col;
      let thrust =
        (mode === 'pre' ? 0.085 : 0.34) + 0.042 * pulse + 0.16 * hit + 0.64 * e.heat + takeoff * 0.48;
      if (firing) {
        if (selected) {
          const b = Math.sin(Math.PI * dive);
          sx = x * (1 - dive);
          sy = lerp(resting, 3.94, lift) + 0.62 * b;
          sz = lerp(z, -2.0, dive);
          roll -= Math.sign(x || 1) * 0.51 * b;
          pitch -= 0.38 * lift * (1 - cut);
          thrust += 1.85 * lift;
          const sec = ((now / 1000) * TAU) / 5.6;
          sy = lerp(sy, places[0].height * 0.66 + 1.55 + 0.23 * Math.sin(sec), settle);
          pitch = lerp(pitch, -0.3 - 0.105 * Math.sin(sec + 0.52), settle);
          sz = lerp(sz, 0.18 - 0.05 * Math.sin(sec), settle);
          roll = lerp(roll, 0.025, settle);
          s = lerp(s, 1.18, settle) + 0.18 * b;
          thrust = lerp(thrust, 0.88, settle);
        } else {
          sy -= 5 * dive;
          sz += dive * 4;
        }
      }
      ship.scale.setScalar(s);
      ship.position.set(sx, sy, sz);
      ship.rotation.set(pitch, Math.PI + lerp(lane, -0.052, settle), roll, 'YXZ');
      e.updateEngines(thrust, t, Math.min(1, power));
      if (selected && elapsed >= 1.8) {
        const champ = champion;
        champ.ship.position.copy(ship.position);
        champ.ship.quaternion.copy(ship.quaternion);
        champ.ship.scale.copy(ship.scale);
        champ.updateEngines(
          lerp(1.3, 0.1 + 0.09 * Math.sin(((now / 1000) * TAU) / 5.6 + 0.52), settle),
          now / 1000,
          0,
        );
      }
      if (!firing) {
        project.set(x, 1.1, z).project(camera);
        const px = (1 + project.x) * w * 0.5,
          py = (1 - project.y) * h * 0.5;
        const size =
          (h * s) /
          (2 * Math.tan((fov * Math.PI) / 360) * Math.max(1, camera.position.distanceTo(aim.set(x, 1.1, z))));
        const width = w < 505 ? w * 0.315 : Math.min(w * 0.315, 5.48 * size);
        const height = size * (2.84 + 0.95 * narrow) + 20;
        const labelName =
          w < 550 ? e.name.replace(/\p{Extended_Pictographic}/gu, '').trim() || e.name : e.name;
        if (e.tag.textContent !== labelName) e.tag.textContent = labelName;
        const labelX = lerp(px, w * (0.5 + col * 0.333), smoothstep(narrow, 0.73, 0.98));
        label.style.width = width + 'px';
        const cardHeight = height + (e.figures.hidden ? 0 : w < 505 ? 13 : 17);
        label.style.height = cardHeight + 'px';
        label.style.transform = `translate3d(${clamp(labelX - width / 2, 2, w - width - 2)}px,${Math.min(h - cardHeight - 6, py - height * 0.5 + lerp([4, 9, 18][row], 9, narrow))}px,0)`;
        label.style.zIndex = String(i === focus ? 4 : 1);
        label.classList.toggle('hot', i === focus || hit > 0.62);
      }
    }
    renderer.render(scene, camera);
  }
  function loop(now) {
    frame = 0;
    if (disposed || !inView || document.hidden) return;
    // Share the frame budget with the podium while both canvases are visible.
    if (!compact || reduce.matches || now - last >= 1000 / 30 - 1) paint(now);
    if (!reduce.matches) schedule();
  }
  function schedule() {
    if (!frame && !disposed && inView && !document.hidden) frame = requestAnimationFrame(loop);
  }
  function setPhase(value) {
    if (mode === 'pre' && value === 'active') opened = t;
    mode = value;
    schedule();
  }
  function launch(index, finish) {
    chosen = index;
    champion = createCraft(places[0].color, fleet[index].name, 1);
    scene.add(champion.ship, theater);
    disposeGroup(champion.spill);
    landscape(theater);
    for (const [i, p] of places.entries()) platform(theater, p, i === 0);
    labels.inert = true;
    mode = 'launch';
    launchStart = performance.now();
    // Complete the handoff even if the stage scrolls out of view mid-flight.
    finishTimer = setTimeout(finish, 3550);
    paint();
    schedule();
  }
  const turn = (a) => {
    targetYaw = clamp(a, -0.38, 0.38);
    if (reduce.matches) yaw = targetYaw;
    schedule();
  };
  stage
    .querySelectorAll('.camera button')
    .forEach((b, i) => (b.onclick = () => turn(targetYaw + (i ? 1 : -1) * 0.15)));
  stage.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0 || e.target.closest('.camera') || mode === 'launch') return;
    drag = { x: e.clientX, y: e.clientY, angle: targetYaw, moved: false };
  };
  stage.onpointermove = (e) => {
    if (!drag || !e.buttons) return;
    const dx = e.clientX - drag.x;
    if (Math.abs(dx) > 5) {
      drag.moved = true;
      stage.setPointerCapture(e.pointerId);
      turn(drag.angle - (dx / stage.clientWidth) * 1.55);
    }
  };
  stage.onpointerup = stage.onpointercancel = () => {
    setTimeout(() => (drag = null), 0);
  };
  const resize = new ResizeObserver(() => {
    if (stage.clientWidth && !disposed) {
      renderer.setSize(stage.clientWidth, stage.clientHeight, false);
      schedule();
    }
  });
  const watch = new IntersectionObserver(([e]) => {
    inView = e.isIntersecting;
    schedule();
  });
  resize.observe(stage);
  watch.observe(stage);
  document.addEventListener('visibilitychange', schedule);
  reduce.addEventListener('change', schedule);
  renderer.setSize(stage.clientWidth, stage.clientHeight, false);
  return {
    setFleet,
    setFigures,
    setPhase,
    launch,
    canLaunch: () => inView && !document.hidden && !reduce.matches && !renderer.getContext().isContextLost(),
    dispose() {
      disposed = true;
      clearTimeout(finishTimer);
      cancelAnimationFrame(frame);
      resize.disconnect();
      watch.disconnect();
      document.removeEventListener('visibilitychange', schedule);
      reduce.removeEventListener('change', schedule);
      disposeGroup(scene);
      scene.environment.dispose();
      sky.dispose();
      night.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}

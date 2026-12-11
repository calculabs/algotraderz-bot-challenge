import * as THREE from './vendor/three/three.module.min.js';

const TAU = Math.PI * 2;
const paint = (color, metalness, roughness, coat = 0) =>
  new THREE.MeshPhysicalMaterial({
    color,
    metalness,
    roughness,
    clearcoat: coat,
    clearcoatRoughness: 0.16,
  });

function part(parent, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

// Loft elliptical sections [z, half-width, bottom, top, lateral offset]. Narrow patches
// use the same surface as the hull, so pinstripes and canopy seals follow its curvature.
function skin(sections, from = 0, to = TAU, lift = 0) {
  const along = (sections.length - 1) * 8;
  const around = Math.max(4, Math.ceil((48 * (to - from)) / TAU));
  const positions = [],
    indices = [],
    uvs = [];
  for (let j = 0; j <= along; j++) {
    const k = Math.min(sections.length - 2, Math.floor(j / 8)),
      t = j / 8 - k;
    const a = sections[k],
      b = sections[k + 1];
    const prev = sections[Math.max(0, k - 1)],
      next = sections[Math.min(sections.length - 1, k + 2)];
    const dz = b[0] - a[0];
    // Cubic Hermite tangents are measured per unit of hull length.
    const blend = (col) => {
      const v0 = a[col] ?? 0,
        v1 = b[col] ?? 0;
      const d0 = ((v1 - (prev[col] ?? 0)) * dz) / (b[0] - prev[0]);
      const d1 = (((next[col] ?? 0) - v0) * dz) / (next[0] - a[0]);
      return v0 + (v1 - v0) * t * t * (3 - 2 * t) + d0 * t * (1 - t) * (1 - t) - d1 * t * t * (1 - t);
    };
    const width = Math.max(0.001, blend(1)),
      lo = blend(2),
      hi = blend(3),
      cx = blend(4);
    for (let i = 0; i <= around; i++) {
      const angle = from + ((to - from) * i) / around;
      positions.push(
        cx + (width + lift) * Math.cos(angle),
        (lo + hi) * 0.5 + (Math.max(0.002, (hi - lo) * 0.5) + lift) * Math.sin(angle),
        a[0] + dz * t,
      );
      uvs.push((a[0] + dz * t - sections[0][0]) / (sections.at(-1)[0] - sections[0][0]), i / around);
      if (i && j) {
        const end = j * (around + 1) + i,
          start = end - around - 2;
        indices.push(start, start + 1, end, start, end, end - 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  // Average the duplicated seam normals of a closed cross-section.
  if (to - from === TAU) {
    const normals = g.attributes.normal,
      v = new THREE.Vector3(),
      u = new THREE.Vector3();
    for (let j = 0; j <= along; j++) {
      const a = j * (around + 1),
        b = a + around;
      v.fromBufferAttribute(normals, a).add(u.fromBufferAttribute(normals, b)).normalize();
      normals.setXYZ(a, v.x, v.y, v.z);
      normals.setXYZ(b, v.x, v.y, v.z);
    }
  }
  return g;
}

function tube(parent, points, radius, material) {
  return part(
    parent,
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))),
      32,
      radius,
      7,
      false,
    ),
    material,
  );
}

// A view-facing slice along each nozzle axis gives the exhaust a soft cross section
// from every camera angle. Length, shock diamonds and the outer filaments share one throttle.
function exhaustMaterial(color, leader, phase) {
  return new THREE.ShaderMaterial({
    uniforms: {
      tint: { value: new THREE.Color(color) },
      power: { value: 0 },
      time: { value: 0 },
      phase: { value: phase },
      leader: { value: leader ? 1 : 0 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `uniform float power,leader; varying vec2 plume;
      void main(){
        plume=uv;
        vec3 base=(modelViewMatrix*vec4(0.,0.,0.,1.)).xyz;
        vec3 axis=mat3(modelViewMatrix)*vec3(0.,0.,-1.);
        vec3 side=cross(axis,normalize(-base));
        side=length(side)>.001?normalize(side):vec3(1.,0.,0.);
        vec3 p=base+axis*uv.x*(.12+power*(1.20+.50*leader));
        p+=side*(uv.y-.5)*length(axis)*(.70+.24*power);
        gl_Position=projectionMatrix*vec4(p,1.);
      }`,
    fragmentShader: `uniform vec3 tint; uniform float power,time,phase,leader; varying vec2 plume;
      void main(){
        float x=plume.x,y=(plume.y-.5)*2.;
        float flow=time*6.+phase;
        y+=x*.048*sin(x*14.-flow)*power;
        float envelope=(1.-smoothstep(.68,1.,x))*exp(-1.55*x);
        float width=(.44-.28*x)*(.87+.13*cos(x*35.-flow*.30));
        float r=abs(y)/max(.05,width);
        float gas=exp(-r*r*2.)*envelope;
        float diamond=pow(max(0.,1.-abs(fract(x*4.6-.05*sin(flow))-.5)*2.-r),1.5);
        float core=exp(-r*r*13.)*exp(-3.4*x);
        float wake=exp(-pow((r-1.)*5.,2.))*envelope*(.5+.5*sin(x*43.-flow))*leader;
        vec3 light=tint*(gas*.86+wake*.18)+vec3(1.,.91,.78)*(core*.85+diamond*envelope*.75);
        gl_FragColor=vec4(light,clamp(power*1.9,0.,1.));
      }`,
  });
}

// An analytic glow gives each aperture a hot centre and a soft halo without a fullscreen bloom pass.
function ignitionHalo(material) {
  return new THREE.ShaderMaterial({
    uniforms: material.uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 p; uniform float power;
      void main(){p=uv-.5;vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
      center.xy+=p*(.82+power*.62)*length(modelViewMatrix[0].xyz);
      gl_Position=projectionMatrix*center;}`,
    fragmentShader: `varying vec2 p;uniform vec3 tint;uniform float power;
      void main(){float r=dot(p,p);float haze=exp(-r*28.)*(1.-smoothstep(.13,.25,r));
      gl_FragColor=vec4(tint*haze+vec3(1.,.94,.84)*exp(-r*210.),.13+.65*power);}`,
  });
}

function raceMark(place, color) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  ctx.translate(400, 18);
  ctx.transform(1, 0, -0.18, 1, 0, 0);
  ctx.fillStyle = '#121b25';
  ctx.fillRect(0, 5, 210, 117);
  ctx.fillStyle = color;
  ctx.fillRect(0, 5, 12, 117);
  ctx.fillStyle = '#f8f1dd';
  ctx.font = 'bold 114px Arial, sans-serif';
  ctx.fillText(String(place).padStart(2, '0'), 27, 105);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false });
}

export function createCraft(color, identity, place) {
  const leader = place === 1;
  const ship = new THREE.Group(),
    engines = [],
    fins = [];
  let seed = 0;
  for (const ch of identity) seed = (Math.imul(seed, 31) + ch.codePointAt(0)) >>> 0;
  const fork = seed % 4 === 0,
    manta = seed % 4 === 3;
  const span = manta ? 1.36 : fork ? 1.0 : 1.13,
    nose = fork ? 1.24 : manta ? 1.57 : 1.94;
  const body = paint(leader ? '#89877e' : manta ? '#70777e' : '#8d9ba9', 0.83, 0.27, 0.6);
  const lower = paint('#192331', 0.72, 0.28, 0.32);
  const alloy = paint(leader ? '#efba71' : color, 0.75, 0.22, 0.57);
  const trim = paint('#bcc7ce', 0.9, 0.21);
  const glass = paint('#173545', 0.58, 0.105, 1);
  const lamp = new THREE.MeshBasicMaterial({ color: leader ? '#ffe9ab' : '#b5eeff', toneMapped: false });
  const hull = [
    [-1.48, 0.025, -0.05, 0.07],
    [-1.25, 0.31, -0.16, 0.26],
    [-0.66, 0.49, -0.23, 0.4],
    [0.05, 0.47, -0.23, 0.36],
    [nose * 0.46, 0.33, -0.15, 0.22],
    [nose * 0.84, 0.13, -0.073, 0.094],
    [nose, 0.006, -0.003, 0.012],
  ];
  const canopy = [
    [-1.02, 0.009, 0.29, 0.31],
    [-0.75, 0.23, 0.28, 0.46],
    [-0.34, 0.325, 0.28, 0.625],
    [0.08, 0.29, 0.26, 0.58],
    [0.52, 0.18, 0.22, 0.389],
    [0.93, 0.008, 0.18, 0.19],
  ];
  part(ship, skin(hull), lower);
  part(ship, skin(hull, -0.22, Math.PI + 0.22, 0.004), body);
  part(ship, skin(hull, 0.28, 0.324, 0.009), alloy);
  part(ship, skin(hull, Math.PI - 0.324, Math.PI - 0.28, 0.009), alloy);
  part(ship, skin(canopy), glass);
  part(ship, skin(canopy, 0.3, 0.35, 0.005), trim);
  part(ship, skin(canopy, Math.PI - 0.35, Math.PI - 0.3, 0.005), trim);
  // A dorsal stripe on the elongated nose is inlaid into the upper skin.
  part(ship, skin(hull, 1.47, 1.66, 0.01), alloy);

  const insignia = raceMark(place, color);
  const jetColor = leader ? '#ff9e38' : fork ? '#62dfff' : manta ? '#aaa0ff' : '#83c7ff';
  for (const sign of [-1, 1]) {
    const wing = new THREE.Group();
    wing.scale.x = sign;
    ship.add(wing);
    const foil = [
      [-1.42, 0.018, 0.04, 0.064, span],
      [-1.2, 0.29, -0.05, 0.14, span * 0.8],
      [-0.76, 0.51, -0.1, 0.18, span * 0.69],
      [-0.06, 0.36, -0.07, 0.16, 0.61],
      [0.62, 0.16, -0.024, 0.111, 0.39],
      [0.94, 0.008, 0.03, 0.04, 0.27],
    ];
    part(wing, skin(foil), body);
    part(wing, skin(foil, 0.25, 0.45, 0.008), alloy);
    const podX = fork ? 0.83 : 0.72;
    const podNose = fork ? 1.55 : 0.53;
    const pod = [
      [-1.44, 0.17, -0.115, 0.19, podX],
      [-1.24, 0.235, -0.19, 0.27, podX],
      [-0.83, 0.255, -0.2, 0.3, podX],
      [-0.31, 0.22, -0.13, 0.26, podX],
      [podNose * 0.55, 0.135, -0.06, 0.15, podX],
      [podNose, 0.006, 0.024, 0.04, podX],
    ];
    part(wing, skin(pod), lower);
    part(wing, skin(pod, 0.25, Math.PI - 0.25, 0.005), alloy);
    part(wing, skin(pod, 1.2, 1.88, 0.009), body);
    const emblem = skin(pod, 0.06, 1.3, 0.013);
    const uv = emblem.attributes.uv;
    if (sign > 0) for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
    part(wing, emblem, insignia);
    // Heat bands break up the polished nacelle just ahead of the exhaust bell.
    for (const offset of [0, 0.067, 0.137]) {
      const band = part(
        wing,
        new THREE.TorusGeometry(0.202, 0.011, 6, 48),
        lower,
        podX,
        0.04,
        -1.321 + offset,
      );
      band.scale.y = 1.02;
    }

    // Swept stabilizers emerge from the nacelle in a continuous curve.
    const fin = [
      [-1.46, 0.008, 0.38, 0.395, podX + 0.16],
      [-1.31, 0.036, 0.145, manta ? 0.45 : 0.64, podX + 0.12],
      [-1.05, 0.058, 0.12, manta ? 0.43 : 0.54, podX + 0.07],
      [-0.76, 0.064, 0.14, 0.32, podX + 0.035],
      [-0.48, 0.009, 0.18, 0.194, podX],
    ];
    const hinge = new THREE.Group();
    hinge.position.set(podX, 0.14, -0.85);
    wing.add(hinge);
    part(hinge, skin(fin).translate(-podX, -0.14, 0.85), lower);
    part(hinge, skin(fin, 0.8, 2.36, 0.004).translate(-podX, -0.14, 0.85), alloy);
    fins.push(hinge);
    tube(
      wing,
      [
        [0.38, 0.19, 0.66],
        [0.47, 0.2, 0.28],
        [0.58, 0.22, -0.08],
        [0.65, 0.226, -0.26],
      ],
      0.013,
      lamp,
    );
    for (let i = 0; i < 4; i++) {
      const vent = part(
        wing,
        new THREE.SphereGeometry(1, 16, 8),
        lower,
        podX,
        0.265 + i * 0.006,
        -0.51 - i * 0.092,
      );
      vent.scale.set(0.124, 0.018, 0.023);
      vent.rotation.y = -0.24;
    }

    // Turned-metal exhaust bell, retaining collars and a recessed emitter.
    const bell = part(
      wing,
      new THREE.LatheGeometry(
        [
          [0.106, -0.135],
          [0.151, -0.14],
          [0.176, -0.11],
          [0.187, -0.07],
          [0.182, -0.034],
          [0.172, 0.012],
          [0.162, 0.1],
          [0.131, 0.133],
        ].map(([r, y]) => new THREE.Vector2(r, y)),
        48,
      ),
      trim,
      podX,
      0.041,
      -1.42,
    );
    bell.rotation.x = Math.PI / 2;
    const throat = part(wing, new THREE.CircleGeometry(0.151, 48), lower, podX, 0.041, -1.55);
    throat.rotation.y = Math.PI;
    part(wing, new THREE.TorusGeometry(0.135, 0.014, 10, 48), lamp, podX, 0.041, -1.56);
    const jet = exhaustMaterial(jetColor, leader, sign * 0.9);
    const plasma = part(wing, new THREE.PlaneGeometry(1, 1), jet, podX, 0.041, -1.565);
    const halo = part(wing, new THREE.PlaneGeometry(1, 1), ignitionHalo(jet), podX, 0.041, -1.575);
    for (const effect of [plasma, halo]) {
      effect.frustumCulled = false;
      effect.renderOrder = 3;
      effect.raycast = () => {};
    }
    engines.push(jet.uniforms);
  }
  // Light lands under the hull and brightens as its engines spool up.
  const wash = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { tint: { value: new THREE.Color(jetColor) }, power: { value: 0 } },
    vertexShader: `varying vec2 p;void main(){p=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 p; uniform vec3 tint;uniform float power;
      void main(){float r=dot(p,p);gl_FragColor=vec4(tint,exp(-r*16.)*(1.-smoothstep(.13,.25,r))*power*.30);}`,
  });
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(3.45, 2.8), wash);
  spill.rotation.x = -Math.PI / 2;
  spill.raycast = () => {};
  const updateEngines = (amount, seconds, bank) => {
    for (const fin of fins) fin.rotation.z = -0.14 - bank * 0.69;
    const throttle = (leader ? 0.76 : 0.035) + amount * (leader ? 0.72 : 0.94);
    for (const uniforms of engines) {
      uniforms.power.value = throttle;
      uniforms.time.value = seconds;
    }
    wash.uniforms.power.value = throttle;
  };
  return { ship, spill, updateEngines };
}

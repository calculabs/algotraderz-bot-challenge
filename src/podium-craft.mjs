import { undersideLayouts } from './undersides.mjs';
import { designOf, hulls, options, lights, jets } from './fleet.mjs';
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

function sectionAt(sections, k, t) {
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
  return [Math.max(0.001, blend(1)), blend(2), blend(3), blend(4)];
}

// Loft elliptical sections [z, half-width, bottom, top, lateral offset]. Narrow patches
// use the same surface as the hull, so pinstripes and canopy seals follow its curvature.
function skin(sections, from = 0, to = TAU, lift = 0) {
  const steps = 5;
  const along = (sections.length - 1) * steps;
  const around = Math.max(4, Math.ceil((32 * (to - from)) / TAU));
  const positions = [],
    indices = [],
    uvs = [];
  for (let j = 0; j <= along; j++) {
    const k = Math.min(sections.length - 2, Math.floor(j / steps)),
      t = j / steps - k;
    const z = sections[k][0] + (sections[k + 1][0] - sections[k][0]) * t;
    const [width, lo, hi, cx] = sectionAt(sections, k, t);
    for (let i = 0; i <= around; i++) {
      const angle = from + ((to - from) * i) / around;
      positions.push(
        cx + (width + lift) * Math.cos(angle),
        (lo + hi) * 0.5 + (Math.max(0.002, (hi - lo) * 0.5) + lift) * Math.sin(angle),
        z,
      );
      uvs.push((z - sections[0][0]) / (sections.at(-1)[0] - sections[0][0]), i / around);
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
      gl_FragColor=vec4(tint*haze+vec3(1.,.94,.84)*exp(-r*210.),min(1.,power*30.)*(.13+.65*power));}`,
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

const vanguardWing = [
  [-1.97, 0.006, 0.68, 0.7, 1.94],
  [-1.6, 0.11, 0.28, 0.57, 1.82],
  [-1.17, 0.24, 0.08, 0.36, 1.54],
  [-0.76, 0.41, -0.04, 0.21, 1.19],
  [-0.46, 0.58, -0.095, 0.17, 0.84],
  [0.18, 0.415, -0.075, 0.19, 0.685],
  [0.91, 0.18, 0.014, 0.15, 0.432],
  [1.31, 0.005, 0.061, 0.075, 0.21],
];

// A single narrow texture gives the two brushed metals fine longitudinal
// grain. Use the same projected coordinates across all curved armor plates.
function bellyArmor(finish) {
  const brushed = finish.startsWith('brushed-');
  const armor = paint(options.underbelly[finish], brushed ? 0.68 : 0.47, brushed ? 0.32 : 0.4, 0.16);
  if (brushed) {
    const grain = new Uint8Array(256 * 4);
    for (let i = 0; i < 256; i++) {
      const shade = 230 + Math.round(22 * Math.sin(i * i * 0.73));
      grain.set([shade, shade, shade, 255], i * 4);
    }
    const map = new THREE.DataTexture(grain, 256, 1);
    map.wrapS = THREE.RepeatWrapping;
    map.generateMipmaps = true;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.magFilter = THREE.LinearFilter;
    map.needsUpdate = true;
    armor.map = map;
  }
  return armor;
}

// Build each mirrored pair directly on the craft's curved lower skins. The
// gaps between raised plates expose the darker base shell. Batch by finish so
// each additional vent or light doesn't add another draw call to the fleet.
function underside(ship, model, hull, pod, foils, armor, alloy, lamp) {
  const rib = paint('#566980', 0.63, 0.34, 0.21);
  const batches = new Map();
  // Each station is [z, inner angle from belly, outer angle, relief]. The
  // cross-section rolls back into the shell at the two beveled edges.
  function panel(shell, material, stations, sweep = 0) {
    if (!batches.has(material)) batches.set(material, { positions: [], indices: [] });
    const { positions, indices } = batches.get(material);
    const profile = material === lamp ? [[0, 1], [1, 1]]
      : [[0, 0], [0.08, 0.85], [0.32, 1], [0.68, 1], [0.92, 0.85], [1, 0]];
    for (const sign of [-1, 1]) {
      const start = positions.length / 3;
      for (let k = 1; k < stations.length; k++) {
        const a = stations[k - 1], b = stations[k];
        const steps = Math.ceil((b[0] - a[0]) / 0.075);
        for (let i = k === 1 ? 0 : 1; i <= steps; i++) {
          const at = col => THREE.MathUtils.lerp(a[col], b[col], i / steps);
          for (const [f, bevel] of profile) {
            const z = at(0) + f * sweep;
            const angle = THREE.MathUtils.lerp(at(1), at(2), f);
            const span = shell.findIndex(s => s[0] >= z) - 1;
            const t = (z - shell[span][0]) / (shell[span + 1][0] - shell[span][0]);
            const [width, lo, hi, cx] = sectionAt(shell, span, t);
            const lift = 0.002 + bevel * at(3);
            positions.push(
              sign * (cx + (width + lift) * Math.sin(angle)),
              (lo + hi) * 0.5 - ((hi - lo) * 0.5 + lift) * Math.cos(angle),
              z,
            );
            const end = positions.length / 3 - 1;
            const prev = end - profile.length;
            if (!f || prev < start) continue;
            if (sign > 0) indices.push(prev - 1, prev, end, prev - 1, end, end - 1);
            else indices.push(prev - 1, end, prev, prev - 1, end - 1, end);
          }
        }
      }
    }
  }

  function intakes({ covered = false } = {}) {
    // Scalloped nacelle intakes with individually angled vanes.
    panel(pod, armor, [
      [-1.155, -0.66, 0.7, 0.005], [-1.09, -0.92, 0.98, 0.024], [-0.93, -0.78, 0.85, 0.014],
      [-0.86, -0.62, 0.58, 0],
    ]);
    for (let i = 0; i < 5; i++) {
      const z = -0.82 + i * 0.094;
      panel(pod, rib, [[z, -0.57, 0.57, 0.003], [z + 0.04, -0.54, 0.54, 0.032], [z + 0.055, -0.54, 0.54, 0.006]], 0.045);
    }
    // On blended wings the forward cowl belongs to the wing skin instead.
    if (!covered) panel(pod, alloy, [
      [-0.33, -0.52, 0.55, 0.006], [-0.19, -0.64, 0.61, 0.028], [0.42, -0.05, 0.06, 0],
    ]);
    panel(pod, lamp, [[-1.08, 0.04, 0.1, 0.031], [-0.93, 0.04, 0.1, 0.023]]);
  }

  undersideLayouts[model]({ hull, ...foils, panel, armor, rib, alloy, lamp, intakes });
  for (const [material, { positions, indices }] of batches) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    if (material.map) {
      const uv = [];
      for (let i = 0; i < positions.length; i += 3) uv.push(Math.abs(positions[i]), 0.5);
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    }
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    part(ship, geometry, material).name = hulls[model][0] + ' underside';
  }
}

// Mirrored, curved wings use the same loft as the fuselage. Stripe offsets are
// angles around each section, so paint and running lights follow the wing camber.
function airframe(wing, model, body, alloy, lower, lamp) {
  const foils = {};
  function foil(points, stripe, width) {
    part(wing, skin(points), lower);
    part(wing, skin(points, -0.14, Math.PI + 0.14, 0.005), body);
    part(wing, skin(points, stripe, stripe + width, 0.012), alloy);
    part(wing, skin(points, stripe + width + 0.09, stripe + width + 0.135, 0.014), lamp);
    return points;
  }
  if (model === 'interceptor') {
    // Short swept roots split into upturned and downturned forward blades.
    foils.main = foil(
      [
        [-1.22, 0.008, 0.08, 0.09, 1.36],
        [-0.95, 0.4, -0.07, 0.2, 1.07],
        [-0.53, 0.63, -0.08, 0.2, 0.84],
        [-0.18, 0.51, -0.06, 0.13, 0.68],
        [0.54, 0.16, 0.015, 0.11, 0.46],
        [0.83, 0.007, 0.05, 0.063, 0.29],
      ],
      0.93,
      0.34,
    );
    for (const side of [-1, 1]) {
      const blade = [
        [-1.05, 0.01, 0.01, 0.02, 1.37],
        [-0.71, 0.17, -0.085, 0.085, 1.33],
        [-0.27, 0.162, -0.073, 0.073, 1.38],
        [0.19, 0.11, -0.05, 0.05, 1.47],
        [0.81, 0.006, -0.005, 0.005, 1.59],
      ];
      const rise = [0, 0.06, 0.31, 0.47, 0.63];
      blade.forEach((s, i) => {
        const y = 0.08 + side * rise[i];
        s[2] += y;
        s[3] += y;
      });
      foil(blade, 0.54, 0.79);
      if (side < 0) foils.outer = blade;
    }
  } else if (model === 'vanguard') {
    // A long, swept crescent with raked tips and a second, smaller pair of foreplanes.
    foils.main = foil(vanguardWing, 0.88, 0.46);
    foil(
      [
        [0.31, 0.009, 0.19, 0.205, 0.92],
        [0.55, 0.212, 0.09, 0.225, 0.646],
        [0.95, 0.209, 0.05, 0.16, 0.455],
        [1.49, 0.006, 0.06, 0.074, 0.159],
      ],
      0.56,
      0.69,
    );
  } else if (model === 'titan') {
    // Broad shoulders connect the keel to a second pair of outboard engines.
    foils.main = foil(
      [
        [-1.34, 0.018, 0.052, 0.07, 0.74],
        [-1.14, 0.61, -0.17, 0.27, 0.85],
        [-0.63, 0.772, -0.18, 0.29, 0.89],
        [0.33, 0.782, -0.19, 0.3, 0.86],
        [0.84, 0.6, -0.106, 0.216, 0.73],
        [1.14, 0.012, 0.072, 0.086, 0.47],
      ],
      1.93,
      0.42,
    );
    foils.outer = foil(
      [
        [-1.13, 0.214, -0.169, 0.268, 1.414],
        [-0.79, 0.33, -0.258, 0.431, 1.421],
        [-0.15, 0.354, -0.26, 0.49, 1.414],
        [0.529, 0.308, -0.19, 0.415, 1.369],
        [0.942, 0.168, -0.079, 0.239, 1.264],
        [1.184, 0.005, 0.014, 0.028, 1.119],
      ],
      0.62,
      0.74,
    );
    foil(
      [
        [-1.01, 0.03, 0.26, 0.28, 1.47],
        [-0.78, 0.166, 0.34, 0.57, 1.433],
        [-0.31, 0.19, 0.36, 0.616, 1.411],
        [0.308, 0.14, 0.31, 0.497, 1.357],
        [0.79, 0.005, 0.282, 0.292, 1.244],
      ],
      1.38,
      0.32,
    );
  } else if (model === 'spectre') {
    // A single bridge over the two engine pods, then two forward racing sponsons.
    foils.main = foil(
      [
        [-1.18, 0.02, 0.01, 0.03, 0.53],
        [-0.86, 0.54, -0.11, 0.21, 0.81],
        [-0.31, 0.62, -0.08, 0.17, 0.81],
        [0.12, 0.55, -0.04, 0.14, 0.71],
        [0.61, 0.39, -0.03, 0.092, 0.57],
        [1.13, 0.012, 0.01, 0.024, 0.29],
      ],
      0.78,
      0.35,
    );
    foils.outer = foil(
      [
        [-1.32, 0.008, 0.12, 0.14, 1.35],
        [-0.94, 0.145, 0.02, 0.34, 1.28],
        [-0.26, 0.23, -0.1, 0.28, 1.2],
        [0.44, 0.21, -0.11, 0.19, 1.14],
        [1.25, 0.14, -0.06, 0.12, 1.02],
        [1.96, 0.062, 0.03, 0.14, 0.87],
        [2.33, 0.004, 0.18, 0.192, 0.76],
      ],
      0.54,
      0.55,
    );
    foil(
      [
        [-1.64, 0.004, 0.57, 0.59, 1.52],
        [-1.33, 0.046, 0.24, 0.65, 1.42],
        [-0.96, 0.065, 0.12, 0.48, 1.32],
        [-0.45, 0.004, 0.12, 0.14, 1.24],
      ],
      1.03,
      1.18,
    );
  } else if (model === 'oracle') {
    foils.main = foil(
      [
        [-1.02, 0.015, 0.04, 0.06, 0.46],
        [-0.73, 0.34, -0.11, 0.16, 0.6],
        [-0.09, 0.7, -0.15, 0.14, 0.8],
        [0.33, 0.6, -0.09, 0.12, 0.83],
        [0.83, 0.28, -0.04, 0.134, 0.72],
        [1.1, 0.008, 0.04, 0.06, 0.63],
      ],
      2.08,
      0.3,
    );
    foils.outer = foil(
      [
        [-0.93, 0.005, 0.42, 0.44, 1.54],
        [-0.56, 0.158, 0.07, 0.49, 1.48],
        [0.06, 0.235, -0.16, 0.26, 1.39],
        [0.7, 0.176, -0.17, 0.13, 1.21],
        [1.28, 0.087, -0.06, 0.07, 0.92],
        [1.59, 0.004, 0.04, 0.06, 0.61],
      ],
      0.84,
      0.46,
    );
    // A partly open, tilted induction hoop, supported at both wing roots.
    const support = new THREE.Group();
    wing.add(support);
    support.position.set(0, 0.06, -0.33);
    support.rotation.x = -0.43;
    const arc = (r, d, start, end, material, z = 0) => {
      const hoop = part(
        support,
        new THREE.TorusGeometry(r, d, 10, Math.ceil((end - start) * 20), end - start),
        material,
        0,
        0,
        z,
      );
      hoop.rotation.z = start;
    };
    arc(1.105, 0.097, -0.91, 1.47, body);
    arc(1.105, 0.061, 1.45, Math.PI / 2, alloy);
    arc(1.105, 0.042, -1.13, -0.9, alloy);
    arc(0.998, 0.016, -1.11, Math.PI / 2, lamp);
    arc(1.108, 0.022, 0.27, 1.38, lamp, 0.092);
    arc(1.108, 0.022, 0.27, 1.38, lamp, -0.092);
    for (const a of [0.38, 1.39, -0.86]) {
      const cap = part(
        support,
        new THREE.SphereGeometry(0.107, 24, 12),
        alloy,
        1.104 * Math.cos(a),
        1.104 * Math.sin(a),
        0,
      );
      cap.scale.set(1, 1.65, 1);
      cap.rotation.z = a;
    }
  } else if (model === 'phantom') {
    // Low swept wings. Slightly raised tips and a concave trailing edge.
    foils.main = foil(
      [
        [-1.76, 0.007, 0.39, 0.405, 2.09],
        [-1.35, 0.211, 0.18, 0.33, 1.93],
        [-0.95, 0.39, 0.025, 0.22, 1.68],
        [-0.55, 0.61, -0.088, 0.185, 1.235],
        [-0.25, 0.78, -0.096, 0.18, 0.824],
        [0.21, 0.625, -0.069, 0.158, 0.676],
        [0.81, 0.322, -0.04, 0.138, 0.436],
        [1.44, 0.024, 0.021, 0.055, 0.18],
      ],
      0.48,
      0.38,
    );
    foils.root = foil(
      [
        [-1.34, 0.01, 0.03, 0.05, 0.65],
        [-1.05, 0.32, -0.15, 0.18, 0.64],
        [-0.72, 0.59, -0.18, 0.21, 0.75],
        [-0.3, 0.63, -0.14, 0.229, 0.73],
        [0.34, 0.37, -0.08, 0.158, 0.51],
        [0.85, 0.007, 0.08, 0.102, 0.31],
      ],
      1.03,
      0.26,
    );
  }
  return foils;
}

const profile = {
  // nose, turbine position, pod nose, turbine width, fin height, hull beam
  interceptor: [1.51, 0.73, 1.02, 0.92, 0.72, 0.95],
  vanguard: [2.41, 0.69, 0.71, 1, 0.95, 1],
  phantom: [1.7, 0.58, 0.36, 0.9, 0.16, 1.13],
  titan: [1.41, 0.81, 0.96, 1.33, 0.62, 1.31],
  spectre: [2.59, 0.79, 0.81, 1.36, 0.45, 0.76],
  oracle: [1.77, 0.61, 0.88, 0.98, 0.36, 1.04],
};

export function createCraft(row, place = 0) {
  const design = designOf(row);
  const [nose, podX, podNose, radius, finHeight, beam] = profile[design.hull];
  const leader = place === 1;
  const ship = new THREE.Group(),
    engines = [],
    fins = [];
  const color = options.accent[design.accent],
    lightColor = lights[design.lights],
    jetColor = jets[design.engine];
  const body = paint(options.primary[design.primary], 0.61, 0.26, 0.55);
  const lower = paint('#172032', 0.72, 0.29, 0.32);
  const armor = bellyArmor(design.underbelly);
  const belly = design.underbelly === 'midnight-steel' ? lower
    : paint(armor.color.clone().multiplyScalar(0.38), 0.72, 0.29, 0.32);
  const alloy = paint(color, 0.46, 0.23, 0.55);
  const trim = paint(row.record?.best >= 2 ? '#ffbe48' : '#c3d1de', 0.85, 0.21);
  const glass = paint(options.canopy[design.canopy], 0.52, 0.105, 1);
  const lamp = new THREE.MeshBasicMaterial({ color: lightColor, toneMapped: false });
  const nozzle = new THREE.MeshBasicMaterial({ color: jetColor, toneMapped: false });
  const gold = row.record?.wins && paint('#ffbf40', 0.54, 0.2, 0.6);
  const hull = [
    [-1.48, 0.025, -0.05, 0.07],
    [-1.25, 0.31, -0.16, 0.26],
    [-0.66, 0.49, -0.23, 0.4],
    [0.05, 0.47, -0.23, 0.36],
    [nose * 0.46, 0.33, -0.15, 0.22],
    [nose * 0.84, 0.13, -0.073, 0.094],
    [nose, 0.006, -0.003, 0.012],
  ];
  for (const section of hull) section[1] *= beam;
  const canopy = [
    [-1.02, 0.009, 0.29, 0.31],
    [-0.75, 0.23, 0.28, 0.46],
    [-0.34, 0.325, 0.28, 0.625],
    [0.08, 0.29, 0.26, 0.58],
    [0.52, 0.18, 0.22, 0.389],
    [0.93, 0.008, 0.18, 0.19],
  ];
  part(ship, skin(hull), belly);
  part(ship, skin(hull, -0.22, Math.PI + 0.22, 0.004), body);
  part(ship, skin(hull, 0.28, 0.324, 0.009), alloy);
  part(ship, skin(hull, Math.PI - 0.324, Math.PI - 0.28, 0.009), alloy);
  part(ship, skin(canopy), glass);
  part(ship, skin(canopy, 0.3, 0.35, 0.005), trim);
  part(ship, skin(canopy, Math.PI - 0.35, Math.PI - 0.3, 0.005), trim);
  // A dorsal stripe on the elongated nose is inlaid into the upper skin.
  part(ship, skin(hull, 1.47, 1.66, 0.01), alloy);

  function addEngine(parent, x, phase, z = 0) {
    const mount = new THREE.Group();
    mount.position.set(x, 0, z);
    parent.add(mount);
    // Turned-metal exhaust bell, retaining collars and a recessed emitter.
    const bell = part(
      mount,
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
      0,
      0.041,
      -1.42,
    );
    bell.rotation.x = Math.PI / 2;
    const throat = part(mount, new THREE.CircleGeometry(0.151, 48), lower, 0, 0.041, -1.55);
    throat.rotation.y = Math.PI;
    part(mount, new THREE.TorusGeometry(0.135, 0.014, 10, 48), nozzle, 0, 0.041, -1.56);
    const jet = exhaustMaterial(jetColor, leader, phase * 0.9);
    const plasma = part(mount, new THREE.PlaneGeometry(1, 1), jet, 0, 0.041, -1.565);
    const halo = part(mount, new THREE.PlaneGeometry(1, 1), ignitionHalo(jet), 0, 0.041, -1.575);
    for (const effect of [plasma, halo]) {
      effect.frustumCulled = false;
      effect.renderOrder = 3;
      effect.raycast = () => {};
    }
    engines.push(jet.uniforms);
  }

  const insignia = place && raceMark(place, color);
  for (const sign of [-1, 1]) {
    const wing = new THREE.Group();
    wing.scale.x = sign;
    ship.add(wing);
    const foils = airframe(wing, design.hull, body, alloy, belly, lamp);
    const turbine = new THREE.Group();
    turbine.scale.set(radius, radius, 1);
    turbine.position.x = podX * (1 - radius);
    wing.add(turbine);
    const pod = [
      [-1.44, 0.17, -0.115, 0.19, podX],
      [-1.24, 0.235, -0.19, 0.27, podX],
      [-0.83, 0.255, -0.2, 0.3, podX],
      [-0.31, 0.22, -0.13, 0.26, podX],
      [podNose * 0.55, 0.135, -0.06, 0.15, podX],
      [podNose, 0.006, 0.024, 0.04, podX],
    ];
    if (sign === 1) {
      // The turbine scales about its own center. Match that transform before
      // combining its intakes with the other plates in ship coordinates.
      const shell = pod.map(([z, w, low, high]) => [z, w * radius, low * radius, high * radius, podX]);
      underside(ship, design.hull, hull, shell, foils, armor, alloy, lamp);
    }
    part(turbine, skin(pod), belly);
    part(turbine, skin(pod, 0.25, Math.PI - 0.25, 0.005), body);
    part(turbine, skin(pod, 1.2, 1.88, 0.009), alloy);
    if (gold)
      for (let j = 0; j < Math.min(4, row.record.wins); j++) {
        part(turbine, new THREE.TorusGeometry(0.254, 0.022, 6, 36), gold, podX, 0.05, -0.91 + j * 0.086);
      }
    if (insignia) {
      const emblem = skin(pod, 0.06, 1.3, 0.013);
      const uv = emblem.attributes.uv;
      if (sign > 0) for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
      part(turbine, emblem, insignia);
    }
    // Heat bands break up the polished nacelle just ahead of the exhaust bell.
    for (const offset of [0, 0.067, 0.137]) {
      const band = part(
        turbine,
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
      [-1.31, 0.036, 0.145, 0.64, podX + 0.12],
      [-1.05, 0.058, 0.12, 0.54, podX + 0.07],
      [-0.76, 0.064, 0.14, 0.32, podX + 0.035],
      [-0.48, 0.009, 0.18, 0.194, podX],
    ];
    const hinge = new THREE.Group();
    hinge.position.set(podX, 0.14, -0.85);
    turbine.add(hinge);
    hinge.scale.y = finHeight;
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
        turbine,
        new THREE.SphereGeometry(1, 16, 8),
        lower,
        podX,
        0.265 + i * 0.006,
        -0.51 - i * 0.092,
      );
      vent.scale.set(0.124, 0.018, 0.023);
      vent.rotation.y = -0.24;
    }

    addEngine(turbine, podX, sign);
    if (design.hull === 'titan') {
      addEngine(wing, 1.414, sign * 2, 0.29);
    }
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
  // A broken shell shows the last quarter of the available loss cushion.
  const shield = part(
    ship,
    new THREE.SphereGeometry(1, 32, 16),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { room: { value: 1 } },
      vertexShader: `varying vec3 v,n,p;void main(){p=position;vec4 mv=modelViewMatrix*vec4(position,1.);
      v=-mv.xyz;n=normalMatrix*normal;gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `varying vec3 v,n,p;uniform float room;
      void main(){float rim=pow(1.-abs(dot(normalize(v),normalize(n))),2.);
      float a=fract(atan(p.x,p.z)*1.91+.04*p.y);
      gl_FragColor=vec4(1.,.24,.08,step(a,.16+room*2.9)*rim*.75);}`,
    }),
  );
  shield.scale.set(
    design.hull === 'phantom' || design.hull === 'vanguard' ? 2.56 : 2.05,
    design.hull === 'oracle' ? 1.43 : 1.04,
    Math.max(2.35, nose + 0.2),
  );
  shield.raycast = () => {};
  const normal = new THREE.Color(jetColor),
    amber = new THREE.Color('#ff771c');
  let current;
  function setTelemetry(next) {
    current = next;
    const dd = next.drawdown;
    const room = dd?.mll && dd.cushion != null ? dd.cushion / dd.mll : 1;
    shield.visible = !dd?.breached && room < 0.25;
    shield.material.uniforms.room.value = Math.max(0, room);
    lamp.color.set(dd?.breached ? '#28313b' : lightColor);
    nozzle.color.set(dd?.breached ? '#28313b' : jetColor);
  }
  setTelemetry(row);
  const updateEngines = (amount, seconds, bank) => {
    for (const fin of fins) fin.rotation.z = -0.14 - bank * 0.69;
    const off = current.drawdown?.breached;
    const ret = current.week_return ?? current.overall?.return_pct ?? 0;
    const flicker =
      ret < 0 && seconds ? 0.52 + 0.14 * Math.sin(seconds * 7) + 0.08 * Math.cos(seconds * 13) : 0;
    const elapsed = Date.now();
    const burst = (stamp) =>
      seconds && stamp ? THREE.MathUtils.clamp(1 - (elapsed - stamp) / 1800, 0, 1) : 0;
    const throttle = off
      ? 0
      : (leader ? 0.64 : 0.062) +
        amount * (leader ? 0.72 : 0.94) +
        Math.min(0.54, Math.max(0, ret) * 0.38) +
        burst(current.flight?.ignition) * 0.85 +
        flicker * 0.13;
    const pulse = off ? 0 : Math.sin(Math.PI * burst(current.flight?.pulse));
    body.emissive.copy(normal).multiplyScalar(pulse * 0.82);
    for (const uniforms of engines) {
      uniforms.tint.value.copy(normal).lerp(amber, flicker);
      uniforms.power.value = throttle;
      uniforms.time.value = seconds;
    }
    wash.uniforms.power.value = throttle;
  };
  // Keep the swept tips inside the podium and the halo above the deck.
  // Both scenes use the same fit when handing off the first launch.
  const fit = {
    scale: design.hull === 'phantom' ? 0.85 : design.hull === 'vanguard' ? 0.89 : 1,
    clearance: design.hull === 'oracle' ? (leader ? 0.14 : 0.34) : 0,
    tagHeight: design.hull === 'oracle' ? 1.16 : 0.63,
  };
  return { ship, spill, fit, updateEngines, setTelemetry };
}

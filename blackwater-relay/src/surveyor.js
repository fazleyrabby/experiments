import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Perlin, rng } from './util.js';

import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
const V = T.Vector3;
const { sin, cos, abs, max, min, PI } = Math;
const bell = (x, w) => Math.exp(-(x * x) / (w * w));
const shadowGeometry = new T.PlaneGeometry(1.65, 1.12).rotateX(-PI / 2);
const shadowMaterial = new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  vertexShader:
    'varying vec2 st; void main(){st=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:
    'varying vec2 st; void main(){gl_FragColor=vec4(.004,.002,.001,.62*pow(max(0.,1.-length(st)),1.7));}',
});

// A cross section stores elevation, half-width, half-depth and forward offset.
function sculpt(profile, radial, rows, sample) {
  const xyz = [],
    uv = [],
    rgb = [],
    indices = [];
  const curve = new T.CatmullRomCurve3(profile.map(([h, w, d]) => new V(w, h, d)));
  const shift = new T.CatmullRomCurve3(profile.map(([h, w, d, z = 0]) => new V(0, h, z)));
  const point = new V(),
    colour = new T.Color();
  for (let i = 0; i <= rows; i++) {
    const t = i / rows,
      section = curve.getPoint(t),
      offset = shift.getPoint(t).z;
    for (let j = 0; j <= radial; j++) {
      const angle = 2 * PI * (j / radial - 0.5);
      point.set(sin(angle) * section.x, section.y, cos(angle) * section.z + offset);
      sample(point, angle, t, colour);
      xyz.push(...point.toArray());
      rgb.push(...colour.toArray());
      uv.push(j / radial, t);
      if (i && j) {
        const k = i * (radial + 1) + j;
        indices.push(k - radial - 2, k - radial - 1, k, k - radial - 2, k, k - 1);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setIndex(indices);
  for (const [name, values, size] of [
    ['position', xyz, 3],
    ['color', rgb, 3],
    ['uv', uv, 2],
  ])
    geo.setAttribute(name, new T.Float32BufferAttribute(values, size));
  geo.computeVertexNormals();
  return geo;
}

export function buildSurveyor(index, maps) {
  const random = rng(508 + index);
  const noise = new Perlin(25 + index);
  const speckle = (x, y, scale) => noise.noise(x * scale + 17, y * scale);
  const root = new T.Group(),
    shadow = new T.Mesh(shadowGeometry, shadowMaterial);
  const bones = new Map();
  function pivot(parent, x, y, z) {
    const g = new T.Group();
    parent.add(g);
    g.position.set(x, y, z);
    return g;
  }
  const pelvis = pivot(root, 0, 0.91, 0),
    spine = pivot(pelvis, 0, 0, 0),
    head = pivot(spine, 0, 0.686, 0.085);
  const materials = {
    skin: new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.62,
      normalMap: maps.dirt.normalMap,
      normalScale: new T.Vector2(0.29, 0.29),
    }),
    cloth: new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.83,
      normalMap: maps.fabric.normalMap,
      normalScale: new T.Vector2(0.38, 0.38),
    }),
    wet: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.31 }),
  };
  function part(parent, geo, hue, finish) {
    if (hue !== null) {
      const color = new T.Color(hue),
        values = [];
      for (let j = 0; j < geo.attributes.position.count; j++) values.push(color.r, color.g, color.b);
      geo.setAttribute('color', new T.Float32BufferAttribute(values, 3));
    }
    if (!bones.has(parent)) bones.set(parent, {});
    (bones.get(parent)[finish] ??= []).push(geo);
  }
  function mass(parent, x, y, z, w, h, d, hue, finish = 'skin', rot = 0) {
    part(parent, new T.SphereGeometry(1, 16, 12).scale(w, h, d).rotateZ(rot).translate(x, y, z), hue, finish);
  }
  function cord(parent, points, width, hue, finish = 'skin') {
    const path = new T.CatmullRomCurve3(points.map((p) => new V(...p)));
    part(parent, new T.TubeGeometry(path, points.length * 3, width, 6), hue, finish);
  }
  const jacket = [0x91856a, 0x65716c, 0x746046][index],
    pants = 0x46463c,
    web = 0x393831,
    skin = 0xbbaa94;
  const sore = new T.Color(0x521813),
    soot = new T.Color(0x211a17);
  function contour(parent, profile, hue, fold = 0.007, finish = 'cloth', paint) {
    const base = new T.Color(hue),
      seed = random() * 6;
    const geo = sculpt(profile, 36, 42, (p, a, t, c) => {
      const line = sin(49 * t + 2 * sin(3 * a + seed) + 2 * cos(19 * t + a));
      const pleat = (line ** 5 * 0.72 + 0.4 * sin(a * 9 + 3 * sin(t * 11))) * sin(t * PI);
      p.x += sin(a) * fold * pleat;
      p.z += cos(a) * fold * pleat;
      const mud = sin(4 * a + seed + cos(t * 16)) * cos(9 * t + sin(a * 6));
      const stain = speckle(p.x + p.z, p.y, 26) + 0.6 * speckle(p.x, p.y, 71);
      c.copy(base).multiplyScalar(0.73 + 0.32 * pleat + 0.15 * mud + 0.5 * stain + 0.18 * random());
      if (paint) paint(p, a, t, c);
    });
    part(parent, geo, null, finish);
  }
  contour(
    spine,
    [
      [-0.105, 0.01, 0.03],
      [-0.08, 0.17, 0.125],
      [0.03, 0.167, 0.126],
      [0.19, 0.153, 0.105],
      [0.33, 0.2, 0.145],
      [0.43, 0.23, 0.146],
      [0.49, 0.237, 0.117],
      [0.54, 0.158, 0.098],
      [0.57, 0.068, 0.069],
    ],
    jacket,
    0.011,
    'cloth',
    (p, a, t, c) => {
      if (abs(p.x) < 0.01 && cos(a) > 0.55) c.multiplyScalar(0.32);
      if (cos(a) > 0.1)
        c.lerp(
          sore,
          min(
            0.93,
            bell(p.x + 0.035 + 0.012 * sin(p.y * 68), 0.085) * bell(p.y - 0.49, 0.22) * (1 + random() * 0.42),
          ),
        );
    },
  );
  contour(
    spine,
    [
      [0.49, 0.088, 0.073],
      [0.56, 0.069, 0.064, 0.03],
      [0.65, 0.066, 0.07, 0.064],
    ],
    0x856954,
    0.001,
    'skin',
  );
  contour(
    pelvis,
    [
      [-0.156, 0.035, 0.065],
      [-0.1, 0.155, 0.117],
      [0, 0.172, 0.125],
      [0.056, 0.16, 0.115],
    ],
    pants,
  );
  contour(
    spine,
    [
      [0.025, 0.172, 0.13],
      [0.058, 0.174, 0.132],
    ],
    web,
    0.002,
  );
  // Sculpt the nose, eye hollows, cheekbones, jaw and mouth into a continuous surface.
  const face = sculpt(
    [
      [-0.153, 0.001, 0.001, 0.035],
      [-0.142, 0.043, 0.047, 0.037],
      [-0.113, 0.066, 0.068, 0.026],
      [-0.074, 0.078, 0.086, 0.012],
      [-0.039, 0.085, 0.1],
      [0, 0.092, 0.109],
      [0.048, 0.093, 0.11],
      [0.095, 0.085, 0.099],
      [0.139, 0.047, 0.055],
      [0.148, 0.001, 0.001],
    ],
    158,
    128,
    (p, a, t, c) => {
      const { x, y } = p,
        u = abs(x);
      const blot = sin(130 * x + sin(y * 85)) * sin(y * 128 + x * 92) + random() * 0.54;
      const erosion = speckle(x, y, 65) + 0.56 * speckle(x, y, 175);
      const scalp = y > 0.043 + 0.068 * cos(a) - 0.013 * sin(5 * a) + 0.014 * erosion + index * 0.012;
      c.setHex(skin).multiplyScalar(0.88 + 0.15 * blot + 0.15 * random());
      if (scalp) c.lerp(soot, 0.72 + random() * 0.24);
      if (cos(a) < 0.26) return;
      const eye = bell(u - 0.036, 0.021) * bell(y - 0.005, 0.014);
      const brow = bell(u - 0.03, 0.028) * bell(y - 0.006 - u * 0.32, 0.009);
      const cheek = bell(u - 0.049, 0.02) * bell(y + 0.026, 0.013);
      const nose = bell(x, 0.012) * (0.018 * bell(y + 0.009, 0.032) + 0.022 * bell(y + 0.028, 0.01));
      const mouth = Math.hypot(x / 0.041, (y + 0.078 + x * 0.17 + 0.005 * sin(120 * x)) / 0.023);
      const rot = bell(x + 0.067 + 0.008 * blot, 0.031) * bell(y - 0.018, 0.067);
      p.z +=
        nose +
        0.014 * brow -
        0.018 * eye +
        0.009 * cheek -
        0.009 * bell(u - 0.058, 0.018) * bell(y + 0.056, 0.02);
      p.z +=
        0.006 * bell(mouth - 1, 0.17) -
        0.032 * (1 - T.MathUtils.smoothstep(mouth, 0.63, 0.99)) +
        0.008 * bell(y + 0.137, 0.013);
      p.z += rot * blot * 0.005;
      c.lerp(soot, min(0.98, eye * 1.5 + rot * 0.84));
      c.lerp(sore, min(0.98, bell(mouth - 0.89, 0.47) * (0.92 + 0.19 * blot) + rot * 0.32));
      const jaw = bell(y + 0.098, 0.056) * (1 - abs(sin(a)) * 0.43);
      const patch = bell(x + 0.061 + erosion * 0.016, 0.03) * bell(y, 0.093);
      const vein = abs(speckle(x + erosion * 0.007, y, 44));
      if (vein < 0.041) c.lerp(sore, 0.4 * (1 - vein / 0.041));
      const damage = T.MathUtils.smoothstep(max(jaw, patch) + erosion * 0.46, 0.36, 0.85);
      p.z += damage * erosion * 0.005;
      c.lerp(sore, damage * 0.87);
      c.multiplyScalar(0.86 + erosion * 0.36 + 0.16 * random());
      if (mouth < 0.9) c.setHex(0x210c08);
    },
  );
  part(head, face, null, 'skin');
  for (let row = 0; row < 2; row++)
    for (let k = -3; k <= 3; k++) {
      if ((k + index + row) % 5 === 2) continue;
      const x = k * 0.008,
        y = (row ? -0.094 + 0.0007 * k * k : -0.064 - 0.0005 * k * k) - x * 0.17 - 0.004 * sin(120 * x);
      mass(
        head,
        x,
        y,
        0.089 - 0.001 * k * k,
        0.0039,
        0.006 + random() * 0.003,
        0.004,
        0xa3936b,
        'wet',
        random() * 0.35 - 0.18,
      );
    }
  const limbs = [];
  for (const s of [-1, 1]) {
    mass(head, 0.036 * s, 0.004, 0.088, 0.013, 0.0042, 0.009, 0xc5bca2, 'wet', s * 0.13);
    mass(head, 0.035 * s, 0.004, 0.096, 0.0037, 0.004, 0.0017, 0x988f72, 'wet');
    mass(head, 0.012 * s, -0.032, 0.114, 0.008, 0.008, 0.009, skin);
    mass(head, 0.012 * s, -0.037, 0.119, 0.004, 0.002, 0.003, 0x301c14);
    mass(head, 0.089 * s, -0.018, -0.012, 0.014, 0.03, 0.012, 0x966654);
    // Cracked scabs run across one temple and follow the jaw line.
    for (let j = 0; j < (s === -1 ? 24 : 7); j++) {
      const a = (0.68 + random() * 0.7) * s,
        y = random() * 0.08 - 0.035,
        r = 0.001 + random() * 0.003;
      mass(head, 0.091 * sin(a), y, 0.11 * cos(a), r, r * 1.4, r * 0.8, j % 3 ? 0x493425 : 0x834235);
    }
    const box = (parent, w, h, d, x, y, z, hue, rot = 0) => {
      let geo = new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.25);
      // RoundedBoxGeometry is unindexed. Match the rest of the merged surfaces.
      geo.setIndex(Array.from({ length: geo.attributes.position.count }, (_, i) => i));
      part(parent, geo.rotateZ(rot).translate(x, y, z), hue, 'cloth');
    };
    box(spine, 0.049, 0.083, 0.027, s * 0.069, 0.499, 0.107, jacket, -s * 0.32);
    const strap = [
      [s * 0.14, 0.035, 0.087],
      [s * 0.121, 0.2, 0.084],
      [s * 0.142, 0.375, 0.121],
      [s * 0.154, 0.48, 0.101],
      [s * 0.144, 0.533, 0.041],
      [s * 0.144, 0.54, -0.025],
      [s * 0.14, 0.425, -0.114],
      [s * 0.13, 0.05, -0.09],
    ];
    for (const off of [-0.015, -0.005, 0.005, 0.015])
      cord(
        spine,
        strap.map(([x, y, z]) => [x + off, y, z]),
        0.008,
        web,
        'cloth',
      );
    box(spine, 0.053, 0.044, 0.012, s * 0.147, 0.408, 0.124, 0x524c38);
    box(spine, 0.042, 0.026, 0.009, s * 0.147, 0.408, 0.132, 0x171819);
    box(spine, 0.1, 0.09, 0.065, s * 0.12, 0.048, 0.111, web, s * 0.1);
    box(spine, 0.106, 0.043, 0.014, s * 0.12, 0.066, 0.147, pants, s * 0.1);
    mass(spine, s * 0.12, 0.052, 0.154, 0.006, 0.006, 0.004, 0x9b8b62, 'wet');
    if (s === 1) {
      box(spine, 0.07, 0.102, 0.032, 0.137, 0.304, 0.124, 0x191f1d);
      for (let i = 0; i < 6; i++) box(spine, 0.055, 0.004, 0.007, 0.137, 0.304 + i * 0.006, 0.142, 0x454943);
      cord(
        spine,
        [
          [0.152, 0.34, 0.13],
          [0.163, 0.412, 0.143],
          [0.178, 0.469, 0.136],
        ],
        0.003,
        web,
      );
      box(spine, 0.037, 0.008, 0.004, 0.142, 0.275, 0.144, 0xa0562d);
    } else {
      box(spine, 0.069, 0.024, 0.008, -0.08, 0.33, 0.142, 0xba8642, -0.12);
      for (let i = 0; i < 3; i++)
        box(spine, 0.004, 0.021, 0.005, -0.098 + i * 0.011, 0.331, 0.148, web, -0.38);
      for (let i = 0; i < 5; i++)
        mass(spine, 0.008, 0.38 - i * 0.048, 0.147 - i * 0.008, 0.005, 0.005, 0.004, web, 'cloth');
    }
    const arm = pivot(spine, 0.206 * s, 0.459, 0),
      elbow = pivot(arm, 0, -0.315, 0),
      hand = pivot(elbow, 0, -0.27, 0);
    contour(
      arm,
      [
        [-0.34, 0.054, 0.056],
        [-0.314, 0.067, 0.068],
        [-0.239, 0.068, 0.065],
        [-0.14, 0.082, 0.087],
        [-0.026, 0.096, 0.104],
        [0.041, 0.078, 0.068],
        [0.066, 0.003, 0.006],
      ],
      jacket,
      0.009,
    );
    contour(
      arm,
      [
        [-0.305, 0.071, 0.072],
        [-0.297, 0.078, 0.076],
        [-0.26, 0.074, 0.072],
      ],
      s < 0 ? 0xaa6438 : jacket,
      0.004,
    );
    contour(
      elbow,
      [
        [-0.295, 0.031, 0.024],
        [-0.21, 0.037, 0.033],
        [-0.115, 0.054, 0.051],
        [-0.06, 0.059, 0.056],
        [0.034, 0.048, 0.051],
      ],
      skin,
      0.002,
      'skin',
      (p, a, t, c) => c.lerp(sore, bell(t, 0.46) * (0.87 + 0.1 * sin(a * 7 + t * 13))),
    );
    mass(hand, 0, -0.052, 0, 0.044, 0.061, 0.021, 0x754638);
    for (let j = 0; j < 4; j++) {
      const x = s * (j - 1.5) * 0.019,
        tip = -0.171 + abs(j - 1) * 0.012;
      cord(
        hand,
        [
          [x, -0.083, 0],
          [x * 1.28, -0.124, 0.003],
          [x * 1.33, tip, 0.022],
          [x * 1.34, tip - 0.01, 0.04],
        ],
        0.0086,
        0x704535,
      );
      mass(hand, x * 1.34, tip - 0.013, 0.042, 0.006, 0.004, 0.011, 0x291d17, 'wet');
    }
    cord(
      hand,
      [
        [-s * 0.026, -0.04, 0],
        [-s * 0.054, -0.065, 0.012],
        [-s * 0.062, -0.092, 0.032],
      ],
      0.012,
      0x805044,
    );
    const leg = pivot(pelvis, 0.099 * s, 0, 0),
      knee = pivot(leg, 0, -0.435, 0),
      ankle = pivot(knee, 0, -0.423, 0);
    contour(
      leg,
      [
        [-0.47, 0.058, 0.057],
        [-0.42, 0.078, 0.082],
        [-0.31, 0.083, 0.092],
        [-0.17, 0.098, 0.109],
        [-0.053, 0.107, 0.118],
        [0.018, 0.085, 0.082],
      ],
      pants,
      0.01,
    );
    contour(
      knee,
      [
        [-0.354, 0.056, 0.055],
        [-0.28, 0.072, 0.07],
        [-0.16, 0.079, 0.083, -0.014],
        [-0.076, 0.072, 0.069],
        [0.018, 0.075, 0.072],
      ],
      pants,
      0.012,
    );
    contour(
      ankle,
      [
        [-0.076, 0.062, 0.143, 0.061],
        [-0.05, 0.063, 0.149, 0.062],
        [-0.003, 0.059, 0.116, 0.041],
        [0.044, 0.058, 0.065],
        [0.122, 0.065, 0.068],
      ],
      0x362e26,
      0.004,
      'skin',
    );
    for (let k = 0; k < 5; k++)
      cord(
        ankle,
        [
          [-0.031, 0.015 + k * 0.018, 0.061],
          [0, 0.024 + k * 0.018, 0.069],
          [0.032, 0.008 + k * 0.018, 0.062],
        ],
        0.0036,
        0x75664f,
        'cloth',
      );
    limbs.push({ leg, knee, ankle, arm, elbow, hand, side: s });
  }
  for (const [parent, parts] of bones)
    for (const [key, geos] of Object.entries(parts)) {
      const mesh = new T.Mesh(mergeGeometries(geos), materials[key]);
      mesh.castShadow = mesh.receiveShadow = true;
      parent.add(mesh);
      geos.forEach((g) => g.dispose());
    }
  const scale = [1.055, 1.1, 1.02][index];
  root.scale.setScalar(scale);
  const hs = [];
  function hit(node, x, y, z, r, crit = false) {
    hs.push({ node, offset: new V(x, y, z), c: new V(), r: r * scale, crit });
  }
  hit(pelvis, 0, 0, 0, 0.17);
  hit(spine, 0, 0.373, 0, 0.214);
  hit(head, 0, 0, 0.01, 0.127, true);
  hit(spine, 0, 0.176, 0, 0.157);
  for (const { leg, knee, arm, elbow } of limbs) {
    for (const [node, size] of [
      [leg, 0.095],
      [knee, 0.078],
      [arm, 0.079],
      [elbow, 0.052],
    ])
      for (let j = 0; j < 3; j++) hit(node, 0, -j * size * 1.53, 0, size);
  }
  return { root, shadow, pelvis, spine, head, limbs, hs, index };
}

export function poseSurveyor(a, dt, t, moved, heightAt) {
  const p = a.root.position,
    size = a.root.scale.x;
  a.step += ((moved / size) * 2 * PI) / 1.12;
  a.stride = T.MathUtils.damp(a.stride, moved > 0 ? 1 : 0, 12, dt);
  const gait = sin(a.step) * a.stride,
    sway = cos(a.step) * a.stride;
  const strike = max(0, 1 - abs(a.attack - 1.24) / 0.4);
  const recoil = max(0, 1 - a.reaction * 6);
  a.pelvis.position.set(sway * 0.026, 0.88 - 0.038 * abs(gait) - 0.07 * strike, 0);
  a.spine.rotation.set(0.27 + 0.32 * strike - 0.23 * recoil, 0.14 * gait + strike * 0.2, 0.055 * sway + 0.03);
  a.head.rotation.set(
    -a.spine.rotation.x + 0.12 * sin(t * 3 + a.index) - recoil * 0.38,
    0.09 * cos(t * 2),
    -0.14 + 0.1 * sin(t * 2.3) + recoil * 0.24,
  );
  for (const { leg, knee, ankle, arm, elbow, hand, side } of a.limbs) {
    // Linear stance phase and raised return phase. Solve the two links to each ankle.
    const u = (a.step / (2 * PI) + (side === 1 ? 0 : 0.5)) % 1;
    const z = (u < 0.5 ? 0.28 - 1.12 * u : -0.28 * cos((u - 0.5) * 2 * PI)) * a.stride;
    const rise = u > 0.5 ? 0.12 * sin((u - 0.5) * 2 * PI) * a.stride : 0;
    const angle = a.root.rotation.y;
    const grade =
      (heightAt(
        p.x + size * (z * sin(angle) + side * 0.13 * cos(angle)),
        p.z + size * (z * cos(angle) - side * 0.13 * sin(angle)),
      ) -
        p.y) /
      size;
    const down = a.pelvis.position.y - 0.076 - rise - grade,
      dist = min(0.857, max(0.42, Math.hypot(z, down)));
    const hip = Math.acos((0.435 ** 2 + dist ** 2 - 0.423 ** 2) / (0.87 * dist));
    leg.rotation.x = -Math.atan2(z, down) - hip;
    leg.rotation.z = 0.04 * side;
    knee.rotation.x = PI - Math.acos((0.435 ** 2 + 0.423 ** 2 - dist ** 2) / (2 * 0.435 * 0.423));
    ankle.rotation.x = -leg.rotation.x - knee.rotation.x + rise * 1.55;
    const reach = strike * (side === 1 ? 1 : 0.5);
    arm.rotation.set(
      -0.51 + 0.09 * side + sway * 0.34 * side - reach * 1.68,
      0,
      side * (0.16 + reach * 0.22),
    );
    elbow.rotation.x = -0.51 - 0.25 * (side + 1) - abs(sway) * 0.12 + reach * 0.29;
    hand.rotation.x = 0.51 + reach * 0.34;
  }
  a.root.updateMatrixWorld(true);
  for (const sphere of a.hs) sphere.c.copy(sphere.offset).applyMatrix4(sphere.node.matrixWorld);
  a.shadow.position.set(p.x, p.y + 0.038, p.z);
}

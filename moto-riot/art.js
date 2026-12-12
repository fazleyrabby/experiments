'use strict';
const T = THREE;
function paint(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}
const flare = paint(128, 128, (c) => {
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  [1, 0.65, 0.33, 0.17, 0.09, 0.04, 0.01, 0].forEach((a, i) =>
    g.addColorStop(i / 7, 'rgba(255,255,255,' + a + ')'),
  );
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
});
function glow(group, x, y, z, w, h, color) {
  const light = new T.Sprite(
    new T.SpriteMaterial({ map: flare, blending: T.AdditiveBlending, color, depthWrite: false }),
  );
  light.position.set(x, y, z);
  light.scale.set(w, h, 1);
  group.add(light);
  return light;
}
// Assemble the inked, angular lettering from individual racing letterforms.
function logotype(canvas) {
  const c = canvas.getContext('2d');
  const letters = {
    M: 'M0 100V0H34L49 44 65 0H99V100H72V46L57 87H41L26 46V100Z',
    O: 'M15 0H70L84 14V84L68 100H14L0 86V16Z M30 24L28 26V74L30 76H54L56 74V26L54 24Z',
    T: 'M0 0H79V25H54V100H25V25H0Z',
    R: 'M0 0H70L82 12V51L68 63 85 100H53L39 67H28V100H0Z M28 23V45H51L54 42V26L51 23Z',
    I: 'M0 0H30V100H0Z',
  };
  const word = [new Path2D(), new Path2D()];
  let x = 0;
  Array.from('MOTORIOT').forEach((l, i) => {
    if (i === 4) x += 12;
    word[i < 4 ? 0 : 1].addPath(new Path2D(letters[l]), new DOMMatrix().translate(x, 0));
    x += { M: 99, O: 84, T: 79, I: 30, R: 85 }[l] + 4;
  });
  c.setTransform(2.25, 0, -0.75, 2.65, 900 - x * 1.125 + 38, 65);
  c.lineJoin = 'round';
  const poly = (color, d) => {
    c.fillStyle = color;
    c.fill(new Path2D(d));
  };
  const ink = '#100c21';
  poly(ink, 'M-61 9L55 5V103L-70 103L-4 83L-48 78L-3 68L-82 60L-7 50L-50 45L-4 35Z');
  poly(ink, 'M590 -5H715L682 13L741 10L676 30L718 35L668 47L736 52L647 64V110H590Z');
  poly('#ff3623', 'M-31 117L654 101L705 95L663 115L303 123L370 116Z');
  for (let i = 9; i >= 0; i -= 3) {
    c.save();
    c.translate(0, i);
    c.lineWidth = 15;
    c.strokeStyle = ink;
    word.forEach((p) => c.stroke(p));
    c.restore();
  }
  word.forEach((p, i) => {
    c.save();
    c.translate(0, 7);
    c.fillStyle = '#f42d22';
    c.fill(p, 'evenodd');
    c.restore();
    const g = c.createLinearGradient(0, 0, 0, 100);
    const stops = i
      ? ['#fff6a0', '#ffe51d', '#ffdf04', '#ffb400', '#ff8006']
      : ['white', '#ffffff', '#fffcf4', '#dfdcf6', '#afa6d8'];
    stops.forEach((s, j) => g.addColorStop([0, 0.1, 0.56, 0.57, 1][j], s));
    c.lineWidth = 4;
    c.strokeStyle = ink;
    c.stroke(p);
    c.fillStyle = g;
    c.fill(p, 'evenodd');
    c.save();
    c.clip(p, 'evenodd');
    c.translate(0, 2.6);
    c.lineWidth = 2;
    c.strokeStyle = '#ffffff88';
    c.stroke(p);
    c.restore();
  });
  poly('#fff', 'M-64 16H-6V21ZM-49 39H-6V42ZM-74 64H-7V70Z');
  poly('#ffdc12', 'M654 20L720 15L654 26ZM653 50L706 49L653 55ZM632 79L698 77L632 86Z');
}

// Bake primitive geometry into one buffer per moving part. Colors are in display space.
const cube = new T.BoxGeometry(),
  sphere = new T.SphereGeometry(1, 14, 10);
const vec = (...v) => new T.Vector3(...v);
const ink = 0x0a0a1a,
  rubber = 0x171627,
  steel = 0x9097b4,
  light = 0xfff8df;
class Batch {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
  }
  add(geo, color, x, y, z, w = 1, h = 1, d = 1, q = new T.Quaternion()) {
    if (Array.isArray(q)) q = new T.Quaternion().setFromEuler(new T.Euler(...q));
    const m = new T.Matrix4().compose(vec(x, y, z), q, vec(w, h, d));
    const { position, normal } = geo.attributes,
      v = vec();
    const r = (color >> 16) / 255,
      g = ((color >> 8) & 255) / 255,
      b = (color & 255) / 255;
    for (let i = 0; i < (geo.index?.count ?? position.count); i++) {
      const j = geo.index ? geo.index.getX(i) : i;
      v.fromBufferAttribute(position, j).applyMatrix4(m);
      this.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(normal, j)
        .divide(vec(w, h, d))
        .applyQuaternion(q)
        .normalize();
      this.n.push(v.x, v.y, v.z);
      this.c.push(r, g, b);
    }
  }
  box(color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    this.add(cube, color, x, y, z, w, h, d, [rx, ry, rz]);
  }
  oval(color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    this.add(sphere, color, x, y, z, w, h, d, [rx, ry, rz]);
  }
  pipe(color, a, b, r, end = r, sides = 10) {
    const v = vec(...b).sub(vec(...a)),
      m = vec(...a).addScaledVector(v, 0.5);
    const geo = new T.CylinderGeometry(end, r, v.length(), sides);
    this.add(
      geo,
      color,
      m.x,
      m.y,
      m.z,
      1,
      1,
      1,
      new T.Quaternion().setFromUnitVectors(vec(0, 1, 0), v.normalize()),
    );
  }
  // Elliptical sections [y, half width, half depth, center z, color above].
  shell(rows, sides = 16) {
    const point = (row, i) => [
      row[1] * Math.sin((i * TAU) / sides),
      row[0],
      row[3] + row[2] * Math.cos((i * TAU) / sides),
    ];
    for (let j = 1; j < rows.length; j++)
      for (let i = 0; i < sides; i++) {
        const a = rows[j - 1],
          b = rows[j];
        this.quad(a[4], point(a, i), point(a, i + 1), point(b, i + 1), point(b, i));
      }
  }
  quad(color, a, b, c, d) {
    const normal = vec(...b)
      .sub(vec(...a))
      .cross(vec(...c).sub(vec(...a)))
      .normalize();
    for (const v of [a, b, c, a, c, d]) {
      this.p.push(...v);
      this.n.push(normal.x, normal.y, normal.z);
      this.c.push((color >> 16) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255);
    }
  }
  finish(parent, material = toon, outline = true) {
    const geo = new T.BufferGeometry();
    for (const [name, data] of [
      ['position', this.p],
      ['normal', this.n],
      ['color', this.c],
    ])
      geo.setAttribute(name, new T.Float32BufferAttribute(data, 3));
    const mesh = new T.Mesh(geo, material);
    parent.add(mesh);
    if (outline) mesh.add(new T.Mesh(geo, edge));
    return mesh;
  }
}
const toon = new T.ShaderMaterial({
  vertexColors: true,
  vertexShader: `
    varying vec3 col;
    void main(){
      vec3 n=normalize(normalMatrix*normal);
      float l=dot(n,normalize(vec3(-.55,.82,.2)));
      float b=l>.7?1.14:l>.08?1.:l>-.42?.75:.5;
      col=color*b+vec3(.025,.018,.068)*(1.-l);
      if(n.x>.72)col+=vec3(.19,.065,.065);
      if(n.y>.66 && n.z<.38)col+=vec3(.45,.29,.19);
      if(n.x<-.76)col+=vec3(.10,.11,.22);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
  fragmentShader: 'varying vec3 col;void main(){gl_FragColor=vec4(col,1.);}',
});
const edge = new T.ShaderMaterial({
  side: T.BackSide,
  vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position+normal*.008,1.);}',
  fragmentShader: 'void main(){gl_FragColor=vec4(.026,.018,.069,1.);}',
});
function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
function plane(parent, map, w, h, x, y, z, rx = 0, color = 0xffffff, opacity = 1) {
  const p = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map, transparent: true, opacity, color, depthWrite: false }),
  );
  p.position.set(x, y, z);
  p.rotation.x = rx;
  parent.add(p);
  return p;
}
const shadowTex = paint(128, 256, (c) => {
  c.scale(1, 2);
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, '#080514');
  g.addColorStop(0.58, '#0a0719ef');
  g.addColorStop(1, '#06041800');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
});
function bike(scene, color, id) {
  const root = group(scene),
    lean = group(root),
    suit = 0x22213a,
    dark = 0x393652;
  plane(root, shadowTex, 1.55, 3.9, 0, 0.018, 0.18, -PI / 2);
  plane(root, flare, 0.75, 2.7, 0, 0.025, 1.43, -PI / 2, 0xff283c, 0.48);
  const body = new Batch(),
    wheels = [];
  for (const z of [-0.78, 0.78]) {
    const wheel = group(lean, 0, 0.36, z),
      w = new Batch(),
      rear = z > 0;
    wheels.push(wheel);
    const rot = [0, PI / 2, 0];
    w.add(new T.TorusGeometry(0.258, 0.103, 12, 36), rubber, 0, 0, 0, 1, 1, rear ? 1.42 : 1, rot);
    w.add(new T.TorusGeometry(0.197, 0.045, 8, 24), steel, 0, 0, 0, 1, 1, 1.8, rot);
    for (const s of [-1, 1]) {
      w.add(new T.TorusGeometry(0.217, 0.014, 6, 24), color, s * 0.079, 0, 0, 1, 1, 1, rot);
      if (rear)
        for (let j = 0; j < 16; j++) {
          const a = (j * TAU) / 16;
          w.box(
            0x333046,
            s * 0.065,
            0.345 * Math.cos(a),
            0.345 * Math.sin(a),
            0.082,
            0.011,
            0.017,
            a,
            s * 0.55,
            0,
          );
        }
    }
    for (let j = 0; j < 6; j++) w.box(ink, 0, 0, 0, 0.075, 0.4, 0.034, (j * PI) / 6);
    w.finish(wheel, toon, false);
  }
  body.shell([
    [0.25, 0, 0, 0, ink],
    [0.3, 0.18, 0.33, 0, ink],
    [0.53, 0.31, 0.64, -0.11, color],
    [0.68, 0.36, 0.67, -0.2, ink],
    [0.83, 0.32, 0.75, -0.19, color],
    [0.98, 0.29, 0.49, -0.46, color],
    [1.09, 0.23, 0.28, -0.49, ink],
    [1.15, 0.03, 0.04, -0.44],
  ]);
  body.oval(ink, 0, 0.849, 0.12, 0.29, 0.113, 0.55);
  body.box(ink, 0, 0.95, 0.75, 0.46, 0.12, 0.51, -0.13);
  body.shell([
    [0.774, 0.04, 0.05, 0.62, ink],
    [0.825, 0.19, 0.38, 0.63, dark],
    [0.91, 0.27, 0.42, 0.63, color],
    [1.005, 0.3, 0.38, 0.64, color],
    [1.024, 0.21, 0.28, 0.63, ink],
    [1.036, 0.002, 0.002, 0.61],
  ]);
  body.box(ink, 0, 0.949, 1.034, 0.398, 0.104, 0.055);
  body.box(0xff1229, 0, 0.953, 1.067, 0.361, 0.075, 0.03);
  body.box(0xffcead, 0, 0.958, 1.086, 0.305, 0.022, 0.012);
  body.box(ink, 0, 0.775, 0.74, 0.32, 0.072, 0.34, -0.22);
  for (const s of [-1, 1]) {
    const at = (x, y, z) => [s * x, y, z];
    body.pipe(steel, at(0.14, 0.36, -0.78), at(0.16, 1.11, -0.53), 0.04);
    body.pipe(ink, at(0.17, 0.36, 0.81), at(0.18, 0.49, -0.22), 0.067, 0.091, 6);
    body.pipe(steel, at(0.135, 0.36, 0.78), at(0.209, 0.36, 0.78), 0.046);
    body.pipe(dark, at(0.18, 0.39, 0.67), at(0.23, 0.83, 0.16), 0.046);
    body.pipe(color, at(0.18, 0.48, 0.55), at(0.211, 0.72, 0.31), 0.054);
    body.pipe(ink, at(0.28, 0.31, 0.01), at(0.34, 0.62, 0.89), 0.072, 0.122);
    body.pipe(steel, at(0.31, 0.443, 0.42), at(0.34, 0.627, 0.91), 0.097, 0.108);
    body.pipe(ink, at(0.34, 0.628, 0.915), at(0.341, 0.638, 0.943), 0.092);
    body.pipe(0x49475c, at(0.34, 0.638, 0.944), at(0.34, 0.644, 0.96), 0.06);
    body.pipe(ink, at(0.34, 0.645, 0.961), at(0.34, 0.647, 0.97), 0.045);
    body.pipe(ink, at(0.23, 0.338, 0.12), at(0.472, 0.338, 0.12), 0.03);
    body.box(color, s * 0.234, 0.955, 0.889, 0.116, 0.094, 0.388, -0.15, s * 0.28, s * 0.22);
    body.box(0xff2735, s * 0.225, 0.952, 1.067, 0.071, 0.037, 0.032, 0, s * 0.37, s * 0.28);
    body.pipe(ink, at(0, 1.075, -0.55), at(0.51, 1.16, -0.49), 0.029);
    body.pipe(ink, at(0.37, 1.12, -0.53), at(0.53, 1.33, -0.61), 0.014);
    body.oval(ink, s * 0.552, 1.348, -0.62, 0.109, 0.059, 0.044, 0, 0, s * 0.32);
    body.oval(0x9796ce, s * 0.552, 1.35, -0.59, 0.092, 0.046, 0.019, 0, 0, s * 0.32);
  }
  body.finish(lean);
  glow(lean, 0, 0.953, 1.13, 1.17, 0.58, 0xff0f15);
  const jets = [-1, 1].map((s) => glow(lean, s * 0.34, 0.64, 1.035, 0.56, 0.63, 0x26edff));
  const rider = group(lean, 0, 0.93, 0.11),
    jacket = new Batch();
  jacket.shell([
    [-0.077, 0.12, 0.11, 0.016, ink],
    [0.012, 0.255, 0.23, 0.023, suit],
    [0.12, 0.243, 0.193, 0, color],
    [0.163, 0.224, 0.17, -0.02, ink],
    [0.193, 0.222, 0.183, -0.032, suit],
    [0.402, 0.301, 0.207, -0.136, suit],
    [0.547, 0.352, 0.193, -0.252, color],
    [0.612, 0.294, 0.159, -0.304, ink],
    [0.656, 0.178, 0.158, -0.337, ink],
    [0.698, 0.102, 0.112, -0.35],
  ]);
  for (const s of [-1, 1]) {
    jacket.pipe(color, [s * 0.217, 0.206, 0.012], [s * 0.27, 0.527, -0.155], 0.026, 0.047);
    jacket.pipe(light, [s * 0.079, 0.55, -0.048], [s * 0.244, 0.549, -0.094], 0.012);
    jacket.pipe(dark, [s * 0.074, 0.071, 0.217], [s * 0.22, 0.071, 0.136], 0.019);
  }
  jacket.finish(rider);
  const badge = paint(256, 208, (c) => {
    c.translate(128, 104);
    c.fillStyle = '#' + color.toString(16).padStart(6, '0');
    if (id === 0) {
      for (let s of [-1, 1]) {
        c.save();
        c.scale(s, 1);
        for (let j = 0; j < 3; j++) {
          c.beginPath();
          c.moveTo(47, -45 + j * 32);
          c.lineTo(125 - j * 16, -74 + j * 39);
          c.lineTo(105 - j * 15, -40 + j * 38);
          c.lineTo(46, -21 + j * 32);
          c.fill();
        }
        c.restore();
      }
      c.fill(new Path2D('M8 -101H61L16 -25H53L-38 96L-14 13H-53Z'));
    } else {
      c.font = 'italic 900 142px Arial';
      c.textAlign = 'center';
      c.fillStyle = 'white';
      c.fillText(String(id + 10), 0, 50);
    }
  });
  plane(rider, badge, 0.36, 0.304, 0, 0.381, 0.087, -0.49);
  const head = group(rider, 0, 0.777, -0.346),
    helmet = new Batch();
  helmet.shell([
    [-0.181, 0.09, 0.13, 0, ink],
    [-0.144, 0.17, 0.185, 0, ink],
    [-0.112, 0.192, 0.199, 0, color],
    [-0.06, 0.208, 0.219, 0, ink],
    [-0.033, 0.21, 0.223, 0, color],
    [0.05, 0.205, 0.218, 0, color],
    [0.13, 0.166, 0.18, 0, color],
    [0.178, 0.099, 0.104, 0, light],
    [0.19, 0.025, 0.035, 0],
  ]);
  helmet.box(ink, 0, -0.093, 0.203, 0.149, 0.049, 0.024, -0.23);
  helmet.box(light, 0, -0.092, 0.219, 0.109, 0.012, 0.01, -0.23);
  for (const s of [-1, 1]) {
    helmet.pipe(ink, [s * 0.09, 0.178, 0.035], [s * 0.09, 0.133, 0.161], 0.022);
    helmet.pipe(ink, [s * 0.09, 0.133, 0.161], [s * 0.093, 0.062, 0.198], 0.022, 0.018);
    helmet.pipe(ink, [s * 0.093, 0.062, 0.198], [s * 0.157, 0.012, 0.15], 0.018, 0.007);
    helmet.pipe(ink, [s * 0.16, -0.038, 0], [s * 0.207, -0.038, 0], 0.062);
    helmet.pipe(steel, [s * 0.205, -0.038, 0], [s * 0.213, -0.038, 0], 0.03);
  }
  helmet.oval(ink, 0, 0.018, -0.074, 0.218, 0.111, 0.171);
  helmet.finish(head);
  const limbs = [];
  for (const s of [-1, 1]) {
    const arm = group(rider, s * 0.308, 0.51, -0.253),
      a = new Batch();
    a.oval(color, 0, 0, 0, 0.139, 0.139, 0.155);
    a.pipe(suit, [0, 0, 0], [s * 0.181, -0.276, 0.062], 0.125, 0.097);
    a.pipe(color, [s * 0.039, -0.061, 0.012], [s * 0.074, -0.116, 0.025], 0.13, 0.121);
    a.pipe(light, [s * 0.086, -0.135, 0.031], [s * 0.099, -0.154, 0.035], 0.119, 0.115);
    a.oval(ink, s * 0.181, -0.276, 0.062, 0.112, 0.105, 0.111);
    a.finish(arm);
    const upper = vec(s * 0.181, -0.276, 0.062);
    const lower = vec(-s * 0.05, -0.004, -0.289);
    const forearm = group(arm, ...upper.toArray());
    const glove = new Batch();
    glove.pipe(color, [0, 0, 0], [-s * 0.05, -0.004, -0.227], 0.097, 0.075);
    glove.oval(ink, ...lower.toArray(), 0.086, 0.087, 0.115);
    glove.finish(forearm);
    const leg = group(lean, s * 0.189, 0.949, 0.151),
      l = new Batch();
    l.pipe(suit, [0, 0, 0], [s * 0.214, -0.326, -0.388], 0.15, 0.125);
    l.oval(color, s * 0.205, -0.327, -0.388, 0.124, 0.128, 0.133);
    l.pipe(ink, [s * 0.205, -0.33, -0.388], [s * 0.204, -0.543, 0.069], 0.123, 0.092);
    l.pipe(dark, [s * 0.204, -0.428, -0.129], [s * 0.205, -0.527, 0.043], 0.125, 0.107);
    l.oval(ink, s * 0.21, -0.548, 0.03, 0.112, 0.082, 0.212);
    l.box(color, s * 0.21, -0.542, 0.212, 0.157, 0.047, 0.044);
    l.finish(leg);
    limbs.push({ s, arm, forearm, upper, lower, leg });
  }
  return { root, lean, rider, head, wheels, limbs, jets };
}

// Collectibles use the same unlit ink and additive glow as the bike lamps.
function pickupModels(scene) {
  const all = {};
  for (const [type, color] of Object.entries({ ice: 0x00daff, fire: 0xff6c17, health: 0xff2058 })) {
    const model = group(scene);
    const texture = paint(192, 192, (c) => {
      c.translate(96, 96);
      c.fillStyle = '#13132f';
      c.strokeStyle = '#' + color.toString(16).padStart(6, '0');
      c.lineWidth = 12;
      c.beginPath();
      for (let j = 0; j < 6; j++) c.lineTo(87 * Math.sin((j * PI) / 3), 87 * Math.cos((j * PI) / 3));
      c.closePath();
      c.fill();
      c.stroke();
      c.fillStyle = c.strokeStyle = '#fffceb';
      if (type === 'health') {
        c.fillRect(-14, -45, 28, 90);
        c.fillRect(-45, -14, 90, 28);
      } else if (type === 'fire') {
        c.fill(
          new Path2D(
            'M-17 45Q-52 26 -31 -12L-25 4Q-1 -24 -12 -58Q19 -34 20 -9L31 -22Q61 23 12 47Q25 20 0 5Q-24 27 -17 45',
          ),
        );
      } else {
        c.lineWidth = 8;
        for (let j = 0; j < 6; j++) {
          c.rotate(PI / 3);
          c.stroke(new Path2D('M0 0V-53M-15 -41L0 -27L15 -41'));
        }
      }
    });
    plane(model, texture, 1.39, 1.39, 0, 0, 0);
    glow(model, 0, 0, -0.03, 3.1, 3.1, color);
    plane(model, flare, 2.4, 3.3, 0, -1, 0.01, -PI / 2, color, 0.82);
    all[type] = model;
  }
  return all;
}
function streaks(scene) {
  const g = new Batch(),
    random = randomizer(835),
    root = group(scene);
  for (let j = 0; j < 58; j++) {
    const a = random() * TAU,
      r = 2.35 + random() * 1.9,
      z = -random() * 14;
    const x = Math.cos(a) * r * 1.54,
      y = Math.sin(a) * r;
    g.box(0xafffff, x, y, z, 0.012, 0.012, 1 + random() * 3);
  }
  g.finish(
    root,
    new T.MeshBasicMaterial({ color: 0xafffff, transparent: true, opacity: 0.45, depthWrite: false }),
    false,
  );
  return root;
}

// A single rack follows the active glove. The chain links follow a moving curve.
function createGear(rider) {
  const grip = group(rider),
    bat = group(grip),
    mallet = group(grip),
    chain = group(grip);
  const wood = new Batch(),
    hammer = new Batch();
  wood.shell([
    [-0.16, 0.001, 0.001, 0, ink],
    [-0.15, 0.062, 0.062, 0, 0xff3037],
    [-0.102, 0.061, 0.061, 0, ink],
    [-0.095, 0.035, 0.035, 0, ink],
    [0.14, 0.041, 0.041, 0, 0xef2641],
    [0.18, 0.042, 0.042, 0, light],
    [0.26, 0.042, 0.042, 0, 0xf6ae4f],
    [0.63, 0.081, 0.081, 0, 0xffe19a],
    [0.69, 0.086, 0.086, 0, 0xfa383e],
    [0.74, 0.086, 0.086, 0, light],
    [0.765, 0.086, 0.086, 0, 0xe32134],
    [0.806, 0.086, 0.086, 0, 0xffdd87],
    [0.93, 0.083, 0.083, 0, 0xffeab2],
    [0.966, 0.063, 0.063, 0, 0xfff6ac],
    [0.97, 0.001, 0.001, 0],
  ]);
  wood.finish(bat);
  hammer.pipe(ink, [0, -0.17, 0], [0, 0.79, 0], 0.059);
  hammer.pipe(0xff5028, [0, 0.13, 0], [0, 0.65, 0], 0.046);
  hammer.pipe(0xc72860, [-0.31, 0.76, 0], [0.31, 0.76, 0], 0.2, 0.2, 12);
  hammer.pipe(0xffcb18, [-0.075, 0.76, 0], [0.075, 0.76, 0], 0.212, 0.212, 12);
  for (const s of [-1, 1]) {
    hammer.pipe(ink, [s * 0.24, 0.76, 0], [s * 0.37, 0.76, 0], 0.226, 0.23);
    hammer.pipe(0x64fbff, [s * 0.28, 0.76, 0], [s * 0.313, 0.76, 0], 0.233);
    hammer.pipe(steel, [s * 0.37, 0.76, 0], [s * 0.38, 0.76, 0], 0.18);
  }
  hammer.finish(mallet);
  const link = new Batch();
  link.add(new T.TorusGeometry(0.058, 0.019, 7, 14), 0xcbdcff, 0, 0, 0, 0.92, 1.58, 1);
  const first = link.finish(chain);
  const links = [first];
  for (let j = 1; j < 18; j++) {
    const obj = first.clone();
    chain.add(obj);
    links.push(obj);
  }
  const axis = vec(0, 1, 0),
    dir = vec();
  // Animate joint directions in rider space. The elbow and wrist retain their
  // actual segment lengths, and the grip stays at the center of the glove.
  // Each frame gives time, upper arm, forearm and prop directions.
  const poses = [
    [0, [0.181, -0.276, 0.062], [-0.05, -0.004, -0.289], [0.36, 0.72, -0.65]],
    [0.24, [0.61, -0.6, 0.51], [0.09, 0.91, 0.38], [0.09, 0.93, 0.36]],
    [0.34, [0.89, -0.26, 0.4], [0.74, 0.63, 0.17], [0.48, 0.77, 0.52]],
    [0.48, [1, 0.08, 0.06], [1, 0.11, -0.07], [1, 0.04, 0.03]],
    [0.64, [0.91, -0.14, -0.39], [0.76, -0.21, -0.6], [0.72, -0.33, -0.65]],
    [0.83, [0.82, -0.54, -0.12], [0.15, -0.16, -1], [0.38, -0.29, -0.9]],
    [1, [0.181, -0.276, 0.062], [-0.05, -0.004, -0.289], [0.2, 0.29, -1]],
  ];
  function sample(t, column, side) {
    let i = 1;
    while (i < poses.length - 1 && t > poses[i][0]) i++;
    const a = poses[i - 1],
      b = poses[i],
      f = clamp((t - a[0]) / (b[0] - a[0]), 0, 1);
    const out = vec(...a[column])
      .normalize()
      .lerp(vec(...b[column]).normalize(), f);
    out.x *= side;
    return out.normalize();
  }
  function pose(kind, limb, t, clock) {
    const { arm, forearm, upper, lower, s } = limb;
    const shoulder = sample(t, 1, s),
      elbow = sample(t, 2, s);
    arm.quaternion.setFromUnitVectors(upper.clone().normalize(), shoulder);
    forearm.quaternion.setFromUnitVectors(
      lower.clone().normalize(),
      elbow.clone().applyQuaternion(arm.quaternion.clone().invert()),
    );
    grip.position
      .copy(arm.position)
      .addScaledVector(shoulder, upper.length())
      .addScaledVector(elbow, lower.length());
    bat.visible = kind === 'bat';
    mallet.visible = kind === 'mallet';
    chain.visible = kind === 'chain';
    const extent = Math.sin(PI * t) ** 2;
    const facing = sample(t, 3, s);
    if (mallet.visible) facing.y -= 0.33 * extent;
    grip.quaternion.setFromUnitVectors(axis, facing.normalize());
    grip.scale.setScalar(clamp(Math.min(t / 0.14, (0.94 - t) / 0.16), 0.001, 1));
    grip.visible = t > 0.01 && t < 0.94;
    if (chain.visible) {
      grip.rotation.set(0, 0, 0);
      const point = vec();
      for (let i = 0; i < links.length; i++) {
        const u = i / (links.length - 1),
          link = links[i];
        const stretch = Math.sin(PI * clamp((t - u * 0.085) * 1.08, 0, 1)) ** 2;
        const bend = (1 - stretch) * (-1.39 + u * 1.22) + stretch * (0.25 * Math.sin(u * TAU + t * 8));
        const sway = (1 - stretch) * u * (1.52 + 0.19 * Math.sin(clock * 4)) + stretch * (t - 0.5) * 3;
        dir.set(s * Math.cos(bend) * Math.cos(sway), Math.sin(bend), Math.cos(bend) * Math.sin(sway));
        link.position.copy(point);
        link.quaternion.setFromUnitVectors(axis, dir);
        link.rotateY(i % 2 ? 1.14 : -0.14);
        point.addScaledVector(dir, 0.127 + 0.042 * stretch);
      }
      chain.scale.setScalar(0.68 + extent * 0.32);
    }
  }
  return { pose, grip };
}

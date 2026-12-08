'use strict';

const $ = id => document.getElementById(id);
const field = $('field');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: field, antialias: true, powerPreference: 'high-performance' });
} catch (error) {
  $('start').disabled = true;
  $('bootError').hidden = false;
  $('bootError').textContent = 'Tidebreak needs a browser with WebGL 2.';
  throw error;
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x305b74);
scene.fog = new THREE.FogExp2(0x4f668b, 0.014);
const camera = new THREE.OrthographicCamera();
const cameraTarget = new THREE.Vector3();
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const touchMode = matchMedia('(pointer: coarse)');
scene.add(new THREE.HemisphereLight(0xe5f4ff, 0x32416f, 2.0));
const sun = new THREE.DirectionalLight(0xffe4ae, 2.65);
sun.position.set(-25, 33, -16);
scene.add(sun);
const edgeLight = new THREE.DirectionalLight(0x94e9ed, 1);
edgeLight.position.set(15, 9, 19);
scene.add(edgeLight);

const TAU = Math.PI * 2;
const viewYaw = 0.27;
const viewSin = Math.sin(viewYaw);
const viewCos = Math.cos(viewYaw);
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const forwardTurn = (angle, target) => Math.atan2(Math.sin(target - angle), Math.cos(target - angle));
const standard = (color, props = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.84, ...props });
const flat = (color, props = {}) => new THREE.MeshBasicMaterial({ color, ...props });
const box = new THREE.BoxGeometry(1, 1, 1);
const bevel = new THREE.RoundedBoxGeometry(1, 1, 1, 2, 0.04);
const sphere = new THREE.SphereGeometry(1, 24, 16);
const shellGeometry = new THREE.IcosahedronGeometry(1, 2);
const faceted = new THREE.IcosahedronGeometry(1, 0);
const lowSphere = new THREE.IcosahedronGeometry(1, 1);
const capsule = new THREE.CapsuleGeometry(0.5, 1, 5, 14);
const diamond = new THREE.OctahedronGeometry(1, 0);
const disk = new THREE.CircleGeometry(1, 26);
const hoop = new THREE.RingGeometry(0.89, 1, 40);
const world = new THREE.Group();
scene.add(world);
const radius = 54;

let seed = 62019;
function scatter() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return seed / 4294967296;
}
function mesh(parent, geometry, material, x, y, z, sx = 1, sy = sx, sz = sx) {
  const object = new THREE.Mesh(geometry, material);
  object.position.set(x, y, z);
  object.scale.set(sx, sy, sz);
  parent.add(object);
  return object;
}
function groundTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const g = canvas.getContext('2d');
  g.fillStyle = '#30667a';
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9200; i++) {
    g.fillStyle = scatter() > 0.54 ? '#b5eeff12' : '#0e225728';
    g.fillRect(scatter() * 512, scatter() * 512, 1 + scatter() * 5, 1 + scatter() * 4);
  }
  for (let i = 0; i < 210; i++) {
    const x = scatter() * 512;
    const y = scatter() * 512;
    g.strokeStyle = i % 3 ? '#a1e8ed28' : '#152a535a';
    g.beginPath();
    g.ellipse(x, y, 3 + scatter() * 14, 1 + scatter() * 3, -0.3, 0.1, 3.2);
    g.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(15, 15);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
  return texture;
}
const ground = mesh(world, new THREE.PlaneGeometry(156, 156), standard(0xffffff, { map: groundTexture(), roughness: 0.94 }), 0, 0, 0);
ground.rotation.x = -Math.PI / 2;
const wet = standard(0x194761, { roughness: 0.38, metalness: 0.2 });
const seam = flat(0x83d9db, { transparent: true, opacity: 0.45 });
const chalk = standard(0xd6e7f5, { roughness: 0.63 });
const cut = standard(0x617aa2, { roughness: 0.67 });
const rail = standard(0x476382, { roughness: 0.53, metalness: 0.22 });
const gasket = standard(0x253b5e);
const foundation = standard(0x334d73);
const stripe = standard(0xf49151, { emissive: 0xa74018, emissiveIntensity: 0.35 });
const quartz = standard(0x27ebbd, { emissive: 0x0eb694, emissiveIntensity: 0.65 });
const ripple = flat(0x78e5ff, { transparent: true, opacity: 0.28 });
const platforms = [];
function floorMark(geometry, material, x, z, sx, sz, y = 0.013) {
  const mark = mesh(world, geometry, material, x, y, z, sx, sz, 1);
  mark.rotation.x = -Math.PI / 2;
  return mark;
}
for (let i = 0; i < 95; i++) {
  const angle = scatter() * TAU;
  const r = 6 + scatter() * 51;
  const x = Math.cos(angle) * r;
  const z = Math.sin(angle) * r;
  const s = 0.3 + scatter() * 2;
  floorMark(disk, wet, x, z, s * 1.8, s * 0.57);
  const ring = floorMark(hoop, ripple, x + 0.3, z - 0.1, s * 1.1, s * 0.35, 0.018);
  ring.rotation.z = scatter() * 0.4;
}
for (const r of [9.6, 18, 33, 51.8]) {
  floorMark(new THREE.RingGeometry(r - 0.055, r, 128), seam, 0, 0, 1, 1, 0.022);
}
for (let i = 0; i < 40; i++) {
  const angle = i / 40 * TAU;
  const marker = floorMark(new THREE.PlaneGeometry(), seam, Math.sin(angle) * 18, Math.cos(angle) * 18, 0.1, i % 5 ? 0.65 : 1.85, 0.026);
  marker.rotation.z = angle;
}

function platform(x, z, w, d, height, beacon = false) {
  platforms.push({ x, z, w, d, height });
  floorMark(disk, wet, x + 0.38, z + 0.48, w * 0.7, d * 0.72);
  mesh(world, bevel, foundation, x, 0.12, z, w + 0.25, 0.24, d + 0.25);
  mesh(world, bevel, cut, x, height / 2 - 0.06, z, w - 0.12, height - 0.12, d - 0.12);
  mesh(world, bevel, gasket, x, height - 0.24, z, w - 0.04, 0.16, d - 0.04);
  mesh(world, bevel, chalk, x, height - 0.105, z, w, 0.21, d);
  mesh(world, bevel, stripe, x, height - 0.14, z + d / 2 + 0.008, w * 0.57, 0.054, 0.029);
  for (const side of [-1, 1]) {
    mesh(world, bevel, rail, x + side * w * 0.36, height * 0.45, z + d / 2 - 0.07, 0.17, height * 0.66, 0.11);
    mesh(world, box, cut, x + side * w * 0.39, height + 0.007, z, 0.026, 0.012, d * 0.84);
    mesh(world, box, cut, x, height + 0.007, z + side * d * 0.416, w * 0.78, 0.012, 0.026);
    for (const end of [-1, 1]) {
      mesh(world, sphere, rail, x + side * w * 0.428, height + 0.009, z + end * d * 0.431, 0.067, 0.021, 0.067);
    }
  }
  if (beacon) {
    mesh(world, bevel, foundation, x + w * 0.34, height - 0.40, z + d / 2, 0.51, 0.26, 0.10);
    mesh(world, bevel, quartz, x + w * 0.34, height - 0.38, z + d / 2 + 0.055, 0.31, 0.064, 0.025);
  }
}
[
  [7, -1, 3.2, 4.1, 0.9], [11, -4, 3.3, 3.8, 2.28], [15, -8, 4, 4.15, 3.65],
  [20, -11, 4.4, 4.5, 5], [25.6, -13.6, 4.1, 4.8, 6.15],
  [-7, 4, 4.2, 2.9, 1], [-11, 7.5, 3.25, 3.15, 2.28], [-15, 12, 4, 4.4, 3.64],
  [-9, -11, 3.45, 3.35, 0.92], [-12, -16, 4, 4, 2.3], [-16, -20, 4.8, 4.4, 3.8],
  [4, 10, 4, 2.8, 0.84], [7, 14.2, 4.7, 3.3, 2], [10, 18.7, 4.5, 4, 3.2],
  [22, 13, 3.3, 4.3, 1.1], [25, 17, 3.45, 4.4, 2.4], [28.8, 21, 4.8, 4, 3.8],
  [-24, -4, 4, 4.3, 1], [-29, -5, 4, 4.3, 2.4], [-34, -5, 4.5, 4.3, 4.1],
  [1, -20, 3.7, 3.9, 1], [2, -25, 4.5, 4.4, 2.4], [2, -30.5, 5, 4.3, 3.6]
].forEach(args => platform(...args, true));

const scenery = new THREE.InstancedMesh(faceted, cut, 220);
const flora = new THREE.InstancedMesh(faceted, quartz, 144);
const matrix = new THREE.Object3D();
for (let i = 0; i < 220; i++) {
  const angle = scatter() * TAU;
  const r = 4 + scatter() * 53;
  const x = Math.sin(angle) * r;
  const z = Math.cos(angle) * r;
  const s = 0.045 + scatter() * scatter() * 0.45;
  matrix.position.set(x, s * 0.25, z);
  matrix.scale.set(s * 1.4, s * 0.62, s);
  matrix.rotation.set(scatter(), scatter() * TAU, scatter());
  scenery.setMatrixAt(i, matrix.matrix.compose(matrix.position, matrix.quaternion, matrix.scale));
  if (i < 144) {
    matrix.position.set(x + 0.4, s * 0.65, z + 0.1);
    matrix.scale.set(s * 0.3, s * 1.4, s * 0.31);
    flora.setMatrixAt(i, matrix.matrix.compose(matrix.position, matrix.quaternion, matrix.scale));
  }
}
world.add(scenery, flora);
for (let i = 0; i < 42; i++) {
  const a = i / 42 * TAU;
  const x = Math.sin(a) * 56.5;
  const z = Math.cos(a) * 56.5;
  const h = 0.7 + scatter() * 2.6;
  const block = mesh(world, box, i % 6 ? foundation : cut, x, h / 2, z, 7.7, h, 2.5);
  block.rotation.y = a;
}

// Static detail shares GPU batches so the rounded arena stays cheap to draw.
const sceneryBatches = new Map();
for (const detail of world.children) {
  if (detail.isInstancedMesh || detail.material.transparent) continue;
  const key = `${detail.geometry.id}:${detail.material.id}`;
  if (!sceneryBatches.has(key)) sceneryBatches.set(key, []);
  sceneryBatches.get(key).push(detail);
}
for (const details of sceneryBatches.values()) {
  if (details.length < 2) continue;
  const batch = new THREE.InstancedMesh(details[0].geometry, details[0].material, details.length);
  for (const [index, detail] of details.entries()) {
    detail.updateMatrix();
    batch.setMatrixAt(index, detail.matrix);
  }
  world.remove(...details);
  world.add(batch);
}

const coat = standard(0xf67b28, { roughness: 0.49, emissive: 0xbb3608, emissiveIntensity: 0.25 });
const pale = standard(0xffc453, { roughness: 0.35, emissive: 0xca670d, emissiveIntensity: 0.20 });
const seal = standard(0x102d3a, { roughness: 0.63 });
const harness = standard(0x294d59, { roughness: 0.39, metalness: 0.21 });
const visor = standard(0x164e5e, { roughness: 0.12, metalness: 0.38 });
const glow = flat(0xd7fff0);
const pennant = standard(0xffebe0, { roughness: 0.72, side: THREE.DoubleSide });
const hero = new THREE.Group();
const pose = new THREE.Group();
hero.add(pose);
scene.add(hero);
const trunk = new THREE.Group();
trunk.position.y = 1.03;
pose.add(trunk);
mesh(trunk, capsule, coat, 0, 0.24, 0, 0.59, 0.30, 0.39);
mesh(trunk, sphere, pale, 0, 0.39, 0.10, 0.265, 0.176, 0.155);
mesh(trunk, sphere, seal, 0, -0.01, 0, 0.28, 0.13, 0.21);
mesh(trunk, bevel, harness, 0, 0.04, 0.174, 0.25, 0.115, 0.096);
mesh(trunk, bevel, pale, 0, 0.049, 0.223, 0.10, 0.06, 0.018);
mesh(trunk, bevel, seal, 0, 0.29, -0.188, 0.47, 0.55, 0.28);
for (const side of [-1, 1]) {
  mesh(trunk, capsule, harness, side * 0.159, 0.28, -0.29, 0.115, 0.242, 0.11);
  mesh(trunk, capsule, quartz, side * 0.149, 0.31, -0.339, 0.055, 0.152, 0.059);
  const strap = mesh(trunk, bevel, seal, side * 0.148, 0.263, 0.235, 0.048, 0.34, 0.035);
  strap.rotation.z = side * -0.24;
}
mesh(trunk, sphere, glow, 0, 0.37, -0.345, 0.043, 0.039, 0.015);
mesh(trunk, sphere, seal, 0, 0.521, 0, 0.223, 0.094, 0.19);
mesh(trunk, sphere, pennant, 0, 0.572, 0.005, 0.211, 0.064, 0.181);
const head = new THREE.Group();
head.position.set(0, 0.755, 0.048);
trunk.add(head);
mesh(head, sphere, pale, 0, 0, 0, 0.286, 0.265, 0.253);
mesh(head, sphere, seal, 0, -0.029, 0.139, 0.242, 0.158, 0.146);
mesh(head, sphere, visor, 0, -0.019, 0.161, 0.218, 0.125, 0.138);
const glint = mesh(head, sphere, glow, -0.053, 0.034, 0.274, 0.092, 0.012, 0.011);
glint.rotation.z = 0.13;
for (const side of [-1, 1]) {
  mesh(head, sphere, coat, side * 0.253, -0.046, -0.018, 0.065, 0.102, 0.093);
  mesh(head, sphere, harness, side * 0.286, -0.045, -0.018, 0.04, 0.055, 0.053);
}

function joint(parent, x, y, z) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  parent.add(group);
  return group;
}
const thighLength = 0.43;
const shinLength = 0.39;
const limbs = [-1, 1].map(side => {
  const leg = joint(pose, side * 0.158, 1.01, 0);
  mesh(leg, capsule, coat, 0, -0.193, 0, 0.22, 0.244, 0.211);
  const knee = joint(leg, 0, -thighLength, 0);
  mesh(knee, capsule, seal, 0, -0.169, 0, 0.183, 0.205, 0.18);
  mesh(knee, sphere, pale, 0, -0.047, 0.073, 0.108, 0.106, 0.057);
  const boot = joint(knee, 0, -shinLength, 0);
  mesh(boot, bevel, seal, 0, -0.035, 0.058, 0.213, 0.147, 0.345);
  mesh(boot, sphere, pale, 0, -0.010, 0.173, 0.104, 0.060, 0.089);
  mesh(boot, bevel, harness, 0, -0.094, 0.059, 0.224, 0.048, 0.352);
  const arm = joint(trunk, side * 0.32, 0.379, 0);
  arm.rotation.z = side * 0.13;
  mesh(arm, sphere, pale, 0, -0.031, 0, 0.123, 0.135, 0.129);
  mesh(arm, capsule, coat, 0, -0.148, 0, 0.167, 0.153, 0.17);
  const elbow = joint(arm, 0, -0.29, 0);
  mesh(elbow, capsule, seal, 0, -0.089, 0, 0.153, 0.122, 0.151);
  mesh(elbow, capsule, pale, 0, -0.147, 0.035, 0.14, 0.081, 0.117);
  mesh(elbow, sphere, seal, 0, -0.244, 0.001, 0.081, 0.087, 0.077);
  return { side, leg, knee, boot, arm, elbow };
});
const scarfRows = 16;
const scarfGeometry = new THREE.PlaneGeometry(1, 1, 2, scarfRows);
const scarfPositions = scarfGeometry.getAttribute('position');
scarfPositions.setUsage(THREE.DynamicDrawUsage);
const scarf = mesh(trunk, scarfGeometry, pennant, 0.10, 0.56, -0.154);
scarf.frustumCulled = false;

function shadowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(32, 32, 10, 32, 32, 31);
  gradient.addColorStop(0, '#fff');
  gradient.addColorStop(0.62, '#ffffff78');
  gradient.addColorStop(1, '#ffffff00');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

const softShadow = shadowTexture();
const shadowPlane = new THREE.PlaneGeometry(2, 2);
const heroShadow = floorMark(shadowPlane, flat(0x071d31, { map: softShadow, transparent: true, opacity: 0.59, depthWrite: false }), 0, 0, 1, 0.67);
const heroRing = floorMark(hoop, flat(0xffe4af, { transparent: true, opacity: 0.82 }), 0, 0, 0.85, 0.85, 0.028);
const maxEnemies = 210;
const crawler = 0;
const skitter = 1;
const lobber = 2;
const breaker = 3;
const enemyBody = new THREE.InstancedMesh(shellGeometry, standard(0xffffff, { roughness: 0.40, metalness: 0.13 }), maxEnemies);
const enemyHead = new THREE.InstancedMesh(shellGeometry, standard(0xffffff, { roughness: 0.31 }), maxEnemies);
const enemyEye = new THREE.InstancedMesh(lowSphere, flat(0xffffff, { toneMapped: false }), maxEnemies);
const enemyLimbs = new THREE.InstancedMesh(shellGeometry, standard(0xffffff, { roughness: 0.43 }), 2 * maxEnemies);
const enemyClaws = new THREE.InstancedMesh(lowSphere, standard(0xffffff, { roughness: 0.38 }), 2 * maxEnemies);
const enemyCrest = new THREE.InstancedMesh(shellGeometry, standard(0xffffff, { roughness: 0.28, emissive: 0x9851b0, emissiveIntensity: 0.15 }), maxEnemies);
const enemyShadow = new THREE.InstancedMesh(shadowPlane, flat(0x0a122d, { map: softShadow, transparent: true, opacity: 0.53, depthWrite: false }), maxEnemies);
const enemyBatches = [enemyBody, enemyHead, enemyEye, enemyLimbs, enemyClaws, enemyCrest, enemyShadow];
for (const batch of enemyBatches) {
  batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  batch.frustumCulled = false;
  batch.count = 0;
  scene.add(batch);
}
const enemyColors = [
  [0x2d254f, 0x584a9f, 0x9581cf, 0xc0eaff],
  [0x6b2446, 0xc0476d, 0xfb814b, 0xffdb7d],
  [0x54234e, 0xca419e, 0xf561c0, 0xffc4f0],
  [0x2b234f, 0x59418d, 0xe0579d, 0xffcf79]
].map(palette => palette.map(color => new THREE.Color(color)));
const hitColor = new THREE.Color(0xff9e87);
const slamColor = new THREE.Color(0xff9854);
const boltMaterial = flat(0xffe4a1);
const pearlMaterial = standard(0x71ff89, { emissive: 0x22e750, emissiveIntensity: 1.15, roughness: 0.28 });
const particleMaterials = [flat(0xffc579), flat(0x81ffd8), flat(0xff6bdb, { toneMapped: false }), flat(0xbfecff)];
const shotCore = flat(0xff76d5, { toneMapped: false });
const shotShell = standard(0xde248e, { emissive: 0xfb36b3, emissiveIntensity: 0.65 });
const dangerArea = flat(0xfd388f, { transparent: true, opacity: 0.32, depthWrite: false, toneMapped: false });
const dangerBorder = flat(0xff85ca, { transparent: true, opacity: 0.92, depthWrite: false, toneMapped: false });
const shockWarning = flat(0xffa53c, { transparent: true, opacity: 0.19, depthWrite: false, toneMapped: false });
const shockEdge = flat(0xffeea6, { transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false });
const shockGlow = flat(0xff833f, { transparent: true, opacity: 0.42, depthWrite: false, toneMapped: false });
const shockRing = new THREE.RingGeometry(0.957, 1, 72);
const effects = new THREE.Group();
scene.add(effects);
const enemies = [];
const bolts = [];
const pearls = [];
const sparks = [];
const echoes = [];
const keys = new Set();
const stick = { id: null, x: 0, y: 0, dx: 0, dy: 0 };
const player = {};
let run;
let mode = 'intro';
let bannerFor = 0;
let clock = 0;
let cameraShake = 0;
let soundOn = false;
let audio;
let lastHud = '';
const runLength = 90;
const maxHealth = 100;
const hitRadius = 0.42;
const lobRadius = 1.55;
const lobDuration = 1.26;
const slamWindup = 0.95;
const shockSpeed = 9.5;
const shockRange = 11.5;
const shockWidth = 0.48;

function sound(from, to, span, volume = 0.09, type = 'sine') {
  if (!soundOn || !audio || audio.state !== 'running') return;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  const now = audio.currentTime;
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(from, now);
  oscillator.frequency.exponentialRampToValueAtTime(to, now + span);
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + span);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
  oscillator.start(now);
  oscillator.stop(now + span);
}
$('sound').addEventListener('click', () => {
  soundOn = !soundOn;
  if (soundOn) {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (Audio) {
      audio ??= new Audio();
      audio.resume().catch(() => {});
    }
  }
  $('sound').textContent = soundOn ? 'SOUND ON' : 'SOUND OFF';
  $('sound').setAttribute('aria-label', soundOn ? 'Mute sound' : 'Unmute sound');
  $('sound').setAttribute('aria-pressed', String(soundOn));
});

function showBanner(message) {
  $('banner').textContent = message;
  $('banner').hidden = false;
  bannerFor = 2.8;
}
function resetRun() {
  Object.assign(player, {
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, face: 0.48, stride: 0, gait: 0,
    lean: 0, twist: 0, airBlend: 0, dashBlend: 0, landBlend: 0,
    ground: true, coyote: 0, buffer: 0, dash: 0, dashCooldown: 0,
    dx: 0, dz: 0, land: 0, invulnerable: 0, hp: maxHealth
  });
  run = {
    time: 0, level: 1, xp: 0, needed: 5, killed: 0, boss: null, spawn: 0.32, fire: 0.15,
    power: 1, rate: 0.67, range: 14, pickup: 2.2, volley: 1,
    perchTime: 0, lobCooldown: 0, lob: null, warnedLob: false,
    slam: null, slamCooldown: 2.0, warnedSlam: false
  };
  enemies.length = 0;
  for (const ring of echoes) ring.sprite.material.dispose();
  bolts.length = pearls.length = sparks.length = echoes.length = 0;
  effects.clear();
  cameraShake = 0;
  bannerFor = 0;
  $('banner').hidden = true;
  keys.clear();
  releaseStick();
  lastHud = '';
}
function setMode(next) {
  mode = next;
  $('intro').hidden = next !== 'intro';
  $('decision').hidden = !['pause', 'upgrade', 'lost', 'won'].includes(next);
  $('hud').hidden = next === 'intro';
  $('controls').hidden = next !== 'play';
  $('touch').hidden = next !== 'play' || !touchMode.matches;
  if (next !== 'play') {
    keys.clear();
    releaseStick();
  }
}
function startRun() {
  resetRun();
  cameraTarget.set(0, 0, 0);
  for (let i = 0; i < 22; i++) spawnEnemy(10 + Math.random() * 12);
  setMode('play');
  updateHud();
  showBanner('SURVIVE UNTIL HIGH TIDE');
  $('pause').focus({ preventScroll: true });
}
function panel(next, label, title, copy, choices) {
  $('decisionLabel').textContent = label;
  $('decisionTitle').textContent = title;
  $('decisionCopy').textContent = copy;
  $('actions').replaceChildren();
  for (const choice of choices) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = choice.desc ? 'choice' : 'primary';
    if (choice.desc) {
      const name = document.createElement('strong');
      name.textContent = choice.name;
      const detail = document.createElement('span');
      detail.textContent = choice.desc;
      button.append(name, detail);
    } else {
      button.textContent = choice.name;
    }
    button.addEventListener('click', choice.action);
    $('actions').append(button);
  }
  setMode(next);
  $('actions').firstElementChild.focus({ preventScroll: true });
}
function resume() {
  setMode('play');
  $('pause').focus({ preventScroll: true });
}
function pause() {
  if (mode === 'play') {
    panel('pause', 'TIDEBREAK', 'Paused', 'Your run is on hold.', [
      { name: 'Resume run', action: resume },
      { name: 'Restart run', action: startRun }
    ]);
  } else if (mode === 'pause') resume();
}
function finish(won) {
  sound(won ? 430 : 160, won ? 780 : 52, 0.6, 0.15);
  const elapsed = Math.min(runLength, Math.floor(run.time));
  panel(won ? 'won' : 'lost', won ? 'HIGH TIDE' : 'RUN ENDED', won ? 'You held the line.' : 'The swarm got through.',
    `${elapsed}s survived · ${run.killed} defeated · Level ${run.level}`, [{ name: 'Play again', action: startRun }]);
}
function upgrade() {
  const choices = [
    { name: 'Hot Cell', desc: 'Deal 1 more damage per bolt.', apply: () => { run.power++; } },
    { name: 'Quick Relay', desc: 'Fire 22% faster.', apply: () => { run.rate = Math.max(0.17, run.rate * 0.82); } },
    { name: 'Twin Coil', desc: 'Fire one additional bolt per attack.', apply: () => { run.volley++; } },
    { name: 'Pearl Magnet', desc: 'Collect pearls from 2 meters farther away.', apply: () => { run.pickup += 2; } },
    { name: 'Patch Kit', desc: 'Recover 35 health.', apply: () => { player.hp = Math.min(maxHealth, player.hp + 35); } }
  ].filter(item => (item.name !== 'Twin Coil' || run.volley < 4) && (item.name !== 'Quick Relay' || run.rate > 0.17));
  const selected = [];
  while (selected.length < 3) selected.push(choices.splice(Math.floor(Math.random() * choices.length), 1)[0]);
  sound(380, 920, 0.35, 0.13);
  panel('upgrade', `LEVEL ${run.level}`, 'Choose an upgrade', 'Your coil targets nearby creatures automatically.',
    selected.map(item => ({ ...item, action: () => { item.apply(); resume(); updateHud(); } })));
}

function releaseStick() {
  const id = stick.id;
  stick.id = null;
  if (id !== null && field.hasPointerCapture(id)) field.releasePointerCapture(id);
  stick.dx = stick.dy = 0;
  $('stick').hidden = true;
}
field.addEventListener('pointerdown', event => {
  if (mode !== 'play' || stick.id !== null || event.button !== 0) return;
  Object.assign(stick, { id: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, dy: 0 });
  field.setPointerCapture(event.pointerId);
  Object.assign($('stick').style, { left: `${stick.x}px`, top: `${stick.y}px` });
  $('stick').firstElementChild.style.transform = '';
  $('stick').hidden = false;
});
field.addEventListener('pointermove', event => {
  if (event.pointerId !== stick.id) return;
  const x = event.clientX - stick.x;
  const y = event.clientY - stick.y;
  const d = Math.max(42, Math.hypot(x, y));
  stick.dx = x / d;
  stick.dy = y / d;
  $('stick').firstElementChild.style.transform = `translate(${stick.dx * 28}px,${stick.dy * 28}px)`;
});
for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  field.addEventListener(name, event => { if (event.pointerId === stick.id) releaseStick(); });
}
const movement = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight']);
window.addEventListener('keydown', event => {
  if (event.code === 'Escape' && !event.repeat && (mode === 'play' || mode === 'pause')) pause();
  if (mode !== 'play') return;
  if (movement.has(event.code)) {
    event.preventDefault();
    keys.add(event.code);
  }
  if (event.code === 'Space' && event.target !== $('sound')) {
    event.preventDefault();
    if (!event.repeat) player.buffer = 0.16;
  }
  if ((event.code === 'ShiftLeft' || event.code === 'ShiftRight') && !event.repeat) dash();
});
window.addEventListener('keyup', event => keys.delete(event.code));
window.addEventListener('blur', () => { keys.clear(); releaseStick(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') pause(); });
$('start').addEventListener('click', startRun);
$('pause').addEventListener('click', pause);
$('vault').addEventListener('click', () => { if (mode === 'play') player.buffer = 0.16; });
$('dash').addEventListener('click', dash);
touchMode.addEventListener('change', () => { $('touch').hidden = mode !== 'play' || !touchMode.matches; });

function input() {
  const x = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft')) + stick.dx;
  const z = Number(keys.has('KeyS') || keys.has('ArrowDown')) - Number(keys.has('KeyW') || keys.has('ArrowUp')) + stick.dy;
  const scale = Math.max(1, Math.hypot(x, z));
  return { x: (x * viewCos + z * viewSin) / scale, z: (z * viewCos - x * viewSin) / scale };
}
function dash() {
  if (mode !== 'play' || player.dashCooldown > 0) return;
  const move = input();
  const len = Math.hypot(move.x, move.z);
  player.dx = len > 0.1 ? move.x / len : Math.sin(player.face);
  player.dz = len > 0.1 ? move.z / len : Math.cos(player.face);
  player.dash = 0.23;
  player.dashCooldown = 2.25;
  player.invulnerable = Math.max(player.invulnerable, 0.28);
  sound(250, 75, 0.25, 0.11, 'triangle');
}
function surface(x, z, ceiling) {
  let y = 0;
  for (const top of platforms) {
    if (top.height <= ceiling && top.height > y &&
      Math.abs(top.x - x) <= top.w / 2 + 0.14 && Math.abs(top.z - z) <= top.d / 2 + 0.14) y = top.height;
  }
  return y;
}
function obstructed(x, z, y, r) {
  for (const top of platforms) {
    if (top.height <= y + 0.055) continue;
    const dx = Math.max(0, Math.abs(top.x - x) - top.w / 2);
    const dz = Math.max(0, Math.abs(top.z - z) - top.d / 2);
    if (dx * dx + dz * dz < r * r) return true;
  }
  return false;
}
function moveBody(body, dx, dz, y, r) {
  if (!obstructed(body.x + dx, body.z, y, r)) body.x += dx;
  if (!obstructed(body.x, body.z + dz, y, r)) body.z += dz;
  const d = Math.hypot(body.x, body.z);
  if (d > radius) {
    body.x *= radius / d;
    body.z *= radius / d;
  }
}
function burst(x, y, z, count, color, strength = 3) {
  for (let i = 0; i < count && sparks.length < 170; i++) {
    const angle = Math.random() * TAU;
    const size = 0.035 + Math.random() * 0.075;
    const sprite = mesh(effects, diamond, particleMaterials[color], x, y + 0.08, z, size);
    const life = 0.25 + Math.random() * 0.35;
    sparks.push({ sprite, size, vx: Math.sin(angle) * strength, vz: Math.cos(angle) * strength, vy: 1 + Math.random() * 3.8, life, total: life });
  }
}
function splash(x, y, z, size) {
  const material = flat(0xb8ffe6, { transparent: true, opacity: 0.7, depthWrite: false });
  const sprite = mesh(effects, hoop, material, x, y + 0.031, z, 0.3);
  sprite.rotation.x = -Math.PI / 2;
  echoes.push({ sprite, size, life: 0.34 });
}
function updatePlayer(dt) {
  const move = input();
  player.buffer = Math.max(0, player.buffer - dt);
  player.dashCooldown = Math.max(0, player.dashCooldown - dt);
  player.invulnerable = Math.max(0, player.invulnerable - dt);
  player.land = Math.max(0, player.land - dt * 4.2);
  player.coyote = player.ground ? 0.095 : Math.max(0, player.coyote - dt);

  if (player.buffer && player.coyote) {
    player.vy = 12.4;
    player.ground = false;
    player.buffer = player.coyote = 0;
    splash(player.x, player.y, player.z, 1.6);
    sound(185, 380, 0.16, 0.075, 'triangle');
  }
  const dashing = player.dash > 0;
  player.dash = Math.max(0, player.dash - dt);
  const speed = dashing ? 21 : 8.35;
  const desiredX = dashing ? player.dx : move.x;
  const desiredZ = dashing ? player.dz : move.z;
  const accel = dashing ? 27 : player.ground ? 13 : 7.5;
  player.vx = damp(player.vx, desiredX * speed, accel, dt);
  player.vz = damp(player.vz, desiredZ * speed, accel, dt);
  const intended = Math.hypot(desiredX, desiredZ);
  let steering = 0;
  if (intended > 0.09) {
    steering = forwardTurn(player.face, Math.atan2(desiredX, desiredZ));
    player.face += steering * (1 - Math.exp(-15 * dt));
  }
  const previousY = player.y;
  const gravity = dashing && !player.ground ? 9 : 25;
  const wasGrounded = player.ground;
  if (!player.ground) player.vy -= gravity * dt;
  const airborneY = player.y + player.vy * dt;
  const beforeX = player.x;
  const beforeZ = player.z;
  moveBody(player, player.vx * dt, player.vz * dt, Math.max(player.y, airborneY), hitRadius);
  const landing = surface(player.x, player.z, Math.max(previousY, airborneY) + 0.056);
  if (player.vy <= 0 && airborneY <= landing + 0.024) {
    if (!player.ground && player.vy < -3.5) {
      player.land = Math.min(1, -player.vy / 10);
      splash(player.x, landing, player.z, 2.3);
      burst(player.x, landing, player.z, 8, 3);
      cameraShake = Math.max(cameraShake, 0.065);
      sound(103, 55, 0.12, 0.09);
    }
    player.y = landing;
    player.vy = 0;
    player.ground = true;
  } else {
    player.y = airborneY;
    player.ground = false;
    if (wasGrounded) player.vy = -0.5;
  }
  const actual = Math.hypot(player.x - beforeX, player.z - beforeZ) / dt;
  const gait = clamp(actual / 8.1, 0, 1);
  player.gait = damp(player.gait, gait, 13, dt);
  player.stride = (player.stride + dt * (5 + player.gait * 13)) % TAU;
  player.lean = damp(player.lean, dashing ? 0.65 : gait * 0.22, 10, dt);
  player.twist = damp(player.twist, clamp(steering * 0.55, -0.38, 0.38), 11, dt);
  if (dashing && Math.random() < dt * 60) burst(player.x, player.y + 0.15, player.z, 1, 1, 1);
}

function spawnEnemy(range = 15 + Math.random() * 9, forcedType) {
  const reserve = forcedType === breaker ? 0 : forcedType === lobber ? 1 : 2;
  if (enemies.length >= maxEnemies - reserve) return null;
  for (let attempt = 0; attempt < 14; attempt++) {
    const a = Math.random() * TAU;
    const x = player.x + Math.cos(a) * range;
    const z = player.z + Math.sin(a) * range;
    const r = Math.hypot(x, z);
    if (r > radius - 0.9 || obstructed(x, z, 0, 0.68)) continue;
    const roll = Math.random();
    const lobChance = mode === 'intro' || run.time > 12 ? 0.19 : 0.08;
    const type = forcedType ?? (roll < lobChance ? lobber : roll < 0.41 ? skitter : crawler);
    const hp = [1, 1, 3, 34][type];
    const enemy = {
      x, z, y: 0, hp, maxHp: hp, type, a, hit: 0, phase: Math.random() * TAU, gait: 0,
      size: [0.65, 0.53, 0.97, 2.15][type], speed: [2.2, 3.7, 1.55, 2.8][type] + Math.random() * 0.7
    };
    enemies.push(enemy);
    return enemy;
  }
  return null;
}

function applyHit(enemy, amount) {
  if (enemy.hp <= 0) return;
  enemy.hp -= amount;
  enemy.hit = 0.11;
  burst(enemy.x, enemy.y + 0.4, enemy.z, enemy.hp <= 0 ? 5 : 2, 2);
  if (enemy.hp > 0) return;
  run.killed++;
  const sprite = mesh(effects, diamond, pearlMaterial, enemy.x, enemy.y + 0.35, enemy.z, enemy.type === breaker ? 0.6 : 0.23);
  pearls.push({ x: enemy.x, z: enemy.z, y: enemy.y + 0.35, sprite, amount: enemy.type === breaker ? 12 : enemy.type === lobber ? 2 : 1, phase: Math.random() * TAU });
  if (pearls.length > 180) effects.remove(pearls.shift().sprite);
  if (enemy.type === breaker) {
    showBanner('THE BREAKER IS DOWN');
    splash(enemy.x, enemy.y, enemy.z, 6);
    sound(140, 490, 0.52, 0.18, 'triangle');
  }
}

function hurtPlayer(amount) {
  if (player.invulnerable > 0) return;
  player.hp = Math.max(0, player.hp - amount);
  player.invulnerable = 0.7;
  cameraShake = 0.22;
  burst(player.x, player.y + 0.8, player.z, 9, 0, 4);
  sound(105, 45, 0.21, 0.15, 'triangle');
}

function updateEnemies(dt) {
  const pressure = 1 + run.time * 0.0062;
  for (let i = 0; i < enemies.length; i++) {
    const enemy = enemies[i];
    if (enemy.hp <= 0) continue;
    const dx = player.x - enemy.x;
    const dz = player.z - enemy.z;
    const dist = Math.hypot(dx, dz);
    const direction = Math.atan2(dx, dz);
    let sx = dx / Math.max(0.1, dist);
    let sz = dz / Math.max(0.1, dist);
    enemy.hit = Math.max(0, enemy.hit - dt);
    for (let j = 0; j < enemies.length; j++) {
      if (j === i) continue;
      const other = enemies[j];
      const gapX = enemy.x - other.x;
      const gapZ = enemy.z - other.z;
      const gap = gapX * gapX + gapZ * gapZ;
      const comfort = (enemy.size + other.size) * 0.58;
      if (gap < comfort * comfort && gap > 0.00001) {
        const push = (comfort - Math.sqrt(gap)) / Math.sqrt(gap) * 1.05;
        sx += gapX * push;
        sz += gapZ * push;
      }
    }
    const factor = enemy.speed * pressure * dt / Math.max(1, Math.hypot(sx, sz));
    const x = enemy.x;
    const z = enemy.z;
    if (enemy.type === breaker) {
      if (run.slam && run.slam.age < slamWindup) {
        enemy.y = damp(enemy.y, 0, 7, dt);
        enemy.gait = damp(enemy.gait ?? 0, 0, 14, dt);
        continue;
      }
      enemy.y = damp(enemy.y, Math.min(player.y, 5), 2.4, dt);
    }
    if (enemy.type !== breaker || dist > 3.1) {
      moveBody(enemy, sx * factor, sz * factor, enemy.type === breaker ? 10 : 0, enemy.size * 0.36);
      if (Math.hypot(enemy.x - x, enemy.z - z) < factor * 0.28) {
        const side = enemy.phase < Math.PI ? -1 : 1;
        moveBody(enemy, Math.cos(direction) * factor * side, -Math.sin(direction) * factor * side, enemy.y, enemy.size * 0.36);
      }
    }
    const travelled = Math.hypot(enemy.x - x, enemy.z - z);
    enemy.gait = damp(enemy.gait ?? 0, clamp(travelled / (enemy.speed * dt), 0, 1), 13, dt);
    enemy.phase = (enemy.phase + dt * (2.3 + enemy.gait * (enemy.type === skitter ? 13 : 8))) % TAU;
    if (Math.abs(sx) + Math.abs(sz) > 0.01) enemy.a += forwardTurn(enemy.a, Math.atan2(sx, sz)) * (1 - Math.exp(-9 * dt));
    if (dist < enemy.size * 0.69 + 0.38 && Math.abs(player.y - enemy.y) < enemy.size * 0.67 + 0.41) {
      if (player.dash > 0 && enemy.hit <= 0) applyHit(enemy, 2);
      hurtPlayer([11, 10, 17, 24][enemy.type]);
    }
  }
}

function launchLob(enemy) {
  const { x, y, z } = player;
  const marker = new THREE.Group();
  marker.position.set(x, y + 0.043, z);
  marker.rotation.x = -Math.PI / 2;
  effects.add(marker);
  mesh(marker, disk, dangerArea, 0, 0, 0, lobRadius);
  mesh(marker, hoop, dangerBorder, 0, 0, 0.005, lobRadius);
  const countdown = mesh(marker, hoop, dangerBorder, 0, 0, 0.01, lobRadius * 0.94);
  const origin = { x: enemy.x, y: enemy.y + enemy.size * 1.35, z: enemy.z };
  const shot = mesh(effects, diamond, shotShell, origin.x, origin.y, origin.z, 0.44, 0.62, 0.44);
  mesh(shot, diamond, shotCore, 0, 0.54, 0, 0.49, 0.75, 0.49);
  run.lob = { x, y, z, origin, marker, countdown, shot, age: 0 };
  run.lobCooldown = 4.1;
  if (!run.warnedLob) {
    run.warnedLob = true;
    showBanner('LOBBER INCOMING · LEAVE THE RING');
  }
  sound(165, 520, 0.32, 0.11, 'triangle');
}

function updateLobbers(dt) {
  run.lobCooldown = Math.max(0, run.lobCooldown - dt);
  if (player.ground && player.y > 0.75) run.perchTime += dt;
  else if (player.y < 0.75) run.perchTime = Math.max(0, run.perchTime - dt * 2);

  const lob = run.lob;
  if (lob) {
    lob.age += dt;
    const progress = Math.min(1, lob.age / lobDuration);
    const lift = 10 * progress * (1 - progress);
    lob.shot.position.set(
      lob.origin.x + (lob.x - lob.origin.x) * progress,
      lob.origin.y + (lob.y + 0.18 - lob.origin.y) * progress + lift,
      lob.origin.z + (lob.z - lob.origin.z) * progress
    );
    lob.shot.rotation.set(progress * 9, progress * 5, progress * 4);
    lob.countdown.scale.setScalar(lobRadius * (0.92 - progress * 0.72));
    if (progress < 1) return;
    effects.remove(lob.shot, lob.marker);
    run.lob = null;
    burst(lob.x, lob.y, lob.z, 21, 2, 4.8);
    splash(lob.x, lob.y, lob.z, lobRadius * 1.12);
    sound(145, 52, 0.2, 0.11, 'triangle');
    if (distance(player, lob) < lobRadius && Math.abs(player.y - lob.y) < 0.74) hurtPlayer(16);
    return;
  }
  if (run.lobCooldown > 0 || run.perchTime < 2.8 || !player.ground || player.y < 0.75) return;
  const nearby = enemies.find(enemy => enemy.type === lobber && enemy.hp > 0 && distance(enemy, player) < 13);
  const enemy = nearby ?? spawnEnemy(10, lobber) ?? spawnEnemy(6, lobber);
  if (enemy) launchLob(enemy);
  else run.lobCooldown = 0.3;
}

function startSlam(boss) {
  const rings = new THREE.Group();
  rings.position.set(boss.x, 0.068, boss.z);
  rings.rotation.x = -Math.PI / 2;
  effects.add(rings);
  const horizon = mesh(rings, shockRing, shockWarning, 0, 0, 0, shockRange);
  const groundCharge = mesh(rings, disk, shockWarning, 0, 0, 0.004, 0.7);
  const edge = mesh(rings, shockRing, shockEdge, 0, 0, 0.012, 0.7);
  const wake = mesh(rings, hoop, shockGlow, 0, 0, 0.008, 0.74);
  run.slam = { x: boss.x, z: boss.z, age: 0, radius: 0.7, struck: false, rings, horizon, groundCharge, edge, wake };
  if (!run.warnedSlam) {
    run.warnedSlam = true;
    showBanner('SHOCKWAVE · VAULT OVER THE RING');
  }
  sound(75, 182, slamWindup, 0.12, 'triangle');
}

function updateSlam(dt) {
  const boss = run.boss;
  const slam = run.slam;
  if (!slam) {
    if (!boss || boss.hp <= 0) return;
    run.slamCooldown = Math.max(0, run.slamCooldown - dt);
    if (run.slamCooldown === 0 && boss.y < 1.25 && player.y < 1.5 && distance(player, boss) < 9.8) startSlam(boss);
    return;
  }
  const previousAge = slam.age;
  slam.age += dt;
  if (previousAge < slamWindup && boss.hp <= 0) {
    effects.remove(slam.rings);
    run.slam = null;
    return;
  }
  if (slam.age < slamWindup) {
    const progress = slam.age / slamWindup;
    const charge = 0.7 + 2.3 * progress;
    slam.groundCharge.scale.setScalar(charge);
    slam.edge.scale.setScalar(charge);
    slam.wake.scale.setScalar(charge * 0.96);
    return;
  }
  if (previousAge < slamWindup) {
    slam.groundCharge.visible = false;
    slam.horizon.visible = false;
    burst(slam.x, 0, slam.z, 23, 0, 7);
    cameraShake = Math.max(cameraShake, 0.15);
    sound(112, 37, 0.42, 0.21, 'triangle');
  }
  const radius = Math.min(shockRange, 0.7 + (slam.age - slamWindup) * shockSpeed);
  slam.edge.scale.setScalar(radius);
  slam.wake.scale.setScalar(radius * 0.98);
  const gap = distance(player, slam);
  const inner = previousAge < slamWindup ? 0 : slam.radius - shockWidth;
  if (!slam.struck && player.y < 0.72 && gap >= inner && gap <= radius + shockWidth) {
    slam.struck = true;
    hurtPlayer(23);
  }
  slam.radius = radius;
  if (radius >= shockRange) {
    effects.remove(slam.rings);
    run.slam = null;
    run.slamCooldown = 3.4;
  }
}

function fire() {
  const target = enemies.filter(enemy => enemy.hp > 0 && distance(player, enemy) < run.range)
    .sort((a, b) => distance(player, a) - distance(player, b));
  if (!target.length) return false;
  for (let i = 0; i < run.volley; i++) {
    const enemy = target[i % target.length];
    const sprite = mesh(effects, capsule, boltMaterial, player.x, player.y + 1.18, player.z, 0.12, 0.48, 0.12);
    bolts.push({ sprite, enemy, life: 0.85 });
  }
  sound(440, 150, 0.105, 0.042, 'triangle');
  return true;
}
const unitY = new THREE.Vector3(0, 1, 0);
const shotDirection = new THREE.Vector3();
function updateBolts(dt) {
  for (let i = bolts.length - 1; i >= 0; i--) {
    const bolt = bolts[i];
    const p = bolt.sprite.position;
    const target = bolt.enemy;
    bolt.life -= dt;
    if (target.hp <= 0) {
      const replacement = enemies.find(enemy => enemy.hp > 0 && Math.hypot(p.x - enemy.x, p.z - enemy.z) < 5);
      if (replacement) bolt.enemy = replacement;
    }
    shotDirection.set(bolt.enemy.x - p.x, bolt.enemy.y + bolt.enemy.size * 0.8 - p.y, bolt.enemy.z - p.z);
    const d = shotDirection.length();
    if (d < 32 * dt + 0.16 || bolt.life <= 0) {
      if (bolt.life > 0) applyHit(bolt.enemy, run.power);
      effects.remove(bolt.sprite);
      bolts.splice(i, 1);
      continue;
    }
    shotDirection.multiplyScalar(1 / d);
    p.addScaledVector(shotDirection, 32 * dt);
    bolt.sprite.quaternion.setFromUnitVectors(unitY, shotDirection);
  }
}

function updateEffects(dt) {
  for (let i = pearls.length - 1; i >= 0; i--) {
    const item = pearls[i];
    const d = distance(player, item);
    if (d < run.pickup && Math.abs(item.y - player.y) < 3.4) {
      const easing = 1 - Math.exp(-9 * dt);
      item.x += (player.x - item.x) * easing;
      item.z += (player.z - item.z) * easing;
      item.y += (player.y + 0.55 - item.y) * easing;
      if (d < 0.6 && Math.abs(item.y - player.y) < 1.25) {
        run.xp += item.amount;
        effects.remove(item.sprite);
        pearls.splice(i, 1);
        sound(610, 920, 0.11, 0.035);
        continue;
      }
    }
    item.sprite.position.set(item.x, item.y + 0.09 + 0.12 * Math.sin(run.time * 5 + item.phase), item.z);
    item.sprite.rotation.y += dt * 2.6;
  }
  for (let i = sparks.length - 1; i >= 0; i--) {
    const particle = sparks[i];
    particle.life -= dt;
    if (particle.life <= 0) {
      effects.remove(particle.sprite);
      sparks.splice(i, 1);
      continue;
    }
    const pos = particle.sprite.position;
    pos.x += particle.vx * dt;
    pos.z += particle.vz * dt;
    pos.y += particle.vy * dt;
    particle.vy -= dt * 9;
    particle.sprite.scale.setScalar(particle.size * particle.life / particle.total);
    particle.sprite.rotation.z += dt * 4;
  }
  for (let i = echoes.length - 1; i >= 0; i--) {
    const ring = echoes[i];
    ring.life -= dt;
    if (ring.life <= 0) {
      effects.remove(ring.sprite);
      ring.sprite.material.dispose();
      echoes.splice(i, 1);
      continue;
    }
    const life = ring.life / 0.34;
    ring.sprite.material.opacity = life * 0.6;
    ring.sprite.scale.setScalar(0.3 + ring.size * (1 - life));
  }
}

function updateRun(dt) {
  run.time += dt;
  if (bannerFor > 0) {
    bannerFor -= dt;
    if (bannerFor <= 0) $('banner').hidden = true;
  }
  if (!run.boss && run.time >= 60) {
    run.boss = spawnEnemy(15, breaker) || spawnEnemy(8, breaker);
    if (run.boss) {
      showBanner('THE BREAKER HAS SURFACED');
      sound(78, 47, 0.65, 0.19, 'triangle');
    }
  }
  run.spawn -= dt;
  if (run.spawn <= 0) {
    for (let i = 0; i < 2 + Math.floor(run.time / 17); i++) spawnEnemy();
    run.spawn = Math.max(0.3, 0.68 - run.time * 0.006);
  }
  updatePlayer(dt);
  updateEnemies(dt);
  run.fire -= dt;
  if (run.fire <= 0) run.fire = fire() ? run.rate : 0.12;
  updateBolts(dt);
  for (let i = enemies.length - 1; i >= 0; i--) {
    const enemy = enemies[i];
    if (enemy.hp <= 0 || (enemy.type !== breaker && distance(enemy, player) > 47)) enemies.splice(i, 1);
  }
  updateEffects(dt);
  updateLobbers(dt);
  updateSlam(dt);
  cameraShake = damp(cameraShake, 0, 12, dt);
  if (player.hp <= 0) finish(false);
  else if (run.time >= runLength) finish(true);
  else if (run.xp >= run.needed) {
    run.xp -= run.needed;
    run.level++;
    run.needed += 3;
    upgrade();
  }
}

function meter(id, ratio, aria = false) {
  const el = $(id);
  const fill = clamp(ratio, 0, 1);
  el.style.transform = `scaleX(${fill})`;
  if (aria) el.parentElement.setAttribute('aria-valuenow', Math.round(fill * 100));
}
function updateHud() {
  const remaining = Math.max(0, Math.ceil(runLength - run.time));
  const percent = Math.round((1 - player.dashCooldown / 2.25) * 100);
  const bossHealth = run.boss?.hp ?? 0;
  const stamp = [remaining, player.hp, run.level, run.killed, run.xp, percent, bossHealth].join();
  if (stamp === lastHud) return;
  lastHud = stamp;
  $('time').textContent = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`;
  $('healthText').textContent = `${player.hp}/${maxHealth}`;
  $('level').textContent = `LEVEL ${run.level}`;
  $('count').textContent = `${run.killed} defeated`;
  $('dashText').textContent = player.dashCooldown > 0 ? 'DASH RECHARGING' : 'DASH READY';
  $('dash').disabled = player.dashCooldown > 0;
  $('bossHud').hidden = bossHealth <= 0;
  if (bossHealth > 0) {
    $('bossHealthText').textContent = `${bossHealth}/${run.boss.maxHp}`;
    meter('bossHealth', bossHealth / run.boss.maxHp, true);
  }
  meter('health', player.hp / maxHealth, true);
  meter('xp', run.xp / run.needed, true);
  meter('dashFill', percent / 100);
}

function animateScarf(t, speed, turn) {
  for (let row = 0; row <= scarfRows; row++) {
    const progress = row / scarfRows;
    const flutter = Math.sin(t * (4.6 + speed * 4) - progress * 7);
    const swing = Math.cos(t * 5.2 - progress * 6.4);
    const width = 0.102 * (1 - 0.57 * progress);
    for (let column = 0; column < 3; column++) {
      const side = column - 1;
      const x = side * width + progress * (0.15 + 0.19 * swing - turn * 0.9);
      const y = progress * (-0.60 + speed * 0.76 + 0.14 * flutter) + side * width * flutter * 0.42;
      const z = -progress * (0.62 + speed * 0.72) + Math.abs(side) * 0.07 * progress ** 5;
      scarfPositions.setXYZ(row * 3 + column, x, y, z);
    }
  }
  scarfPositions.needsUpdate = true;
  scarfGeometry.computeVertexNormals();
}

function poseLeg(limb, cycle, running, airborne, tuck, landing) {
  const stance = 0.55;
  const swing = clamp((cycle - stance) / (1 - stance), 0, 1);
  const lift = Math.sin(Math.PI * swing);
  const sweep = cycle < stance ? 1 - 2 * cycle / stance : -Math.cos(Math.PI * swing);
  const reach = sweep * 0.34 * running;
  const down = 0.793 - landing * 0.12 - lift * lift * 0.26 * running;
  const length = Math.min(thighLength + shinLength - 0.004, Math.hypot(reach, down));
  const hipOffset = Math.acos(clamp(
    (thighLength ** 2 + length ** 2 - shinLength ** 2) / (2 * thighLength * length), -1, 1
  ));
  const hip = Math.atan2(-reach, down) - hipOffset;
  const knee = Math.PI - Math.acos(clamp(
    (thighLength ** 2 + shinLength ** 2 - length ** 2) / (2 * thighLength * shinLength), -1, 1
  ));
  const airHip = -tuck * (0.82 + limb.side * 0.30);
  const airKnee = 0.31 + tuck * (1.10 - limb.side * 0.29);
  limb.leg.rotation.x = hip + (airHip - hip) * airborne;
  limb.knee.rotation.x = knee + (airKnee - knee) * airborne;
  const roll = running * (-0.22 * (1 - lift) * sweep + 0.23 * lift);
  limb.boot.rotation.x = (roll - hip - knee) * (1 - airborne) - airborne * 0.18;
}

function renderHero(t, dt) {
  player.airBlend = damp(player.airBlend, Number(!player.ground), player.ground ? 19 : 13, dt);
  player.dashBlend = damp(player.dashBlend, Number(player.dash > 0), 17, dt);
  player.landBlend = damp(player.landBlend, player.land, 23, dt);
  const air = player.airBlend;
  const landing = player.landBlend;
  const runWeight = player.gait * (1 - air * 0.83);
  const stride = Math.sin(player.stride);
  const doubleStep = Math.cos(player.stride * 2);
  const tuck = 0.47 + 0.33 * Math.sin(clamp(1 - player.vy / 14, 0, 2.3));
  const breathe = Math.sin(t * 3.6) * 0.014 * (1 - runWeight) * (1 - air);
  const hit = player.dashBlend < 0.1 ? player.invulnerable * 0.75 : 0;
  coat.emissiveIntensity = 0.25 + hit;
  pale.emissiveIntensity = 0.20 + hit;
  hero.position.set(player.x, player.y, player.z);
  hero.rotation.y = player.face;
  pose.position.y = -0.092 + air * 0.055 + breathe - landing * 0.16 - (1 - doubleStep) * 0.022 * runWeight;
  pose.rotation.set(player.lean + air * 0.08 - landing * 0.14, 0, player.twist * 0.65 - stride * runWeight * 0.052);
  trunk.rotation.y = stride * runWeight * 0.20 - player.twist * 0.48;
  head.rotation.y = -trunk.rotation.y * 0.60 - player.twist * 0.24;
  head.rotation.x = -player.lean * 0.70 + air * clamp(-player.vy * 0.019, -0.14, 0.17);
  for (const limb of limbs) {
    const cycle = (player.stride / TAU + (limb.side > 0 ? 0.5 : 0)) % 1;
    poseLeg(limb, cycle, runWeight, air, tuck, landing);
    const armSwing = -Math.cos(cycle * TAU) * runWeight;
    const airReach = air * tuck * (0.83 + limb.side * 0.29);
    limb.arm.rotation.x = 0.07 + armSwing * 0.65 - airReach + player.dashBlend * 0.29;
    limb.arm.rotation.z = limb.side * (0.12 + air * 0.32 + landing * 0.10);
    limb.elbow.rotation.x = -0.33 - runWeight * 0.55 - airReach * 0.38;
  }
  animateScarf(t, Math.max(player.gait, player.dashBlend), player.twist);
  const tier = surface(player.x, player.z, player.y + 0.043);
  const gap = Math.max(0, player.y - tier);
  heroShadow.position.set(player.x + 0.09, tier + 0.022, player.z + 0.19);
  heroShadow.scale.set(0.76 + gap * 0.19, 0.49 + gap * 0.14, 1);
  heroShadow.material.opacity = 0.64 / (1 + gap * 0.62);
  heroRing.position.set(player.x, tier + 0.031, player.z);
  heroRing.material.opacity = mode === 'intro' ? 0 : 0.48 / (1 + gap);
}

function instance(batch, i, x, y, z, sx, sy, sz, rx, ry, rz) {
  matrix.position.set(x, y, z);
  matrix.rotation.set(rx, ry, rz);
  matrix.scale.set(sx, sy, sz);
  matrix.updateMatrix();
  batch.setMatrixAt(i, matrix.matrix);
}
const enemyShapes = [
  { width: 0.64, height: 0.37, depth: 0.57, claw: 0.29, horn: 0.14, crest: 0.14 },
  { width: 0.39, height: 0.35, depth: 0.78, claw: 0.16, horn: 0.38, crest: 0.28 },
  { width: 0.61, height: 0.54, depth: 0.53, claw: 0.22, horn: 0.32, crest: 0.46 },
  { width: 0.76, height: 0.55, depth: 0.67, claw: 0.44, horn: 0.52, crest: 0.45 }
];
function renderEnemies(t) {
  for (let i = 0; i < enemies.length; i++) {
    const enemy = enemies[i];
    const { x, z, y, a, size, type, phase } = enemy;
    const shape = enemyShapes[type];
    const [shell, head, accent, eye] = enemyColors[type];
    const charge = type === breaker && run.slam && run.slam.age < slamWindup ? run.slam.age / slamWindup : 0;
    const gait = (enemy.gait ?? 0) * (1 - charge);
    const breathing = Math.sin(t * 3.1 + phase * 0.5);
    const cycle = mode === 'intro' ? t * 2.5 + phase : phase;
    const sweep = Math.sin(cycle);
    const sway = sweep * (0.18 + 0.82 * gait) * (1 - charge);
    const bob = (0.02 + breathing * 0.017 + (1 - Math.cos(cycle * 2)) * gait * 0.052) * size;
    const frontX = Math.sin(a);
    const frontZ = Math.cos(a);
    const bodyY = y + size * (shape.height - charge * 0.14) + bob;
    const headY = y + size * (shape.height * 1.06 + 0.26 - charge * 0.22) + bob;
    const lungs = 1 + breathing * (type === lobber ? 0.12 : 0.036);
    const fore = size * 0.36;
    instance(enemyShadow, i, x + 0.12, 0.029, z + 0.15, size * 0.93, size * 0.75, 1, -Math.PI / 2, 0, 0);
    instance(enemyBody, i, x, bodyY, z, size * shape.width * lungs, size * shape.height * (1 - charge * 0.18),
      size * shape.depth, 0.08 + gait * 0.11, a, sway * 0.14);
    instance(enemyHead, i, x + frontX * fore, headY, z + frontZ * fore, size * shape.width * 0.86, size * 0.29,
      size * 0.41, 0.18, a, sway * 0.13);
    instance(enemyEye, i, x + frontX * size * 0.723, headY + size * 0.039, z + frontZ * size * 0.723,
      size * shape.width * 0.62, size * 0.075, size * 0.11, 0.10, a, sway * 0.11);
    instance(enemyCrest, i, x - frontX * size * 0.24, headY + shape.crest * size * 0.47, z - frontZ * size * 0.24,
      size * shape.width * 0.58, size * shape.crest * lungs, size * (type === skitter ? 0.47 : 0.32), -0.38, a, sway * 0.18);
    for (let limb = 0; limb < 2; limb++) {
      const side = 2 * limb - 1;
      const stride = side * sweep * gait;
      const lift = (0.5 + Math.sin(cycle - limb * Math.PI - 0.6) * 0.5) ** 2 * gait;
      const spread = side * size * (shape.width + 0.095 + charge * 0.14);
      const step = size * (0.23 + stride * 0.28 + charge * 0.13);
      const armX = x + frontZ * spread + frontX * step;
      const armZ = z - frontX * spread + frontZ * step;
      const armY = y + size * (0.22 + shape.horn * 0.33 + lift * 0.13 + charge * 0.12);
      const index = i * 2 + limb;
      instance(enemyLimbs, index, armX, armY, armZ,
        size * shape.claw, size * (0.17 + shape.horn), size * (0.36 + shape.claw * 0.27),
        stride * 0.23 - 0.25, a + side * 0.44, side * (0.49 - lift * 0.22));
      instance(enemyClaws, index, armX + frontX * size * 0.24, armY - size * 0.045, armZ + frontZ * size * 0.24,
        size * shape.claw * 0.65, size * (0.105 + shape.horn * 0.25), size * (0.22 + shape.claw * 0.26),
        stride * 0.19 - 0.18, a + side * 0.39, side * 0.25);
      enemyLimbs.setColorAt(index, enemy.hit > 0 ? hitColor : head);
      enemyClaws.setColorAt(index, charge > 0 ? slamColor : accent);
    }
    enemyBody.setColorAt(i, enemy.hit > 0 ? hitColor : shell);
    enemyHead.setColorAt(i, enemy.hit > 0 ? hitColor : head);
    enemyCrest.setColorAt(i, charge > 0 ? slamColor : accent);
    enemyEye.setColorAt(i, charge > 0 ? slamColor : eye);
  }
  for (const batch of enemyBatches) {
    batch.count = enemies.length * (batch === enemyLimbs || batch === enemyClaws ? 2 : 1);
    batch.instanceMatrix.needsUpdate = true;
    if (batch.instanceColor) batch.instanceColor.needsUpdate = true;
  }
}
let aspect = 1;
function resize() {
  const width = Math.max(1, field.clientWidth);
  const height = Math.max(1, field.clientHeight);
  aspect = width / height;
  renderer.setSize(width, height, false);
}
window.addEventListener('resize', resize);
resize();
let viewSize = 22;
function updateCamera(dt) {
  const intro = mode === 'intro';
  const portrait = aspect < 0.76;
  const targetX = intro ? player.x - (portrait ? 0.3 : 6.0) : player.x + player.vx * 0.18;
  const targetZ = intro ? player.z + (portrait ? 5 : 1.6) : player.z + player.vz * 0.18;
  cameraTarget.x = damp(cameraTarget.x, targetX, 6, dt);
  cameraTarget.y = damp(cameraTarget.y, player.y * 0.65, 5.2, dt);
  cameraTarget.z = damp(cameraTarget.z, targetZ, 6, dt);
  const shake = reducedMotion ? 0 : cameraShake;
  const offsetX = Math.sin(clock * 57) * shake;
  const offsetY = Math.cos(clock * 63) * shake;
  camera.position.set(cameraTarget.x + 22 * viewSin + offsetX, cameraTarget.y + 26 + offsetY, cameraTarget.z + 22 * viewCos);
  camera.lookAt(cameraTarget);
  const zoom = intro ? (portrait ? 26 : 21) : Math.max(23.5, 15.2 / aspect);
  viewSize = damp(viewSize, zoom, 4.4, dt);
  camera.left = -viewSize * aspect / 2;
  camera.right = viewSize * aspect / 2;
  camera.top = viewSize / 2;
  camera.bottom = -viewSize / 2;
  camera.near = 0.1;
  camera.far = 150;
  camera.updateProjectionMatrix();
}

resetRun();
Object.assign(player, { x: 11, y: 2.28, z: -4, face: 0.65 });
if (aspect < 0.76) cameraTarget.set(10.7, 1.5, 1);
else cameraTarget.set(5, 1.5, -2.4);
for (let i = 0; i < 96; i++) spawnEnemy(3.8 + Math.random() ** 1.65 * 13);
let previous = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(1 / 20, (now - previous) / 1000);
  previous = now;
  if (mode === 'play' || mode === 'intro') {
    clock += dt;
    if (mode === 'play' && dt > 0) {
      const steps = Math.ceil(dt / (1 / 90));
      for (let i = 0; i < steps && mode === 'play'; i++) updateRun(dt / steps);
    }
    renderHero(clock, dt);
    renderEnemies(clock);
    updateCamera(dt);
  }
  if (mode !== 'intro') updateHud();
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);

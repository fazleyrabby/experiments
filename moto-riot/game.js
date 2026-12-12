'use strict';
const $ = (id) => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile = () => matchMedia('(pointer:coarse),(max-width:760px)').matches;
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(50, 1, 0.08, 240);
const renderer = new T.WebGLRenderer({
  canvas: $('world'),
  antialias: true,
  alpha: false,
  powerPreference: 'high-performance',
});
const city = scenery(scene);
const items = pickupModels(scene),
  rays = streaks(scene);
const healthBars = createHealthBars();
function createHealthBars() {
  return Array.from({ length: 8 }, () => {
    const bar = group(scene);
    const box = new T.Mesh(new T.PlaneGeometry(1.02, 0.111), new T.MeshBasicMaterial({ color: ink }));
    const fill = new T.Mesh(new T.PlaneGeometry(0.95, 0.061), new T.MeshBasicMaterial({ color: 0xff345a }));
    bar.add(box, fill);
    return { bar, fill };
  });
}
const models = [0xffce08, 0xff2343, 0x17e7ff, 0x9df042, 0xf278ff, 0xff7d23, 0xb6bfff, 0xfef4de].map((c, i) =>
  bike(scene, c, i),
);
const rack = createGear(models[0].rider);
let selected = 'bat';
function equip(name) {
  selected = name;
  document.querySelectorAll('[data-gear]').forEach((button) => {
    button.setAttribute('aria-pressed', button.dataset.gear === name);
  });
  $('swap').textContent = name + ' ⇄';
}
for (const button of document.querySelectorAll('[data-gear]'))
  button.onclick = () => equip(button.dataset.gear);
$('swap').onclick = () => equip(gear[(gear.indexOf(selected) + 1) % gear.length]);
equip(selected);
logotype($('logo'));
let track,
  run,
  mode,
  pausedFrom,
  countdown,
  clock = 0,
  shake = 0,
  feedback = 0,
  previous = performance.now();
let muted = false,
  context,
  master,
  engine,
  engineVolume,
  filter;
const held = new Set(),
  pressed = new Set();
function initSound() {
  if (muted || !window.AudioContext) return;
  if (context) {
    context.resume();
    return;
  }
  context = new AudioContext();
  master = context.createGain();
  master.gain.value = 0.26;
  master.connect(context.destination);
  engineVolume = context.createGain();
  engineVolume.gain.value = 0;
  engineVolume.connect(master);
  filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 400;
  filter.connect(engineVolume);
  engine = [1, 1.505, 2.01].map((n, i) => {
    const osc = context.createOscillator();
    osc.type = i === 1 ? 'triangle' : 'sawtooth';
    osc.connect(filter);
    osc.start();
    return osc;
  });
}
function tone(from, to, len, type = 'sine', gain = 0.5) {
  if (!context || muted) return;
  const t = context.currentTime,
    osc = context.createOscillator(),
    v = context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + len);
  v.gain.setValueAtTime(gain, t);
  v.gain.exponentialRampToValueAtTime(0.0001, t + len);
  osc.connect(v);
  v.connect(master);
  osc.start();
  osc.stop(t + len);
}
function updateSound() {
  if (!context) return;
  const t = context.currentTime,
    v = run.p.v;
  const freq = 41 + v * 0.99 + (v % 15) * 3.7 + Math.sin(clock * 31) * 1.3;
  engine.forEach((o, i) => o.frequency.setTargetAtTime(freq * [1, 1.505, 2.01][i], t, 0.05));
  filter.frequency.setTargetAtTime(184 + v * 6 + (run.active ? 440 : 0), t, 0.08);
  engineVolume.gain.setTargetAtTime(mode === 'race' ? 0.16 : mode === 'count' ? 0.07 : 0, t, 0.04);
}
const ring = new T.Mesh(
  new T.TorusGeometry(1, 0.018, 5, 72),
  new T.MeshBasicMaterial({ color: 0x60ffff, transparent: true }),
);
ring.rotation.x = PI / 2;
scene.add(ring);
const particles = Array.from({ length: 48 }, () => {
  const spark = new T.Mesh(new T.BoxGeometry(0.036, 0.036, 0.23), new T.MeshBasicMaterial());
  scene.add(spark);
  spark.visible = false;
  return { spark, life: 0, v: vec() };
});
let nextSpark = 0;
function burst(a, color) {
  for (let i = 0; i < 15; i++) {
    const fx = particles[nextSpark++ % particles.length];
    fx.life = 0.17 + Math.random() * 0.25;
    fx.spark.position.set(track.x(a.d) + a.x, 1.12, -a.d + 0.55);
    fx.spark.material.color.set(color);
    fx.v.set((Math.random() - 0.5) * 11, Math.random() * 7 - 2, 5 + Math.random() * 12 - a.v);
    fx.spark.visible = true;
    fx.spark.rotation.set(Math.random() * 2, Math.random() * 6, 0);
  }
}
function message(text, time = 0.74) {
  $('feedback').textContent = text;
  feedback = time;
}
function eventFx(type, a, key) {
  if (type === 'attack') {
    if (a === run.p) {
      tone({ pulse: 990, bat: 392, chain: 695, mallet: 138 }[key] || 260, 62, 0.22, 'triangle');
      if (key === 'chain') tone(1660, 740, 0.39, 'square', 0.11);
    }
    return;
  }
  const hit = a === run.p;
  if (type === 'collect') {
    message({ fire: 'Fire boost!', ice: 'Ice wave!', health: 'Repair!' }[key], 1.1);
    tone(410, 1270, 0.39, 'triangle', 0.66);
    burst(a, { fire: 0xff9f11, ice: 0x75ffff, health: 0xff3058 }[key]);
    return;
  }
  if (hit) shake = 0.22;
  if (type === 'wall') message('Rail hit!');
  else if (type === 'bump') message('Bump!');
  else if (hit) message('Hit!');
  else
    message(
      a.hp <= 0
        ? 'Knockout!'
        : {
            pulse: 'Pulse hit!',
            kick: 'Kick!',
            punch: 'Punch!',
            bat: 'Smack!',
            chain: 'Chain sweep!',
            mallet: 'Stunned!',
          }[key],
    );
  tone(147, 27, 0.27, 'sawtooth', 0.78);
  tone(255, 42, 0.11, 'square', 0.41);
  burst(a, key === 'pulse' ? 0x3dffff : 0xffb321);
}
function change(next) {
  $('game').dataset.mode = mode = next;
  $('modal').hidden = !['pause', 'finish'].includes(mode);
  if (mode !== 'count') $('count').textContent = '';
}
function resetInputs() {
  pressed.clear();
  held.clear();
  document.querySelectorAll('.held').forEach((b) => b.classList.remove('held'));
}
function reset() {
  $('loadout').style.setProperty('--ready', '100%');
  run = race(track, eventFx);
  shake = 0;
  message('', 0);
  particles.forEach((p) => {
    p.life = 0;
    p.spark.visible = false;
  });
  resetInputs();
}
function load(seed) {
  track = route(seed);
  $('course').textContent = track.name;
  $('details').textContent = (track.length / 1000).toFixed(1) + ' km  /  8 riders';
  city.reset(track);
  reset();
  change('grid');
}
function start() {
  if (mode === 'count' || mode === 'race') return;
  initSound();
  reset();
  countdown = 2.4;
  change('count');
  $('count').textContent = '3';
  tone(490, 480, 0.19, 'square', 0.27);
}
function pause() {
  if (mode === 'pause') {
    change(pausedFrom);
    return;
  }
  if (!['count', 'race'].includes(mode)) return;
  pausedFrom = mode;
  change('pause');
  resetInputs();
  $('heading').textContent = 'Paused';
  $('summary').textContent = track.name;
  $('info').textContent =
    (mobile() ? 'Auto gas is on. Hold the arrows to steer.' : 'Use WASD or the arrow keys to ride.') +
    '\nPull alongside a rival to punch or kick. Hits refill boost.\n' +
    (mobile()
      ? 'Tap ⇄ to switch gear. Tap Swing to use it.'
      : 'Press 1, 2 or 3 to switch gear. Press E to swing.') +
    '\nThe bat knocks rivals back, the chain sweeps, and the mallet stuns.\nPulse hits all bikes within 6.7 m and recharges in 7 seconds.\nFire boosts speed. Ice slows rivals. Crosses restore health.';
  $('continue').textContent = 'Resume';
  $('restart').hidden = false;
}
function timer(s) {
  s = Math.round(s * 100) / 100;
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + (s % 60).toFixed(2).padStart(5, '0');
}
function finish() {
  change('finish');
  resetInputs();
  const out = run.p.hp <= 0,
    n = run.place;
  $('heading').textContent = out
    ? 'Wipeout'
    : n === 1
      ? 'Victory!'
      : n + (['', 'st', 'nd', 'rd'][n] || 'th') + ' place';
  $('summary').textContent = track.name + ' / ' + timer(run.elapsed);
  $('info').textContent =
    run.hits + ' hits   •   ' + run.kos + ' knockouts   •   ' + Math.floor(run.p.hp) + '% health';
  if (!out) {
    try {
      const key = 'moto-riot:' + track.seed,
        best = Math.min(Number(localStorage.getItem(key)) || Infinity, run.elapsed);
      localStorage.setItem(key, best);
      $('info').textContent += '\nBest time on this route ' + timer(best);
    } catch {}
  }
  $('continue').textContent = 'Race again';
  $('restart').hidden = true;
  tone(out ? 180 : 470, out ? 33 : 1060, 0.8, 'triangle', 0.75);
}
function renderHUD() {
  $('loadout').style.setProperty('--ready', (1 - run.gearWait / run.gearDelay) * 100 + '%');
  $('swap').style.opacity = run.gearWait > 0 ? 0.64 : 1;
  $('place').textContent = run.place;
  $('timer').textContent = timer(run.elapsed);
  $('remaining').textContent = (Math.max(0, track.length - run.p.d) / 1000).toFixed(2) + ' km';
  $('progress').style.width = clamp((run.p.d / track.length) * 100, 0, 100) + '%';
  $('health').style.width = Math.max(0, run.p.hp) + '%';
  $('nitro').style.width = run.boost + '%';
  $('kmh').textContent = Math.round(run.p.v * 3.6);
  $('ticks').style.clipPath = 'inset(0 ' + (100 - (100 * run.p.v) / 79) + '% 0 0)';
  $('charge').textContent = run.pulse > 0 ? 'Pulse ' + Math.ceil(run.pulse) + 's' : 'Pulse ready';
  $('ability').style.opacity = run.pulse > 0 ? 0.58 : 1;
}
function draw(dt) {
  const { p, racers } = run,
    gridMode = mode === 'grid',
    aspect = camera.aspect;
  const portrait = clamp((1.2 - aspect) * 1.4, 0, 1),
    camDist = gridMode ? 6.68 : 6.14;
  const turn = track.slope(p.d),
    cx = track.x(p.d) + p.x;
  const angle = Math.atan(turn);
  city.update(track, p.d, aspect, renderer.domElement);
  const speed = p.v / 60,
    amp = reduced ? 0 : shake;
  camera.fov = 50 + portrait * 18 + (reduced ? 0 : Math.max(0, speed - 0.35) * 8);
  camera.position.set(
    cx - turn * camDist + Math.sin(clock * 126) * amp * 0.14,
    1.93 + portrait * 0.32 + (gridMode ? 0 : 0.29),
    -p.d + camDist,
  );
  camera.rotation.order = 'YXZ';
  camera.rotation.set(-0.041, -angle, reduced ? 0 : p.lean * 0.076 + Math.cos(clock * 81) * amp * 0.046);
  camera.updateProjectionMatrix();
  rays.visible = run.active && !reduced;
  rays.position.set(cx, 1.8, -p.d + (p.d % 4));
  rays.rotation.y = -angle;
  for (const obj of Object.values(items)) obj.visible = false;
  for (const item of run.pickups) {
    if (item.used || item.d < p.d - 1.5 || item.d > p.d + 115) continue;
    const obj = items[item.type];
    obj.visible = true;
    obj.position.set(track.x(item.d) + item.x, 1.08 + (reduced ? 0 : 0.05 * Math.sin(clock * 6)), -item.d);
    obj.rotation.y = -angle;
  }
  for (const a of racers) {
    const { bar, fill } = healthBars[a.id];
    bar.visible = a !== p && !a.down && Math.abs(a.d - p.d) < 3.4 && mode === 'race';
    if (bar.visible) {
      const fraction = clamp(a.hp / 100, 0, 1);
      bar.position.set(track.x(a.d) + a.x - a.lean, 2.17, -a.d);
      bar.quaternion.copy(camera.quaternion);
      fill.scale.x = fraction;
      fill.position.set((fraction - 1) * 0.475, 0, 0.01);
      fill.material.color.set(a.frost > 0 ? 0x33faff : 0xff345a);
    }
    const m = models[a.id];
    m.root.visible = a.d - p.d >= -3.2 && a.d - p.d < 125;
    if (!m.root.visible) continue;
    const spread = 1 - portrait * 0.51 * (gridMode || mode === 'count' ? 1 : Math.max(0, 1 - run.elapsed));
    m.root.position.set(track.x(a.d) + a.x * spread, 0, -a.d);
    m.root.rotation.y = -Math.atan(track.slope(a.d)) - a.vx * 0.017;
    const idle = reduced ? 0 : Math.sin(clock * 3 + a.phase) * 0.012;
    const swing = a.move ? Math.sin((PI * a.time) / moves[a.move].time) : 0;
    m.lean.rotation.z = a.down
      ? Math.sign(a.x || 1) * -1.32
      : a.lean + (a.stun > 0 && !reduced ? 0.16 * Math.sin(clock * 61) : 0);
    m.lean.position.y = a.down ? 0.18 : 0;
    const swinging = a === p && gear.includes(a.move);
    const phase = swinging ? a.time / moves[a.move].time : 0;
    const twist = swinging ? a.side * 0.23 * Math.sin(phase * TAU) : 0;
    m.rider.rotation.set(
      (-0.13 * a.v) / 70 + idle,
      -twist,
      idle + a.lean * 0.29 - a.side * swing * (swinging ? 0.11 : 0.24),
    );
    m.head.rotation.y = -a.lean * 0.5 - a.side * swing * 0.45 + twist;
    for (const { s, arm, forearm, leg } of m.limbs) {
      forearm.quaternion.identity();
      const reach = s === a.side ? swing : 0;
      const punch = a.move === 'punch' ? reach : 0;
      arm.rotation.set(-0.12 * punch, -s * punch * 0.99, s * punch * 1.38, 'ZYX');
      leg.rotation.set(0, 0, a.move === 'kick' ? s * reach * 1.51 : 0);
    }
    if (a === p) {
      rack.grip.visible = swinging;
      if (swinging) rack.pose(a.move, m.limbs[a.side === 1 ? 1 : 0], phase, reduced ? 0 : clock);
    }
    for (const w of m.wheels) w.rotation.x = -a.d / 0.36;
    for (const jet of m.jets) {
      jet.visible = a === p ? run.active : a.frost > 0;
      jet.material.color.set(a === p && run.fire > 0 ? 0xff650e : 0x26eeff);
      jet.scale.set(0.7, 0.8, 1);
    }
  }
  ring.visible = p.move === 'pulse';
  if (ring.visible) {
    const f = p.time / moves.pulse.time;
    ring.position.set(cx, 0.43, -p.d);
    ring.scale.setScalar(0.5 + f * 8.6);
    ring.material.opacity = 1 - f;
  }
  for (const fx of particles)
    if (fx.life > 0) {
      fx.life -= dt;
      fx.spark.position.addScaledVector(fx.v, dt);
      fx.v.y -= 17 * dt;
      fx.spark.visible = fx.life > 0 && fx.spark.position.y > 0;
    }
  renderer.render(scene, camera);
}
function resize() {
  const w = innerWidth,
    h = innerHeight;
  camera.aspect = w / h;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8, Math.sqrt(3200000 / (w * h))));
  renderer.setSize(w, h, false);
}
function frame(t) {
  const dt = clamp((t - previous) / 1000, 0, 0.1);
  previous = t;
  const frozen = mode === 'pause' || mode === 'finish';
  if (!frozen) clock += dt;
  if (mode === 'count') {
    const old = Math.ceil(countdown / 0.8);
    countdown -= dt;
    $('count').textContent = Math.ceil(countdown / 0.8);
    if (countdown <= 0) {
      change('race');
      tone(840, 860, 0.44, 'square', 0.31);
      message('Go!', 0.72);
    } else if (old !== Math.ceil(countdown / 0.8)) tone(490, 480, 0.19, 'square', 0.27);
  }
  if (mode === 'race') {
    shake = Math.max(0, shake - dt);
    if ((feedback -= dt) <= 0) $('feedback').textContent = '';
    const down = (k) => held.has(k) || pressed.has(k);
    const input = {
      gas: mobile() || down('KeyW') || down('ArrowUp'),
      brake: down('KeyS') || down('ArrowDown'),
      dir: Number(down('KeyD') || down('ArrowRight')) - Number(down('KeyA') || down('ArrowLeft')),
      swing: down('KeyE') ? selected : null,
      kick: down('KeyK'),
      punch: down('KeyJ'),
      pulse: down('KeyL'),
      boost: down('Space'),
    };
    if (!input.gas && !input.boost && run.p.v < 0.1 && feedback <= 0) message('Hold W for gas', 0.16);
    for (let left = dt; left > 0; left -= 1 / 120) run.step(Math.min(left, 1 / 120), input);
    if (run.done) finish();
  }
  pressed.clear();
  updateSound();
  if (mode === 'count' || mode === 'race') renderHUD();
  draw(frozen ? 0 : dt);
  requestAnimationFrame(frame);
}
$('shuffle').onclick = () => {
  let seed;
  do seed = Math.floor(Math.random() * 999999);
  while (route(seed).name === track.name);
  load(seed);
};
$('start').onclick = start;
$('pause').onclick = pause;
$('restart').onclick = start;
$('menu').onclick = () => {
  reset();
  change('grid');
};
$('continue').onclick = () => (mode === 'pause' ? pause() : start());
$('sound').onclick = () => {
  muted = !muted;
  if (!muted) initSound();
  if (master) master.gain.value = muted ? 0 : 0.26;
  $('sound').firstChild.textContent = muted ? '\ue45a' : '\ue44a';
  $('sound').setAttribute('aria-label', muted ? 'Unmute' : 'Mute');
  $('sound').title = (muted ? 'Unmute' : 'Mute') + ' (M)';
};
$('full').hidden = !document.fullscreenEnabled;
$('full').onclick = async () => {
  if (document.fullscreenElement) await document.exitFullscreen();
  else await document.documentElement.requestFullscreen();
};
document.addEventListener('fullscreenchange', () => {
  $('full').firstChild.textContent = document.fullscreenElement ? '\ue09e' : '\ue0a6';
  $('full').setAttribute('aria-label', document.fullscreenElement ? 'Exit fullscreen' : 'Enter fullscreen');
});
window.addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.code === 'Enter' && document.activeElement.tagName === 'BUTTON' && document.activeElement.offsetWidth)
    return;
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  if (e.repeat) return;
  if (/^Digit[123]$/.test(e.code)) equip(gear[Number(e.code[5]) - 1]);
  if (e.code === 'KeyQ') $('swap').click();
  if (e.code === 'KeyM') $('sound').click();
  if (e.code === 'KeyF' && document.fullscreenEnabled) $('full').click();
  if (e.code === 'KeyP' || e.code === 'Escape') pause();
  if (e.code === 'Enter' || (e.code === 'Space' && mode === 'grid')) {
    if (mode === 'pause') pause();
    else if (mode === 'grid' || mode === 'finish') start();
  } else if (mode === 'grid' && (e.code === 'KeyW' || e.code === 'ArrowUp')) start();
  held.add(e.code);
  pressed.add(e.code);
});
window.addEventListener('keyup', (e) => held.delete(e.code));
for (const b of document.querySelectorAll('[data-code]')) {
  const code = b.dataset.code;
  b.onpointerdown = (e) => {
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    held.add(code);
    pressed.add(code);
    b.classList.add('held');
  };
  b.onlostpointercapture = () => {
    held.delete(code);
    b.classList.remove('held');
  };
}
window.addEventListener('blur', () => {
  resetInputs();
  if (mode === 'race' || mode === 'count') pause();
});
window.addEventListener('resize', resize);
load(17);
resize();
requestAnimationFrame(frame);

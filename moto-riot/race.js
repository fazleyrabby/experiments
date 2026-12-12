'use strict';
const PI = Math.PI,
  TAU = PI * 2;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
function randomizer(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function route(seed) {
  const rnd = randomizer(seed);
  const names = ['Sunset Run', 'Neon Heights', 'Port Zero', 'Skyline Pass', 'West Loop', 'Ember Bay'];
  const length = seed === 17 ? 3600 : 3000 + Math.floor(rnd() * 17) * 100;
  const bends = [];
  let start = 76,
    side = 1;
  while (start < length + 400) {
    const span = 132 + rnd() * 104;
    bends.push({ start, span, offset: side * span * (0.061 + rnd() * 0.11) });
    start += span + (rnd() < 0.4 ? rnd() * 78 : 0);
    if (rnd() < 0.7) side = -side;
  }
  // The derivative vanishes at both ends of every bend.
  function x(m) {
    const bend = bends.find((b) => m >= b.start && m < b.start + b.span);
    if (!bend) return 0;
    return bend.offset * Math.sin((PI * (m - bend.start)) / bend.span) ** 2;
  }
  const slope = (d) => (x(d + 1) - x(d - 1)) / 2;
  return {
    seed,
    length,
    name: names[(seed + 1) % names.length],
    x,
    slope,
    bend: (d) => (slope(d + 5) - slope(d - 5)) / 10,
  };
}
const grid = [
  [0, 0],
  [-2.78, 2.37],
  [3.19, 3.92],
  [1.35, 7.9],
  [-1.18, 10.7],
  [-3.73, 14],
  [3.51, 17.4],
  [0.19, 22.6],
];
const gear = ['bat', 'chain', 'mallet'];
const moves = {
  bat: { time: 0.59, recovery: 1.05, reach: 3.15, damage: 51, shove: 10, drag: 8 },
  chain: { time: 0.63, recovery: 1.6, reach: 4.65, damage: 32, shove: 3.7, drag: 5 },
  mallet: { time: 0.81, recovery: 2.1, reach: 2.53, damage: 72, shove: 5, drag: 12 },
  punch: { time: 0.32, recovery: 0.43, reach: 2.08, damage: 27, shove: 3.3, drag: 4 },
  kick: { time: 0.48, recovery: 0.78, reach: 2.74, damage: 43, shove: 7, drag: 8 },
  pulse: { time: 0.58, reach: 6.7, damage: 53, shove: 7.8, drag: 13 },
};
function race(track, emit) {
  const rnd = randomizer(track.seed);
  const racers = grid.map(([x, d], id) => ({
    x,
    d,
    id,
    v: 0,
    vx: 0,
    hp: 100,
    move: null,
    time: 0,
    cooldown: 0,
    stun: 0,
    side: 1,
    down: 0,
    guard: 0,
    pace: 56.4 + id * 0.79 + rnd() * 1.4,
    phase: rnd() * TAU,
    wait: 2.3 + rnd(),
    lean: 0,
  }));
  const p = racers[0];
  const state = {
    racers,
    p,
    elapsed: 0,
    gearWait: 0,
    gearDelay: 1,
    boost: 100,
    active: false,
    pulse: 0,
    place: 8,
    hits: 0,
    kos: 0,
    done: false,
  };
  const pickups = [];
  const types = ['ice', 'health', 'fire'];
  for (let d = 172; d < track.length - 50; d += 140 + Math.floor(rnd() * 85)) {
    pickups.push({ d, x: (Math.floor(rnd() * 3) - 1) * 3.7, type: types[pickups.length % 3], used: false });
  }
  Object.assign(state, { pickups, fire: 0 });
  function collect(item) {
    item.used = true;
    if (item.type === 'health') p.hp = Math.min(100, p.hp + 24);
    if (item.type === 'fire') state.fire = 1.6;
    if (item.type === 'ice') {
      for (const b of racers.slice(1)) {
        if (Math.abs(b.d - p.d) < 28 && !b.down) {
          b.stun = 1.5;
          b.v *= 0.72;
          b.vx = 0;
          b.move = null;
          b.frost = 1.5;
        }
      }
    }
    emit('collect', p, item.type);
  }
  function hit(a, b, key) {
    const m = moves[key],
      s = Math.sign(b.x - a.x) || 1;
    b.hp = Math.max(0, b.hp - m.damage * (b === p ? 0.23 : 1));
    b.vx = s * m.shove;
    b.stun = key === 'mallet' ? 0.91 : 0.25;
    b.v = Math.max(0, b.v - m.drag);
    b.move = null;
    if (b === p) b.guard = 1.65;
    if (a === p) {
      state.hits++;
      state.boost = Math.min(100, state.boost + 19);
      if (b.hp <= 0) {
        state.kos++;
        p.hp = Math.min(100, p.hp + 8);
      }
    }
    emit('hit', b, key);
    if (b.hp <= 0) {
      if (b === p) {
        state.done = true;
        return;
      }
      b.down = 1.75;
      b.v *= 0.52;
      b.guard = 3.1;
    }
  }
  function attack(a, key, dir) {
    if (a.move || a.cooldown > 0 || a.down || a.stun > 0) return;
    const m = moves[key];
    const tool = gear.includes(key);
    if (tool) {
      if (state.gearWait > 0) return;
      state.gearWait = state.gearDelay = m.recovery;
    }
    const near = racers
      .filter((b) => b !== a && b.guard <= 0 && !b.down && Math.abs(b.d - a.d) < 2.3)
      .sort((b, c) => Math.abs(b.x - a.x) - Math.abs(c.x - a.x));
    a.side = a === p ? Math.sign((near[0]?.x ?? a.x) - a.x) || dir || a.side : dir;
    a.move = key;
    a.time = 0;
    a.connected = false;
    a.cooldown = tool ? m.time + 0.05 : m.recovery || 0.65;
    if (key === 'pulse') state.pulse = 7;
    emit('attack', a, key);
  }
  function advance(a, dt) {
    if (!a.move) return;
    const m = moves[a.move];
    a.time += dt;
    if (a.time > m.time * (gear.includes(a.move) ? 0.45 : 0.3) && !a.connected) {
      a.connected = true;
      const arc = a.move === 'pulse';
      const targets =
        a === p ? racers.slice(1).sort((b, c) => Math.abs(b.x - p.x) - Math.abs(c.x - p.x)) : [p];
      for (const b of targets) {
        if (b.guard > 0 || b.down || (!arc && Math.sign(b.x - a.x) !== a.side)) continue;
        if (
          arc
            ? Math.hypot(b.x - a.x, b.d - a.d) < m.reach
            : Math.abs(b.x - a.x) < m.reach && Math.abs(b.d - a.d) < 2.3
        ) {
          hit(a, b, a.move);
          if (!arc && a.move !== 'chain') break;
        }
      }
    }
    if (a.time >= m.time) a.move = null;
  }
  function step(dt, k) {
    if (state.done) return;
    state.gearWait = Math.max(0, state.gearWait - dt);
    state.elapsed += dt;
    state.pulse = Math.max(0, state.pulse - dt);
    state.fire = Math.max(0, state.fire - dt);
    const boost = k.boost && state.boost > (state.active ? 0.01 : 8);
    state.active = (state.fire > 0 || boost) && p.stun <= 0 && !k.brake;
    state.boost = clamp(state.boost + (state.active && state.fire <= 0 ? -38 : 1.35) * dt, 0, 100);
    for (const item of pickups) {
      if (!item.used && Math.abs(p.d - item.d) < 1.2 && Math.abs(p.x - item.x) < 1.08) collect(item);
    }
    for (const a of racers) {
      if (a.frost > 0) a.frost -= dt;
      a.stun = Math.max(0, a.stun - dt);
      a.cooldown -= dt;
      a.guard -= dt;
      a.wait -= dt;
      const bend = track.bend(a.d + 4);
      if (a.down) {
        a.down = Math.max(0, a.down - dt);
        a.v *= Math.exp(-dt * 1.6);
        if (!a.down) {
          a.hp = 100;
          a.v = 31;
        }
      } else if (a.stun <= 0) {
        if (a === p) {
          const top = state.active ? 79 : 60;
          const accel = k.brake ? -35 : state.active ? 32 : k.gas ? 17 - (7 * p.v) / 60 : -7;
          p.v = clamp(p.v + (p.v > top && accel >= 0 ? -22 : accel) * dt, 0, Math.max(p.v, top));
          // Centrifugal drift rewards countersteering through faster bends.
          const drift = bend * p.v * p.v * 0.131;
          p.vx += ((k.dir * 8.85 - drift) * Math.min(1, p.v / 9) - p.vx) * (1 - Math.exp(-dt * 9));
          if (k.pulse && state.pulse <= 0) attack(p, 'pulse', k.dir);
          else if (k.swing && state.gearWait <= 0) attack(p, k.swing, k.dir);
          else if (k.kick) attack(p, 'kick', k.dir);
          else if (k.punch) attack(p, 'punch', k.dir);
        } else {
          const gap = a.d - p.d;
          let target = grid[a.id][0] * 0.8 + Math.sin(a.d / 41 + a.phase) * 1.78;
          if (Math.abs(gap) < 8 && a.wait < 1.6) target = p.x + (Math.sign(a.x - p.x) || 1) * 1.29;
          const cruise =
            a.pace +
            Math.sin(state.elapsed * 0.73 + a.phase) * 4.25 -
            clamp(gap * 0.22, -10, 9) -
            Math.abs(bend) * 143;
          const maxAccel = 13.8 + a.id * 0.24;
          a.v += clamp((cruise - a.v) * 2, -15, maxAccel) * dt;
          if (Math.abs(gap) < 1.9 && Math.abs(a.x - p.x) < 2.23 && a.wait <= 0 && p.guard <= 0) {
            attack(a, rnd() < 0.6 ? 'punch' : 'kick', Math.sign(p.x - a.x));
            a.wait = 3.6 + rnd() * 1.4;
          }
          a.vx += (clamp((clamp(target, -5, 5) - a.x) * 2, -4, 4) - a.vx) * (1 - Math.exp(-dt * 6));
        }
      }
      advance(a, dt);
      a.d += a.v * dt;
      a.x += a.vx * dt;
      a.lean += (clamp(-a.vx * 0.064 - bend * a.v * 0.52, -0.54, 0.54) - a.lean) * (1 - Math.exp(-dt * 7));
    }
    for (const a of racers) {
      if (a.down) continue;
      for (let j = a.id + 1; j < racers.length; j++) {
        const b = racers[j];
        if (b.down) continue;
        const dx = b.x - a.x,
          dz = b.d - a.d;
        const gap = 1.04 - Math.abs(dx);
        if (gap > 0 && Math.abs(dz) < 1.75) {
          const push = (Math.sign(dx) || 1) * gap * 0.52;
          a.x -= push;
          b.x += push;
          if (a === p && p.guard <= 0 && Math.abs(dz) > 1.44 && p.v > b.v + 3) {
            p.v *= 0.85;
            p.guard = 0.44;
            emit('bump', p);
          }
        }
      }
    }
    for (const a of racers) {
      if (Math.abs(a.x) > 5.75) {
        a.x = Math.sign(a.x) * 5.75;
        a.vx = -Math.sign(a.x) * 3;
        if (a === p && p.guard <= 0 && p.v > 11) {
          p.guard = 0.75;
          p.hp = Math.max(0, p.hp - 6);
          p.v *= 0.78;
          emit('wall', p);
        }
      }
    }
    state.place = 1 + racers.filter((r) => r.d > p.d).length;
    if (p.d >= track.length || p.hp <= 0) state.done = true;
  }
  return Object.assign(state, { step });
}

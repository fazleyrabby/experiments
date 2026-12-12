const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const code = fs.readFileSync(require.resolve('../moto-riot/race.js'), 'utf8');
const { race, route } = vm.runInNewContext(code + '\n;({race,route})');

function setup() {
  const events = [];
  const sim = race(route(17), (type, rider, key) => events.push([type, rider.id, key]));
  const advance = (ticks, controls = {}) => {
    for (let i = 0; i < ticks; i++) sim.step(1 / 120, { dir: 0, ...controls });
  };
  return { sim, advance, events };
}

test('each procedural course is repeatable and finite beyond the finish', () => {
  const a = route(17),
    b = route(17),
    c = route(91);
  assert.notEqual(a.x(150), c.x(150));
  for (let d = -10; d < a.length + 220; d += 3) {
    assert.equal(a.x(d), b.x(d));
    assert.ok(Number.isFinite(a.bend(d)));
  }
});

for (const key of ['bat', 'chain', 'mallet', 'punch', 'kick', 'pulse']) {
  test(key + ' resolves on the intended side and respects recovery', () => {
    const { sim, advance, events } = setup();
    for (const r of sim.racers.slice(1)) r.d = 55 + r.id * 3;
    for (const [i, x] of [
      [1, -1.35],
      [2, -3.1],
      [3, 1.6],
    ]) {
      Object.assign(sim.racers[i], { d: 0, x, stun: 0.6 });
    }
    const inputs = { swing: key, [key]: true };
    advance(50, inputs);
    const hits = events
      .filter((e) => e[0] === 'hit')
      .map((e) => e[1])
      .sort();
    assert.deepEqual(hits, key === 'pulse' ? [1, 2, 3] : key === 'chain' ? [1, 2] : [1]);
    assert.ok(sim.racers[1].hp < 100);
    if (key === 'mallet') assert.ok(sim.racers[1].stun > 0.7);
    if (key === 'bat') assert.ok(sim.racers[1].vx < -6);
    if (key === 'pulse') assert.ok(sim.pulse > 6);
    if (['bat', 'chain', 'mallet'].includes(key)) assert.ok(sim.gearWait > 0);
  });
}

test('pickups activate once, including the ice slowdown', () => {
  const { sim, advance } = setup();
  for (const item of sim.pickups.slice(0, 3)) {
    Object.assign(sim.p, { x: item.x, d: item.d, hp: 50 });
    Object.assign(sim.racers[1], { d: item.d + 4, v: 60 });
    advance(2);
    assert.ok(item.used);
    if (item.type === 'health') assert.equal(sim.p.hp, 74);
    if (item.type === 'ice') assert.ok(sim.racers[1].v < 45);
    if (item.type === 'fire') assert.ok(sim.active);
  }
});

test('a full race completes and the result is final', () => {
  const { sim, advance } = setup();
  for (let i = 0; i < 90 * 120 && !sim.done; i++) {
    const drift = sim.p.x + 0.2 * sim.p.vx;
    advance(1, {
      dir: Math.abs(drift) > 1.2 ? -Math.sign(drift) : 0,
      gas: true,
      kick: true,
      pulse: true,
      boost: sim.boost > 20 && i % 600 < 210,
    });
  }
  assert.ok(sim.done && sim.p.hp > 0 && sim.p.d >= 3600);
  assert.ok(sim.hits > 0);
  const result = sim.elapsed;
  advance(20);
  assert.equal(sim.elapsed, result);
});

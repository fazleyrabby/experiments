import { buildSurveyor, poseSurveyor } from './surveyor.js';
const homes = [
  [-3, 4],
  [10, -12],
  [-7, -26],
];
const supplies = [
  [-5, 8],
  [13, 1],
  [-9, -17],
];
const exit = { x: 3, z: -34 };
export function createEncounter({
  scene,
  maps,
  actors,
  player,
  weapon,
  clearSight,
  stockCache,
  heightAt,
  collide,
  ammoBox,
  hudFeed,
  hurtPlayer,
  input,
  signal,
  setCount,
  finish,
}) {
  const map = document.getElementById('map'),
    ctx = map.getContext('2d'),
    task = document.getElementById('task');
  const caches = supplies.map(([x, z]) => {
    ammoBox(x, z, 0.26);
    return { x, z, used: false };
  });
  homes.forEach((_, i) => {
    const actor = buildSurveyor(i, maps);
    scene.add(actor.root, actor.shadow);
    actors.push(actor);
  });
  let clear = false,
    mapTime = 0,
    interactHeld = false;
  function reset() {
    clear = false;
    interactHeld = false;
    mapTime = 0;
    caches.forEach((c) => (c.used = false));
    actors.forEach((a, i) => {
      const [x, z] = homes[i];
      Object.assign(a, {
        hp: 100,
        alive: true,
        alert: false,
        step: i,
        call: 1 + i,
        attack: 0,
        fall: 0,
        reaction: 1,
        stride: 0,
      });
      a.root.rotation.set(0, [Math.PI,-.9,.65][i], 0);
      a.root.position.set(x, heightAt(x, z), z);
      poseSurveyor(a, 0, 0, 0, heightAt);
    });
    setCount(actors.length);
    task.textContent = 'Sweep the survey camp';
  }
  function radar() {
    const k = 2.55,
      c = 88,
      r = 80;
    ctx.clearRect(0, 0, 176, 176);
    ctx.save();
    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = 'rgba(13,24,19,.76)';
    ctx.fillRect(0, 0, 176, 176);
    ctx.strokeStyle = '#536451';
    ctx.lineWidth = 0.75;
    for (let j = 1; j <= 3; j++) {
      ctx.beginPath();
      ctx.arc(c, c, (r * j) / 3, 0, 6.29);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(c, 8);
    ctx.lineTo(c, 168);
    ctx.moveTo(8, c);
    ctx.lineTo(168, c);
    ctx.stroke();
    const dot = (x, z, color, size) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(c + (x - player.pos.x) * k, c + (z - player.pos.z) * k, size, 0, 6.29);
      ctx.fill();
    };
    for (const a of actors) if (a.alive) dot(a.root.position.x, a.root.position.z, '#ff855c', 4);
    caches.forEach((p) => {
      if (!p.used) dot(p.x, p.z, '#dec886', 2.8);
    });
    if (clear) {
      const dx = exit.x - player.pos.x,
        dz = exit.z - player.pos.z,
        scale = Math.min(1, 28 / (Math.hypot(dx, dz) || 1));
      dot(player.pos.x + dx * scale, player.pos.z + dz * scale, '#9df6ce', 5);
    }
    ctx.translate(c, c);
    ctx.rotate(-player.yaw);
    ctx.fillStyle = '#eaf2d6';
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(5, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5, 6);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#e5e7cc';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('N', 84, 14);
  }
  function update(dt, t) {
    let remaining = 0;
    for (const a of actors) {
      const p = a.root.position;
      if (!a.alive) {
        a.fall = Math.min(1, a.fall + dt * 2.7);
        a.root.rotation.order = 'YXZ';
        a.root.rotation.x = -a.fall * 1.52;
        a.spine.rotation.x *= Math.exp(-dt * 6);
        a.head.rotation.x *= Math.exp(-dt * 5);
        for (const b of a.limbs) {
          b.arm.rotation.x *= Math.exp(-dt * 5);
          b.elbow.rotation.x *= Math.exp(-dt * 4);
        }
        p.y = heightAt(p.x, p.z) + a.fall * 0.09;
        continue;
      }
      remaining++;
      const dx = player.pos.x - p.x,
        dz = player.pos.z - p.z,
        dist = Math.hypot(dx, dz);
      if (!a.alert) {
        const front = Math.sin(a.root.rotation.y)*dx + Math.cos(a.root.rotation.y)*dz;
        const hearsShot = weapon.flashT < .12 && dist < 31;
        const hearsSteps = player.speed > .65 && !player.crouching && dist < (player.sprinting ? 10 : 4.8);
        const seesPlayer = dist < (player.crouching ? 9 : 16) && front > dist*.36;
        a.alert = hearsShot || ((hearsSteps || seesPlayer) && clearSight(a.hs[1].c));
      }
      const previousAttack = a.attack;
      a.call -= dt;
      a.attack -= dt;
      a.reaction += dt;
      if (a.call < 0) {
        signal(p, a.alert);
        a.call = (a.alert ? 2.6 : 5.8) + Math.random() * 1.6;
      }
      const chase = a.alert && player.alive;
      let moved = 0;
      if (chase) a.root.rotation.y = Math.atan2(dx, dz);
      if (chase && dist > 1.15) {
        const speed = dist > 4 ? 2.15 : 1.55,
          ang = Math.atan2(dx, dz);
        a.root.rotation.y = ang;
        const oldX = p.x,
          oldZ = p.z;
        p.x += Math.sin(ang) * dt * speed;
        p.z += Math.cos(ang) * dt * speed;
        collide(p, 0.32, p.y, p.y + 1.8, 0.18);
        if (Math.hypot(p.x - oldX, p.z - oldZ) < dt * speed * 0.5) {
          p.x += Math.cos(ang) * dt * speed;
          p.z -= Math.sin(ang) * dt * speed;
          collide(p, 0.32, p.y, p.y + 1.8, 0.18);
        }
        moved = Math.hypot(p.x - oldX, p.z - oldZ);
      }
      p.y = heightAt(p.x, p.z);
      if (chase && dist < 1.48 && a.attack <= 0) {
        signal(p, true);
        a.attack = 1.65;
      }
      if (
        chase &&
        previousAttack > 1.24 &&
        a.attack <= 1.24 &&
        dist < 1.5 &&
        Math.abs(p.y - player.pos.y) < 1.45
      )
        hurtPlayer(15, p, t);
      poseSurveyor(a, dt, t, moved, heightAt);
    }
    setCount(remaining);
    if (!remaining && !clear) {
      clear = true;
      hudFeed('NORTH MAST', 'SIGNAL ACQUIRED');
    }
    const cache = caches.find((p) => !p.used && Math.hypot(p.x - player.pos.x, p.z - player.pos.z) < 2.5);
    const metres = Math.hypot(exit.x - player.pos.x, exit.z - player.pos.z);
    task.textContent = cache
      ? 'E   /   Take ammunition'
      : clear
        ? 'North mast   /   ' + Math.ceil(metres) + ' m'
        : 'Sweep the survey camp   /   ' + remaining + ' contacts';
    if (player.alive && cache && input.keys.KeyE && !interactHeld) {
      stockCache();
      cache.used = true;
      hudFeed('SUPPLY CACHE', '+18 CARBINE · +6 SIDEARM');
    }
    interactHeld = !!input.keys.KeyE;
    if (clear && player.alive && metres < 2.7) finish();
    mapTime -= dt;
    if (mapTime <= 0) {
      mapTime = 0.12;
      radar();
    }
  }
  reset();
  return { update, reset };
}

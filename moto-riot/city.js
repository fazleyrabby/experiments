'use strict';
// A wide painted sky behind the geometry, panned as the camera changes heading.
function skyline(seed) {
  return paint(4096, 1024, (c, w, h) => {
    const rnd = randomizer(seed),
      mid = w / 2;
    function gradient(stops) {
      const g = c.createLinearGradient(0, 0, 0, 520);
      stops.forEach(([t, col]) => g.addColorStop(t, col));
      return g;
    }
    c.fillStyle = gradient([
      [0, '#423aac'],
      [0.25, '#b459bb'],
      [0.48, '#ff6686'],
      [0.68, '#ffa35f'],
      [0.88, '#ffdf80'],
      [1, '#ffb36b'],
    ]);
    c.fillRect(0, 0, w, h);
    const sunY = 354;
    const g = c.createRadialGradient(mid, sunY, 68, mid, sunY, 456);
    g.addColorStop(0, '#fff379cc');
    g.addColorStop(0.52, '#ffb64d3a');
    g.addColorStop(1, '#ffb22300');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#fffab5';
    c.beginPath();
    c.arc(mid, sunY, 75, 0, TAU);
    c.fill();
    for (let j = 0; j < 95; j++) {
      const x = rnd() * w,
        y = 35 + rnd() * 373,
        len = 21 + rnd() * 193,
        k = rnd() * 16;
      c.fillStyle = y < 225 ? '#64348878' : '#fc63765c';
      c.beginPath();
      c.moveTo(x - len, y);
      c.lineTo(x + len, y - k * 0.3);
      for (let i = 0; i < 12; i++)
        c.lineTo(x + len * (1 - i / 6), y - rnd() * k * 0.52 - k * Math.sin((i * PI) / 12));
      c.fill();
      c.fillStyle = '#ffe39699';
      c.fillRect(x - len, y, len * 1.48, 1 + rnd() * 2);
    }
    for (let i = 0; i < 3; i++) {
      for (let x = 0; x < w;) {
        const a = Math.min(1, Math.abs(x - mid) / 500);
        const height = 34 + rnd() * (77 + a * 196) - i * 12;
        const y = 480 - height,
          bw = 11 + rnd() * 41;
        c.fillStyle = ['#ec7785', '#b95989', '#67417e'][i];
        c.fillRect(x, y, bw, 540 - y);
        if (rnd() < 0.6) c.fillRect(x + bw * 0.28, y - 9, bw * 0.53, 10);
        if (rnd() < 0.28) c.fillRect(x + bw * 0.5, y - 32, 1.6, 34);
        c.fillStyle = '#ffb26d86';
        c.fillRect(x < mid ? x + bw * 0.82 : x, y, bw * 0.18, height);
        for (let a = 3; a < bw - 3; a += 5)
          for (let b = 6; b < height; b += 6) if (rnd() < 0.31) c.fillRect(x + a, y + b, 2, 3);
        x += bw * 0.95;
      }
    }
    // Broadcast tower, with open lattice and two observation decks.
    c.save();
    c.translate(mid + 207, 470);
    c.fillStyle = c.strokeStyle = '#743269';
    c.lineWidth = 4;
    for (let s of [-1, 1]) {
      c.beginPath();
      c.moveTo(s * 43, 0);
      c.quadraticCurveTo(s * 11, -63, s * 5, -169);
      c.lineTo(0, -235);
      c.stroke();
    }
    for (let i = 0; i < 10; i++) {
      const a = 6 + 34 * (1 - i / 10) ** 2,
        b = 6 + 34 * (0.9 - i / 10) ** 2;
      c.beginPath();
      c.moveTo(-a, -i * 16);
      c.lineTo(b, -i * 16 - 16);
      c.lineTo(-b, -i * 16 - 16);
      c.lineTo(a, -i * 16);
      c.stroke();
    }
    for (const [y, u] of [
      [-119, 40],
      [-166, 21],
    ]) {
      c.fillRect(-u / 2, y, u, 10);
      c.fillStyle = '#ffcd6d';
      c.fillRect(-u / 2, y + 3, u, 2);
      c.fillStyle = '#753568';
    }
    c.restore();
    c.fillStyle = '#975780';
    c.fillRect(0, 480, w, 600);
  });
}
function asphalt() {
  const tex = paint(1024, 2048, (c, w, h) => {
    const rng = randomizer(72);
    const g = c.createLinearGradient(0, 0, w, 0);
    for (const [p, v] of [
      [0, '#25223e'],
      [0.18, '#4d4561'],
      [0.32, '#383651'],
      [0.5, '#62516a'],
      [0.7, '#413d5f'],
      [0.95, '#39334d'],
      [1, '#24213c'],
    ])
      g.addColorStop(p, v);
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) {
      c.fillStyle = i % 2 ? '#ffbebd0a' : '#04062110';
      c.fillRect(rng() * w, 0, rng() * 8, h);
    }
    for (let i = 0; i < 137000; i++) {
      c.fillStyle = i % 2 ? '#cabbde24' : '#12092448';
      c.fillRect(rng() * w, rng() * h, 1 + rng() * 2, 1 + rng() * 5);
    }
    for (let i = 0; i < 800; i++) {
      const x = rng() * w,
        y = rng() * h;
      c.fillStyle = i % 4 ? '#160f304a' : '#ffd0b032';
      c.fillRect(x, y, 1 + rng() * 4, 20 + rng() * 190);
    }
    // Shoulders, worn lane dividers, and tar seams.
    for (let s of [-1, 1]) {
      c.fillStyle = '#ffc44a';
      c.fillRect(512 + s * 457 - 6, 0, 12, h);
      for (let j = 0; j < 4; j++) {
        c.fillStyle = '#fff0da';
        c.fillRect(512 + s * 161 - 6, j * 512, 12, 214);
      }
      for (let j = 0; j < 16; j++) {
        c.fillStyle = j % 2 ? '#e83a49' : '#ffe3bf';
        c.fillRect(s > 0 ? 987 : 0, j * 128, 37, 128);
      }
    }
    for (let i = 0; i < 2300; i++) {
      c.fillStyle = '#281a373d';
      c.fillRect(rng() * w, rng() * h, rng() * 5, rng() * 12);
    }
    for (const y of [487, 1252]) {
      c.fillStyle = '#120c2544';
      c.fillRect(0, y, 1024, 4);
      c.fillStyle = '#ffccbb26';
      c.fillRect(0, y + 4, 1024, 2);
    }
  });
  tex.wrapT = T.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}
function billboard(label, bg, fg, vertical = false) {
  const w = vertical ? 160 : 640,
    h = vertical ? 640 : 180;
  return paint(w, h, (c) => {
    c.fillStyle = '#17142b';
    c.fillRect(0, 0, w, h);
    c.fillStyle = bg;
    c.fillRect(8, 8, w - 16, h - 16);
    c.strokeStyle = fg;
    c.lineWidth = 4;
    c.strokeRect(16, 16, w - 32, h - 32);
    c.fillStyle = fg;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    if (vertical) {
      c.font = '900 112px sans-serif';
      [...label].forEach((ch, i) => c.fillText(ch, w / 2, 25 + ((i + 0.5) * 590) / label.length, 120));
    } else {
      c.font = 'italic 900 111px "Arial Black", sans-serif';
      c.fillText(label, w / 2 - 5, h / 2 + 6, w - 64);
    }
    c.fillStyle = '#0a062022';
    for (let j = 0; j < h; j += 6) c.fillRect(8, j, w - 16, 2);
  });
}
const signs = [
  billboard('夜間走行', '#f93261', '#fff9bc', true),
  billboard('ゲーム', '#2247b9', '#62ffff', true),
  billboard('スピード', '#ffbb18', '#1f1533', true),
  billboard('サイバー', '#631593', '#ff85ef', true),
  billboard('APEX  //', '#ff4026', '#fff9de'),
  billboard('NITRO', '#161638', '#4bfaff'),
  billboard('BEAT 98.5', '#e93b90', '#fff2a8'),
  billboard('>>>', '#171029', '#ffd611'),
  billboard('FINISH', '#0e1024', '#ffdd17'),
].map((map) => new T.MeshBasicMaterial({ map }));
const roadMat = new T.MeshBasicMaterial({ map: asphalt() });
const architecture = new T.ShaderMaterial({
  vertexColors: true,
  side: T.DoubleSide,
  uniforms: { panorama: { value: null }, uvScale: { value: vec(1, 1, 0) } },
  vertexShader: `
    varying vec3 col;varying float fade;
    void main(){
      vec4 p=modelViewMatrix*vec4(position,1.);
      float haze=smoothstep(18.,200.,-p.z);fade=smoothstep(65.,168.,-p.z);
      float lum=0.8+max(.0,normal.y)*.33+abs(normal.z)*.18;
      col=mix(color*(color.r+color.g+color.b>1.5?1.:lum),vec3(.96,.51,.55),haze);
      gl_Position=projectionMatrix*p;
    }`,
  fragmentShader: `
    varying vec3 col;varying float fade;
    uniform vec3 uvScale;
    uniform sampler2D panorama;
    void main(){
      vec2 uv=gl_FragCoord.xy*uvScale.xy+vec2(uvScale.z,0.);
      vec3 distant=pow(texture2D(panorama,uv).rgb,vec3(.4545));
      gl_FragColor=vec4(mix(col,distant,fade),1.);
    }`,
});
const chunkLength = 96;
function buildChunk(track, index) {
  const start = chunkLength * index,
    rand = randomizer((index + 222) * 48271 + track.seed);
  const root = new T.Group(),
    g = new Batch(),
    pos = [],
    uv = [],
    indices = [];
  const pt = (x, y, d) => [track.x(d) + x, y, -d];
  function sign(id, x, y, d, w, h) {
    const p = new T.Mesh(new T.PlaneGeometry(w, h), signs[id]);
    p.position.set(...pt(x, y, d));
    root.add(p);
  }
  for (let j = 0; j <= chunkLength; j += 2) {
    const d = start + j,
      n = pos.length / 3;
    pos.push(...pt(-6.4, 0, d), ...pt(6.4, 0, d));
    uv.push(0, j / 24, 1, j / 24);
    if (j > 0) indices.push(n - 2, n - 1, n, n, n - 1, n + 1);
    if (!j) continue;
    for (const s of [-1, 1]) {
      const wall = (x, y, X, Y, col) =>
        g.quad(col, pt(x * s, y, d - 2), pt(x * s, y, d), pt(X * s, Y, d), pt(X * s, Y, d - 2));
      wall(6.39, -0.08, 6.57, 0.57, 0x39304b);
      wall(6.57, 0.57, 6.86, 0.6, 0xffc2a0);
      wall(6.58, 0.14, 6.49, 0.27, 0x16142b);
      wall(6.58, 0.71, 6.58, 0.89, 0x686387);
      wall(6.58, 0.89, 6.73, 0.89, 0xffc4a9);
      wall(6.56, 0.78, 6.56, 0.83, 0x17152b);
      g.box(ink, ...pt(s * 6.7, 0.715, d), 0.12, 0.33, 0.15);
      if (j % 4 === 0) g.box(0xffb329, ...pt(s * 6.48, 0.46, d), 0.14, 0.14, 0.32);
    }
  }
  const floor = new T.BufferGeometry();
  floor.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  floor.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  floor.setIndex(indices);
  root.add(new T.Mesh(floor, roadMat));
  // Open spans and underpasses interrupt the high-rise sections.
  const zone = index <= 0 ? 0 : (index + (track.seed % 5) + 3) % 10;
  const bridge = zone === 2 || zone === 3;
  const tunnel = zone === 6 || zone === 7;
  if (bridge) {
    const base = zone === 2 ? start : start - 96;
    for (const s of [-1, 1]) {
      const cable = (d) => pt(s * 7.2, 4 + 21 * ((d - base - 96) / 96) ** 2, d);
      for (let d = start; d < start + 96; d += 6) {
        g.pipe(0xef5936, cable(d), cable(d + 6), 0.16, 0.16, 6);
        g.pipe(0x45364e, cable(d), pt(s * 7.2, 0.41, d), 0.049, 0.049, 5);
      }
      const d = zone === 2 ? start : start + 95;
      g.box(0xd44133, ...pt(s * 7.46, 12, d), 1.38, 30, 2.22);
      g.box(0xffb36e, ...pt(s * 7.46, 26.92, d), 1.56, 0.58, 2.33);
      g.box(0xff4239, ...pt(s * 7.46, 27.54, d), 0.36, 0.82, 0.36);
      if (s > 0)
        for (const y of [11, 20]) {
          g.box(0xd73a3b, ...pt(0, y, d), 15, 1.01, 1.93);
          g.box(0x431f46, ...pt(0, y - 0.47, d), 15, 0.19, 2);
        }
    }
  }
  if (tunnel) {
    for (let d = start; d < start + 96; d += 3) {
      const strip = (x, y, X, Y, color) =>
        g.quad(color, pt(x, y, d), pt(X, Y, d), pt(X, Y, d + 3), pt(x, y, d + 3));
      strip(-8, 7, 8, 7, 0x211c3d);
      for (const s of [-1, 1]) {
        strip(8 * s, -1, 8 * s, 7, 0x302e58);
        strip(7.98 * s, 1.74, 7.98 * s, 1.92, 0xff4082);
        strip(7.98 * s, 2.1, 7.98 * s, 2.14, 0xffbd76);
        strip(7.98 * s, 4.4, 7.98 * s, 5.75, 0x17142c);
        for (let j = 0; j < 3; j++)
          strip(s * (1.72 + j * 0.57), 6.94, s * (1.94 + j * 0.57), 6.94, [0xff426b, 0xffbc5e, 0x21d8ff][j]);
        g.box(0x1a152e, ...pt(s * 7.79, 3.5, d), 0.35, 7, 0.33);
        g.box(0x72dfed, ...pt(s * 7.58, 5.08, d), 0.07, 1.31, 0.17);
      }
    }
  }
  for (const s of [-1, 1]) {
    if (bridge || tunnel) continue;
    // Facades and neon, generated in depth along the expressway.
    for (let j = 0; j < 8; j++) {
      const d = start + j * 12 + (s > 0 ? 4 : 1),
        x = track.x(d) + s * (12 + rand() * 9);
      const high = 6 + rand() ** 1.4 * (index === 0 && j >= 3 ? 13 : 30),
        wide = 7 + rand() * 12,
        front = -d + 5.75;
      const color = [0x292442, 0x484575, 0x343155, 0x27264c][Math.floor(rand() * 4)];
      const stripe = rand() < 0.46;
      g.box(color, x + (s * wide) / 2, high / 2 - 3, -d, wide, high + 6, 11.5);
      g.box(0x241d36, x + s * wide * 0.45, high + 0.6, -d, wide * 0.41, 1.2, 7);
      g.box(0x241d36, x + s * 1.7, high + 1.8, -d, 0.088, 5, 0.088);
      g.box(0xff5577, x + s * 1.7, high + 4.3, -d, 0.15, 0.15, 0.15);
      const pick = rand();
      for (let y = 0.5; y < high - 1; y += 2.35) {
        const lit = () =>
          rand() < 0.31 ? (pick > 0.6 ? 0xffb675 : pick > 0.3 ? 0x6dcef5 : 0xff7294) : 0x17162f;
        if (stripe) {
          g.quad(
            lit(),
            [x, y, front + 0.01],
            [x + s * wide, y, front + 0.01],
            [x + s * wide, y + 1.4, front + 0.01],
            [x, y + 1.4, front + 0.01],
          );
          g.quad(
            lit(),
            [x - s * 0.01, y, front],
            [x - s * 0.01, y, front - 11.5],
            [x - s * 0.01, y + 1.42, front - 11.5],
            [x - s * 0.01, y + 1.42, front],
          );
        } else {
          for (let k = 0.5; k < wide - 1.2; k += 1.97) {
            const X = x + s * k;
            g.quad(
              lit(),
              [X, y, front + 0.01],
              [X + s * 1.26, y, front + 0.01],
              [X + s * 1.26, y + 1.56, front + 0.01],
              [X, y + 1.56, front + 0.01],
            );
          }
          for (let z = front - 0.4; z > front - 10; z -= 1.85) {
            const X = x - s * 0.01;
            g.quad(lit(), [X, y, z], [X, y, z - 1.09], [X, y + 1.41, z - 1.09], [X, y + 1.41, z]);
          }
        }
      }
      g.box(pick < 0.5 ? 0xff4576 : 0x47d4ff, x, high - 0.4, -d, 0.16, 0.23, 11.6);
      if (j % 3 === 1) {
        const vertical = j === 1 || rand() < 0.6;
        if (vertical)
          sign(
            index === 0 && j === 1 ? (s < 0 ? 0 : 1) : Math.floor(rand() * 4),
            s * (10.95 + rand() * 1.6),
            6.35,
            d,
            2.08,
            8.32,
          );
        else sign(4 + Math.floor(rand() * 3), s * 15, high * 0.63, d - 6.2, 9, 2.53);
      }
    }
    for (let j = 0; j < 4; j++) {
      const d = start + j * 24 + 6.5,
        X = track.x(d);
      g.pipe(0x17172e, [X + s * 6.86, 0, -d], [X + s * 6.86, 5.8, -d], 0.084, 0.052);
      g.pipe(0x17172e, [X + s * 6.86, 5.72, -d], [X + s * 5.85, 6.45, -d], 0.054);
      g.box(0x19162f, X + s * 5.18, 6.44, -d, 1.46, 0.12, 0.32);
      g.box(0xfff4bd, X + s * 5.18, 6.36, -d, 1.39, 0.056, 0.28);
      g.box(0xff9767, X + s * 6.855, 1.72, -d, 0.19, 0.39, 0.16);
      if (j % 2 === 0) {
        const side = s * 7.74;
        g.box(0x1b1730, ...pt(side, 3.4, d + 8), 0.17, 8, 0.22);
        for (let wire = 0; wire < 3; wire++) {
          const cable = (f) => pt(side, 7.26 - wire * 0.27 - 2.6 * f * (1 - f), d + 8 + 48 * f);
          for (let l = 0; l < 8; l++) g.pipe(ink, cable(l / 8), cable((l + 1) / 8), 0.018, 0.018, 4);
        }
      }
    }
  }
  // Occasional overhead rail bridge and hazard panels.
  if (!bridge && !tunnel && index % 5 === 3) {
    const d = start + 42;
    g.box(0x1d182e, ...pt(0, 6.8, d), 44, 1.3, 8);
    for (let i = -3; i <= 3; i++) g.box(0xfebf65, ...pt(i * 2, 6.1, d), 0.25, 0.08, 7.8);
    for (let s of [-1, 1]) g.box(0x27213b, ...pt(8 * s, 3, d), 1.6, 6.6, 7);
    sign(5, 0, 6.87, d - 4.1, 7.5, 2.1);
  }
  for (let j = 0; j < 4; j++) {
    const d = start + j * 24 + 18,
      turn = track.bend(d);
    if (Math.abs(turn) < 0.004) continue;
    const s = -Math.sign(turn);
    g.box(ink, ...pt(s * 7.3, 1.66, d), 2.3, 1.19, 0.1);
    for (let a = -1; a <= 1; a++)
      for (let k of [-1, 1])
        g.box(
          0xffdb17,
          ...pt(s * (7.25 + a * 0.64), 1.66 + k * 0.21, d - 0.07),
          0.24,
          0.61,
          0.035,
          0,
          0,
          -s * k * 0.71,
        );
  }
  if (start <= track.length && track.length < start + chunkLength) {
    const d = track.length;
    for (let s of [-1, 1]) g.box(ink, ...pt(6.58 * s, 3, d), 0.41, 6, 0.5);
    g.box(ink, ...pt(0, 5.85, d), 13.4, 2.3, 0.6);
    sign(8, 0, 5.87, d - 0.31, 8.5, 2.35);
    for (let i = 0; i < 24; i++)
      for (let j = 0; j < 3; j++)
        g.box((i + j) % 2 ? 0xffffff : ink, ...pt((i - 11.5) * 0.5, 0.006, d + j * 0.5), 0.5, 0.01, 0.5);
  }
  g.finish(root, architecture, false);
  return root;
}
function scenery(scene) {
  const chunks = new Map();
  function drop(index) {
    const obj = chunks.get(index);
    obj.traverse((o) => o.geometry?.dispose());
    scene.remove(obj);
    chunks.delete(index);
  }
  return {
    reset(track) {
      for (const index of chunks.keys()) drop(index);
      scene.background?.dispose();
      scene.background = skyline(track.seed);
      scene.fog = new T.Fog(0xf78689, 45, 155);
    },
    update(track, distance, aspect, canvas) {
      const start = Math.floor((distance - 9) / chunkLength),
        end = Math.floor((distance + 178) / chunkLength);
      for (const i of chunks.keys()) if (i < start || i > end) drop(i);
      for (let i = start; i <= end; i++)
        if (!chunks.has(i)) {
          const obj = buildChunk(track, i);
          chunks.set(i, obj);
          scene.add(obj);
        }
      scene.background.repeat.set(Math.min(0.98, aspect / 4), 1);
      scene.background.offset.x = clamp(
        (1 - scene.background.repeat.x) * 0.5 + track.slope(distance) * 0.15,
        0,
        1 - scene.background.repeat.x,
      );
      architecture.uniforms.panorama.value = scene.background;
      architecture.uniforms.uvScale.value.set(
        scene.background.repeat.x / canvas.width,
        1 / canvas.height,
        scene.background.offset.x,
      );
    },
  };
}

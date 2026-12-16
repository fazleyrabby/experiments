import * as THREE from 'three';
import { GB, Perlin, rng, lerp, clamp, sstep } from './util.js';

const V = THREE.Vector3;
const patchNoise = new Perlin(4242);

const LEAF = {
  deep: [0.026, 0.07, 0.016],
  mid: [0.05, 0.125, 0.022],
  fresh: [0.105, 0.19, 0.03],
  olive: [0.09, 0.115, 0.026],
  palm: [0.075, 0.15, 0.03],
  palmDry: [0.26, 0.2, 0.07],
};

const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const mul3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

function tube(g, pts, rad, sides, col, flexFn, phase = 0) {
  const n = pts.length;
  const base = g.count;
  const T = new V();
  const Nn = new V(1, 0.1, 0.3).normalize();
  const B = new V();
  for (let i = 0; i < n; i++) {
    T.copy(pts[Math.min(i + 1, n - 1)]).sub(pts[Math.max(i - 1, 0)]).normalize();
    Nn.addScaledVector(T, -Nn.dot(T)).normalize();
    B.crossVectors(T, Nn);
    const t = i / (n - 1);
    const r = rad(t);
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const nx = Nn.x * ca + B.x * sa;
      const ny = Nn.y * ca + B.y * sa;
      const nz = Nn.z * ca + B.z * sa;
      const c = col(t, j / sides);
      g.v(pts[i].x + nx * r, pts[i].y + ny * r, pts[i].z + nz * r, nx, ny, nz, c[0], c[1], c[2], flexFn(pts[i], t), 0, phase);
    }
  }
  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < sides; j++) {
      const a = base + i * sides + j;
      const b = base + i * sides + ((j + 1) % sides);
      const c = base + (i + 1) * sides + ((j + 1) % sides);
      const d = base + (i + 1) * sides + j;
      g.quad(a, b, c, d);
    }
  }
}

const _s = new V();
const _tip = new V();
const _mid = new V();

/** Two-triangle leaf creased along its midrib. */
function kite(g, p, d, n, len, w, col, flex, flutter, phase, fold = 0.22, droop = 0.14) {
  _s.crossVectors(d, n).normalize();
  _tip.copy(p).addScaledVector(d, len).addScaledVector(n, -len * droop);
  _mid.copy(p).addScaledVector(d, len * 0.44);
  const lx = _mid.x + _s.x * w * 0.5 - n.x * w * fold;
  const ly = _mid.y + _s.y * w * 0.5 - n.y * w * fold;
  const lz = _mid.z + _s.z * w * 0.5 - n.z * w * fold;
  const rx = _mid.x - _s.x * w * 0.5 - n.x * w * fold;
  const ry = _mid.y - _s.y * w * 0.5 - n.y * w * fold;
  const rz = _mid.z - _s.z * w * 0.5 - n.z * w * fold;
  if (w < .10) {
    const vert=(x,y,z,k)=>g.v(x,y,z,n.x,n.y,n.z,col[0]*k,col[1]*k,col[2]*k,flex,flutter,phase);
    const a=vert(p.x,p.y,p.z,.76), b=vert(lx,ly,lz,.88), c=vert(_tip.x,_tip.y,_tip.z,1.12), e=vert(rx,ry,rz,1.02);
    g.tri(a,b,c);g.tri(a,c,e);return;
  }
  const point = (x,y,z,shade,skew) => g.v(x,y,z,n.x+_s.x*skew,n.y+_s.y*skew,n.z+_s.z*skew,col[0]*shade,col[1]*shade,col[2]*shade,flex,flutter,phase);
  const base = point(p.x,p.y,p.z,.73,0);
  const tip = point(_tip.x,_tip.y,_tip.z,1.08,0);
  const left = point(lx,ly,lz,.84,.32);
  const right = point(rx,ry,rz,1.02,-.32);
  const vein = point(_mid.x,_mid.y,_mid.z,1.13,0);
  const toe = (x,y,z,k) => point(x*.53+_tip.x*.47,y*.53+_tip.y*.47,z*.53+_tip.z*.47,k,0);
  const lt = toe(lx-_s.x*w*.10,ly-_s.y*w*.10,lz-_s.z*w*.10,.87);
  const rt = toe(rx+_s.x*w*.10,ry+_s.y*w*.10,rz+_s.z*w*.10,1.04);
  g.tri(base,left,vein);g.tri(base,vein,right);g.tri(left,lt,vein);g.tri(vein,lt,tip);g.tri(vein,tip,rt);g.tri(vein,rt,right);
}

function randDir(R, out = new V()) {
  const z = R() * 2 - 1;
  const a = R() * Math.PI * 2;
  const s = Math.sqrt(1 - z * z);
  return out.set(Math.cos(a) * s, z, Math.sin(a) * s);
}

// Paint a whole spray rather than scaling single leaf polygons up with a tree.
function sprayMap() {
  const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
  const g=canvas.getContext('2d'),r=rng(92);
  const line=(x,y,u,v,w)=>{
    g.lineWidth=w;g.strokeStyle='#898775';g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke();
  };
  function blade(x,y,length,width,angle){
    g.save();g.translate(x,y);g.rotate(angle);
    const shade=g.createLinearGradient(-width,0,width,0);
    shade.addColorStop(0,'#768065');shade.addColorStop(.52,'#e5ead1');shade.addColorStop(.53,'#93997a');shade.addColorStop(1,'#bfc8a4');
    g.fillStyle=shade;g.beginPath();g.moveTo(0,0);
    g.bezierCurveTo(-width*.9,-length*.14,-width,-length*.62,0,-length);
    g.bezierCurveTo(width*.41,-length*.62,width,-length*.27,0,0);g.fill();
    g.strokeStyle='#f2e5a898';g.lineWidth=1;g.beginPath();g.moveTo(0,0);g.lineTo(0,-length*.95);g.stroke();
    g.restore();
  }
  line(247,510,270,95,6);
  for(let i=0;i<8;i++){
    const s=i%2?1:-1,x=250+i*2,y=468-45*i;
    const dx=(90+sinArc(i)*75)*s,dy=-66-r()*25;
    line(x,y,x+dx,y+dy,3);
    for(let j=0;j<5;j++){
      const k=.15+j*.206;
      blade(x+k*dx,y+k*dy,56+r()*42,19+r()*10,s*(j===4?.75:j%2?1.85:.05)+r()*.22);
    }
  }
  blade(268,106,91,25,.14);
  const tex=new THREE.CanvasTexture(canvas);tex.anisotropy=4;return tex;
}
function sinArc(i){return Math.sin((i+.7)*Math.PI/9);}

function makeBroadleaf(seed, { h = 4.7, palette = [LEAF.deep, LEAF.mid, LEAF.fresh], clumpR = 0.82, leaves = 96 } = {}) {
  const R = rng(seed);
  const bark = new GB();
  const leaf = new GB();
  const barkTone = [0.115 + R() * 0.03, 0.085 + R() * 0.02, 0.06];
  const barkCol = (t, a) => {
    const k = 0.72 + 0.3 * Math.sin(a * 37 + t * 12) * Math.sin(a * 13);
    return mul3(barkTone, k * lerp(0.74, 1.08, t));
  };
  const fx = (p) => Math.pow(clamp(p.y / h), 1.5) * 0.92;
  const clumps = [];
  const branch = (o, dir, len, rad, lvl) => {
    const steps = lvl === 0 ? 8 : 5;
    const pts = [o.clone()];
    const d = dir.clone();
    const p = o.clone();
    for (let s = 0; s < steps; s++) {
      d.x += (R() - 0.5) * 0.3;
      d.y += (R() - 0.5) * 0.16 + 0.03;
      d.z += (R() - 0.5) * 0.3;
      d.normalize();
      p.addScaledVector(d, len / steps);
      pts.push(p.clone());
    }
    const flare = lvl === 0;
    tube(bark, pts, (t) => rad * lerp(1, 0.42, t) * (flare ? 1 + 0.72 * Math.pow(1 - t, 7) : 1), lvl === 0 ? 10 : lvl === 1 ? 6 : 4, barkCol, fx);
    if (lvl >= 2) {
      clumps.push({ c: p.clone(), r: clumpR * (0.82 + R() * 0.42) });
      const extra = new V(d.x + (R() - 0.5), 0.1 + R() * 0.4, d.z + (R() - 0.5)).normalize();
      clumps.push({ c: p.clone().addScaledVector(extra, clumpR * 0.82), r: clumpR * (0.62 + R() * 0.32) });
      return;
    }
    const kids = lvl === 0 ? 5 + Math.floor(R() * 2) : 3;
    const az0 = R() * Math.PI * 2;
    for (let k = 0; k < kids; k++) {
      const at = pts[Math.floor(lerp(steps * (lvl === 0 ? 0.56 : 0.45), steps, (k + R() * 0.6) / kids))];
      const az = az0 + (k / kids) * Math.PI * 2 + (R() - 0.5) * 0.8;
      const up = lvl === 0 ? 0.42 + R() * 0.52 : 0.1 + R() * 0.6;
      const nd = new V(Math.cos(az), up, Math.sin(az)).normalize();
      branch(at, nd.lerp(d, 0.18).normalize(), len * (lvl === 0 ? 0.56 : 0.56) * (0.8 + R() * 0.4), rad * (lvl === 0 ? 0.48 : 0.5), lvl + 1);
    }
  };
  const start = new V(0, -0.24, 0);
  branch(start, new V((R() - 0.5) * 0.14, 1, (R() - 0.5) * 0.14).normalize(), h * (0.52 + R() * 0.1), 0.135 + R() * 0.035, 0);

  const texCoords=[];
  for (const cl of clumps) {
    const count=Math.ceil(leaves*.42*cl.r/clumpR);
    for(let j=0;j<count;j++){
      const dir=randDir(R);dir.y*=.55;dir.normalize();
      const across=new V(-dir.z,.22-R()*.44,dir.x).normalize();
      const lift=dir.clone().cross(across).normalize();
      const origin=cl.c.clone().addScaledVector(randDir(R),cl.r*.26);
      const len=cl.r*(.59+.62*R()),start=leaf.count;
      const tint=mix3(palette[0],palette[2],R()*.72);
      for(let k=0;k<3;k++)for(const sign of [-1,1]){
        const t=k*.5;
        const pos=origin.clone().addScaledVector(dir,t*len).addScaledVector(across,sign*len*.41);
        pos.y-=t*t*.22;
        const colour=mul3(tint,(.69+.43*t)*(.84+dir.y*.22));
        leaf.v(pos.x,pos.y,pos.z,lift.x,lift.y,lift.z,...colour,0,0,0);
        texCoords.push((1+sign)*.5,t);
      }
      leaf.quad(start,start+2,start+3,start+1);
      leaf.quad(start+2,start+4,start+5,start+3);
    }
  }
  const canopy=leaf.build();
  canopy.setAttribute('uv',new THREE.Float32BufferAttribute(texCoords,2));
  return {bark:bark.build(),canopy};
}

function makePalm(seed, h = 4.5) {
  const R = rng(seed);
  const bark = new GB();
  const leaf = new GB();
  const pts = [];
  const bend = 0.34 + R() * 0.42;
  const segs = 22;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    pts.push(new V(bend * t * t * h * 0.42, -0.2 + t * h, Math.sin(t * 2.6 + seed) * 0.04));
  }
  const fx = (p) => Math.pow(clamp(p.y / h), 1.7) * 0.72;
  tube(bark, pts, (t) => lerp(0.115, 0.066, Math.pow(t, 0.7)) * (1 + 0.72 * Math.pow(1 - t, 9)) * (1 + 0.035 * Math.sin(t * 150)), 9, (t) => {
    const ring = 0.72 + 0.28 * Math.sin(t * 150);
    return mul3(mix3([0.17, 0.135, 0.095], [0.1, 0.075, 0.05], t), ring);
  }, fx);
  const top = pts[segs].clone();
  const fronds = 19 + Math.floor(R() * 5);
  const P = new V();
  const prev = new V();
  const T = new V();
  const S = new V();
  const Up = new V();
  const leafDir = new V();
  for (let f = 0; f < fronds; f++) {
    const az = f * 2.39996 + R() * 0.34;
    const age = f / (fronds - 1);
    const elev = lerp(1.25, -0.42, age) + (R() - 0.5) * 0.18;
    const L = lerp(1.55, 2.25, Math.sin(age * Math.PI) ** 0.5) * (0.88 + R() * 0.24);
    const out = new V(Math.cos(az), 0, Math.sin(az));
    const phase = R() * 6.28;
    const dry = age > 0.88 && R() < 0.58;
    const tone = dry ? LEAF.palmDry : mix3(LEAF.palm, LEAF.fresh, R() * 0.45);
    const rachis = [];
    const steps = 10;
    for (let i = 0; i <= steps; i++) {
      const s = i / steps;
      rachis.push(new V().copy(top).addScaledVector(out, L * s * Math.cos(elev * 0.48)).add(new V(0, L * (Math.sin(elev) * 0.72 * s - 0.56 * s * s), 0)));
    }
    tube(bark, rachis, (t) => lerp(0.018, 0.0035, t), 3, () => (dry ? [0.3, 0.23, 0.11] : [0.2, 0.2, 0.075]), (_, t) => lerp(0.55, 1, t), phase);
    const pairs = 33;
    for (let i = 2; i < pairs; i++) {
      const s = i / pairs;
      const si = s * steps;
      const i0 = Math.min(Math.floor(si), steps - 1);
      P.lerpVectors(rachis[i0], rachis[i0 + 1], si - i0);
      prev.copy(rachis[i0]);
      T.copy(rachis[i0 + 1]).sub(prev).normalize();
      S.crossVectors(T, new V(0, 1, 0)).normalize();
      Up.crossVectors(S, T).normalize();
      const len = (0.1 + 0.64 * Math.pow(Math.sin(Math.min(1, s * 1.08) * Math.PI), 0.62)) * (0.86 + R() * 0.28);
      for (const side of [-1, 1]) {
        leafDir.copy(S).multiplyScalar(side).addScaledVector(T, 0.62).addScaledVector(Up, -0.34 - s * 0.32 + (R() - 0.5) * 0.18).normalize();
        const n = new V().crossVectors(leafDir, S).normalize();
        if (n.y < 0) n.negate();
        const col = mul3(tone, (0.68 + R() * 0.44) * lerp(0.82, 1.16, s));
        kite(leaf, P, leafDir, n, len, 0.056 + R() * 0.016, col, lerp(0.55, 1, s), 0.75 + s * 0.8, phase + s * 2.6 + R() * 0.2, 0.28, 0.32);
      }
    }
  }
  return { bark: bark.build(), leaf: leaf.build() };
}

function bananaLeaf(g, o, az, elev, L, W, tone, phase, R) {
  const rows = 13;
  const cols = 3;
  const out = new V(Math.cos(az), 0, Math.sin(az));
  const side = new V(-out.z, 0, out.x);
  const base = g.count;
  g.bladeUV ??= [];
  const tears = Array.from({ length: rows + 1 }, () => (R() < 0.24 ? 0.55 + R() * 0.35 : 1));
  const P = new V();
  const A = new V();
  const Bv = new V();
  const pos = (s, v, target) => {
    const profile = Math.pow(Math.sin(Math.min(1, s * 1.02 + 0.03) * Math.PI), 0.55);
    const span = v * W * profile;
    const rib = L * s;
    target.copy(o).addScaledVector(out, rib * Math.cos(elev * 0.65));
    target.y += L * (Math.sin(elev) * 0.82 * s - 0.56 * s * s);
    target.addScaledVector(side, span);
    target.y += Math.abs(v) * W * 0.32 * profile - Math.abs(v) * Math.abs(v) * W * 0.26 * profile;
    target.y += Math.sin(s * 34 + v * 2 + phase) * 0.012 * Math.abs(v);
    return target;
  };
  for (let r = 0; r <= rows; r++) {
    const s = r / rows;
    for (let c = -cols; c <= cols; c++) {
      const v = (c / cols) * (Math.abs(c) === cols ? tears[r] : 1);
      g.bladeUV.push(v,s);
      pos(s, v, P);
      pos(Math.min(1, s + 0.02), v, A).sub(pos(Math.max(0, s - 0.02), v, Bv));
      const Sx = pos(s, v + 0.05, new V()).sub(pos(s, v - 0.05, new V()));
      const n = new V().crossVectors(Sx, A).normalize();
      if (n.y < 0) n.negate();
      const rib = 1 - sstep(0, 0.16, Math.abs(v));
      const vein = 0.9 + 0.13 * Math.sin(s * 76);
      const col = mix3(mul3(tone, vein * (0.84 + 0.2 * s)), [0.28, 0.33, 0.1], rib * 0.75);
      g.v(P.x, P.y, P.z, n.x, n.y, n.z, col[0], col[1], col[2], lerp(0.45, 1, s), s * 0.9 + Math.abs(v) * 0.4, phase);
    }
  }
  const per = cols * 2 + 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < per - 1; c++) {
      const a = base + r * per + c;
      const b = a + 1;
      const d = a + per;
      const e = d + 1;
      g.quad(a, b, e, d);
    }
  }
}

function makeBanana(seed) {
  const R = rng(seed);
  const bark = new GB();
  const leaf = new GB();
  const H = 1.05 + R() * 0.45;
  const pts = [];
  for (let i = 0; i <= 6; i++) pts.push(new V(Math.sin(i * 0.7 + seed) * 0.02, -0.1 + (i / 6) * H, 0));
  tube(bark, pts, (t) => lerp(0.1, 0.055, t), 8, (t) => mix3([0.13, 0.16, 0.05], [0.09, 0.15, 0.035], t), (p) => clamp(p.y / H) * 0.5);
  const top = pts[6];
  const n = 8 + Math.floor(R() * 3);
  for (let i = 0; i < n; i++) {
    const az = i * 2.39996 + R() * 0.4;
    const age = i / (n - 1);
    const tone = mix3(mix3([0.07, 0.17, 0.026], [0.13, 0.24, 0.04], R()), [0.2, 0.2, 0.05], age > 0.86 ? 0.46 : 0);
    bananaLeaf(leaf, top, az, lerp(1.2, 0.08, age), 1.34 + R() * 0.48, 0.25 + R() * 0.07, tone, R() * 6.28, R);
  }
  const blade=leaf.build();
  blade.setAttribute("bladeUV",new THREE.Float32BufferAttribute(leaf.bladeUV,2));
  return {bark:bark.build(),blade};
}

function makeFern(seed) {
  const R = rng(seed);
  const g = new GB();
  const fronds = 8;
  const P = new V();
  const T = new V();
  const S = new V();
  const Up = new V();
  const d = new V();
  for (let f = 0; f < fronds; f++) {
    const az = (f / fronds) * Math.PI * 2 + R() * 0.5;
    const out = new V(Math.cos(az), 0, Math.sin(az));
    const L = 0.46 + R() * 0.3;
    const lift = 0.62 + R() * 0.58;
    const phase = R() * 6.28;
    const tone = mix3(LEAF.mid, LEAF.fresh, R() * 0.9);
    const pairs = 18;
    const at = (s, target) => target.copy(out).multiplyScalar(L * s).setY(L * (lift * s - 0.92 * s * s));
    for (let i = 1; i < pairs; i++) {
      const s = i / pairs;
      at(s, P);
      at(Math.min(1, s + 0.04), T).sub(at(Math.max(0, s - 0.04), Up)).normalize();
      S.crossVectors(T, new V(0, 1, 0)).normalize();
      Up.crossVectors(S, T).normalize();
      const len = 0.17 * Math.pow(Math.sin(Math.min(1, s * 1.02) * Math.PI), 0.8) + 0.018;
      for (const sign of [-1, 1]) {
        d.copy(S).multiplyScalar(sign).addScaledVector(T, 0.42).addScaledVector(Up, -0.18).normalize();
        const n = new V().crossVectors(d, S).normalize();
        if (n.y < 0) n.negate();
        const c = mul3(tone, (0.66 + R() * 0.42) * lerp(0.62, 1.14, s));
        kite(g, P, d, n, len, len * 0.19, c, s, 0.8, phase + s * 2, 0.16, 0.18);
      }
    }
  }
  return g.build();
}

function makeBush(seed, palette) {
  const R = rng(seed);
  const g = new GB();
  const lobes = 5;
  const centers = [];
  for (let i = 0; i < lobes; i++) {
    const a = R() * 6.28;
    const r = R() * 0.26;
    centers.push({ c: new V(Math.cos(a) * r, 0.2 + R() * 0.22, Math.sin(a) * r), r: 0.27 + R() * 0.17 });
  }
  const u = new V();
  const pos = new V();
  const n = new V();
  const d = new V();
  const rnd = new V();
  for (let i = 0; i < 340; i++) {
    const cl = centers[Math.floor(R() * lobes)];
    randDir(R, u);
    const shell = Math.pow(R(), 0.38);
    pos.copy(cl.c).addScaledVector(u, cl.r * shell);
    n.copy(u).setY(u.y + 0.45).normalize();
    randDir(R, rnd);
    n.addScaledVector(rnd, 0.36).normalize();
    d.crossVectors(n, randDir(R, rnd)).normalize();
    d.y -= 0.26;
    d.normalize();
    const ao = lerp(0.28, 1, clamp(pos.y / 0.72)) * lerp(0.55, 1, shell);
    const col = mul3(mix3(palette[Math.floor(R() * 2)], palette[2], R() * 0.55), ao * (0.8 + R() * 0.38));
    const len = 0.07 + R() * 0.055;
    kite(g, pos, d, n, len, len * 0.5, col, clamp(pos.y / 0.72), 1, R() * 6.28);
  }
  return g.build();
}

function makeGrass(seed) {
  const R = rng(seed);
  const g = new GB();
  for (let b = 0; b < 12; b++) {
    const a = R() * 6.28;
    const r = R() * 0.13;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const h = 0.16 + R() * 0.22;
    const lean = 0.12 + R() * 0.28;
    const dirA = R() * 6.28;
    const dx = Math.cos(dirA);
    const dz = Math.sin(dirA);
    const w = 0.012 + R() * 0.009;
    const tone = mix3([0.07, 0.13, 0.024], [0.2, 0.25, 0.055], R());
    const sx = -dz * w;
    const sz = dx * w;
    const phase = R() * 6.28;
    const base = g.count;
    for (let i = 0; i <= 3; i++) {
      const t = i / 3;
      const px = x + dx * lean * h * t * t * 2;
      const py = t * h * (1 - 0.18 * t);
      const pz = z + dz * lean * h * t * t * 2;
      const k = (1 - t * t) * 1;
      const c = mul3(tone, lerp(0.42, 1.18, t));
      g.v(px - sx * k, py, pz - sz * k, dx * 0.3, 0.9, dz * 0.3, c[0], c[1], c[2], t, t, phase);
      g.v(px + sx * k, py, pz + sz * k, dx * 0.3, 0.9, dz * 0.3, c[0], c[1], c[2], t, t, phase);
    }
    for (let i = 0; i < 3; i++) g.quad(base + i * 2, base + i * 2 + 2, base + i * 2 + 3, base + i * 2 + 1);
  }
  return g.build();
}

export function plantJungle(scene, height, trunkCollider, clock, maps) {
  const random = rng(1481);
  const bark = new THREE.MeshStandardMaterial({vertexColors:true, roughness:.85, side:THREE.DoubleSide});
  bark.onBeforeCompile = shader => {
    shader.uniforms.barkNoise={value:maps.rock.map};
    shader.vertexShader='varying vec3 barkPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n barkPoint=position;');
    shader.fragmentShader='varying vec3 barkPoint; uniform sampler2D barkNoise;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 q=vec2(barkPoint.x+barkPoint.z*.84,barkPoint.y);
      float rough=texture2D(barkNoise,q*2.9).r;
      float grain=texture2D(barkNoise,(q+rough*.035)*vec2(6.,.53)).r;
      float moss=smoothstep(.24,.32,rough*.6+texture2D(barkNoise,q*.68).r);
      float furrow=clamp(1.4*grain+2.6*rough,.21,1.65);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.053,.081,.025),moss*.50)*furrow;
      diffuseColor.rgb+=vec3(.25,.27,.18)*smoothstep(.38,.52,rough);`)
      .replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
        vec3 bx=dFdx(vViewPosition),by=dFdy(vViewPosition);
        normal=normalize(normal-.006*(dFdx(furrow)*bx/max(1e-7,dot(bx,bx))+dFdy(furrow)*by/max(1e-7,dot(by,by))));`);
  };
  const leaf = new THREE.MeshStandardMaterial({vertexColors:true, roughness:.49, side:THREE.DoubleSide, metalness:.04});
  leaf.onBeforeCompile = shader => {
    shader.uniforms.windTime=clock;
    shader.vertexShader='uniform float windTime;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      float phase=instanceMatrix[3].x*.71+instanceMatrix[3].z*.4;
      transformed.x+=sin(windTime*.8+phase+position.y*.6)*.019*max(position.y,0.);
    `);
  };
  const canopy=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,map:sprayMap(),alphaTest:.31,emissive:0x1f291a});
  canopy.onBeforeCompile=leaf.onBeforeCompile;
  const blade=leaf.clone();
  blade.onBeforeCompile=shader=>{
    leaf.onBeforeCompile(shader);
    shader.vertexShader="attribute vec2 bladeUV; varying vec2 bladeST;\n"+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nbladeST=bladeUV;');
    shader.fragmentShader='varying vec2 bladeST;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float vein=sin(270.*bladeST.y-15.*abs(bladeST.x));
      diffuseColor.rgb*=.79+.077*vein+.55*exp(-abs(bladeST.x)*95.);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.114,.064,.018),smoothstep(.84,1.,abs(bladeST.x)+vein*.04)*.66);`);
  };
  const layers={bark,leaf,canopy,blade};
  const clearings=[[0,24,3],[-5,8,3],[-5,-9,4],[7,-7,4],[3,-34,4],[13,1,2],[6.3,12,3.4],[3.25,16,1.2]];
  const trail=z=>2.8*Math.sin((24-z)*.105)*-1;
  function populate(seedling, count, scaleMin, scaleMax, woody) {
    const parts=seedling.isBufferGeometry?{leaf:seedling}:seedling;
    const meshes=Object.entries(parts).map(([kind,geo])=>{
      const mesh=new THREE.InstancedMesh(geo,layers[kind],count);
      mesh.castShadow=woody; mesh.receiveShadow=true; scene.add(mesh); return mesh;
    });
    const stamp=new THREE.Object3D();
    for(let i=0;i<count;) {
      const radius=woody?1:(i%3===0?1:.55);
      const x=(random()-.5)*118*radius,z=(random()-.5)*124*radius;
      if(Math.abs(x-trail(z))<(woody?2.5:1.6) || clearings.some(([cx,cz,r])=>Math.hypot(cx-x,cz-z)<r)) continue;
      const scale=lerp(scaleMin,scaleMax,random());
      stamp.position.set(x,height(x,z)-.025,z); stamp.rotation.set(0,random()*6.28,0); stamp.scale.setScalar(scale); stamp.updateMatrix();
      for(const mesh of meshes) mesh.setMatrixAt(i,stamp.matrix);
      if(woody && Math.hypot(x,z)<49) trunkCollider(x,z,scale*.14,stamp.position.y-.2,stamp.position.y+scale*3.5);
      i++;
    }
  }
  for(let i=0;i<3;i++){
    populate(makeBroadleaf(401+i,{h:5.3,leaves:33,clumpR:.99}),42,1.55,3.25,true);
    populate(makePalm(815+i,5.8),16,1.15,2.2,true);
    populate(makeBanana(68+i),96,.64,1.55,false);
    populate(makeFern(94+i),330,.7,2.25,false);
  }
  // Old floodplain trees frame the narrow insertion trail and dwarf the station.
  const elders=[[-3.9,19,1.1],[5.2,22,1.13],[-7.8,10,.93],[7.1,3,.97],[-9,-4,1],[8,-20,1.2],[-13,-21,.9]];
  const crown=makeBroadleaf(219,{h:5.7,leaves:40,clumpR:1.05});
  const roots=new GB(), vines=new GB(), ivy=new GB();
  for(const [x,z,s] of elders){
    const y=height(x,z), yaw=random()*Math.PI*2, scale=2.9*s;
    for(const [name,geometry] of Object.entries(crown)){
      const material=layers[name];
      const mesh=new THREE.InstancedMesh(geometry,material,1), pose=new THREE.Object3D();
      pose.position.set(x,y,z);pose.rotation.y=yaw;pose.scale.setScalar(scale);pose.updateMatrix();mesh.setMatrixAt(0,pose.matrix);
      mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh);
    }
    // Sample the flared trunk rings so the climbers sit on the actual curved bark.
    const trunk=crown.bark.attributes.position;
    function trunkPoint(ring,arc){
      const row=Math.floor(ring),col=Math.floor(arc)%10;
      const at=(r,c)=>new V().fromBufferAttribute(trunk,r*10+c%10);
      const along=r=>at(r,col).lerp(at(r,col+1),arc%1);
      return along(row).lerp(along(row+1),ring%1)
        .multiplyScalar(scale).applyAxisAngle(new V(0,1,0),yaw).add(new V(x,y,z));
    }
    for(let j=0;j<7;j++){
      const strand=[];
      for(let k=0;k<32;k++){
        const arc=2+j*1.46+k*.046+.26*Math.sin(k*.34+j);
        const anchor=trunkPoint(.55+k*.175,arc);
        const outward=anchor.clone().sub(trunkPoint(.55+k*.175,arc+5)).normalize();
        anchor.addScaledVector(outward,.018);strand.push(anchor);
        if(k>2&&k%3!==0){
          const dir=outward.clone().applyAxisAngle(new V(0,1,0),(k%2?1:-1)*.91);
          dir.y=-.47;
          const length=.22+.09*Math.sin(k*5+j);
          const tangent=dir.normalize(),across=tangent.clone().cross(outward).normalize();
          const tone=mix3(LEAF.deep,LEAF.fresh,.35+.34*Math.sin(k*4));
          const base=ivy.count;
          for(let r=0;r<=11;r++){
            const t=r/11, width=length*.32*Math.sin(Math.PI*t)**.72*(1.2-.51*t);
            for(const edge of [-1,-.08,0,.08,1]){
              const rib=edge===0?1.7:1;
              const p=anchor.clone().addScaledVector(tangent,t*length).addScaledVector(across,width*edge);
              p.addScaledVector(outward,width*(.38-.25*Math.abs(edge)));
              p.y-=t*t*.08;
              const n=outward.clone().addScaledVector(across,edge*.6).normalize();
              ivy.v(p.x,p.y,p.z,n.x,n.y,n.z,...mul3(tone,rib*(.82+.2*t)),0,0,0);
            }
            if(r>0)for(let c=0;c<4;c++){
              const a=base+(r-1)*5+c;ivy.quad(a,a+1,a+6,a+5);
            }
          }
        }
      }
      tube(vines,strand,t=>.014+.008*(1-t),5,()=>[.13,.084,.043],()=>0);
    }
    trunkCollider(x,z,.52*s,y-.25,y+6*s);
    for(let j=0;j<7;j++){
      const a=j*.898+random()*.36, dx=Math.cos(a), dz=Math.sin(a),L=(1.3+random()*1.15)*s;
      // A board root is tall at the trunk and thins into the mud.
      const left=[],right=[],ridge=[];
      for(let k=0;k<=8;k++){
        const t=k/8,px=x+dx*L*t,pz=z+dz*L*t,w=(.05+.18*(1-t))*s, h=(.045+1.55*(1-t)**2.7)*s;
        const base=height(px,pz)-.035;
        left.push(roots.v(px-dz*w,base,pz+dx*w,-dz,.3,dx,.067,.074,.046,0,0,0));
        right.push(roots.v(px+dz*w,base,pz-dx*w,dz,.3,-dx,.081,.073,.049,0,0,0));
        ridge.push(roots.v(px,base+h,pz,0,1,0,.134,.13,.071,0,0,0));
        if(k){roots.quad(left[k-1],left[k],ridge[k],ridge[k-1]);roots.quad(ridge[k-1],ridge[k],right[k],right[k-1]);}
      }
    }
    for(let j=0;j<6;j++){
      const dx=(random()-.5)*4.7,dz=(random()-.5)*4.7,len=2+random()*4.5;
      const pts=Array.from({length:12},(_,k)=>new V(x+dx+.17*Math.sin(k*.6+j),y+8-k*len/11,z+dz+.14*Math.sin(k*.42)));
      tube(vines,pts,t=>.014+.015*(1-t),5,()=>[.064,.078,.033],()=>0);
    }
  }
  for(const geo of [roots.build(),vines.build()]){
    const obj=new THREE.Mesh(geo,bark);obj.castShadow=obj.receiveShadow=true;scene.add(obj);
  }
  const climbers=new THREE.Mesh(ivy.build(),new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.53}));
  climbers.castShadow=climbers.receiveShadow=true;scene.add(climbers);
  // Fill the low understory with a second, smaller generation of the broadleaf trees.
  for(let j=0;j<2;j++)populate(makeBroadleaf(60+j,{h:3.2,leaves:13}),130,.24,.62,false);
  // Thin shafts have a soft cross-section and taper to nothing before the ground.
  const mist=document.createElement('canvas'); mist.width=96;mist.height=256;
  const ctx=mist.getContext('2d'), pixels=ctx.createImageData(96,256);
  for(let y=0;y<256;y++) for(let x=0;x<96;x++){
    const k=(y*96+x)*4, falloff=Math.sin(Math.PI*x/95)**2*Math.sin(Math.PI*y/255)**1.4;
    pixels.data.set([235,227,163,Math.round(falloff*20)],k);
  }
  ctx.putImageData(pixels,0,0);
  const rayMat=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(mist),transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending});
  for(let i=0;i<48;i++){
    const shaft=new THREE.Mesh(new THREE.PlaneGeometry(.8+random()*2.7,18),rayMat);
    shaft.position.set((random()-.5)*70,8+random()*3,(random()-.5)*72);
    shaft.rotation.set(.31,random()*.6,-.40);scene.add(shaft);
  }
  // Leaf litter follows the terrain, including the long open insertion trail.
  const litter=new THREE.InstancedMesh(fallenLeaf(),new THREE.MeshStandardMaterial({roughness:.79,side:THREE.DoubleSide,vertexColors:true}),20000);
  const stamp=new THREE.Object3D(),tone=new THREE.Color();
  for(let i=0;i<litter.count;i++){
    const x=(random()-.5)*67,z=(random()-.5)*85;
    stamp.position.set(x,height(x,z)+.007,z);stamp.rotation.set(random()*.14,random()*6.28,random()*.15);stamp.scale.set(.018+random()*.026,.04,.032+random()*.095);stamp.updateMatrix();
    litter.setMatrixAt(i,stamp.matrix);litter.setColorAt(i,tone.setHSL(.054+random()*.081,.38,.15+random()*.19,THREE.SRGBColorSpace));
  }
  litter.receiveShadow=true;scene.add(litter);
}

function fallenLeaf(){
  const g=new GB();
  kite(g,new V(0,0,-1),new V(0,0,1),new V(0,1,0),2,1.9,[1,.92,.72],0,0,0,-.09,-.05);
  return g.build();
}

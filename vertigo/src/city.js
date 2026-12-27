import * as T from 'three'
import {
  V,
  world,
  mesh,
  group,
  geometry,
  rand,
  range,
  pick,
  floor,
  PI,
  tau,
  cos,
  sin,
  common,
  uniforms,
} from './core.js'

// A block in the atlas is one complete building front. Paint shadows into
// recesses here so the windows survive mip filtering hundreds of metres away.
function fronts() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 2048
  const c = canvas.getContext('2d')
  function rect(x, y, w, h, fill) {
    c.fillStyle = fill
    c.fillRect(x, y, w, h)
  }
  function arch(x, y, w, h, fill) {
    c.fillStyle = fill
    c.beginPath()
    c.arc(x + w / 2, y + w / 2, w / 2, PI, tau)
    c.lineTo(x + w, y + h)
    c.lineTo(x, y + h)
    c.closePath()
    c.fill()
  }
  for (let k = 0; k < 16; k++) {
    c.save()
    c.translate((k % 4) * 512, floor(k / 4) * 512)
    c.beginPath()
    c.rect(0, 0, 512, 512)
    c.clip()
    rect(0, 0, 512, 512, '#e2d9c5')
    for (let i = 0; i < 48; i++) {
      rect(0, i * 11, 512, 1, '#594b453e')
      for (let j = 0; j < 18; j++) rect(j * 32 + (i % 2) * 16, i * 11, 1, 11, '#48372a22')
    }
    const count = 4 + (k % 3),
      w = 512 / count
    for (let row = 0; row < 5; row++) {
      let base = row * 100 + 8
      rect(0, base, 512, 7, '#7b6b58')
      rect(0, base, 512, 3, '#fff7da')
      if (row === 0 || row === 4) rect(0, base + 5, 512, 9, '#231e2055')
      for (let j = 0; j < count; j++) {
        let x = (j + 0.5) * w - 23,
          y = base + 20
        const shape = row === 4 || k % 4 === 0 ? arch : rect
        shape(x - 7, y - 5, 60, 80, '#958573')
        shape(x - 5, y - 5, 56, 74, '#fff7e4')
        shape(x, y, 46, 65, '#201d20')
        shape(
          x + 3,
          y + 6,
          40,
          58,
          pick(['#3d4245', '#55565b', '#242b32', '#25303c', '#65707a', '#1b232c', '#131b20', '#252934']),
        )
        if (rand() < 0.048) rect(x + 6, y + 26, 17, 34, '#ffdc88')
        rect(x + 22, y + 5, 2, 60, '#ad9f8b')
        rect(x, y + 22, 46, 3, '#c4b196')
        if (k % 3 === 1 && row !== 4)
          for (let i of [-1, 1]) {
            let X = x + (i < 0 ? -21 : 49)
            rect(X, y, 18, 65, '#414c46')
            for (let a = 0; a < 17; a++) rect(X, y + 4 * a, 18, 1, '#111518')
          }
        rect(x - 8, y + 65, 63, 9, '#66574c')
        rect(x - 8, y + 65, 63, 4, '#fcf4d3')
        if (row === 1 || row === 3 || k % 4 === 2) {
          rect(x - 13, y + 73, 72, 9, '#38292790')
          rect(x - 14, y + 48, 74, 3, '#241f22')
          for (let a = -13; a < 58; a += 6) rect(x + a, y + 49, 2, 18, '#18181b')
          rect(x - 12, y + 67, 72, 3, '#f3e1c9')
        }
      }
    }
    for (let j = 0; j < 34; j++) rect(rand() * 512, 0, range(1, 32), 512, '#29191a09')
    for (let i = 0; i < 14; i++) {
      rect(i, 0, 1, 512, '#53423966')
      rect(511 - i, 0, 1, 512, '#261c1b55')
    }
    c.restore()
  }
  const tex = new T.CanvasTexture(canvas)
  tex.anisotropy = 4
  return tex
}
const tiles = [
  'bda991',
  'e6d4b6',
  'd6b092',
  'efe6ce',
  'c18d71',
  'd6ceb4',
  'cec5b8',
  'd8aca1',
  'e8cba8',
  'e8dfc9',
  'abaaa0',
]
const roofs = [
  '773e32',
  'a54832',
  'c45f40',
  '853e2c',
  '434753',
  '5a5150',
  '795348',
  '505768',
  '394854',
  '4d736d',
]
const paint = (s, l = 1) => [0, 2, 4].map((i) => (parseInt(s.slice(i, i + 2), 16) / 255) * l)
const L = 316
function blocks(lod, arch = false) {
  const p = [],
    uv = [],
    color = [],
    indices = []
  let origin, up, out, along
  function point(x, y, z) {
    for (let i = 0; i < 3; i++) p.push(origin[i] + along[i] * x + up[i] * y + out[i] * z)
  }
  function quad(a, b, c, d, tint, id = -1, shade = 1) {
    const k = p.length / 3
    indices.push(k, k + 1, k + 2, k, k + 2, k + 3)
    const u = id < 0 ? -1 : (id % 4) * 0.25 + 0.001,
      v = floor(id / 4) * 0.25 + 0.001
    uv.push(u, v, u + 0.248, v, u + 0.248, v + 0.248, u, v + 0.248)
    for (let t of [a, b, c, d]) {
      point(...t)
      color.push(...tint.map((s) => s * shade))
    }
  }
  function box(x, y, z, w, h, d, col, id = -1, r = 1, steps = 4) {
    const A = [],
      B = []
    for (let i = 0; i < steps; i++) {
      const a = (i / steps - 0.375) * tau,
        s = steps === 4 ? 1.414214 : 1
      const dx = cos(a) * s * w * 0.5,
        dz = sin(a) * s * d * 0.5
      A.push([x + dx, y, z + dz])
      B.push([x + dx * r, y + h, z + dz * r])
    }
    for (let j = 0; j < steps; j++) {
      const k = (j + 1) % steps
      quad(A[k], A[j], B[j], B[k], col, id)
    }
    if (steps === 4) quad(B[3], B[2], B[1], B[0], col, -1, 1.06)
    else for (let j = 1; j < steps - 1; j++) quad(B[0], B[j + 1], B[j], B[0], col)
  }
  function axes(a, x = 0, y = 0) {
    origin = [x, y * cos(a), y * sin(a)]
    up = [0, cos(a), sin(a)]
    out = [0, -sin(a), cos(a)]
    along = [1, 0, 0]
  }
  axes(0)
  if (!arch) box(0, -16, 0, L, 32, 33, paint('615955'))
  function house(x, z, w, d, h, base, ornate) {
    const wall = paint(pick(tiles), range(0.84, 1.05)),
      tile = paint(pick(roofs)),
      face = floor(rand() * 16)
    box(x, base, z, w, h, d, wall, face)
    let y = base + h,
      hip = range(1.3, 4)
    if (ornate) {
      box(x, y - 0.62, z, w + 0.55, 0.72, d + 0.55, paint('c4b9aa'))
      box(x, y - 0.96, z, w + 0.32, 0.35, d + 0.32, paint('645a4d'))
      if (rand() < 0.65) box(x, y - h * 0.45, z, w + 0.26, 0.39, d + 0.26, wall)
    }
    box(x, y, z, w + 0.55, hip, d + 0.55, tile, -1, range(0.34, 0.76))
    if (ornate) {
      box(x + w * 0.24, y + hip * 0.48, z, d * 0.125, hip * 0.91, 1, paint('986857'))
      if (rand() < 0.096) {
        const bronze = paint(pick(['457268', '425559', '719185', '635b50']))
        const rad = w * 0.51
        box(x, y + hip - 0.9, z, rad, w * 0.46, rad, wall, face, 1, 8)
        box(x, y + hip - 0.9 + w * 0.46, z, rad * 1.17, w * 0.24, rad * 1.17, bronze, -1, 0.56, 8)
        box(x, y + hip - 0.9 + w * 0.7, z, rad * 0.56, w * 0.47, rad * 0.56, bronze, -1, 0.01, 8)
      }
    }
  }
  if (!arch)
    for (let i = 0; i < 4; i++) {
      const a = (PI / 2) * i
      axes(a)
      for (let side of [-1, 1]) {
        box(0, 16, side * 15, L, 3, 3, paint('c2af91'))
        box(0, 18.6, side * 15, L, 0.8, 4, paint('6f6154'))
      }
      const rows = lod ? 2 : 5
      for (let j = 0; j < rows; j++) {
        let x = -L / 2
        while (x < L / 2) {
          let w = range(5, 10.2) * (lod ? 1.74 : 1)
          house(
            x + w / 2,
            (j + 0.5 - rows / 2) * (37 / rows),
            w + 0.06,
            37 / rows + range(-0.8, 1),
            range(6, 14) + (rand() < 0.08 ? 7 : 0),
            15,
            !lod,
          )
          x += w
        }
      }
    }
  if (arch) {
    // Quarter-circle flying buttresses are streets of their own, raking
    // the masonry into the next perpendicular district at each intersection.
    const a = 0,
      side = 1
    const R = 63,
      ct = lod ? 9 : 19
    for (let j = 0; j < ct; j++) {
      const b = ((j + 0.5) / ct) * PI * 0.5,
        S = sin(b),
        C = cos(b)
      axes(a, side * (L * 0.5 - 85 + R * S), 85 - R * C)
      along = [side * C, S * cos(a), S * sin(a)]
      up = [-side * S, C * cos(a), C * sin(a)]
      const w = (R * PI * 0.5) / ct + 1
      box(0, -7, 0, w, 11, 32, paint('998673'), 2)
      for (let k of [-1, 1]) {
        box(0, 3, k * 13, w, 1, 6, paint('e8d5b4'))
        house(0, k * 8, w - 0.6, 15, range(5, 10), 3, !lod)
      }
    }
  }
  const g = geometry(p, color, indices, uv)
  g.computeVertexNormals()
  return g
}
export function city() {
  const mat = new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    uniforms: uniforms({ atlas: { value: fronts() } }),
    vertexShader: `
 varying vec3 N,P,C;varying vec2 U;
 void main(){
  vec4 pos=modelMatrix*vec4(position,1.);
  N=mat3(modelMatrix)*normal;P=pos.xyz;U=uv;C=color;
  gl_Position=projectionMatrix*viewMatrix*pos;
 }`,
    fragmentShader:
      common +
      `
 varying vec3 N,P,C;varying vec2 U; uniform sampler2D atlas;
 void main(){
  vec3 normal=gl_FrontFacing?N:-N;
  float l=dot(normal,sun);
  vec3 wall=texture2D(atlas,U).rgb;
  vec3 col=C*(U.x>0.?wall*vec3(1.16,1.2,1.25):vec3(.97));
  float m=fb(P.xz*.16+P.y*.13);
  col=mix(col,vec3(.112,.219,.087)*(.57+n(P.xz+P.y)),smoothstep(.62,.74,m)*.95);
  float grunge=fb(P.xz*.77+P.y*vec2(.6,1.));
  col*=.51+.79*grunge;
  float cavity=fb(P.xz*.048+P.y*.044);
  col*=.65+.44*smoothstep(.27,.61,cavity);
  if(U.x<0.){
   vec2 roof=(P.xz+P.y)*vec2(2.,3.);
   col*=.82+.24*n(floor(roof))+.098*smoothstep(.1,.2,fract(roof.y));
  }
  col*=vec3(.37,.43,.54)*(.73+.27*normal.y)+vec3(1.,.91,.75)*max(l,0.);
  gl_FragColor=sRGBTransferEOTF(vec4(air(col,P),1.));
 }`,
  })
  const detail = blocks(false),
    far = blocks(true),
    arch = blocks(false, true),
    archFar = blocks(true, true),
    grid = group(world, 90, 56, -157)
  grid.rotation.y = 0.56
  const joins = new Map()
  function link(node, direction) {
    const key = node.toArray().join(',')
    if (!joins.has(key)) joins.set(key, { node, dirs: [] })
    joins.get(key).dirs.push(direction)
  }
  for (let i = -4; i <= 4; i++)
    for (let j = -5; j <= 1; j++)
      for (let k = -2; k <= 0; k++) {
        for (let a = 0; a < 3; a++) {
          const pos = V(
            i + (a === 0 ? 0.5 : 0),
            k + (a === 1 ? 0.5 : 0),
            j + (a === 2 ? 0.5 : 0),
          ).multiplyScalar(L)
          const q = pos.clone().applyEuler(grid.rotation).add(grid.position)
          if (q.z > 130 || q.length() > 1280 || q.y > 180) continue
          if (k === 0 && Math.hypot(q.x, q.z) > 470) continue
          if (a === 1 && k === -1 && Math.hypot(q.x, q.z) > 538) continue
          const axis = V().setComponent(a, 1)
          link(V(i, k, j), axis)
          link(V(i, k, j).add(axis), axis.clone().negate())
          const beam = mesh(grid, Math.abs(q.x) < 250 && q.z > -540 && q.y > -330 ? detail : far, mat)
          beam.position.copy(pos)
          if (a === 1) beam.rotation.z = PI / 2
          if (a === 2) beam.rotation.y = PI / 2
        }
      }

  // Add the curved streets only where two beams meet at right angles.
  for (const { node, dirs } of joins.values()) {
    const point = node.multiplyScalar(L)
    for (let i = 0; i < dirs.length; i++)
      for (let j = 0; j < i; j++) {
        const x = dirs[i].clone().negate(),
          y = dirs[j],
          z = V().crossVectors(x, y)
        if (z.lengthSq() === 0) continue
        const m = mesh(grid, point.length() < 480 ? arch : archFar, mat)
        m.position.copy(point).addScaledVector(x, -L / 2)
        m.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z))
      }
  }
}

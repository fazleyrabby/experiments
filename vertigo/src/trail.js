import { foliage, granite } from './materials.js'
import * as T from 'three'
import {
  V,
  world,
  rand,
  range,
  tau,
  cos,
  sin,
  noise,
  noiseTex,
  abs,
  max,
  smooth,
  mix,
  geometry,
  mesh,
  pick,
} from './core.js'
export const center = (s) => 14 * sin(0.049 * s - 0.9) + 4.7 * sin(0.101 * s + 2.12) + 5 * sin(0.021 * s)
export const slope = (s) => center(s + 0.5) - center(s - 0.5)
export const bend = (s) => ((slope(s + 1) - slope(s - 1)) * 0.5) / (1 + slope(s) ** 2)
export const grade = (s) =>
  -0.39 * s + 1.84 * cos(s * 0.118) + 0.46 * sin(s * 0.27) + 0.12 * sin(s * 0.71) + 0.058 * sin(s * 1.39)
export const len = (s) => Math.hypot(1, slope(s))
export const half = (s) =>
  (0.65 + 0.11 * sin(0.47 * s) + 0.12 * sin(0.13 * s) + 3.9 * abs(bend(s))) * len(s)
function width(s, side) {
  return (
    6.5 +
    6 * noise(s * 0.047, side * 82) +
    3.2 * sin(s * 0.081 + side * 2.4) +
    2.2 * sin(0.029 * s + side * 0.76)
  )
}
export function ground(s, u = 0) {
  const d = abs(u),
    r = width(s, Math.sign(u)),
    k = smooth(0.36, 4, d)
  const offset = noise((center(s) + u) * 0.39, s * 0.39) - 0.5
  return (
    grade(s) -
    bend(s) * u * 3.2 * (1 - smooth(1, 6, d)) +
    0.09 * smooth(0.65, 1.18, d / half(s)) +
    k * (0.84 * offset + 1.9 * noise(s * 0.12, u * 0.22) - 0.95 - 0.019 * d * d) -
    max(0, d - r * 0.63) ** 2 * 0.24 +
    0.045 * offset
  )
}
export const at = (s, u = 0) => V(center(s) + u, ground(s, u), -s)
const grassPalette = ['95ae3b', '687e27', 'a5ad4c', '617829', 'bfc757', '617025', 'c5bc63']
function surface() {
  const mat = new T.MeshLambertMaterial({ side: T.DoubleSide })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.field = { value: noiseTex }
    shader.vertexShader =
      'varying vec3 P;varying vec2 track;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n P=position;track=uv;',
      )
    shader.fragmentShader =
      `
  varying vec3 P;varying vec2 track;uniform sampler2D field;
  float n(vec2 p){return texture2D(field,(p+.5)/512.).r;}
  float fb(vec2 p){return n(p)*.53+n(p*2.17)*.27+n(p*4.49)*.135+n(p*9.35)*.065;}
  ` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
   vec2 uvw=P.xz+vec2(.13,.53)*P.y;
   float small=n(uvw*138.), stones=fb(uvw*27.), broad=fb(uvw*1.5), tint=fb(uvw*.38);
   float edge=abs(track.x)+.65*(broad-.5)+.42*(stones-.5)+.17*(small-.5);
   float dust=1.-smoothstep(.84,1.1,edge);
   float scar=fb(vec2(track.x*10.,P.z*.99));
   vec3 soil=mix(vec3(.235,.097,.032),vec3(.82,.53,.273),.6*broad+.4*scar);
   soil*=.72+.28*smoothstep(.0,.55,abs(track.x-.14*(scar-.4)));
   soil*=.68+.32*(1.-smoothstep(.6,1.,edge));
   vec3 grass=mix(vec3(.025,.066,.008),vec3(.284,.346,.091),smoothstep(.2,.81,tint*.62+broad*.38));
   grass*=.59+.65*fb(uvw*6.);
   float cliff=smoothstep(.65,1.,track.y+.37*(broad-.5)+.13*(stones-.5));
   float strata=fb(vec2(uvw.x+uvw.y,P.y*5.+uvw.y*.45)+2.*broad);
   vec3 stone=mix(vec3(.097,.065,.043),vec3(.78,.696,.52),smoothstep(.27,.7,.54*strata+.46*broad));
   vec3 albedo=mix(mix(grass,stone,cliff),soil,dust);
   diffuseColor.rgb=albedo*(.44+.81*stones+.31*small);
  `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
   vec3 micro=texture2D(field,uvw*vec2(.09,.147)).rgb-.5;
   normal=normalize(normal+micro*(.48+cliff*.49));
  `,
        )
  }
  return mat
}
function ridge() {
  const mat = surface()
  for (let chunk = -1; chunk < 16; chunk++) {
    const p = [],
      i = [],
      uv = []
    const M = 46
    for (let j = 0; j <= 112; j++) {
      const s = chunk * 28 + j * 0.25
      for (let t = -M; t <= M; t++) {
        const sd = Math.sign(t),
          a = abs(t),
          r = width(s, sd)
        let d = a < 17 ? a * 0.14 : mix(2.24, r, (a - 16) / 24)
        const h = max(0, a - 40)
        if (h) d = r + h * 0.62 + (noise(s * 0.36, h + sd) - 0.45) * h * 0.76
        const u = d * sd,
          pos = at(s, u)
        pos.y -= h * h * 1.53
        p.push(...pos.toArray())
        uv.push(u / half(s), d / r + h * 0.14)
        if (j > 0 && t > -M) {
          let k = p.length / 3 - 1,
            b = k - (2 * M + 1)
          i.push(b - 1, b, k, k, k - 1, b - 1)
        }
      }
    }
    const geo = geometry(p, null, i, uv)
    geo.computeVertexNormals()
    mesh(world, geo, mat)
  }
}
const color = new T.Color(),
  tmp = new T.Object3D()
const lambert = new T.MeshLambertMaterial({ flatShading: true })
function scatter(geo, items, cast = true, material = lambert) {
  if (!items.length) return
  const m = new T.InstancedMesh(geo, material, items.length)
  items.forEach(([pos, w, h, d, col, rot = 0, yaw = 0, tilt = 0], j) => {
    tmp.position.copy(pos)
    tmp.rotation.set(rot, yaw, tilt)
    tmp.scale.set(w, h, d)
    tmp.updateMatrix()
    m.setMatrixAt(j, tmp.matrix)
    m.setColorAt(j, color.set('#' + col))
  })
  m.castShadow = cast
  m.receiveShadow = true
  world.add(m)
}
const meadow = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
function plants() {
  const stone = new T.IcosahedronGeometry(1),
    [round, sprays] = foliage(),
    rockMat = granite()
  const crag = new T.IcosahedronGeometry(1, 2),
    pt = crag.attributes.position
  for (let i = 0; i < pt.count; i++) {
    let x = pt.getX(i),
      y = pt.getY(i),
      z = pt.getZ(i)
    let k = 0.79 + noise(x * 4 + z, y * 3 - z) * 0.36
    pt.setXYZ(i, x * k, y * k, z * k)
  }
  crag.computeVertexNormals()
  const bark = new T.CylinderGeometry(0.048, 0.14, 1, 6).translate(0, 0.5, 0)
  for (let chunk = -1; chunk < 16; chunk++) {
    const first = world.children.length,
      p = [],
      c = [],
      rocks = [],
      crags = [],
      leaves = [],
      trunks = [],
      blooms = []
    const S = chunk * 27
    for (let j = 0; j < 12300; j++) {
      const s = S + rand() * 27,
        side = rand() < 0.5 ? 1 : -1,
        d = half(s) * range(0.83, 1.19) + rand() ** 1.5 * 7.5
      const u = side * d,
        v = at(s, u),
        growth = noise(s * 0.84, u * 1.6)
      if (d > width(s, side) || growth < 0.23) continue
      const h = range(0.08, 0.32) * growth * 1.4 * smooth(0.76, 1.38, d / half(s)),
        w = 0.005 + rand() * 0.012
      color.set('#' + pick(grassPalette)).multiplyScalar(0.72 + 0.58 * noise(s * 0.26, u))
      let { r, g, b } = color
      for (let a = 0; a < 4; a++) {
        let X = v.x + range(-0.044, 0.044),
          Y = v.y - 0.035,
          Z = v.z + range(-0.05, 0.05),
          ang = rand() * tau
        p.push(
          X - w,
          Y,
          Z,
          X + w,
          Y,
          Z + 0.009,
          X + h * 0.56 * cos(ang),
          Y + h * (1 + rand() * 0.4),
          Z + h * 0.56 * sin(ang),
        )
        c.push(r * 0.28, g * 0.28, b * 0.28, r * 0.44, g * 0.44, b * 0.44, r * 1.65, g * 1.6, b * 1.47)
      }
      if (rand() < 0.027 && h > 0.09) {
        const f = pick(['fff3d8', 'fffde6', 'ffd039', 'ffdb4d', '866eaf'])
        for (let k = 0; k < 4; k++)
          blooms.push([
            v.clone().add(V(range(-0.16, 0.16), h * range(0.74, 1.13), range(-0.12, 0.12))),
            0.036,
            0.022,
            0.033,
            f,
            rand(),
          ])
      }
    }
    for (let j = 0; j < 1700; j++) {
      const s = S + rand() * 27,
        r = rand(),
        u = range(-1, 1) * (r < 0.71 ? 1.45 : 7) * len(s)
      let h = range(0.008, 0.042) * (abs(u) > half(s) * 0.87 ? 2.4 : 0.59)
      if (abs(u) > 2 && rand() < 0.12) h *= 3.5
      rocks.push([
        at(s, u),
        h * range(1, 2),
        h,
        h * 0.89,
        pick(['b3a184', 'f3dfbe', 'a08465', '786556', 'b69a7b', 'd1ba96', '72503e']),
        rand(),
        rand() * 5,
      ])
    }
    for (let j = 0; j < 99; j++) {
      const s = S + rand() * 27,
        sd = rand() < 0.5 ? 1 : -1,
        r = width(s, sd),
        u = (r + range(-1, 2)) * sd
      const h = range(0.61, 2.36)
      crags.push([
        at(s, u).add(V(0, -1.48 * h, 0)),
        h,
        2.04 * h,
        h * 0.78,
        pick(['aea592', 'c4b7a2', '95877b', 'e6d6ba', '787467']),
        range(-0.22, 0.22),
        rand() * 4,
        range(-0.45, 0.45),
      ])
    }
    for (let j = 0; j < 62; j++) {
      const s = S + rand() * 27,
        sd = rand() < 0.5 ? 1 : -1,
        u = sd * range(3.6, width(s, sd) + 2)
      if (noise(s * 0.056, sd * 51) < 0.41) continue
      const v = at(s, u),
        h = range(0.25, 1.05),
        l = pick(['375227', '434e1d', '223f23', '34471a'])
      for (let b = 0; b < 18; b++) {
        const off = V(range(-1, 1), rand() * 0.88, range(-1, 1)).multiplyScalar(h)
        let r = h * range(0.21, 0.63)
        leaves.push([
          v.clone().add(off),
          r,
          r * 1.1,
          r,
          b < 10 ? l : pick(['687631', '314f21', '546b2e', '253f1e']),
          rand(),
          rand() * 5,
        ])
      }
      if (abs(u) > 6 && rand() < 0.4) {
        const H = range(3, 9)
        trunks.push([v, 1, H * 0.862, 1, '4e392c'])
        for (let a = 0; a < 32; a++) {
          const t = a / 32,
            R = (1 - t) * H * 0.17 + 0.08,
            ang = a * 2.4
          leaves.push([
            v.clone().add(V(R * 0.5 * cos(ang), H * (0.21 + 0.78 * t), R * 0.5 * sin(ang))),
            R * 0.61,
            R * 0.84,
            R * 0.7,
            pick(['132f25', '243c22', '324e29', '263c1c', '475a2b']),
            rand(),
            ang,
          ])
        }
      }
    }
    const grass = geometry(p, c)
    grass.computeVertexNormals()
    const g = mesh(world, grass, meadow)
    scatter(stone, rocks, true, rockMat)
    scatter(crag, crags, true, rockMat)
    scatter(round, leaves, true, sprays)
    scatter(bark, trunks)
    scatter(stone, blooms, false)
    for (let m of world.children.slice(first))
      m.userData.patch = [S, m === g || m.geometry === stone ? 44 : 158]
  }
}
export function trail() {
  ridge()
  plants()
}

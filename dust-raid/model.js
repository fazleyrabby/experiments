import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const parts = {}
const decode = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer
for (const [name, [pos, norm, index]] of Object.entries(SCULTA_PARTS)) {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(decode(pos)), 3))
  g.setAttribute('normal', new T.BufferAttribute(new Float32Array(decode(norm)), 3))
  g.setIndex(new T.BufferAttribute(new Uint16Array(decode(index)), 1))
  parts[name] = g
}

export const noise = `
float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float n(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float fb(vec2 p){return .55*n(p)+.26*n(p*2.15)+.13*n(p*4.5)+.06*n(p*9.4);}
`

export function batch() {
  const meshes = []
  function add(name, hex, x = 0, y = 0, z = 0, w = 1, h = 1, d = 1, rx = 0, ry = 0, rz = 0) {
    const g = parts[name].clone()
    const color = new T.Color(hex)
    const colors = new Float32Array(g.attributes.position.count * 3)
    for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i)
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    g.scale(w, h, d).rotateZ(rz).rotateX(rx).rotateY(ry).translate(x, y, z)
    meshes.push(g)
    return g
  }
  function bar(a, b, r, c) {
    const v = new T.Vector3(...b).sub(new T.Vector3(...a))
    const center = new T.Vector3(...a).addScaledVector(v, 0.5)
    add('rod', c, 0, 0, 0, r, v.length(), r)
      .applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize()))
      .translate(...center.toArray())
  }
  return { add, bar, box: (...params) => add('boxPart', ...params), finish: () => mergeGeometries(meshes) }
}

const carbon = 0x191c21,
  dark = 0x08090c,
  steel = 0x98968e,
  white = 0xf4eee4
const sides = [-1, 1],
  tau = Math.PI * 2
const paints = [0xff4108, 0x00a0c2, 0xfaba17, 0xed1637, 0x78c140, 0x5749df]
const shellShader = `
vec3 p=vLocal;
float x=abs(p.x);
float stripe=p.z-1.38*(p.y-1.);
vec3 graphite=vec3(.013,.016,.021);
vec3 ivory=vec3(.9,.87,.77);
vec3 paint=ivory;
if(p.y<1.33){
  if(stripe>.22 || p.y<.71)paint=graphite;
  if(stripe>.36 || stripe<-.91)paint=accent;
  if(stripe>.85&&stripe<1.13)paint=ivory;
  if(stripe>1.17&&stripe<1.29)paint=graphite;
  if(p.z<-.95){
    paint=x<.405?graphite:(x<.465?ivory:(x<.68?accent:ivory));
    if(p.y<.825)paint=graphite;
  }
  if(p.z>1.66)paint=x<.4?graphite:accent;
}
if(p.y>1.33&&p.z>.72)paint=graphite;
if(p.y>1.9&&x<.38)paint=accent;
if(design==1.){
   paint=p.y<.71?graphite:accent;
   if(x<.32&&p.z<-.61)paint=graphite;
   if(abs(x-.37)<.034)paint=ivory;
   if(p.y>1.7)paint=graphite;
}
if(design==2.){
   paint=accent;
   if(p.y>1.38||p.y<.763)paint=graphite;
   if(p.y>1.95||abs(stripe-.52)<.11||abs(stripe-.78)<.044)paint=ivory;
   if(p.z<-.95&&abs(x-.44)<.052)paint=accent;
}
float dirt=n(p.xy*45.+p.z*50.)*.22+n(p.yz*310.+p.x*80.)*.34;
paint=mix(paint,vec3(.38,.19,.07),smoothstep(.02,.51,1.02-p.y+dirt-.28)*.76);
if(damage>.001){
    float scars=fb(vec2(p.x*11.+p.z*7.,p.y*93.))+n(p.xz*26.)*.28;
    float worn=smoothstep(.97-.42*damage,1.09-.42*damage,scars);
    paint=mix(paint,vec3(.105,.073,.052),worn*(1.-smoothstep(1.18,1.56,p.y)));
    paint*=1.-damage*.22;
}
diffuseColor.rgb=paint;
`
function paintMaterial(index, design, damage) {
  const mat = new T.MeshStandardMaterial({ roughness: 0.32, metalness: 0.12 })
  mat.onBeforeCompile = (shader) => {
    const primary = [paints[0], 0xffbb09, 0x00a4ad]
    shader.uniforms.accent = { value: new T.Color(index ? paints[index] : primary[design]) }
    shader.uniforms.damage = damage
    shader.uniforms.design = { value: design }
    shader.vertexShader =
      'varying vec3 vLocal;uniform float damage;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvLocal=position; transformed.z*=1.-damage*.085*smoothstep(1.42,2.38,abs(position.z)); transformed.y+=damage*.068*sin(position.x*12.)*smoothstep(1.3,2.1,abs(position.z));',
      )
    shader.fragmentShader =
      'varying vec3 vLocal;uniform vec3 accent;uniform float design;uniform float damage;\n' +
      noise +
      shader.fragmentShader.replace('#include <color_fragment>', shellShader)
  }
  return mat
}
function wheelGeometry(detail) {
  const { add, box, finish } = batch()
  add('tire', 0x272422)
  add('disc', 0x393539)
  add('hub', carbon)
  add('rim', dark)
  for (const side of sides) {
    add('ring', 0xc98340, side * 0.206)
    add('hub', 0x726052, side * 0.207, 0, 0, 0.97, 0.111, 0.97)
    add('hub', carbon, side * 0.226, 0, 0, 0.68, 0.091, 0.68)
    for (let i = 0; i < 6; i++)
      add('bolt', 0xf0ce9d, side * 0.242, 0.049 * Math.cos((i * tau) / 6), 0.049 * Math.sin((i * tau) / 6))
    for (let i = 0; i < 10; i++) {
      const a = (i * tau) / 10
      box(0xab8662, side * 0.194, 0.15 * Math.cos(a), 0.15 * Math.sin(a), 0.04, 0.173, 0.033, a + 0.24)
    }
    if (detail)
      for (let i = 0; i < 24; i++)
        add('bolt', steel, side * 0.208, 0.241 * Math.cos((i * tau) / 24), 0.241 * Math.sin((i * tau) / 24))
  }
  if (detail)
    for (let i = 0; i < 36; i++) {
      for (let j = -1; j <= 1; j++) {
        const a = ((i + j * 0.29) * tau) / 36
        const r = j === 0 ? 0.483 : 0.464
        add(
          'tread',
          i % 2 ? 0x36322d : 0x302d28,
          0.118 * j,
          r * Math.cos(a),
          r * Math.sin(a),
          1,
          1.4,
          1,
          a,
          0,
          -j * 0.29,
        )
      }
    }
  return finish()
}
let wheels, simpleWheels
function numberPlate(b, side, index, offset = 0) {
  // Local coordinates follow the face so numerals read correctly on both doors.
  const face = (color, u, v, w, h, depth) =>
    b.box(color, side * (0.987 + depth - offset), 1.01 + v - offset * 0.36, -0.12 - side * u, 0.009, h, w)
  face(dark, 0, 0, 0.59, 0.389, 0)
  face(white, 0, -0.025, 0.561, 0.31, 0.006)
  face(paints[index], 0, 0.151, 0.56, 0.047, 0.006)
  const patterns = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgecd', 'abc', 'abcdefg', 'abcdfg']
  const segments = {
    a: [0, 0.104, 1],
    b: [0.05, 0.052],
    c: [0.05, -0.052],
    d: [0, -0.104, 1],
    e: [-0.05, -0.052],
    f: [-0.05, 0.052],
    g: [0, 0, 1],
  }
  String(207 + index)
    .split('')
    .forEach((digit, i) => {
      for (const seg of patterns[digit]) {
        const [u, v, h] = segments[seg]
        face(dark, u + (i - 1) * 0.172, v - 0.026, h ? 0.125 : 0.035, h ? 0.034 : 0.11, 0.012)
      }
    })
}
export function truck(index, design) {
  wheels ??= wheelGeometry(true)
  simpleWheels ??= wheelGeometry(false)
  const root = new T.Group(),
    body = new T.Group()
  root.add(body)
  function attach(parent, g, mat) {
    const obj = new T.Mesh(g, mat)
    obj.castShadow = obj.receiveShadow = true
    parent.add(obj)
    return obj
  }
  const rubber = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.74, metalness: 0.11 })
  const trim = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.46, metalness: 0.22 })
  const glass = new T.MeshStandardMaterial({
    color: 0x172835,
    roughness: 0.12,
    metalness: 0.29,
    envMapIntensity: 2.8,
  })
  const brake = new T.MeshBasicMaterial({ color: 0xff2311 })
  const panels = [
    ['body', 'cab', 'roof', 'flare', 'scoop'],
    ['buggyHull', 'buggyRoof'],
    ['wagon', 'wagonRoof'],
  ]
  const shell = panels[design].map((name) => parts[name])
  const damage = { value: 0 }
  attach(body, mergeGeometries(shell), paintMaterial(index, design, damage))
  attach(body, [parts.glass, parts.buggyCanopy, parts.wagonGlass][design], glass)
  glass.onBeforeCompile = (shader) => {
    shader.fragmentShader =
      noise +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec3 refl=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      float mountains=.17*fb(refl.xz*15.);
      float shine=smoothstep(mountains-.05,mountains+.028,refl.y);
      outgoingLight+=mix(vec3(.041,.019,.009),vec3(.093,.155,.197),shine)*(.41+.55*n(refl.xz*14.));
      #include <opaque_fragment>
    `,
      )
  }
  const b = batch(),
    lights = batch(),
    rear = batch()
  if (design === 1) buggy(b, lights, rear, index)
  else if (design === 2) wagon(b, lights, rear, index)
  else {
    const { add, bar, box } = b
    add('frame', carbon)
    add('intake', dark)
    add('grille', dark)
    add('sump', steel)
    add('tail', carbon)
    add('wing', carbon)
    box(dark, 0, 1.245, 1.938, 1.24, 0.094, 0.39, 0.12)
    for (let j = -4; j <= 4; j++) box(0x37383b, 0, 0.968 + j * 0.032, -2.388, 1.13, 0.009, 0.018)
    for (let j = -8; j <= 8; j++) box(0x353231, j * 0.064, 0.963, -2.391, 0.009, 0.27, 0.01)
    for (let j = -2; j <= 2; j++) box(dark, j * 0.169, 0.61, -2.228, 0.106, 0.056, 0.024, -0.44)
    for (const side of sides) {
      const x = side
      numberPlate(b, side, index)
      box(carbon, x * 0.967, 0.549, 0, 0.128, 0.135, 1.76)
      box(steel, x * 0.988, 0.584, 0, 0.114, 0.035, 1.74)
      box(dark, x * 0.979, 1.247, 0.433, 0.039, 0.046, 0.206)
      bar([x * 0.91, 1.42, -0.48], [x * 1.09, 1.49, -0.48], 0.047, carbon)
      add('mirror', carbon, x * 1.13, 1.511, -0.48)
      bar([x * 0.89, 1.337, -0.711], [x * 0.7, 1.872, -0.065], 0.079, white)
      bar([x * 0.923, 1.337, 0.51], [x * 0.762, 1.858, 0.574], 0.073, carbon)
      bar([x * 0.923, 1.337, 0.826], [x * 0.754, 1.856, 0.742], 0.12, white)
      bar([x * 0.316, 1.743, 1.269], [x * 0.316, 1.482, 2.081], 0.043, 0x303039)
      bar([x * 0.75, 1.84, 0.904], [x * 0.955, 1.22, 1.98], 0.108, carbon)
      box(carbon, x * 1.057, 1.398, 2.16, 0.034, 0.148, 0.284)
      box(dark, x * 0.791, 1.044, -2.343, 0.409, 0.195, 0.084, 0, -x * 0.305)
      lights.box(white, x * 0.779, 1.104, -2.395, 0.37, 0.026, 0.012, 0, -x * 0.305)
      for (let i = 0; i < 3; i++)
        lights.box(
          white,
          x * (0.69 + i * 0.086),
          1.023,
          -2.423 + i * 0.027,
          0.058,
          0.045,
          0.016,
          0,
          -x * 0.305,
        )
      box(dark, x * 0.778, 0.898, -2.252, 0.296, 0.094, 0.157)
      box(0x18191a, x * 0.53, 1.295, -1.56, 0.195, 0.032, 0.476, 0.085)
      for (let j = 0; j < 6; j++)
        box(0x414146, x * 0.53, 1.32 - j * 0.004, -1.43 - j * 0.055, 0.179, 0.022, 0.026, 0.36)
      box(dark, x * 0.999, 0.995, 0.589, 0.035, 0.23, 0.138, 0, 0, -x * 0.07)
      for (let j = 0; j < 4; j++) box(steel, x * 1.019, 1.072 - 0.05 * j, 0.59, 0.016, 0.011, 0.104)
      box(carbon, x * 0.988, 1.068, -0.572, 0.019, 0.249, 0.123)
      for (let j = 0; j < 3; j++)
        box(j === 0 ? paints[index] : white, x * 1.003, 1.141 - 0.061 * j, -0.572, 0.008, 0.024, 0.105)
      box(dark, x * 0.984, 0.961, 0.731, 0.012, 0.529, 0.012)
      box(dark, x * 0.984, 0.962, -0.741, 0.012, 0.542, 0.012)
      add('hook', 0xf83109, x * 0.51, 0.738, -2.328)
      add('hook', 0xff3806, x * 0.439, 0.605, 2.168)
      box(dark, x * 0.792, 1.004, 2.343, 0.45, 0.184, 0.033)
      rear.box(white, x * 0.793, 1.061, 2.37, 0.39, 0.033, 0.013)
      for (let i = 0; i < 4; i++)
        rear.box(white, x * (0.672 + i * 0.078), 0.98, 2.369, 0.044, 0.081, 0.014, 0, 0, x * 0.27)
      box(carbon, x * 1.018, 0.436, 2.094, 0.382, 0.48, 0.042, -0.15)
      box(paints[index], x * 1.018, 0.251, 2.147, 0.375, 0.042, 0.029, -0.15)
      bar([x * 0.588, 0.667, 1.95], [x * 0.551, 0.62, 2.274], 0.123, steel)
      bar([x * 0.551, 0.62, 2.26], [x * 0.55, 0.62, 2.283], 0.094, dark)
      bar([x * 0.68, 1.871, 1.012], [x * 0.74, 2.485, 1.2], 0.012, dark)
      for (const end of sides) {
        add('lip', carbon, x * 1.084, 0.54, end * 1.52)
        add('lip', dark, x * 0.89, 0.526, end * 1.52, 1.45, 0.989, 0.994)
        bar([x * 0.42, 0.48, end * 1.32], [x * 0.924, 0.416, end * 1.52], 0.084, steel)
        bar([x * 0.42, 0.48, end * 1.71], [x * 0.924, 0.416, end * 1.52], 0.084, steel)
        bar([x * 0.62, 1.112, end * 1.52], [x * 0.897, 0.449, end * 1.52], 0.085, 0xff6b12)
      }
    }
    bar([-0.86, 0.71, 2.161], [0.86, 0.71, 2.161], 0.087, 0x484445)
    for (const s of sides) bar([s * 0.616, 1.765, 1.142], [-s * 0.49, 1.227, 1.843], 0.053, 0x747270)
    for (let i = -2; i <= 2; i++) box(steel, i * 0.109, 0.986, 2.345, 0.077, 0.121, 0.014, 0, 0, -0.24)
  }
  attach(body, b.finish(), trim)
  attach(body, lights.finish(), new T.MeshBasicMaterial({ color: 0xfffce4 }))
  attach(body, rear.finish(), brake)
  if (design === 2) {
    body.scale.z = 0.88
    const spare = attach(body, simpleWheels, rubber)
    spare.rotation.y = Math.PI / 2
    spare.position.set(0, 1.32, 2.4)
  } else if (!design) {
    const spare = attach(body, simpleWheels, rubber)
    spare.rotation.z = Math.PI / 2
    spare.rotation.x = 0.32
    spare.position.set(0, 1.416, 1.61)
  }
  const tires = []
  for (const z of [-1.52, 1.52])
    for (const x of [-1.01, 1.01]) {
      const tire = attach(root, index ? simpleWheels : wheels, rubber)
      tire.position.set(x, 0.489, design === 2 ? z * 0.88 : z)
      tire.rotation.order = 'YXZ'
      tires.push(tire)
    }
  return { root, body, tires, brake, damage }
}

function buggy(b, lights, rear, index) {
  const { box, bar, add } = b
  const trim = index ? paints[index] : 0xffbb09
  box(carbon, 0, 0.56, 0, 1.16, 0.27, 3.68)
  box(steel, 0, 0.61, -1.89, 1.135, 0.13, 0.51, -0.55)
  box(carbon, 0, 0.83, -2.12, 1.19, 0.19, 0.12)
  box(dark, 0, 1.04, 1.56, 1.35, 0.35, 0.78)
  box(carbon, 0, 1.22, 1.61, 1.29, 0.044, 0.68)
  for (let i = -6; i <= 6; i++) box(0x484646, i * 0.081, 1.25, 1.61, 0.031, 0.026, 0.61)
  box(dark, 0, 1.836, -0.342, 1.04, 0.124, 0.142)
  for (let i = -6; i <= 6; i++) lights.box(white, i * 0.074, 1.84, -0.42, 0.057, 0.068, 0.03)
  box(trim, 0, 1.59, 1.913, 2.08, 0.07, 0.29, -0.15)
  rear.box(white, 0, 1.554, 2.057, 0.92, 0.049, 0.024)
  for (const x of sides) {
    add('mirror', trim, x * 0.945, 1.342, -0.38)
    bar([x * 0.756, 1.294, -0.36], [x * 0.942, 1.332, -0.36], 0.043, carbon)
    box(carbon, x * 0.995, 1.58, 1.91, 0.033, 0.211, 0.43)
    bar([x * 0.477, 1.21, 1.42], [x * 0.642, 1.57, 1.95], 0.067, carbon)
    bar([x * 0.438, 1.208, 1.841], [-x * 0.496, 1.563, 1.917], 0.04, steel)
    bar([x * 0.778, 1.186, -0.539], [x * 0.552, 1.754, -0.139], 0.089, trim)
    bar([x * 0.633, 1.754, -0.237], [x * 0.633, 1.754, 0.551], 0.08, trim)
    bar([x * 0.599, 1.754, 0.385], [x * 0.816, 0.761, 1.055], 0.088, trim)
    bar([x * 0.633, 1.754, 0.551], [x * 0.673, 1.17, 1.673], 0.076, carbon)
    bar([x * 0.633, 1.754, 0.551], [-x * 0.665, 1.172, 1.02], 0.056, steel)
    bar([x * 0.792, 1.14, -0.834], [x * 0.794, 1.14, 0.83], 0.072, carbon)
    bar([x * 0.677, 0.463, -0.963], [x * 0.805, 1.115, 0.72], 0.069, carbon)
    bar([x * 0.736, 0.473, 0.91], [x * 0.768, 1.15, -0.83], 0.068, trim)
    bar([x * 0.79, 0.573, -0.961], [x * 0.79, 0.573, 0.966], 0.079, carbon)
    numberPlate(b, x, index, 0.14)
    add('boxPart', dark, x * 0.839, 0.963, -0.12, 0.028, 0.411, 0.612)

    for (const z of [-1.52, 1.52]) {
      for (const dy of [0.43, 0.63])
        for (const end of [-1, 1]) bar([x * 0.39, dy, z + end * 0.32], [x * 1.03, 0.45, z], 0.061, steel)
      const anchor = [x * 0.583, 1.119, z * 0.87]
      bar([x * 0.435, 0.826, z * 0.81], anchor, 0.125, carbon)
      bar([x * 0.691, 0.898, z * 0.69], anchor, 0.078, carbon)
      bar(anchor, [x * 0.952, 0.431, z], 0.095, trim)
      for (let i = 0; i < 7; i++)
        bar(
          [x * (0.59 + i * 0.031), 1.095 - i * 0.058, z * (0.87 + i * 0.011)],
          [x * (0.608 + i * 0.031), 1.058 - i * 0.058, z * (0.87 + i * 0.011)],
          0.143,
          carbon,
        )
    }
    box(carbon, x * 0.427, 0.94, -2.124, 0.325, 0.164, 0.124)
    lights.box(white, x * 0.427, 0.94, -2.191, 0.272, 0.065, 0.013)
    box(dark, x * 0.498, 0.883, 2.072, 0.421, 0.178, 0.13)
    rear.box(white, x * 0.498, 0.902, 2.141, 0.328, 0.066, 0.023)
    bar([x * 0.69, 0.534, 2.14], [-x * 0.69, 0.972, 2.14], 0.057, trim)
    bar([x * 0.673, 0.57, 1.655], [x * 0.69, 0.534, 2.14], 0.064, carbon)
    bar([x * 0.296, 0.728, 1.942], [x * 0.296, 0.697, 2.24], 0.131, steel)
    bar([x * 0.296, 0.697, 2.24], [x * 0.296, 0.696, 2.253], 0.095, dark)
  }
}
function wagon(b, lights, rear, index) {
  const { box, bar, add } = b
  add('frame', carbon)
  add('sump', steel)
  box(carbon, 0, 0.698, -2.216, 2.08, 0.233, 0.353)
  box(dark, 0, 1.082, -2.282, 1.762, 0.442, 0.123)
  for (let i = -3; i <= 3; i++) box(steel, i * 0.142, 1.079, -2.353, 0.046, 0.328, 0.031)
  box(dark, 0, 0.694, 2.21, 2.044, 0.23, 0.291)
  box(carbon, 0, 2.17, 0.42, 1.511, 0.075, 1.814)
  for (let j = -3; j <= 3; j++) box(0x34373b, 0, 2.237, 0.43 + j * 0.281, 1.494, 0.051, 0.052)
  box(carbon, 0, 2.185, -0.53, 1.453, 0.138, 0.16)
  for (let i = -7; i <= 7; i++) lights.box(white, i * 0.087, 2.186, -0.621, 0.061, 0.079, 0.014)
  for (const x of sides) {
    numberPlate(b, x, index)
    for (const end of sides) {
      add('lip', carbon, x * 1.044, 0.54, end * 1.52, 1.6, 1, 1)
      box(carbon, x * 1.027, 1.21, end * 1.52, 0.225, 0.119, 1.277)
      bar([x * 0.473, 0.524, end * 1.52], [x * 0.981, 0.463, end * 1.52], 0.128, steel)
    }
    bar([x * 0.916, 1.435, -0.89], [x * 0.826, 2.037, -0.409], 0.121, white)
    for (const z of [0.261, 1.182, 1.933])
      bar([x * 0.925, 1.422, z], [x * 0.858, 2.04, z - 0.05], 0.133, carbon)
    bar([x * 0.753, 2.31, -0.51], [x * 0.753, 2.31, 1.348], 0.043, steel)
    for (const z of [-0.47, 1.31]) bar([x * 0.753, 2.31, z], [x * 0.753, 2.07, z], 0.046, steel)
    box(carbon, x * 1.005, 0.582, 0, 0.145, 0.095, 1.837)
    box(carbon, x * 0.993, 1.251, 0.262, 0.051, 0.055, 0.263)
    box(carbon, x * 0.976, 1.612, -0.632, 0.26, 0.061, 0.089)
    add('mirror', carbon, x * 1.128, 1.65, -0.633)
    add('headlamp', steel, x * 0.704, 1.092, -2.372, 1.21, 1.21, 1)
    lights.add('headlamp', white, x * 0.704, 1.092, -2.41, 0.87, 0.87, 0.35)
    box(carbon, x * 0.806, 1.149, 2.246, 0.221, 0.46, 0.127)
    for (let i = 0; i < 3; i++) rear.box(white, x * 0.806, 1.002 + i * 0.144, 2.319, 0.164, 0.084, 0.023)
    box(carbon, x * 0.998, 0.384, 2.1, 0.339, 0.381, 0.063)
    add('hook', 0xf24210, x * 0.532, 0.566, 2.251)
  }
}

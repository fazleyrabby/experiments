import { glove } from './gloves.js'
import * as T from 'three'
import {
  V,
  mesh,
  noiseTex,
  world,
  sun,
  group,
  rand,
  range,
  abs,
  cos,
  sin,
  PI,
  tau,
  max,
  smooth,
  geometry,
} from './core.js'
import { at, bend, len, slope } from './trail.js'

const black = 0x19181c,
  alloy = 0x45464c,
  carbon = 0x232328,
  chrome = 0xa5a6a9,
  red = 0xd72b16,
  boot = 0x272329
const sphere = new T.SphereGeometry(1, 22, 16),
  box = new T.BoxGeometry(),
  unit = V(0, 1, 0),
  cache = new Map()
function material(col) {
  if (!cache.has(col)) {
    const metal = col === chrome || col === alloy || col === black
    const m = new T.MeshPhongMaterial({
      color: col,
      specular: col === chrome ? 0xbababa : metal ? 0x414047 : 0x181617,
      shininess: metal ? 61 : 21,
    })
    m.onBeforeCompile = (shader) => {
      shader.uniforms.field = { value: noiseTex }
      shader.vertexShader =
        'varying vec3 local;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n local=position*vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz));',
        )
      shader.fragmentShader =
        'varying vec3 local; uniform sampler2D field;\n' +
        shader.fragmentShader
          .replace(
            '#include <normal_fragment_maps>',
            `
    vec2 uvw=local.xy+local.z*vec2(.71,1.);
    vec3 grit=texture2D(field,uvw*1.45).rgb-.5;
    float patina=texture2D(field,uvw*.13).r;
    float skin=smoothstep(.12,.23,diffuse.r);
    normal=normalize(normal+grit*(.24-.11*skin));
    diffuseColor.rgb*=.69+.42*patina+.4*grit.g;
    diffuseColor.rgb*=.86+.14*smoothstep(.0,.012,abs(local.y));
   `,
          )
          .replace(
            '#include <opaque_fragment>',
            `
    vec3 refl=reflect(-normalize(vViewPosition),normal);
    float rim=pow(clamp(1.-dot(normal,normalize(vViewPosition)),0.,1.),3.);
    outgoingLight+=vec3(.65,.79,.98)*(.042*rim+.015*smoothstep(.43,.72,refl.y))*(1.-skin);
    #include <opaque_fragment>
   `,
          )
    }
    cache.set(col, m)
  }
  return cache.get(col)
}
function solid(g, geo, col, x = 0, y = 0, z = 0) {
  const obj = mesh(g, geo, material(col), true)
  obj.position.set(x, y, z)
  return obj
}
function oval(g, col, p, w, h, d) {
  const obj = solid(g, sphere, col, ...p)
  obj.scale.set(w, h, d)
  return obj
}
function block(g, col, p, w, h, d) {
  const obj = solid(g, box, col, ...p)
  obj.scale.set(w, h, d)
  return obj
}
function strut(g, col, a, b, r, r2 = r, n = 12) {
  const dir = V(...b).sub(V(...a)),
    mid = V(...a).lerp(V(...b), 0.5)
  const obj = solid(g, new T.CylinderGeometry(r2, r, dir.length(), n), col, ...mid.toArray())
  obj.quaternion.setFromUnitVectors(unit, dir.normalize())
  return obj
}
function hose(g, col, r, ...points) {
  return solid(
    g,
    new T.TubeGeometry(new T.CatmullRomCurve3(points.map((p) => V(...p))), 22, r, 8, false),
    col,
  )
}
function wheel(g, z, close = false) {
  const hub = group(g, 0, 0.365, z)
  for (const [r, t, c] of [
    [0.329, 0.037, 0x181619],
    [0.292, 0.015, carbon],
    [0.305, 0.003, 0x725944],
    [0.093, 0.006, chrome],
  ]) {
    solid(hub, new T.TorusGeometry(r, t, 12, 72), c, r < 0.2 ? -0.062 : 0).rotation.y = PI / 2
  }
  strut(hub, alloy, [-0.069, 0, 0], [0.069, 0, 0], 0.024)
  for (let i = 0; i < 24; i++) {
    const a = (i * tau) / 24
    strut(hub, alloy, [i % 2 ? 0.05 : -0.05, 0, 0], [0, 0.29 * sin(a), 0.29 * cos(a)], 0.0019, 0.0019, 4)
  }
  const tread = new T.InstancedMesh(box, material(0x282629), close ? 288 : 96),
    o = new T.Object3D()
  for (let i = 0; i < tread.count; i++) {
    const a = (tau * Math.floor(i / 3)) / (tread.count / 3) + (i % 3 === 1 ? 0.024 : 0),
      k = (i % 3) - 1
    const r = 0.366 - 0.008 * abs(k)
    o.rotation.set(a, k * 0.24, -k * 0.52)
    o.position.set(k * 0.024, r * cos(a), r * sin(a))
    o.scale.set(0.021, 0.012, close ? 0.014 : 0.028)
    o.updateMatrix()
    tread.setMatrixAt(i, o.matrix)
  }
  hub.add(tread)
  return hub
}
// Loft elliptical sections around a rider's back, including the fabric hem.
function jersey(g) {
  const p = [],
    i = [],
    c = [],
    N = 28
  for (let [j, [h, w, d, z, col]] of [
    [0, 0.17, 0.123, 0.015, 0x591a12],
    [0.038, 0.196, 0.145, 0.01, 0xae2212],
    [0.06, 0.177, 0.128, 0, 0xec3919],
    [0.112, 0.185, 0.134, 0, 0xb6200f],
    [0.26, 0.184, 0.14, -0.015, red],
    [0.38, 0.216, 0.148, -0.02, 0xe6371b],
    [0.46, 0.228, 0.142, -0.01, red],
    [0.5, 0.199, 0.119, 0, red],
    [0.546, 0.093, 0.087, 0, black],
  ].entries()) {
    for (let a = 0; a < N; a++) {
      const b = (a * tau) / N,
        t = 1 + 0.022 * sin(b * 7 + j)
      p.push(w * t * cos(b), h, z + d * t * sin(b))
      c.push(...new T.Color(col).toArray())
      const l = j * N + a,
        k = j * N + ((a + 1) % N)
      if (j) i.push(l - N, l, k, k, k - N, l - N)
    }
  }
  const geo = geometry(p, c, i)
  geo.computeVertexNormals()
  mesh(g, geo, new T.MeshPhongMaterial({ vertexColors: true, side: T.DoubleSide }), true)
}
function cyclist() {
  const bike = group(world),
    body = group(bike),
    back = wheel(bike, 0.61),
    front = wheel(bike, -0.61)
  const crank = group(bike, 0, 0.37, 0.09)
  for (const side of [-1, 1]) {
    const x = side * 0.069
    strut(bike, 0xd6833e, [x, 0.36, -0.61], [x, 1.02, -0.38], 0.028)
    strut(bike, black, [x, 0.36, -0.61], [x, 0.74, -0.478], 0.038)
    strut(bike, red, [x, 0.365, 0.61], [x, 0.36, 0.09], 0.018)
    strut(bike, red, [x, 0.365, 0.61], [0, 0.765, 0.22], 0.018)
    strut(crank, alloy, [x, 0, 0], [x, 0.07 * side, 0.152 * side], 0.017)
    block(crank, carbon, [x * 1.45, 0.07 * side, 0.152 * side], 0.105, 0.024, 0.094)
    hose(bike, black, 0.007, [0.29 * side, 1.04, -0.42], [side * 0.13, 0.94, -0.57], [0, 0.88, -0.39])
  }
  strut(bike, carbon, [0, 0.33, 0.09], [0, 0.92, 0.26], 0.028)
  strut(bike, 0xff4a11, [0, 0.36, 0.09], [0, 0.85, -0.435], 0.05, 0.037)
  strut(bike, red, [0, 0.74, 0.207], [0, 0.89, -0.418], 0.037)
  strut(bike, black, [-0.396, 1.054, -0.409], [0.396, 1.054, -0.409], 0.018)
  oval(bike, black, [0, 0.927, 0.22], 0.084, 0.036, 0.146)
  const torso = group(body, 0, 1.01, 0.215)
  jersey(torso)
  const head = group(torso, 0, 0.685, -0.085)
  head.rotation.x = 0.62
  oval(head, 0x814426, [0, -0.028, 0], 0.09, 0.131, 0.092)
  oval(head, black, [0, 0.012, 0], 0.126, 0.123, 0.148)
  oval(head, 0x1587ba, [0, 0.044, 0.007], 0.134, 0.107, 0.156)
  oval(head, 0x093965, [0, 0.004, 0.008], 0.136, 0.036, 0.156)
  for (let x of [-0.079, 0, 0.079])
    oval(head, 0x102334, [x, 0.098, 0.088], 0.021, 0.033, 0.049).rotation.x = 0.6
  block(head, 0x063e5e, [0, 0.061, -0.137], 0.232, 0.019, 0.162)
  oval(body, boot, [0, 0.99, 0.247], 0.178, 0.124, 0.161)
  const limbs = []
  for (let side of [-1, 1]) {
    const arm = group(body),
      leg = group(body)
    const elbow = [side * 0.353, 1.255, -0.073],
      hand = [side * 0.339, 1.056, -0.409]
    strut(arm, 0x27242a, elbow, hand, 0.056, 0.033)
    oval(arm, black, hand, 0.052, 0.05, 0.059)
    oval(arm, 0xc12710, elbow, 0.076, 0.078, 0.076)
    const sleeve = strut(arm, red, [0, 0, 0], [0, 1, 0], 0.095, 0.072)
    const thigh = strut(leg, 0x26212a, [0, 0, 0], [0, 1, 0], 0.101, 0.078)
    const calf = strut(leg, 0x9b5736, [0, 0, 0], [0, 1, 0], 0.063, 0.04)
    const knee = oval(leg, black, [0, 0, 0], 0.081, 0.118, 0.092)
    const sock = strut(leg, black, [0, 0, 0], [0, 1, 0], 0.058, 0.047)
    const shoe = oval(leg, 0x32292a, [0, 0, 0], 0.068, 0.055, 0.132)
    function fit(m, a, b) {
      m.position.copy(a).lerp(b, 0.5)
      m.scale.y = a.distanceTo(b)
      m.quaternion.setFromUnitVectors(unit, b.clone().sub(a).normalize())
    }
    limbs.push((angle, bob) => {
      const foot = V(
        0.117 * side,
        0.438 + side * (0.07 * cos(angle) - 0.152 * sin(angle)),
        0.118 + side * (0.152 * cos(angle) + 0.07 * sin(angle)),
      )
      const hip = V(0.094 * side, 0.98 + bob, 0.229)
      const kn = foot.clone().lerp(hip, 0.51)
      kn.z -= Math.sqrt(max(0.021, 0.171 - hip.distanceToSquared(foot) * 0.25))
      kn.x += side * 0.042
      fit(thigh, hip, kn)
      fit(calf, kn, foot)
      fit(sock, kn.clone().lerp(foot, 0.49), foot)
      shoe.position.copy(foot)
      knee.position.copy(kn)
      fit(
        sleeve,
        V(0.187 * side, 0.446, 0)
          .applyEuler(torso.rotation)
          .add(torso.position),
        V(...elbow),
      )
    })
  }
  return (s, t) => {
    const a = at(s - 0.57 / len(s)),
      b = at(s + 0.57 / len(s)),
      d = b.clone().sub(a)
    const turn = bend(s),
      lean = turn * 6.6,
      osc = 0.019 * sin(s * 2.83)
    bike.position.copy(a).lerp(b, 0.5)
    bike.rotation.set(
      Math.atan2(d.y, Math.hypot(d.x, d.z)),
      -Math.atan(slope(s)) + 0.6 * turn,
      -lean,
      'YXZ',
    )
    front.rotation.x = back.rotation.x = -s * 3.12
    torso.rotation.x = -0.71 - 0.065 * cos(s * 0.94)
    torso.rotation.z = lean * 0.38
    torso.position.y = 1.02 + osc
    const angle = 0.144 * sin(t * 4)
    crank.rotation.x = angle
    for (let move of limbs) move(angle, osc)
  }
}
function dust() {
  const particles = [],
    map = document.createElement('canvas')
  map.width = map.height = 128
  const ctx = map.getContext('2d'),
    grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  grad.addColorStop(0, '#fff')
  grad.addColorStop(0.5, '#ffffff70')
  grad.addColorStop(1, '#ffffff00')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 128, 128)
  const tex = new T.CanvasTexture(map)
  for (let j = 0; j < 48; j++) {
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        map: tex,
        color: 0xffd19a,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        fog: false,
      }),
    )
    world.add(sprite)
    particles.push([sprite, rand(), range(-1, 1), range(0.2, 1.1)])
  }
  return (s, t) => {
    for (let [sprite, start, x, y] of particles) {
      let f = (t * 1.19 + start) % 1,
        trail = s - (0.57 + f * 7.1) / len(s)
      sprite.position.copy(at(trail, x * f * 1.08)).add(V(0, 0.1 + f * y * 0.83, 0))
      sprite.scale.setScalar(0.19 + f * (0.97 + y))
      sprite.material.opacity = (1 - f) * (0.081 + abs(bend(trail)) * 1.96)
    }
  }
}
export function chase() {
  const update = cyclist(),
    spray = dust()
  return (s, t) => {
    const lead = s + (7.85 + 1.83 * sin(s * 0.069) - abs(bend(s)) * 17) / len(s + 3)
    update(lead, t)
    spray(lead, t)
  }
}

// A separate lens keeps the bars at the edge of both widescreen and portrait frames.
export function cockpit() {
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(61, 1, 0.01, 5),
    light = new T.DirectionalLight(0xffebcf, 3.45)
  scene.add(light, new T.HemisphereLight(0xe1ecff, 0xceb29e, 1.48))
  const rig = group(scene),
    fork = group(rig, 0, -0.838, -0.34)
  const tyre = wheel(fork, -0.12, true)
  const rust = 0xcc4c1d
  for (let side of [-1, 1]) {
    const x = (n) => n * side
    strut(rig, alloy, [x(0.069), -0.42, -0.45], [x(0.069), -0.05, -0.077], 0.034)
    strut(rig, 0xc28a44, [x(0.069), -0.23, -0.27], [x(0.069), -0.05, -0.077], 0.026)
    strut(rig, black, [x(0.069), -0.08, -0.08], [x(0.069), -0.047, -0.08], 0.036)
    strut(
      rig,
      side === 1 ? 0x187bd4 : 0x51515a,
      [x(0.069), -0.046, -0.08],
      [x(0.069), -0.036, -0.08],
      0.024,
    )
    hose(
      rig,
      black,
      0.0168,
      [0, 0, 0],
      [x(0.098), 0, 0.004],
      [x(0.178), 0.018, 0.012],
      [x(0.39), 0.023, 0.043],
    )
    strut(rig, carbon, [x(0.028), 0, 0], [x(0.162), 0.015, 0.011], 0.019, 0.014, 24)
    strut(rig, alloy, [x(0.215), 0.019, 0.019], [x(0.235), 0.019, 0.021], 0.022, 0.022, 28)
    strut(rig, 0x111116, [x(0.25), 0.021, 0.021], [x(0.402), 0.023, 0.045], 0.021, 0.021)
    for (let j = 0; j < 8; j++) {
      const a = 0.242 + j * 0.005
      strut(rig, j === 0 ? rust : black, [x(a), 0.02, 0.023], [x(a + 0.002), 0.02, 0.0235], 0.022, 0.022)
    }
    block(rig, black, [x(0.227), 0.014, -0.008], 0.054, 0.034, 0.062)
    hose(
      rig,
      chrome,
      0.006,
      [x(0.227), 0.026, -0.026],
      [x(0.251), 0.026, -0.054],
      [x(0.298), 0.02, -0.034],
      [x(0.318), 0.015, -0.04],
    )
    hose(
      rig,
      black,
      0.004,
      [x(0.231), 0.017, -0.027],
      [x(0.191), 0.039, -0.124],
      [x(0.038), side * 0.031, -0.19],
      [-x(0.08), -0.099, -0.237],
      [0, -0.32, -0.4],
    )
    hose(
      rig,
      0x2b2a29,
      0.0025,
      [x(0.26), 0.012, -0.01],
      [x(0.14), 0.018, -0.158],
      [0, -0.05, -0.177],
      [x(0.06), -0.19, -0.287],
    )
    glove(rig, side)
  }
  for (let side of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const x = (0.046 + j * 0.005) * side
      strut(
        rig,
        j === 0 ? 0xaca794 : 0x615957,
        [x, 0.002, 0],
        [x + 0.0015 * side, 0.002, 0],
        0.019,
        0.019,
        24,
      )
    }
  }
  strut(rig, 0xdc5520, [0, -0.27, 0.041], [0, -0.043, -0.079], 0.053, 0.044)
  strut(rig, black, [0, -0.08, -0.074], [0, 0.012, -0.074], 0.034)
  strut(rig, alloy, [0, 0.013, -0.074], [0, 0.015, -0.074], 0.021)
  strut(rig, black, [0, 0.016, -0.074], [0, 0.018, -0.074], 0.009, 0.009, 6)
  block(rig, carbon, [0, -0.005, -0.035], 0.066, 0.039, 0.079)
  block(rig, alloy, [0, 0, 0.006], 0.065, 0.044, 0.026)
  for (let x of [-0.024, 0.024])
    for (let y of [-0.014, 0.014]) {
      strut(rig, chrome, [x, y, 0.018], [x, y, 0.023], 0.005)
      strut(rig, black, [x, y, 0.023], [x, y, 0.024], 0.003, 0.003, 6)
    }
  const wrapPosition = new T.Vector3(),
    wrapOrientation = new T.Quaternion()
  const wheelRate = (Math.round((3.17 * 320) / tau) * tau) / 320
  function pose(s, D) {
    const turn = bend(s + 1)
    rig.position.set(
      0.019 * sin(s * 0.76) - 0.22 * turn,
      -D * Math.tan((cam.fov * PI) / 360) * (0.815 + 0.018 * sin(1.82 * s) + 0.008 * cos(5.4 * s)),
      -D,
    )
    rig.rotation.set(
      0.041 * sin(1.55 * s),
      -turn * 1.53 + 0.019 * sin(s * 1.81),
      -turn * 1.13 + 0.017 * cos(s * 1.13),
    )
  }
  return (renderer, camera, s, local = s, blend = 0) => {
    const a = camera.aspect
    cam.aspect = a
    cam.fov = 59 + 39 * smooth(1.52, 0.54, a)
    cam.updateProjectionMatrix()
    const D = 0.67 + 0.058 * smooth(1.35, 0.5, a)
    // Blend poses at the cloud crossing. Blending distances would replay
    // every bump in reverse during the last second of the descent.
    if (blend > 0) {
      pose(local, D)
      wrapPosition.copy(rig.position)
      wrapOrientation.copy(rig.quaternion)
    }
    pose(s, D)
    if (blend > 0) {
      rig.position.lerp(wrapPosition, blend)
      rig.quaternion.slerp(wrapOrientation, blend)
    }
    tyre.rotation.x = -wheelRate * s
    light.position.copy(sun).applyQuaternion(camera.quaternion.clone().invert())
    renderer.clearDepth()
    renderer.render(scene, cam)
  }
}

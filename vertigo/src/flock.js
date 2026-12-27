import * as T from 'three'
import { V, range, rand, cos, sin, tau, world, mesh, group, geometry, noiseTex } from './core.js'
import { at, half, ground, center } from './trail.js'

// Assemble the flock into one draw per pasture, including the small wool curls.
function pasture(start, side, count) {
  const parts = []
  const add = (p, w, h, d, tint, tilt = 0, yaw = 0) => parts.push({ p, w, h, d, tint, tilt, yaw })
  for (let i = 0; i < count; i++) {
    const s = start + i * 1.65 + range(-0.29, 0.29)
    const u = (half(s) + range(0.95, 2.56)) * side
    const anchor = at(s, u),
      yaw = range(-1.18, 1.18) + (i % 4 === 0 ? Math.PI : 0),
      k = range(0.76, 1.07)
    const spot = (x, y, z) =>
      V(x, y, z)
        .multiplyScalar(k)
        .applyAxisAngle(V(0, 1, 0), yaw)
        .add(anchor)
    const level = (p) => ground(-p.z, p.x - center(-p.z))
    const foot = []
    for (let x of [-0.132, 0.132])
      for (let z of [-0.29, 0.29]) {
        const p = spot(x, 0, z)
        p.y = level(p)
        foot.push(p)
      }
    const base = foot.reduce((a, p) => a + p.y, 0) * 0.25
    const pitch = Math.atan2(foot[0].y - foot[1].y + foot[2].y - foot[3].y, k * 1.16)
    const body = V(anchor.x, base + 0.53 * k, anchor.z)
    const local = (x, y, z) =>
      V(x, y, z)
        .multiplyScalar(k)
        .applyEuler(new T.Euler(pitch, yaw, 0, 'YXZ'))
        .add(body)
    for (let p of foot) {
      const h = Math.max(0.12, body.y - p.y)
      add(p.clone().add(V(0, h * 0.47, 0)), 0.045, h * 0.62, 0.047, 0x665849)
      add(p.clone().add(V(0, 0.033, 0)), 0.05, 0.054, 0.061, 0x241d18)
    }
    const wool = i % 3 ? 0xeee5ce : 0xd7cdb6
    add(body, 0.29 * k, 0.29 * k, 0.52 * k, wool, pitch, yaw)
    for (let n = 0; n < 47; n++) {
      let a = rand() * tau,
        z = range(-0.41, 0.41),
        r = 0.222 * Math.sqrt(1 - (z * z) / 0.22),
        b = range(0.061, 0.108) * k
      add(local(cos(a) * r, sin(a) * r, z), b, b, b * 1.25, wool, pitch, yaw)
    }
    const y = rand() < 0.62 ? -0.13 : 0.16
    add(local(0, y * 0.65, -0.419), 0.176 * k, 0.19 * k, 0.218 * k, wool, pitch, yaw)
    add(local(0, y, -0.571), 0.119 * k, 0.164 * k, 0.143 * k, 0x493d31, pitch - 0.52, yaw)
    add(local(0, y - 0.096, -0.637), 0.083 * k, 0.085 * k, 0.114 * k, 0x362c24, pitch, yaw)
    for (let side of [-1, 1]) {
      add(local(0.131 * side, y + 0.096, -0.523), 0.116 * k, 0.041 * k, 0.065 * k, 0x4f4236, pitch, yaw)
      add(local(0.103 * side, y + 0.03, -0.619), 0.021, 0.021, 0.023, 0x181516)
    }
  }
  const mat = new T.MeshLambertMaterial()
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.field = { value: noiseTex }
    shader.fragmentShader =
      'uniform sampler2D field;\n' +
      shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `
    vec3 fleck=texture2D(field,(vViewPosition.xy+.64*vViewPosition.z)*.145).rgb;
    normal=normalize(normal+(fleck-.5)*.59);
    diffuseColor.rgb*=.81+.29*fleck.r;
  `,
      )
  }
  const m = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), mat, parts.length)
  const obj = new T.Object3D()
  parts.forEach(({ p, w, h, d, tint, tilt, yaw }, i) => {
    obj.position.copy(p)
    obj.scale.set(w, h, d)
    obj.rotation.set(tilt, yaw, 0, 'YXZ')
    obj.updateMatrix()
    m.setMatrixAt(i, obj.matrix)
    m.setColorAt(i, new T.Color(tint))
  })
  m.castShadow = m.receiveShadow = true
  m.userData.patch = [start + count * 1.65, 110]
  world.add(m)
}
export function wildlife() {
  pasture(104, -1, 7)
  pasture(218, 1, 12)
  pasture(247, -1, 5)
  pasture(296, 1, 11)
  const birds = []
  const wing = geometry(
    [0, 0, -0.13, 0.35, 0.085, -0.17, 0.83, 0.025, 0.1, 0.35, 0.062, 0.08, 0, 0, 0.14],
    null,
    [0, 1, 3, 0, 3, 4, 1, 2, 3],
  )
  const mat = new T.MeshBasicMaterial({ side: T.DoubleSide, color: 0x232430 })
  for (let j = 0; j < 19; j++) {
    const pivot = group(world)
    const l = mesh(pivot, wing, mat),
      r = mesh(pivot, wing, mat)
    l.scale.x = -1
    const angle = range(0, tau),
      radius = range(10, 28),
      s = 69 + Math.floor(j / 6) * 88
    birds.push((t) => {
      const a = angle + t * 0.26
      pivot.position.set(
        (j % 2 ? -46 : 41) + cos(a) * radius,
        -0.39 * s + 4 + 7 * sin(a * 0.5 + j),
        -s + sin(a) * radius,
      )
      pivot.rotation.set(0, -a - 0.5 * Math.PI, -0.27, 'YXZ')
      l.rotation.z = 0.13 + 0.28 * sin(14 * t + j) * Math.max(0, sin(a * 4))
      r.rotation.z = -l.rotation.z
    })
  }
  return (t) => birds.forEach((update) => update(t))
}

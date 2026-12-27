import * as T from 'three'
import { V, group, mesh, noiseTex, tau, sin, cos } from './core.js'

// Millimetres relative to the grip axis. X points to the bar end, Z towards
// the rider. A mirrored parent keeps the anatomical thumb on the inboard side.
function textile(color, gloss = 0x111216) {
  const mat = new T.MeshPhongMaterial({ color, specular: gloss, shininess: 14, side: T.DoubleSide })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.fibres = { value: noiseTex }
    shader.vertexShader =
      'varying vec3 glovePoint;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n glovePoint=position;',
      )
    shader.fragmentShader =
      'uniform sampler2D fibres; varying vec3 glovePoint;\n' +
      shader.fragmentShader
        .replace(
          '#include <normal_fragment_maps>',
          `
        vec2 p=glovePoint.xz+glovePoint.y*vec2(.43,.71);
        vec3 yarn=texture2D(fibres,p*.0032).rgb-.5;
        float nap=texture2D(fibres,p*.00054).r;
        normal=normalize(normal+.14*yarn);
        diffuseColor.rgb*=(.9+.20*nap+.33*yarn.r)*(.68+.32*smoothstep(-18.,34.,glovePoint.y));
      `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
        float rim=1.-abs(dot(normal,normalize(vViewPosition)));
        outgoingLight+=vec3(.022,.025,.031)*rim*rim;
        #include <opaque_fragment>
      `,
        )
  }
  return mat
}
const fabric = textile(0x393c40),
  finger = textile(0x2a2d32),
  edging = textile(0x16181c)
const patch = textile(0x484c51),
  stripe = textile(0xdc5823),
  thread = textile(0x777878)
const sleeve = textile(0x262933),
  skin = textile(0xb67651, 0x090707)

// Sweep connected cross sections along each joint chain. The same surface
// evaluator places the seams and padding directly on top of the fabric.
function form(parent, sections, material, exponent = 0.84, reference = V(1, 0, 0)) {
  const curve = new T.CatmullRomCurve3(sections.map(([x, y, z]) => V(x, y, z)))
  const radii = new T.CatmullRomCurve3(
    sections.map(([, , , w, h], i) => V(w, h, i)),
    false,
    'catmullrom',
    0.42,
  )
  const count = sections.length - 1
  const pow = (x) => Math.sign(x) * Math.abs(x) ** exponent
  function surface(t, angle, offset = 0) {
    const axis = curve.getTangent(t)
    const up = axis.clone().cross(reference).normalize()
    const across = up.clone().cross(axis)
    const r = radii.getPoint(t)
    return curve
      .getPoint(t)
      .addScaledVector(across, (r.x + offset) * pow(cos(angle)))
      .addScaledVector(up, (r.y + offset) * pow(sin(angle)))
  }
  function panel(mat, start = 0, end = count, from = 0, to = tau, offset = 0) {
    const positions = [],
      indices = []
    const rows = Math.max(4, Math.ceil((end - start) * 5)),
      cols = Math.max(5, Math.ceil(((to - from) / tau) * 36))
    const closed = from === 0 && to === tau
    const stride = closed ? cols : cols + 1
    for (let i = 0; i <= rows; i++) {
      for (let j = 0; j < stride; j++) {
        const t = (start + ((end - start) * i) / rows) / count
        positions.push(...surface(t, from + ((to - from) * j) / cols, offset).toArray())
        if (i && j < cols) {
          const a = (i - 1) * stride + j,
            b = (i - 1) * stride + ((j + 1) % stride)
          indices.push(a, b, a + stride, b, b + stride, a + stride)
        }
      }
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    mesh(parent, geo, mat)
  }
  function seam(mat, radius, path) {
    const points = path.map(([s, a]) => surface(s / count, a, 0.6))
    mesh(parent, new T.TubeGeometry(new T.CatmullRomCurve3(points), 24, radius, 6, false), mat)
  }
  panel(material)
  return { panel, seam }
}

export function glove(rig, side) {
  const hand = group(rig, side * 0.333, 0.022, 0.034)
  hand.scale.set(0.001 * side, 0.001, 0.001)
  hand.rotation.y = -side * 0.157

  // Broad metacarpals taper into the wrist. The short distal end sits
  // inside the knuckles, with a hollow underneath for the rubber grip.
  const back = form(
    hand,
    [
      [0, 31, -14, 34, 3],
      [0, 34, -8, 44, 10],
      [0, 34, 2, 47, 12],
      [1, 32, 16, 48, 16],
      [3, 26, 30, 47, 22],
      [7, 19, 43, 43, 24],
      [13, 12, 56, 39, 25],
      [21, 6, 70, 37, 25],
      [29, 0, 83, 36, 26],
      [35, -4, 92, 32, 23],
    ],
    fabric,
    0.78,
  )
  back.panel(patch, 2.25, 5.6, 0.88, 2.27, 0.38)
  back.seam(edging, 1.1, [
    [2.1, 0.34],
    [2.4, 0.88],
    [2.8, 1.53],
    [2.65, 2.19],
    [2.5, 2.69],
  ])
  back.seam(thread, 0.36, [
    [2.35, 0.41],
    [2.65, 0.88],
    [3.05, 1.53],
    [2.9, 2.19],
    [2.75, 2.68],
  ])
  for (const a of [0.86, 2.28])
    back.seam(edging, 0.87, [
      [2.65, a],
      [4, a],
      [5.35, a],
      [6.6, a],
    ])
  back.panel(edging, 6.15, 8.8, 0, tau, 2.1)
  back.panel(stripe, 6.6, 7.04, 0, tau, 2.55)
  back.panel(finger, 7.12, 8.4, 0.55, 2.88, 2.7)
  back.panel(edging, 8.38, 8.75, 0, tau, 3.05)

  // Three independently tapered fingers wrap under the 42 mm grip.
  for (const [x, w, reach, h] of [
    [-11, 12.7, 1, 0],
    [13, 12, 0.96, -1],
    [35, 10.8, 0.83, -4],
  ]) {
    const digit = form(
      hand,
      [
        [x, 33 + h, 12, w * 0.77, 9],
        [x, 37 + h, 0, w, 15],
        [x, 33 + h, -15, w, 13],
        [x, 21 + h, -26, w * 0.96, 11],
        [x, 4, -32, w * 0.91, 10],
        [x, -12, -29, w * 0.89, 9.6],
        [x - 1, -24, -18 * reach, w * 0.85, 9],
        [x - 2, -29, -3 - (1 - reach) * 60, w * 0.66, 7],
        [x - 2, -29, 2 - (1 - reach) * 60, 0.25, 0.25],
      ],
      finger,
    )
    digit.panel(patch, 0.65, 3.12, 3.61, 5.81, 0.56)
    digit.seam(edging, 0.72, [
      [2.72, 3.67],
      [2.85, 4.67],
      [2.72, 5.76],
    ])
  }

  // The brake finger reaches forward, curling down over the lever blade.
  const index = form(
    hand,
    [
      [-30, 33, 13, 10, 10],
      [-34, 36, 0, 13, 14],
      [-37, 34, -16, 12.5, 12],
      [-41, 26, -37, 12, 11],
      [-43, 19, -54, 11.2, 10.7],
      [-44, 12, -68, 10.7, 10],
      [-44, 1, -78, 10.2, 9.3],
      [-44, -11, -80, 9.4, 8.5],
      [-44, -17, -80, 6.8, 6.2],
      [-44, -20, -81, 0.2, 0.2],
    ],
    finger,
  )
  index.panel(patch, 0.64, 3.73, 3.6, 5.87, 0.54)
  index.panel(patch, 4.13, 5.45, 3.76, 5.62, 0.36)
  for (const t of [3.74, 4.04, 5.6])
    index.seam(edging, 0.69, [
      [t, 3.6],
      [t + 0.12, 4.7],
      [t, 5.84],
    ])

  // Opposing thumb follows the near side of the grip and disappears below it.
  const thumb = form(
    hand,
    [
      [-15, 16, 46, 12, 12],
      [-23, 15, 36, 19, 16],
      [-31, 7, 30, 18, 15],
      [-38, -5, 29, 15, 13],
      [-42, -18, 24, 13, 12],
      [-43, -27, 13, 12, 11],
      [-44, -31, 1, 11, 10],
      [-44, -31, -7, 8, 7],
      [-44, -30, -12, 0.3, 0.3],
    ],
    finger,
  )
  thumb.seam(edging, 0.76, [
    [1.1, 2.64],
    [2, 2.6],
    [3.3, 2.27],
    [4.3, 2.17],
    [5.2, 2.22],
  ])

  form(
    hand,
    [
      [24, 3, 77, 33, 23],
      [35, -4, 94, 34, 25],
      [55, -17, 121, 38, 30],
      [91, -41, 166, 46, 39],
      [174, -101, 250, 57, 53],
      [260, -170, 323, 63, 62],
    ],
    skin,
  )
  form(
    hand,
    [
      [96, -45, 171, 47, 41],
      [102, -49, 177, 51, 45],
      [126, -67, 203, 57, 51],
      [185, -110, 264, 66, 59],
      [282, -180, 350, 78, 70],
    ],
    sleeve,
  )
}

import * as T from 'three'
import { noiseTex, range, rand, tau } from './core.js'

export function granite() {
  const mat = new T.MeshLambertMaterial()
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.field = { value: noiseTex }
    shader.vertexShader =
      'varying vec3 P;varying float ao;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
  #include <begin_vertex>
  P=(instanceMatrix*vec4(position,1.)).xyz;
  ao=clamp(.6+.74*(P.y-instanceMatrix[3].y)/length(instanceMatrix[1].xyz),.14,1.);
  `,
      )
    shader.fragmentShader =
      `
   varying vec3 P;varying float ao;uniform sampler2D field;
   float n(vec2 p){return texture2D(field,(p+.5)/512.).r;}
   float fb(vec2 p){return n(p)*.51+n(p*2.17)*.27+n(p*4.49)*.14+n(p*9.35)*.08;}
  ` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
    #include <color_fragment>
    vec2 q=P.xz+P.y*vec2(.51,1.76);
    float a=fb(q*2.2),b=fb(q*20.),m=n(q*125.);
    float grain=fb(vec2(q.x+q.y*.42,P.y*8.+P.x*1.2+P.z*2.1)+a*4.);
    float cracks=smoothstep(.0,.065,abs(grain-.51));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.098,.108,.031),smoothstep(.65,.76,a*.6+.4*b));
    diffuseColor.rgb*=ao*(.24+1.37*smoothstep(.18,.81,.48*a+.52*b))*(.68+.32*cracks)*(.65+.7*m);
   `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
    normal=normalize(normal+(texture2D(field,q*.028).rgb-.5)*.82+(texture2D(field,q*.19).rgb-.5)*.61);
   `,
        )
  }
  return mat
}

// Crossed boughs, each made of hundreds of small sprays and leaves.
export function foliage() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const ctx = c.getContext('2d')
  for (let j = 0; j < 95; j++) {
    let a = range(0, tau),
      r = rand() ** 0.56 * 109,
      x = 128 + Math.cos(a) * r,
      y = 128 + Math.sin(a) * r
    ctx.strokeStyle = '#574c32'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(128, 128)
    ctx.lineTo(x, y)
    ctx.stroke()
    for (let i = 0; i < 22; i++) {
      const k = range(0.34, 1.13),
        l = range(44, 97) * (1 - y * 0.0014)
      ctx.fillStyle = 'hsl(74,13%,' + l + '%)'
      ctx.beginPath()
      ctx.ellipse(x + range(-18, 18), y + range(-18, 18), k * 6, k * 2.8, range(0, tau), 0, tau)
      ctx.fill()
    }
  }
  const map = new T.CanvasTexture(c)
  const mat = new T.MeshLambertMaterial({
    map,
    alphaTest: 0.33,
    side: T.DoubleSide,
    alphaToCoverage: true,
  })
  const geo = new T.BufferGeometry(),
    p = [],
    uv = [],
    idx = []
  for (let j = 0; j < 3; j++) {
    const plane = new T.PlaneGeometry(2.9, 2.8)
    if (j === 1) plane.rotateY(1.57)
    if (j === 2) plane.rotateX(-1.57)
    p.push(...plane.attributes.position.array)
    uv.push(...plane.attributes.uv.array)
    idx.push(...plane.index.array.map((x) => x + j * 4))
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return [geo, mat]
}

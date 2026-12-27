import * as T from 'three'
export const V = (...v) => new T.Vector3(...v),
  { sin, cos, PI, abs, max, min, pow, sqrt, floor, exp } = Math,
  tau = 2 * PI
let seed = 497
export function rand() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
}
export const range = (a, b) => a + rand() * (b - a),
  pick = (a) => a[floor(rand() * a.length)],
  sat = (x) => min(1, max(0, x)),
  mix = (a, b, t) => a + (b - a) * t
export function smooth(a, b, x) {
  let f = sat((x - a) / (b - a))
  return f * f * (3 - 2 * f)
}
const data = Uint8Array.from({ length: 512 * 512 * 4 }, () => floor(rand() * 256))
export const noiseTex = new T.DataTexture(data, 512, 512)
noiseTex.wrapS = noiseTex.wrapT = T.RepeatWrapping
noiseTex.magFilter = T.LinearFilter
noiseTex.minFilter = T.LinearMipmapLinearFilter
noiseTex.generateMipmaps = true
noiseTex.needsUpdate = true
export function noise(x, y) {
  let a = floor(x),
    b = floor(y),
    f = smooth(0, 1, x - a),
    g = smooth(0, 1, y - b)
  const n = (u, v) => data[((u & 511) + 512 * (v & 511)) * 4] / 255
  return mix(mix(n(a, b), n(a + 1, b), f), mix(n(a, b + 1), n(a + 1, b + 1), f), g)
}
export const sun = V(-0.76, 0.87, 0.38).normalize(),
  world = new T.Scene(),
  clock = { value: 0 }
world.fog = new T.FogExp2(0xb4d4ef, 0.005)
export const common = `
uniform sampler2D field;
uniform float time;
uniform vec3 sun;
float n(vec2 p){return texture2D(field,(p+.5)/512.).r;}
float fb(vec2 p){return n(p)*.53+n(p*2.17)*.27+n(p*4.49)*.135+n(p*9.35)*.065;}
vec3 air(vec3 col,vec3 pos){
 vec3 v=pos-cameraPosition; float d=length(v);
 float f=1.-exp(-max(0.,d-14.)*.00148);
 vec3 haze=mix(vec3(.59,.735,.885),vec3(.72,.83,.92),smoothstep(150.,1600.,d));
 return mix(col,haze,f);
}
`
export function uniforms(extra = {}) {
  return { field: { value: noiseTex }, sun: { value: sun }, time: clock, ...extra }
}
export function mesh(parent, geo, mat, shadow = false) {
  const m = new T.Mesh(geo, mat)
  parent.add(m)
  m.castShadow = shadow
  m.receiveShadow = true
  return m
}
export function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  parent.add(g)
  g.position.set(x, y, z)
  return g
}
export function geometry(p, c, i, uv) {
  const geo = new T.BufferGeometry()
  for (const [key, list, size] of [
    ['position', p, 3],
    ['color', c, 3],
    ['uv', uv, 2],
  ])
    if (list) geo.setAttribute(key, new T.Float32BufferAttribute(list, size))
  if (i) geo.setIndex(i)
  return geo
}
export function sky() {
  const dome = mesh(
    world,
    new T.SphereGeometry(2500, 40, 20),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: uniforms(),
      vertexShader: `varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,
      fragmentShader:
        common +
        `
 varying vec3 ray;
 float clouds(vec2 p){
   float w=fb(p*.42);
   return fb(p+vec2(w*1.2,0.))*.62+.25*w+.13*fb(p*9.);
 }
 void main(){
   vec3 r=normalize(ray);
   float h=max(.0,r.y+.125);
   float g=pow(max(0.,dot(r,sun)),5.);
   vec3 col=mix(vec3(.735,.856,.967),vec3(.115,.40,.735),1.-exp(-h*4.8));
   col+=g*.31;
   if(r.y>-.12){
     vec2 q=vec2(atan(r.x,-r.z),r.y)*vec2(12.,21.)+vec2(time*.016,18.3);
     float density=clouds(q);
     float lit=clamp(.6+4.*(density-clouds(q+vec2(-.14,.26)))+r.y,.0,1.);
     col=mix(col,mix(vec3(.54,.68,.82),vec3(1.08,1.07,1.04),lit),smoothstep(.5,.61,density)*smoothstep(-.12,.042,r.y));
     col+=.055*smoothstep(.52,.68,fb(r.xz/(.2+h)*3.));
   }
   gl_FragColor=sRGBTransferEOTF(vec4(col,1.));
 }`,
    }),
  )
  dome.frustumCulled = false
  dome.renderOrder = 1
  // Folded foothills and a mosaic of farmland below the lattice
  const land = new T.PlaneGeometry(5100, 5100, 330, 330).rotateX(-PI / 2),
    p = land.attributes.position
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i),
      z = p.getZ(i)
    p.setY(
      i,
      -765 +
        smooth(440, 1400, Math.hypot(x, z)) *
          (noise(x * 0.002, z * 0.002) * 552 +
            noise(x * 0.007, z * 0.007) * 116 +
            noise(x * 0.028, z * 0.028) * 25),
    )
  }
  land.computeVertexNormals()
  mesh(
    world,
    land,
    new T.ShaderMaterial({
      uniforms: uniforms(),
      vertexShader: `
 varying vec3 P,N; void main(){P=position;N=normal;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
      fragmentShader:
        common +
        `
 varying vec3 P,N;
 void main(){
 vec2 uv=P.xz*.021;uv+=fb(uv*.09)*3.;
 vec2 cell=floor(uv*vec2(.8,1.46));
 float f=n(cell)+.45*fb(uv*2.);
 vec3 c=mix(vec3(.085,.235,.177),vec3(.49,.52,.25),f*.8);
 c*=.48+.65*max(0.,dot(sun,N))+.22*n(uv*13.);
 float d=length(P-cameraPosition);
 gl_FragColor=sRGBTransferEOTF(vec4(mix(c,vec3(.71,.835,.93),1.-exp(-d*.00064)),1.));
 }`,
    }),
  )
}

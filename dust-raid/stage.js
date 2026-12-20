import { blowingSand } from './weather.js'
import * as T from 'three'
import { parts, noise, batch } from './model.js'

export const stages = [
  { name: 'AlUla Canyon', country: 'Saudi Arabia', finish: 3600, sun: [-0.76, 0.46, -0.48], fog: 0xffd3a3 },
  { name: 'Liwa Dunes', country: 'UAE', finish: 2760, sun: [0.32, 0.15, -0.89], fog: 0xffaa78 },
  { name: 'Zagora Pass', country: 'Morocco', finish: 4320, sun: [-0.6, 0.85, 0.35], fog: 0xe2dcca },
]
export let finish, km, lengthAt, stage
export const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x))
const { sin, cos, abs } = Math
export function center(s) {
  const d = Math.max(0, s - 55)
  if (stage === 1) return -93 * (1 - cos(d * 0.0065)) + 26 * (1 - cos(d * 0.015)) + 8 * (1 - cos(d * 0.025))
  if (stage === 2) return 33 * (cos(d * 0.012) - 1) + 16 * (cos(d * 0.025) - 1) + 5.7 * (cos(d * 0.044) - 1)
  return 49 * (1 - cos(d * 0.009)) + 17 * (1 - cos(d * 0.021)) + 7 * (1 - cos(d * 0.034))
}
export function slope(s) {
  return (center(s + 1) - center(s - 1)) * 0.5
}
export function grade(s) {
  const weight = clamp((abs(s) - 15) / 35, 0, 1)
  const start = weight ** 2 * (3 - 2 * weight)
  if (stage === 1)
    return (
      start * (6.2 * sin(s * 0.019) - 1.5 * sin(s * 0.049) + 0.29 * sin(s * 0.084) + 0.041 * cos(s * 0.34))
    )
  if (stage === 2)
    return start * (9 * sin(s * 0.012) + 1.8 * sin(s * 0.037) + 0.19 * cos(s * 0.122) + 0.066 * cos(s * 0.33))
  return (
    weight *
    weight *
    (3 - 2 * weight) *
    (4 * sin(s * 0.015) +
      1.45 * sin(s * 0.046) +
      0.28 * sin(s * 0.102) +
      0.068 * sin(s * 0.292) +
      0.028 * sin(s * 1.19))
  )
}
export function ground(x, s, offset = x - center(s)) {
  if (abs(s) < 15 && abs(offset) < 10) return 0
  const d = abs(offset)
  const sand = clamp((d - 6) / 9, 0, 1)
  const hill = Math.min(8 + 8 * clamp(s / 150, 0, 1), Math.max(d - 10, 0) * 0.21)
  if (stage === 1) {
    const wave = sin(x * 0.047 + s * 0.031 + 0.8 * sin(s * 0.02))
    return (
      grade(s) +
      0.024 * sin(x * 1.9 + 0.3 * s) +
      Math.min(16, Math.max(0, d - 8) * 0.267) * (0.77 + wave * 0.51 + 0.22 * cos(s * 0.033 - x * 0.04))
    )
  }
  return (
    grade(s) +
    0.033 * sin(x * 1.93 + s * 0.6) +
    0.013 * cos(x * 3.8 - s * 0.61) +
    0.023 * offset * clamp(1 - d / 19, 0, 1) * sin(s * 0.043) +
    sand * (0.22 + 0.13 * cos(s * 0.65 + x) + 0.07 * sin(x * 2.7 + s)) +
    hill * (0.83 + 0.42 * sin(x * 0.092 + s * 0.037) + 0.35 * cos(s * 0.074 - x * 0.021))
  )
}
export function chooseStage(id) {
  stage = id
  finish = stages[id].finish
  lengthAt = new Float32Array(finish + 1)
  for (let i = 1; i <= finish; i++)
    lengthAt[i] = lengthAt[i - 1] + Math.hypot(1, slope(i), grade(i) - grade(i - 1))
  km = (lengthAt[finish] / 1000).toFixed(1)
}
chooseStage(0)
const biome = { value: 0 }
const storm = { value: 0 }
const sunDir = new T.Vector3(-0.76, 0.46, -0.48).normalize()
const skyMat = new T.ShaderMaterial({
  side: T.BackSide,
  depthWrite: false,
  uniforms: { storm, biome, sun: { value: sunDir }, time: { value: 0 } },
  vertexShader: `varying vec3 dir;
    void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:
    noise +
    `
  varying vec3 dir;
  uniform vec3 sun;uniform float biome,storm;
  uniform float time;
  void main(){
    vec3 d=normalize(dir);
    float h=max(0.,d.y);
    float v=max(0.,dot(d,sun));
    vec3 horizon=vec3(1.,.68,.413);
    vec3 col=mix(horizon,vec3(.077,.315,.507),smoothstep(-.04,.39,h));
    col=mix(col,vec3(.012,.075,.211),smoothstep(.27,.86,h));
    if(biome==1.){
      col=mix(vec3(1.,.398,.192),vec3(.31,.153,.251),smoothstep(.015,.27,h));
      col=mix(col,vec3(.052,.066,.164),smoothstep(.25,.67,h));
    }
    if(biome==2.)col=mix(vec3(.817,.78,.694),vec3(.028,.231,.45),smoothstep(-.049,.41,h));
    vec2 p=d.xz/max(.055,h)*vec2(1.28,2.21);
    p.x+=time*.009;
    float clouds=fb(p+fb(p*2.1)*.35)*.8+.2*fb(p*4.);
    col=mix(col,biome==1.?vec3(1.,.45,.22):vec3(1.,.91,.8),smoothstep(.48,.79,clouds)*smoothstep(.035,.25,h)*.74);
    col+=vec3(1.,.66,.29)*(.39*pow(v,6.)+.91*pow(v,45.)+1.3*pow(v,350.)+4.*smoothstep(.9998,.99992,v));
    float veil=fb(d.xz*5.+vec2(-time*.19,d.y*8.));
    col=mix(col,vec3(.62,.348,.155)*(.77+.46*veil),clamp(storm*1.35,0.,1.));
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
  }`,
})
function skyScene(scene, renderer) {
  const sky = new T.Mesh(parts.sky, skyMat)
  sky.scale.setScalar(810)
  sky.renderOrder = -100
  const env = new T.Scene()
  env.add(sky)
  const target = new T.WebGLCubeRenderTarget(128, { type: T.HalfFloatType })
  const probe = new T.CubeCamera(0.1, 1200, target)
  probe.update(renderer, env)
  scene.userData.probe = target
  scene.environment = target.texture
  scene.environmentIntensity = 0.48
  scene.add(sky)
  return sky
}
const contacts = Array.from({ length: 6 }, () => new T.Vector4())
const sandMat = new T.MeshLambertMaterial()
sandMat.onBeforeCompile = (shader) => {
  shader.uniforms.biome = biome
  shader.uniforms.contacts = { value: contacts }
  shader.vertexShader =
    'varying vec3 vSand;attribute float lateral;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvSand=vec3(position.x,position.z,lateral);',
    )
  shader.fragmentShader =
    'uniform float biome;uniform vec4 contacts[6];varying vec3 vSand;\n' +
    noise +
    shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
    vec2 p=vSand.xy;
    float dist=length(vViewPosition);
    float grain=n(p*91.)-.5;
    float chips=n(p*18.)-.5;
    float blotch=fb(p*.37);
    float ripplePhase=p.y*21.+p.x*5.+8.*n(p*.4)+blotch*6.;
    float ripples=sin(ripplePhase)*.6+sin(ripplePhase*2.)*.38;
    float t=vSand.z;
    float edge=abs(t)+1.25*(blotch-.5)+.51*chips;
    float path=1.-smoothstep(6.,7.9,edge);
    float berm=smoothstep(5.6,6.41,edge)*(1.-smoothstep(6.4,7.4,edge));
    float track=t+.15*sin(p.y*.23)+.17*sin(p.y*.061);
    float grooves=abs(mod(track+.96,1.92)-.96);
    float rut=(1.-smoothstep(.16,.42,grooves))*(.46+.62*n(vec2(track*6.,p.y*.12)));
    float line=n(vec2(t*21.,p.y*.23));
    float tread=smoothstep(.41,.47,fract((p.y+abs(grooves)*.47)*6.4));
    float furrow=smoothstep(.15,.22,grooves)*(1.-smoothstep(.22,.3,grooves));
    float closeup=1.-smoothstep(6.,33.,dist);
    vec3 color=mix(vec3(.685,.339,.127),vec3(.442,.21,.092),path);
    if(biome==1.)color=mix(vec3(.96,.547,.203),vec3(.758,.335,.139),path);
    if(biome==2.)color=mix(vec3(.439,.324,.212),vec3(.276,.177,.107),path);
    color*=.73+.47*blotch+.15*n(p*.056)+.12*chips;
    color*=1.+(grain*.39+chips*.33+ripples*.046*(1.-path))*closeup;
    color*=1.+path*((.1-rut*.31)+(line-.5)*.26+.09*tread*rut*closeup)-berm*.18;
    color*=1.+.24*path*furrow*closeup+.106*ripples*closeup*(1.-path);
    float gravel=n(p*8.3+chips*.38);
    float fleck=smoothstep(.736,.875,gravel);
    float highlight=smoothstep(.74,.85,n(p*8.3+vec2(.12,-.13)+chips*.38));
    color*=1.+closeup*(.24*highlight-.61*fleck);
    float variation=fb(p*vec2(.055,.038));
    color*=.68+variation*.54+.144*blotch;
    color+=vec3(.097,.05,.029)*(1.-smoothstep(.31,.57,abs(edge-7.22)));
    // Broad chassis occlusion and four tighter contact patches.
    if(dist<125.){
      for(int i=0;i<6;i++){
        vec4 car=contacts[i];
        vec2 delta=p-car.xy;
        if(dot(delta,delta)<16.){
          vec2 q=abs(vec2(dot(delta,car.zw),dot(delta,vec2(-car.w,car.z))));
          float chassis=1.-smoothstep(.46,1.4,length(q*vec2(.79,.42)));
          vec2 wheel=(q-vec2(1.01,1.52))*vec2(2.55,1.92);
          float contactAO=1.-smoothstep(.2,1.32,length(wheel));
          color*=max(.095,1.-.76*chassis-.73*contactAO);
        }
      }
    }
    diffuseColor.rgb=color;
  `,
    )
}
const details = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
details.onBeforeCompile = (shader) => {
  shader.vertexShader =
    'varying vec3 vDetail;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvDetail=position;')
  shader.fragmentShader =
    'varying vec3 vDetail;\n' +
    noise +
    shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
    #include <color_fragment>
    vec2 detailPos=vDetail.xz+vDetail.y*vec2(.71,.93);
    float grain=n(detailPos*62.);
    float mottling=fb(detailPos*5.4);
    if(diffuseColor.g>diffuseColor.r*.59&&diffuseColor.b<diffuseColor.g*.48){
      if(mottling<.31 || grain<.12)discard;
      diffuseColor.rgb*=.48+grain*.52+mottling*.67;
    }else{
      diffuseColor.rgb*=.44+.89*mottling+.29*grain;
    }
  `,
    )
}
const cliffs = new T.MeshLambertMaterial({ vertexColors: true })
cliffs.onBeforeCompile = (shader) => {
  shader.vertexShader =
    'varying vec3 rock;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nrock=position;')
  shader.fragmentShader =
    'varying vec3 rock;\n' +
    noise +
    shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
    #include <color_fragment>
    vec2 wall=vec2(rock.x+rock.z*.67,rock.y);
    float ribs=fb(wall*vec2(.38,.031));
    float fine=fb(wall*vec2(1.12,.81)+ribs*.56);
    float strata=rock.y*.62+.65*n(rock.xz*.086)+.027*rock.x+fine*.41;
    float bed=fb(vec2(strata*.96,wall.x*.08));
    float seam=1.-smoothstep(.02,.15,abs(fract(strata*.56)-.5));
    float pit=smoothstep(.46,.75,fb(wall*vec2(.55,1.37)+bed));
    float crack=1.-smoothstep(.01,.05,abs(ribs-.41));
    float fleck=n(wall*5.);
    float ao=.38+.45*bed+.46*ribs+.39*fine-.28*seam-.27*crack-.54*pit;
    diffuseColor.rgb*=max(.11,ao)*(.68+fleck*.36);
    diffuseColor.rgb+=vec3(.18,.115,.073)*smoothstep(.6,.82,fine)*bed;
  `,
    )
}
function strip(start) {
  const g = parts.ground.clone(),
    p = g.attributes.position
  const offsets = new Float32Array(p.count)
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i),
      s = start - p.getZ(i) * 1.5
    const offset = Math.sign(u) * (Math.min(abs(u), 12) * 0.75 + Math.max(0, abs(u) - 12) ** 2.44)
    const x = center(s) + offset
    offsets[i] = offset
    p.setXYZ(i, x, ground(x, s, offset) + p.getY(i) - 0.05, -s)
  }
  // Only keep the driving surface of the Sculta solid.
  const idx = g.index.array,
    top = []
  for (let i = 0; i < idx.length; i += 3)
    if (g.attributes.normal.getY(idx[i]) > 0.9) top.push(idx[i], idx[i + 1], idx[i + 2])
  g.setIndex(top)
  g.setAttribute('lateral', new T.BufferAttribute(offsets, 1))
  g.computeVertexNormals()
  const m = new T.Mesh(g, sandMat)
  m.receiveShadow = true
  return m
}
export const obstacles = []
function scenery(start, rand) {
  const group = new T.Group()
  const far = batch(),
    near = batch()
  const sample = (list) => list[Math.floor(rand() * list.length)]
  for (const sign of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const s = start + rand() * 96
      const canyon = sin(s * 0.006 + sign * 1.4)
      const offset =
        sign * (j === 2 ? 220 + rand() * 168 : 94 + rand() * 66 + canyon * 29) + (s < 0 ? sign * 87 : 0)
      const x = center(s) + offset * (stage === 2 ? 0.89 : 1)
      const r = Math.min(abs(offset) * (stage === 2 ? 0.19 : 0.28), 13 + rand() * 42)
      const h = (j === 2 ? 66 + rand() * 92 : 15 + rand() * 48) * (s < 0 ? 0.83 : 1)
      for (let k = 0; k < 5; k++) {
        const a = rand() * 6.28,
          scale = k === 0 ? 1 : 0.27 + rand() * 0.48
        const radius = k === 0 ? 0 : r * 0.83
        far.add(
          'butte' + Math.floor(rand() * 4),
          sample(stage === 2 ? [0x785e51, 0x835b49, 0x966f57] : [0xbd7147, 0xc4764d, 0xa65e41, 0xd98452]),
          x + radius * cos(a),
          grade(s) - 17,
          -s + radius * sin(a),
          r * scale,
          stage === 1 ? 13 + h * 0.132 : 19 + h * scale,
          r * scale * (0.64 + rand() * 0.51),
          0,
          a,
        )
      }
    }
    landmarks(near, start, sign, rand)
    for (let j = 0; j < (stage === 1 ? 48 : 162); j++) {
      const s = start + rand() * 96,
        offset = sign * (7.3 + rand() ** 2 * 61)
      const x = center(s) + offset
      if (abs(offset) > 24 && j >= 12) continue
      const radius = j < (stage === 1 ? 1 : 12) ? 0.54 + rand() * 1.61 : 0.038 + rand() ** 3 * 0.39
      if (abs(offset) < 11 && radius > 0.5) continue
      // Set loose stones on the interpolated mesh between the desert strip's wider columns.
      const column = Math.floor(Math.max(0, abs(offset) - 9) ** (1 / 2.44))
      const left = 9 + column ** 2.44,
        right = 9 + (column + 1) ** 2.44
      const edgeHeight = (d) => ground(center(s) + sign * d, s)
      const y =
        abs(offset) < 9
          ? ground(x, s)
          : T.MathUtils.lerp(edgeHeight(left), edgeHeight(right), (abs(offset) - left) / (right - left))
      near.add(
        j < 12 ? 'stone' : 'pebble',
        sample([0x995539, 0xb37145, 0x7c513c, 0xdd985c]),
        x,
        y - 0.04 - radius * 0.21,
        -s,
        radius,
        radius * (0.42 + 0.45 * rand()),
        radius * 0.87,
        rand(),
        rand() * 6,
      )
      if (radius > 0.68) {
        obstacles.push({ x, s, radius })
        for (let l = 0; l < 5; l++) {
          const a = l * 2.4
          const size = radius * (0.41 + 0.18 * sin(x + l))
          near.add(
            'pebble',
            l % 2 ? 0x995736 : 0xb67849,
            x + radius * 0.73 * sin(a),
            y - 0.27 * size,
            -s + radius * 0.73 * cos(a),
            size,
            size * 0.81,
            size * 0.73,
            0.43,
            a,
          )
        }
      }
      if (j % 4 === 0 && stage !== 1) {
        for (let k = 0; k < 13; k++) {
          const a = rand() * 6.28
          near.add(
            'grass',
            sample([0x86702c, 0xc19a54, 0x836037, 0x56432a]),
            x + 0.29 + 0.19 * cos(a),
            y - 0.06,
            -s + 0.19 * sin(a),
            0.7,
            0.17 + 0.58 * rand(),
            1,
            0,
            a,
            -rand(),
          )
        }
      }
    }
  }
  for (let s = start; s < start + 96; s += 24) {
    const angle = -Math.atan(slope(s))
    if (s === 0) continue
    for (const sign of [-1, 1]) {
      const x = center(s) + sign * 7.85,
        y = ground(x, s)
      near.box(0x26201f, x, y + 0.527, -s, 0.091, 1.26, 0.091)
      near.box(0xff5010, x, y + 1.117, -s, 0.272, 0.398, 0.081, 0, angle)
      near.box(0xfdf4de, x, y + 1.129, -s, 0.287, 0.088, 0.094, 0, angle)
      if (s % 192 === 0 && s !== 0) {
        near.bar([x, y, -s], [x, y + 4.38, -s], 0.061, 0x282427)
        near.add('flag', 0xfa4109, x, y + 0.25, -s, sign, 1, 1, 0.014, angle)
        for (let j = 0; j < 3; j++)
          near.box(
            0xfff8e7,
            x + 0.323 * sign,
            y + 3.28 - j * 0.34,
            -s,
            0.65,
            0.139,
            0.063,
            0,
            0,
            -sign * 0.42,
          )
      }
    }
  }
  if (start === 0 || (start <= finish && start + 96 > finish)) {
    const s = start === 0 ? 37 : finish
    const x = center(s),
      y = grade(s)
    for (const sign of [-1, 1]) {
      near.box(0x201e1e, x + sign * 8.8, y + 2.74, -s, 0.69, 6.4, 0.84)
      near.box(0xff4400, x + sign * 8.8, y + 3, -s, 0.72, 3.84, 0.87)
    }
    near.box(0x211e20, x, y + 5.8, -s, 18.2, 1.31, 0.86)
    for (let i = -23; i <= 23; i++)
      for (let j = 0; j < 3; j++)
        if ((i + j) % 2 === 0) near.box(0xfaf1da, x + i * 0.38, y + 5.43 + 0.38 * j, -s, 0.38, 0.38, 0.88)
  }
  const rock = new T.Mesh(far.finish(), cliffs)
  const objects = new T.Mesh(near.finish(), details)
  objects.receiveShadow = objects.castShadow = true
  group.add(rock, objects, strip(start), strip(start + 48))
  return group
}
export function environment(scene, renderer) {
  const config = stages[stage]
  sunDir.fromArray(config.sun).normalize()
  biome.value = stage
  obstacles.length = 0
  scene.fog = new T.FogExp2(config.fog, stage === 2 ? 0.0031 : 0.00397)
  storm.value = 0
  const sky = skyScene(scene, renderer)
  const sand = blowingSand(scene)
  const clearColor = scene.fog.color.clone(),
    stormColor = new T.Color(0xd3a367)
  const density = scene.fog.density
  if (stage === 0) {
    const ridges = batch()
    for (let i = 0; i < 15; i++) {
      const x = 54 + i * 10
      const z = 115 + Math.sin(i * 1.8) * 19
      const height = 32 + 17 * Math.sin(i * 0.55) + 6 * cos(i * 1.7)
      ridges.add('butte' + (i % 4), 0xad633b, x, -6, z, 17, height, 17, 0, i)
      ridges.add('butte' + ((i + 1) % 4), 0xc57242, x - 8, -4, z - 9, 10, height * 0.81, 14, 0, i)
    }
    scene.add(new T.Mesh(ridges.finish(), cliffs))
  }
  const sun = new T.DirectionalLight([0xffdfac, 0xffab66, 0xfff0d3][stage], stage === 1 ? 4.15 : 3.04)
  const clearLight = sun.intensity
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -19, right: 19, bottom: -19, top: 19, near: 1, far: 105 })
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.normalBias = 0.022
  sun.shadow.bias = -0.00023
  scene.add(
    sun,
    sun.target,
    new T.HemisphereLight(stage === 1 ? 0xc4b1ef : 0xc4dcff, 0xe7a06c, stage === 1 ? 1.03 : 1.45),
  )
  let seed = 1847 + stage * 49687
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const sections = new Map()
  return (camera, cars, t, menu) => {
    const car = cars[0]
    const wind = menu ? 0 : car.wind
    storm.value = wind
    scene.fog.color.copy(clearColor).lerp(stormColor, Math.min(1, wind * 1.35))
    scene.fog.density = density + wind * 0.031
    sun.intensity = clearLight * (1 - 0.76 * wind)
    scene.environmentIntensity = 0.48 - 0.28 * wind
    sand(t, wind)
    cars.forEach((c) => {
      const hidden = (menu && c.id > 0) || c.air || c.time !== null
      contacts[c.id].set(hidden ? 10000 : c.x, -c.s, cos(c.angle), sin(c.angle))
    })
    sky.position.copy(camera.position)
    skyMat.uniforms.time.value = t
    const first = Math.floor((car.s - (menu ? 710 : 260)) / 96) * 96
    const last = car.s + (menu ? 440 : 720)
    for (let start = first; start <= last; start += 96) {
      if (sections.has(start)) continue
      seed = (1847 + stage * 49687 + start * 3157) >>> 0
      const chunk = scenery(start, rand)
      sections.set(start, chunk)
      scene.add(chunk)
    }
    for (const [start, chunk] of sections) {
      const distance = start + 48 - car.s
      chunk.visible = distance < (menu ? 425 : 682) && distance > (menu ? -620 : -169)
      chunk.children[1].visible = Math.abs(distance) < 286
      chunk.children[1].castShadow = Math.abs(distance) < 81
    }
    sun.target.position.set(car.x, car.y, -car.s)
    sun.position.copy(sun.target.position).addScaledVector(sunDir, 53)
  }
}

function landmarks(b, start, sign, rand) {
  // The paddock, palms and trail markers are all assemblies of Sculta solids.
  const { bar, box, add } = b
  const steel = 0x474442
  const range = (s, d) => center(s) + sign * d
  if (stage === 2) {
    for (let k = 0; k < 8; k++) {
      const s = start + rand() * 91
      const x = range(s, 14 + rand() * 23)
      const base = ground(x, s) - 0.49
      const h = 5 + rand() * 6
      const lean = (rand() - 0.5) * 1.73
      const stem = (f) => [x + lean * f, base + h * f, -s]
      bar(stem(0), stem(1), 0.337, 0x604331)
      for (let ring = 0; ring < 19; ring++)
        bar(stem(ring / 19), stem((ring + 0.71) / 19), 0.427 - ring * 0.003, ring % 3 ? 0x825230 : 0x684328)
      for (let i = 0; i < 18; i++) {
        const scale = 1.17 + rand() * 0.91
        add(
          'frond',
          i % 3 === 0 ? 0x8c9734 : i % 2 ? 0x47571a : 0x5d7821,
          x + lean,
          base + h,
          -s,
          scale,
          scale,
          scale,
          0,
          i * 2.399,
          i * 0.057 - 0.43,
        )
      }
    }
  }
  if (stage === 0 && rand() > 0.32 && start !== -96) {
    const s = start + rand() * 95
    const x = range(s, 13 + rand() * 16)
    const base = ground(x, s) - 0.42
    bar([x, base, -s], [x + 0.42, base + 2.6, -s], 0.24, 0x543726)
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4,
        r = rand() * 2.56
      const end = [x + r * cos(a), base + 3.1 + rand() * 0.81, -s + r * sin(a)]
      bar([x + 0.25, base + 1.6, -s], end, 0.136, 0x573b2f)
      for (let k = 0; k < 7; k++) {
        const angle = a + k * 2.4
        const tip = [end[0] + 1.06 * cos(angle), end[1] + 0.25 * sin(angle * 4), end[2] + 0.96 * sin(angle)]
        bar(end, tip, 0.064, 0x543726)
        add('stone', k % 2 ? 0x565d21 : 0x77712c, ...tip, 0.84, 0.26, 0.69, 0.07, angle)
        for (let n = 0; n < 5; n++) {
          const dir = angle + n * 2.7
          add(
            'pebble',
            n % 2 ? 0x474a19 : 0x838135,
            tip[0] + 0.65 * cos(dir),
            tip[1] + 0.16 * sin(dir * 4),
            tip[2] + 0.65 * sin(dir),
            0.536,
            0.29,
            0.384,
            0.33,
            dir,
          )
        }
      }
    }
  }
  if (start % 768 === 0) {
    const s = start + 45
    for (let j = -1; j <= 1; j++) {
      const z = -s + j * 6
      const x = range(-z, 14)
      const y = ground(x, -z)
      add('awning', j === 0 ? 0xf5410b : 0xffead4, x, y + 2.84, z, 2.85, 1.94, 2.85)
      box(0x282421, x, y + 2.76, z, 5.77, 0.224, 5.77)
      for (const a of [-1, 1])
        for (const d of [-1, 1])
          bar([x + a * 2.7, y - 2, z + d * 2.7], [x + a * 2.7, y + 2.77, z + d * 2.7], 0.083, steel)
      for (let i = 0; i < 4; i++) {
        const bx = x + rand(),
          bz = z + i - 1.5 + rand() * 0.1
        box(i % 2 ? 0x252934 : 0xd3440a, bx, ground(bx, -bz) + 0.31, bz, 1, 0.9, 0.78)
      }
    }
  }
  if (stage === 1 && start % 288 === 0) {
    const s = start + 29,
      x = range(s, 19),
      y = ground(x, s)
    for (const a of [-1, 1])
      for (const z of [-1, 1]) {
        bar([x + a * 1.43, y - 1, -s + z * 1.43], [x + a * 1.43, y + 8, -s + z * 1.43], 0.16, steel)
        bar([x + a * 1.43, y, -s + z * 1.43], [x - a * 1.43, y + 7, -s + z * 1.43], 0.092, steel)
      }
    box(0x231c28, x, y + 7.5, -s, 3.5, 1.41, 3.5)
    add('awning', 0xff3c00, x, y + 10, -s, 2.51, 2.19, 2.51)
    bar([x, y + 9, -s], [x, y + 13, -s], 0.09, steel)
    add('flag', 0xff520c, x, y + 12, -s, 1.2, 0.61, 1)
  }
}
export function disposeStage(scene) {
  scene.traverse((obj) => {
    if (obj.isLight) obj.dispose()
    if (!obj.isMesh || obj.material === skyMat) return
    if (obj.isInstancedMesh) obj.dispose()
    if (obj.geometry !== parts.boxPart) obj.geometry.dispose()
    if (obj.material !== sandMat && obj.material !== details && obj.material !== cliffs)
      obj.material.dispose()
  })
  scene.userData.probe.dispose()
  scene.clear()
}

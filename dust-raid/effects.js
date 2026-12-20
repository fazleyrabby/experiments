import * as T from 'three'
import { parts, noise } from './model.js'
import { clamp, ground } from './stage.js'

export function plume(scene) {
  const count = 390
  const geometry = parts.boxPart.clone()
  const opacity = new T.InstancedBufferAttribute(new Float32Array(count), 1)
  geometry.setAttribute('opacityFactor', opacity)
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `attribute float opacityFactor;varying vec2 uvp;varying float strength;
    void main(){
      uvp=position.xy;
      strength=opacityFactor;
      vec4 v=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
      v.xy+=position.xy*instanceMatrix[0][0];
      strength*=smoothstep(1.6,5.,-v.z);
      gl_Position=projectionMatrix*v;
    }`,
    fragmentShader:
      noise +
      `varying vec2 uvp; varying float strength;
    void main(){
      float a=max(0.,1.-dot(uvp,uvp)*4.);
      float d=fb(uvp*4.);
      gl_FragColor=vec4(mix(vec3(.72,.44,.24),vec3(1.,.85,.62),d),strength*a*a*(.4+d));
    }`,
  })
  const mesh = new T.InstancedMesh(geometry, mat, count)
  mesh.frustumCulled = false
  mesh.renderOrder = 2
  scene.add(mesh)
  const pool = Array.from({ length: count }, () => ({ life: 0 }))
  const matrix = new T.Matrix4()
  let slot = 0,
    accumulator = 0
  function update(cars, dt, clear) {
    if (clear) for (const o of pool) o.life = 0
    accumulator += dt * 36
    const emissions = Math.floor(accumulator)
    accumulator -= emissions
    for (const c of cars) {
      if (c.time !== null || c.air || c.speed < 3 || Math.abs(c.s - cars[0].s) > 110) continue
      const intensity = clamp((c.speed + Math.abs(c.slide) * 3) / 34, 0.24, 1)
      for (let j = 0; j < emissions; j++)
        for (const side of [-1, 1]) {
          const o = pool[slot++ % count]
          o.life = 1
          o.intensity = intensity
          o.x = c.x - 1.76 * Math.sin(c.angle) + side * Math.cos(c.angle)
          o.z = -c.s + 1.76 * Math.cos(c.angle) + side * Math.sin(c.angle)
          o.y = ground(o.x, -o.z) + 0.15
          o.drift = c.wind * 11 + side * (0.4 + Math.random() * 1.4)
          o.rise = 0.66 + Math.random() * 0.97
        }
    }
    let i = 0
    for (const o of pool) {
      if (o.life <= 0) continue
      o.life -= dt * 0.68
      o.x += (o.drift + 0.86) * dt
      o.y += o.rise * dt
      const size = 0.55 + (1 - o.life) * 5.8
      mesh.setMatrixAt(i, matrix.makeScale(size, size, size).setPosition(o.x, o.y, o.z))
      opacity.setX(i++, o.life * 0.31 * o.intensity)
    }
    opacity.needsUpdate = mesh.instanceMatrix.needsUpdate = true
    mesh.count = i
  }
  return { mesh, update }
}

export class Engine {
  start() {
    if (this.ctx) {
      this.ctx.resume()
      return
    }
    const ctx = (this.ctx = new AudioContext())
    const master = (this.master = ctx.createGain())
    master.gain.value = 0
    master.connect(ctx.destination)
    const filter = (this.filter = ctx.createBiquadFilter())
    filter.frequency.value = 520
    filter.connect(master)
    this.oscillators = [1, 2.01, 3.97, 4.02, 6.03, 8.02].map((ratio, i) => {
      const osc = ctx.createOscillator(),
        amp = ctx.createGain()
      osc.type = i < 3 ? 'triangle' : 'sawtooth'
      amp.gain.value = [0.14, 0.14, 0.08, 0.07, 0.04, 0.026][i]
      osc.connect(amp).connect(filter)
      osc.start()
      return { osc, ratio }
    })
    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    const source = ctx.createBufferSource(),
      wind = ctx.createBiquadFilter()
    wind.frequency.value = 1100
    source.buffer = noise
    source.loop = true
    this.wind = ctx.createGain()
    source.connect(wind).connect(this.wind).connect(master)
    source.start()
  }
  update(car, gas, enabled) {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.master.gain.setTargetAtTime(enabled ? 0.64 : 0, t, 0.045)
    this.filter.frequency.setTargetAtTime(
      205 + (1 - car.damage * 0.42) * car.rpm * (gas ? 0.22 : 0.105),
      t,
      0.06,
    )
    this.wind.gain.setTargetAtTime(
      0.019 + car.wind * 0.31 + Math.abs(car.speed) * 0.004 + Math.abs(car.slide) * 0.017 + car.hit * 0.43,
      t,
      0.036,
    )
    for (const { osc, ratio } of this.oscillators)
      osc.frequency.setTargetAtTime(
        ratio * (car.rpm / [60, 47, 71][car.choice] + Math.random() * 0.71),
        t,
        0.036,
      )
  }
}

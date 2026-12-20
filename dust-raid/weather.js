import * as T from 'three'
import { parts, noise } from './model.js'

// A weather front crosses the stage obliquely. Cars encounter each gust at their own position.
export function windAt(c, time, stage) {
  const phase = (time * 12 + c.s + c.x * 0.24 + stage * 53) % 1370
  const edge = Math.min(phase - 368, 1004 - phase)
  const ramp = Math.max(0, Math.min(1, edge / 178))
  const gust = 0.85 + 0.1 * Math.sin(time * 1.9) + 0.05 * Math.sin(time * 4.1)
  return ramp * ramp * (3 - 2 * ramp) * gust * (stage === 2 ? 0.84 : 1)
}
export function blowingSand(scene) {
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { clock: { value: 0 }, gust: { value: 0 } },
    vertexShader: `
      varying vec2 st;
      varying float strength;
      varying float seed;
      uniform float clock,gust;
      void main(){
        seed=float(gl_InstanceID);
        st=position.xy;
        float cloud=1.-step(98.,seed);
        vec3 offset=instanceMatrix[3].xyz;
        float flow=clock*(2.2+gust*15.);
        offset.x=mod(offset.x-cameraPosition.x+flow,96.)-48.;
        offset.z=mod(offset.z-cameraPosition.z,120.)-60.;
        offset.y+=sin(clock+seed)*.54;
        vec3 world=cameraPosition+offset;
        vec4 mv=viewMatrix*vec4(world,1.);
        float dist=-mv.z;
        vec2 size=mix(vec2(.2+.48*gust,.035),vec2(31.,9.+6.*gust),cloud);
        mv.xy+=st*size;
        mv.y+=st.x*.04*size.x*sin(seed+clock*.45);
        strength=mix(.68*gust,.049+.36*gust,cloud)*smoothstep(1.,8.,dist)*(1.-smoothstep(36.,57.,dist));
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:
      noise +
      `
      varying vec2 st;
      varying float strength,seed;
      uniform float clock,gust;
      void main(){
        float falloff=max(0.,1.-dot(st,st)*4.);
        float density=1.;
        if(seed<98.)density=smoothstep(.23,.77,fb(st*vec2(5.,3.)+vec2(seed-clock*.25,seed)));
        gl_FragColor=vec4(mix(vec3(1.,.808,.57),vec3(.88,.659,.409),gust),density*strength*falloff*falloff);
      }`,
  })
  const sand = new T.InstancedMesh(parts.boxPart, material, 1400)
  const matrix = new T.Matrix4()
  const rand = (i) => Math.abs(Math.sin(i * 25.37) * 234.712) % 1
  for (let i = 0; i < 1400; i++) {
    matrix.makeTranslation(rand(i + 1) * 96, rand(i + 2) * 14 - 4, rand(i + 3) * 120)
    sand.setMatrixAt(i, matrix)
  }
  sand.frustumCulled = false
  sand.renderOrder = 3
  scene.add(sand)
  return (t, gust) => {
    material.uniforms.clock.value = t
    material.uniforms.gust.value = gust
    sand.count = 98 + Math.floor(1302 * gust)
  }
}

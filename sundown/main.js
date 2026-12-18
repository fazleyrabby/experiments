import {wildlife} from './wildlife.js'
import {spray,reflections} from './effects.js'
import * as T from './vendor/three.module.min.js'
import {swell,ocean,random} from './ocean.js'
import {landscape,keys,clearance,sailboats,bathymetry} from './keys.js'
import {buildBoat} from './boat.js'
import {controls,state,hud,$,toast} from './hud.js'

const canvas=$('#sea')
const fail=msg=>{$('#loading').style.display='grid';$('#loading').textContent=msg}
window.addEventListener('error',e=>fail(e.message))
const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
const scene=new T.Scene(),camera=new T.PerspectiveCamera(46,1,.065,3300)
const V=(...args)=>new T.Vector3(...args)
const {clamp,damp,smoothstep}=T.MathUtils
const {cos,sin,PI}=Math
const sea=ocean(scene,renderer,bathymetry()),u=sea.u
const birds=landscape(scene,u),animals=wildlife(scene,u.uTime),foam=spray(scene)
reflections(scene)
const {boat,driver,instruments}=buildBoat();scene.add(boat)
const light=new T.DirectionalLight(),ambient=new T.HemisphereLight(0xe3edff,0x717779,1)
const rim=new T.DirectionalLight(0xffdeb8,1)
scene.add(light,ambient,light.target,rim)
rim.position.set(2,4,3)
light.castShadow=true
Object.assign(light.shadow.camera,{left:-36,right:36,top:36,bottom:-36,near:.1,far:188})
light.shadow.mapSize.set(2048,2048)
light.shadow.bias=-.00017;light.shadow.normalBias=.033
scene.fog=new T.FogExp2(0xf8c99f,.0026)

const rand=random(74),dots=new Float32Array(2200*6)
for(let j=0;j<dots.length;j+=6){
  const x=(rand()-.5)*44,y=rand()*24,z=(rand()-.5)*44
  dots.set([x,y,z,x+.09,y+.52,z+.05],j)
}
const drops=new T.BufferGeometry()
drops.setAttribute('position',new T.BufferAttribute(dots,3))
const rain=new T.LineSegments(drops,new T.LineBasicMaterial({color:0xddecff,transparent:true,opacity:.34,depthWrite:false}))
scene.add(rain)
const palette={
  zenith:[0x060b1b,0x234269,0x274e75,0x1366ac,0x384457],
  band:[0x172745,0xc66564,0xe39898,0x83c5e3,0x828b99],
  horizon:[0x293959,0xf19652,0xffaf72,0xfff5df,0xbcc7c9],
  cloudLight:[0x364460,0xff996c,0xffd09d,0xfff8ec,0xc0ccd0],
  cloudDark:[0x0a1022,0x4a3557,0x756174,0x8597b0,0x303948],
  seaTint:[0x071f30,0x102732,0x08475c,0x037989,0x153941]
}
const rgb=n=>V(n>>16,(n>>8)&255,n&255).divideScalar(255)
let weather=0
function atmosphere(dt,t){
  if(state.cycle)state.hour=(state.hour+dt*.08)%24
  weather=damp(weather,[0,.49,.74,1][state.weather],2.1,dt)
  if(Math.abs(weather-[0,.49,.74,1][state.weather])<.003)weather=[0,.49,.74,1][state.weather]
  const angle=(state.hour-12)*PI/13.5,alt=cos(angle),az=-.34+(state.hour-18.25)*.22
  const night=1-smoothstep(alt,-.22,-.025),day=smoothstep(alt,-.17,.24)
  const sun=V(sin(az),alt,-cos(az)).normalize()
  if(alt<-.12)sun.set(sin(az-2.8),-alt*.72,-cos(az-2.8)).normalize()
  u.sun.value.copy(sun)
  u.day.value=.12+.88*day;u.night.value=night*(1-weather)
  u.weather.value=weather;u.chop.value=1.02+weather*1.36
  u.glow.value=smoothstep(alt,-.041,.052)*(1-weather)**2
  for(const [key,colors] of Object.entries(palette)){
    const [a,b,c,d,e]=colors.map(rgb)
    const col=a.lerp(b,1-night).lerp(c,smoothstep(alt,-.045,.12)).lerp(d,smoothstep(alt,.11,.51))
    col.lerp(e.multiplyScalar((.41+.59*day)*(1-.28*weather)),weather)
    u[key].value.copy(col)
  }
  const fog=u.horizon.value
  scene.fog.color.setRGB(fog.x,fog.y,fog.z,T.SRGBColorSpace)
  scene.fog.density=.0019+.006*weather**2
  scene.environmentIntensity=.065+.61*day
  foam(boat,yaw,speed,dt,day)
  const flash=weather>.92&&t%13.6<.35?Math.pow(Math.sin(t*26),8):0
  light.color.set(0xffa45d).lerp(new T.Color(0xfff4e2),smoothstep(alt,.07,.47)).lerp(new T.Color(0xadc7ff),night)
  light.intensity=4.7*u.glow.value+night*.54+flash*4
  light.position.copy(boat.position).addScaledVector(sun,90)
  light.target.position.copy(boat.position)
  ambient.intensity=.38+day*1.76-weather*.48*day+flash*3
  ambient.color.set(0xb9cefc).lerp(new T.Color(0xe1f4ff),day)
  ambient.groundColor.set(0x655957).lerp(new T.Color(0x548d9d),smoothstep(alt,.14,.5))
  rim.intensity=.12+.57*day*(1-weather)
  rain.visible=weather>.52
  if(rain.visible){
    rain.material.opacity=(weather-.52)*.87
    rain.position.set(camera.position.x,camera.position.y-9,camera.position.z)
    for(let j=0;j<dots.length;j+=6){
      dots[j+1]=(dots[j+1]+24-23*dt)%24;dots[j+4]=dots[j+1]+.54
      dots[j]=(dots[j]+22-4*dt+44)%44-22;dots[j+3]=dots[j]+.09
    }
    drops.attributes.position.needsUpdate=true
  }
  birds(t,day,camera.position)
}

let audio
function sound(enabled){
  if(!audio){
    const ctx=new AudioContext(),master=ctx.createGain(),wind=ctx.createGain(),motor=ctx.createGain()
    const buffer=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate)
    const data=buffer.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
    const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
    filter.type='lowpass';filter.frequency.value=890
    source.buffer=buffer;source.loop=true;source.connect(filter).connect(wind).connect(master)
    source.start()
    const tones=[1,1.023,1.98,3.05].map(mult=>{
      const osc=ctx.createOscillator()
      osc.type='triangle';osc.connect(motor);osc.start()
      return {osc,mult}
    })
    motor.connect(master);master.connect(ctx.destination);master.gain.value=0
    audio={ctx,master,wind,motor,tones}
  }
  audio.ctx.resume()
  audio.master.gain.setTargetAtTime(enabled?.41:0,audio.ctx.currentTime,.08)
}
function mixAudio(t,s){
  if(!audio||!state.sound)return
  const {ctx,wind,motor,tones}=audio
  const now=ctx.currentTime
  wind.gain.setTargetAtTime(.116+.03*sin(t*1.3)+weather*.18+s*.3,now,.04)
  motor.gain.setTargetAtTime(.022+.064*s,now,.08)
  for(const {osc,mult} of tones)osc.frequency.setTargetAtTime((39+115*s+sin(t*9)*.95)*mult,now,.06)
}
let cruiseHold=false
let x,z,yaw,speed,turn,heading,orbit,tilt,mode,zoom
function reset(){
  cruiseHold=false
  x=z=turn=orbit=tilt=mode=0;yaw=-.294;heading=0;speed=0;zoom=1
}
reset()
const held=new Set(),taps=new Set(),has=(...codes)=>codes.some(code=>held.has(code)||taps.has(code))

window.addEventListener('keydown',e=>{if(!e.repeat&&!e.ctrlKey&&!e.metaKey&&e.target!==$('#clock'))taps.add(e.code)})
function switchCamera(){
  mode=(mode+1)%3;orbit=tilt=0;zoom=1
  toast(['Chase camera','Helm camera','Wide camera'][mode])
}
controls(held,switchCamera,sound,()=>{reset();toast('Returned to Palma Keys')})
let pointer=null,moved=0,lastX,lastY
canvas.onpointerdown=e=>{
  if(pointer!==null||document.pointerLockElement)return
  canvas.setPointerCapture(e.pointerId);pointer=e.pointerId;moved=0;lastX=e.clientX;lastY=e.clientY
}
function look(dx,dy){
  orbit-=dx*.004
  tilt=clamp(tilt+dy*.003,-.205,.84)
}
document.addEventListener('pointermove',e=>{
  if(document.pointerLockElement===canvas)look(e.movementX,e.movementY)
  else if(pointer===e.pointerId){
    const dx=e.clientX-lastX,dy=e.clientY-lastY
    lastX=e.clientX;lastY=e.clientY;moved+=Math.abs(dx)+Math.abs(dy);look(dx,dy)
  }
})
canvas.onpointerup=e=>{
  if(pointer!==e.pointerId)return
  pointer=null
  if(moved<4&&e.pointerType==='mouse'&&canvas.requestPointerLock){
    try{canvas.requestPointerLock()?.catch(()=>toast('Drag to look around'))}catch{toast('Drag to look around')}
  }
}
canvas.onpointercancel=()=>pointer=null
document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement)toast('Mouse look  ·  Esc to release')})
canvas.onwheel=e=>{zoom=clamp(zoom+e.deltaY*.00073,.76,1.85)}
window.addEventListener('keydown',e=>{
  if(e.code!=='Space'||e.repeat||e.target.matches('input,button'))return
  e.preventDefault()
  cruiseHold=!cruiseHold;toast(cruiseHold?'Cruise on':'Cruise off')
})
function move(dt,t){
  if(has('KeyS','ArrowDown','KeyW','ArrowUp'))cruiseHold=false
  const forward=cruiseHold||has('KeyW','ArrowUp'),reverse=has('KeyS','ArrowDown'),boost=has('ShiftLeft','ShiftRight')
  const steer=Number(has('KeyA','ArrowLeft'))-Number(has('KeyD','ArrowRight'))
  const target=forward?(boost?25:17):reverse?-6:0
  speed=damp(speed,target,forward||reverse?(speed*target<0?2.45:.72):.53,dt)
  turn=damp(turn,steer,5.2,dt)
  yaw+=turn*dt*(speed<-.3?-1:1)*(.47+Math.min(.56,Math.abs(speed)*.08))
  const nx=x-sin(yaw)*speed*dt,nz=z-cos(yaw)*speed*dt
  const blocked=keys.some(k=>clearance(nx,nz,k)<3.45)||sailboats.some(([sx,sz])=>Math.hypot((nx-sx)*.74,nz-sz)<4.8)
  if(!blocked&&Math.abs(nx)<492&&nz>-483&&nz<478){x=nx;z=nz}
  else{
    cruiseHold=false;speed*=-.25
    if(!blocked)toast('Edge of the keys · Turn back')
  }
  const cruise=Math.max(0,speed)/25
  const sample=(side,along)=>swell(x+cos(yaw)*side+sin(yaw)*along,z-sin(yaw)*side+cos(yaw)*along,t)*u.chop.value
  const bow=sample(0,-2.65),stern=sample(0,2.65)
  const height=(bow+stern+2*sample(0,0))*.25
  boat.position.set(x,damp(boat.position.y,height+.17*cruise,8,dt),z)
  boat.rotation.order='YXZ';boat.rotation.y=yaw
  boat.rotation.x=damp(boat.rotation.x,(bow-stern)/5.3+.074*cruise,7,dt)
  boat.rotation.z=damp(boat.rotation.z,(sample(1.3,0)-sample(-1.3,0))*.32+turn*cruise*.23,5,dt)
  if(forward||reverse||steer)heading=damp(heading,yaw,3.9,dt)
  if(!document.pointerLockElement&&pointer===null&&((forward&&!cruiseHold)||reverse||steer)){
    orbit=damp(orbit%(2*PI),0,2.9,dt);tilt=damp(tilt,0,2.6,dt)
  }
  driver.visible=mode!==1
  const angle=heading+orbit
  if(mode===1){
    camera.position.copy(V(-.35,2.065,.496).applyQuaternion(boat.quaternion).add(boat.position))
    camera.rotation.set(-.103-tilt+boat.rotation.x*.65,yaw+orbit,boat.rotation.z*.82,'YXZ')
  }else{
    const distance=(mode===2?20.5:14.1)*zoom*Math.max(1,1.05/camera.aspect)
    const elevation=(mode===2?.34:.233)+tilt
    let horiz=distance*cos(elevation)
    // Retract the chase camera before it passes through the shoreline.
    for(let d=2;d<horiz;d+=1.2){
      if(keys.some(k=>clearance(x+sin(angle)*d,z+cos(angle)*d,k)<1.65)){horiz=Math.max(3,d-1);break}
    }
    camera.position.set(x+sin(angle)*horiz,1.33+distance*sin(elevation)+.34*height,z+cos(angle)*horiz)
    camera.rotation.set(-Math.atan2(distance*sin(elevation),horiz)+.076,angle,turn*cruise*.033,'YXZ')
  }
  camera.fov=damp(camera.fov,(mode===1?74:46)+cruise*7,6,dt);camera.updateProjectionMatrix()
  mixAudio(t,Math.abs(speed)/25)
  taps.clear()
}
function resize(){
  camera.aspect=innerWidth/innerHeight
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.65,Math.sqrt(2950000/(innerWidth*innerHeight))))
  renderer.setSize(innerWidth,innerHeight,false)
  camera.updateProjectionMatrix()
}
resize();window.addEventListener('resize',resize)
let prev=performance.now(),t=0,frames=0,mark=prev
const stats=document.createElement('output')
stats.style.cssText='position:absolute;left:50%;top:1rem;transform:translateX(-50%);text-shadow:0 1px 5px black;pointer-events:none'
stats.hidden=true;document.body.appendChild(stats)
window.addEventListener('keydown',e=>{if(e.code==='KeyP'&&!e.repeat)stats.hidden=!stats.hidden})
function loop(now){
  const dt=Math.min(.06,(now-prev)*.001);prev=now;t+=dt
  frames++
  if(now-mark>=1000){
    stats.textContent=Math.round(frames*1000/(now-mark))+' FPS'
    frames=0;mark=now
  }
  move(dt,t);atmosphere(dt,t)
  const splashes=animals(t,boat.position,yaw,u.chop.value,u.day.value)
  sea.render(camera,t,boat.position,speed,yaw,splashes)
  hud(t,x,z,yaw,speed)
  instruments(t,speed,yaw,$('#chart'))
  $('#loading').style.display='none'
  requestAnimationFrame(loop)
}
requestAnimationFrame(loop)

import {nitroJet} from './nitro.js'
import {detailStreets} from './street-detail.js'
import {clocktower} from './clocktower.js'
import * as T from 'three'
import {createTumbler} from './model.js'
import {applyFinish} from './finish.js'
import {storm,soundscape} from './storm.js'
import {cityBlocks} from './blocks.js'
import {daylight} from './stage.js'

const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.12,350)
const renderer=new T.WebGLRenderer({canvas:document.querySelector('canvas'),antialias:true})
renderer.setPixelRatio(Math.min(devicePixelRatio,1.65))
renderer.toneMapping=T.ACESFilmicToneMapping
scene.background=new T.Color(0x101b25);scene.fog=new T.FogExp2(0x1c303b,.0105)
scene.environment=daylight(renderer);scene.environmentIntensity=.115
scene.add(new T.HemisphereLight(0xb6d9ff,0x38343a,.78))
const moon=new T.DirectionalLight(0xa9d6e8,1.42);moon.position.set(-35,60,15);scene.add(moon)
let seed=45991
function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
function texture(w,h,paint){
 const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h)
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t
}
const asphalt=texture(512,512,(c,w,h)=>{
 c.fillStyle='#262b2f';c.fillRect(0,0,w,h)
 for(let i=0;i<45000;i++){c.fillStyle=random()>.5?'#bbc1ba19':'#05081129';c.fillRect(random()*w,random()*h,1+random()*5,1)}
})
asphalt.wrapS=asphalt.wrapT=T.RepeatWrapping;asphalt.repeat.set(50,50)
const floor=new T.Mesh(new T.PlaneGeometry(680,680),new T.MeshStandardMaterial({map:asphalt,roughness:.33,metalness:.34}))
floor.rotation.x=-Math.PI/2;scene.add(floor)
const radius=43,straight=108,arc=Math.PI*radius,length=2*(straight+arc)
function road(d){
 d=((d%length)+length)%length
 if(d<straight)return [radius,d-straight/2,0]
 d-=straight
 if(d<arc){const a=d/radius;return [radius*Math.cos(a),straight/2+radius*Math.sin(a),-a]}
 d-=arc
 if(d<straight)return [-radius,straight/2-d,-Math.PI]
 const a=(d-straight)/radius
 return [-radius*Math.cos(a),-straight/2-radius*Math.sin(a),-Math.PI-a]
}
const matte=color=>new T.MeshStandardMaterial({color,roughness:.72})
const concrete=matte(0x56575a),iron=matte(0x303c44),white=matte(0xb7ae90),stripe=matte(0xb7873a)
const bulb=new T.MeshBasicMaterial({color:new T.Color(4,2.2,.85)})
const batches=new Map(),object=new T.Object3D(),cube=new T.BoxGeometry()
function box(mat,d,offset,y,w,h,l,roll=0,slope=0){
 const [cx,cz,a]=road(d);object.position.set(cx+Math.cos(a)*offset,y,cz-Math.sin(a)*offset)
 object.rotation.set(roll,a,slope,'YXZ');object.scale.set(w,h,l);object.updateMatrix()
 if(!batches.has(mat))batches.set(mat,[]);batches.get(mat).push(object.matrix.clone())
}
const district=cityBlocks({box,texture,random,matte,iron,scene,road})
const pool=texture(64,128,(c,w,h)=>{
 c.translate(w/2,h/2);c.scale(w/2,h/2);const g=c.createRadialGradient(0,0,0,0,0,1)
 g.addColorStop(0,'#ffb565a0');g.addColorStop(.35,'#efa24455');g.addColorStop(1,'#eaa04d00');c.fillStyle=g;c.fillRect(-1,-1,2,2)
})
const lamps=[],frontages=[]
for(let i=0;i<120;i++){
 const d=i*length/120
 for(const s of [-1,1]){
 box(concrete,d,s*10.75,.105,4.3,.21,length/120*(s>0?1.31:1.01))
 box(white,d,s*8.35,.015,.09,.018,length/120*1.22)
 box(stripe,d,s*.12,.016,.095,.019,length/120*1.01)
 if(i%2===0)box(white,d,s*4.2,.018,.105,.018,2.6)
 if(i%5===0){
 const sign=i%10===0?1:-1
 if(s===sign){
 box(iron,d,s*9.1,3.9,.15,7.8,.15);box(iron,d,s*7.85,7.76,2.6,.12,.14)
 const cool=i>=58&&i<86,color=cool?0xa5e1eb:0xffac67
 box(cool?district.ice:bulb,d,s*6.7,7.62,.68,.13,1)
 district.halo(d,s*6.7,7.55,color,4.5)
 const [x,z,a]=road(d);lamps.push({p:new T.Vector3(x+Math.cos(a)*s*6.7,7.4,z-Math.sin(a)*s*6.7),color})

 }}
 if(i%4===0)frontages.push({i:i/4,d,side:s,...district.block(i,d,s)})
 if(i%6===0){box(iron,d,s*8.1,.014,.55,.023,1.2)
 for(let n=0;n<7;n++)box(concrete,d+(n-3)*.14,s*8.1,.032,.48,.025,.032)}

 }
}
detailStreets({box,texture,random,matte,iron,road,lamps,frontages})
for(const [mat,list] of batches){const mesh=new T.InstancedMesh(cube,mat,list.length);list.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));scene.add(mesh)}
const localLights=Array.from({length:5},()=>{const l=new T.PointLight(0xffba79,310,22,2);scene.add(l);return l})
const car=createTumbler();applyFinish(car.root);const driver=new T.Group();driver.add(car.root);scene.add(driver)
for(const s of [-1,1]){
 const light=new T.SpotLight(0xffe3bc,740,47,.32,.62,1.3)
 light.position.set(s*.78,1.0,1.4);light.target.position.set(s*1.45,-.15,21);driver.add(light,light.target)
}
const shadow=new T.Mesh(new T.PlaneGeometry(3.3,5.4),new T.MeshBasicMaterial({map:pool,color:0x000000,transparent:true,opacity:.98,depthWrite:false}))
shadow.rotation.x=-Math.PI/2;shadow.position.y=.025;driver.add(shadow)
const held=new Set(),controls=['arrowup','arrowdown','arrowleft','arrowright','w','a','s','d',' ','shift']
let velocity=0,yaw=0,steer=0
let charge=1,boosting=false,boostPower=0,rearm=0
const nitroMeter=document.querySelector('#nitro')
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches
const updateJet=nitroJet(driver)
const target=new T.Vector3(),follow=new T.Vector3()
function cameraPose(dt){
 follow.set(0,3.4,-8.7-Math.abs(velocity)*.034).applyQuaternion(driver.quaternion).add(driver.position)
 camera.position.lerp(follow,1-Math.exp(-dt*6))
 target.set(0,1.02,4.7).applyQuaternion(driver.quaternion).add(driver.position);camera.lookAt(target)
}
function reset(){held.clear();driver.position.set(radius+2,0,-40);velocity=yaw=steer=boostPower=rearm=0;charge=1;boosting=false;driver.rotation.y=0;camera.fov=54;camera.updateProjectionMatrix();cameraPose(10)}
reset();document.querySelector('#reset').onclick=reset
onkeydown=e=>{const k=e.key.toLowerCase();if(controls.includes(k)){e.preventDefault();held.add(k)}if(k==='r')reset()}
onkeyup=e=>held.delete(e.key.toLowerCase());onblur=()=>held.clear()
for(const btn of document.querySelectorAll('[data-key]')){
 const k=btn.dataset.key.toLowerCase()
 btn.onpointerdown=e=>{btn.setPointerCapture(e.pointerId);held.add(k)}
 btn.onlostpointercapture=()=>held.delete(k)
}
function step(dt){
 const gas=held.has('w')||held.has('arrowup'),brake=held.has('s')||held.has('arrowdown')
 const turn=Number(held.has('a')||held.has('arrowleft'))-Number(held.has('d')||held.has('arrowright'))
 const braking=brake||held.has(' ')
 const requested=held.has('shift')&&!braking&&velocity>=0
 boosting=requested && (boosting?charge>0:charge>=.16)
 if(boosting){charge=Math.max(0,charge-dt*.29);rearm=1.1}
 else {rearm=Math.max(0,rearm-dt);if(rearm===0)charge=Math.min(1,charge+dt*.15)}
 boostPower=T.MathUtils.damp(boostPower,Number(boosting),boosting?10:7,dt)
 velocity+=dt*((boosting?17:0)+(gas?(velocity<0?15:7):0)-(brake?(velocity>0?18:3):0))
 const drag=dt*(.50+.006*velocity*velocity+(held.has(' ')?22:0))
 velocity=Math.sign(velocity)*Math.max(0,Math.abs(T.MathUtils.clamp(velocity,-6,boosting?52:Math.max(35,velocity-dt*3)))-drag)
 steer=T.MathUtils.damp(steer,turn*.45,7,dt)
 yaw+=velocity*Math.tan(steer)*dt/(3.4+Math.abs(velocity)*.16)
 driver.rotation.y=yaw;driver.position.x+=Math.sin(yaw)*velocity*dt;driver.position.z+=Math.cos(yaw)*velocity*dt
 const p=driver.position,base=T.MathUtils.clamp(p.z,-straight/2,straight/2),dz=p.z-base,r=Math.hypot(p.x,dz),limit=T.MathUtils.clamp(r,radius-7.05,radius+7.05)
 if(r!==limit){p.x*=limit/r;p.z=base+dz*limit/r;velocity*=Math.exp(-3*dt)}
 car.steering.forEach(w=>w.rotation.y=steer);car.rollers.forEach(w=>w.node.rotation.x+=velocity*dt/(w.radius*car.root.scale.x))
 cameraPose(dt)
 const fov=T.MathUtils.damp(camera.fov,54+(reducedMotion?0:boostPower*8),5,dt)
 if(Math.abs(fov-camera.fov)>.005){camera.fov=fov;camera.updateProjectionMatrix()}
}
function resize(){renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()}
onresize=resize;resize()
clocktower(scene,texture)
const updateStorm=storm(scene,random),audio=soundscape(document.querySelector('#sound'))
let last=performance.now()
renderer.setAnimationLoop(now=>{
 let dt=Math.min(.1,(now-last)/1000);last=now
 while(dt>0){const slice=Math.min(dt,1/60);step(slice);dt-=slice}
 lamps.sort((a,b)=>a.p.distanceToSquared(driver.position)-b.p.distanceToSquared(driver.position))
 localLights.forEach((l,i)=>{l.position.copy(lamps[i].p);l.color.setHex(lamps[i].color);l.intensity=420*Math.max(0,1-l.position.distanceTo(driver.position)/60)})
 const underpass=driver.position.x<0&&driver.position.z<42&&driver.position.z>-32
 moon.intensity=T.MathUtils.lerp(moon.intensity,underpass?.20:1.42,.05)
 updateStorm(now/1000,camera)
 updateJet(now/1000,boostPower)
 audio(velocity,held.has('w')||held.has('arrowup'),boostPower)
 nitroMeter.value=charge
 document.body.classList.toggle('boosting',boosting)
 document.querySelector('#speed').textContent=Math.round(Math.abs(velocity)*3.6)
 renderer.render(scene,camera)
})

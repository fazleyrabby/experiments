import {shift} from "./src/systems.js"
import {arrive} from "./src/atlas.js"
import {history as replayHistory} from "./src/director.js"
import {readPad} from './src/gamepad.js'
import assert from 'node:assert/strict'
import {Group,MeshLambertMaterial,Vector3} from 'three'
import {gloves,gripAngle,gripRadius,gripTube} from './src/gloves.js'
import {createRun,createHill,hillStart,hillFinish,hillDistance,hillLength,step,motor,finish,distance,specs,autopilot,recover} from './src/drive.js'
import {angle,shoulder,bridgeAt,grade,shared,lake,forest,roadFrame} from './src/math.js'
import {terrain} from './src/road.js'
import {surfaceAt,friction,contacts} from './src/contact.js'
import {beginRecord,capture,invalidate,playback} from './src/records.js'
import {forkTerrain} from './src/fork.js'

const dt=.01
function simulate(run,keys,seconds,w=0,check=()=>{}){
 const input=new Set(keys)
 for(let i=0;i<seconds/dt&&!run.done;i++){
  step(run,input,dt,+(w===1),+(w===2))
  check(run.drivers[0])
 }
 return run.drivers[0]
}

assert.equal(distance(-144),0)
assert.equal(distance(finish),4800)
const stops=[],launches=[]
for(const [model,car] of specs.entries()){
 const results=[]
 for(const [w,weather] of ['clear','rain','snow'].entries()){
  const race=createRun(true,model)
  assert.equal(race.drivers.length,6)
  simulate(race,'',320,w,()=>{
   assert.ok(race.rank>=1&&race.rank<=6)
   for(const d of race.drivers){
    assert.ok(Math.abs(d.x)<=4.5+shoulder(d.s))
    assert.ok(Number.isFinite(d.heading)&&Number.isFinite(d.velocity))
    assert.ok(d.velocity>=0&&d.velocity<100)
   }
  })
  assert.ok(race.done)
  assert.equal(distance(race.drivers[0].s),4800)
  const practice=()=>createRun(false,model,true)
  const launch=simulate(practice(),'w',2,w).velocity
  const braking=practice(),d=braking.drivers[0]
  d.velocity=d.along=d.forward=20
  const down=new Set('s')
  for(let i=0;d.velocity>0&&i<1000;i++)step(braking,down,dt,+(w===1),+(w===2))
  assert.equal(d.velocity,0)
  const stoppingDistance=d.rolling
  simulate(braking,'s',1,w)
  assert.equal(motor(d).gear,'R')
  assert.ok(d.forward<0&&d.along<0)
  simulate(braking,'w',2,w)
  assert.ok(!d.reverse&&d.forward>0)
  const rotate=practice(),heading=rotate.drivers[0].heading
  let skid=0
  const spin=simulate(rotate,'wd ',8,w,p=>{skid=Math.max(skid,p.skid)})
  assert.ok(spin.heading-heading>Math.PI*2&&skid>.25)
  assert.ok(!rotate.auto)
  autopilot(rotate,true)
  simulate(rotate,'',4,w)
  assert.ok(rotate.auto&&spin.along>0)
  recover(rotate)
  assert.equal(spin.model,model);assert.equal(spin.heading,angle(spin.s))
  results.push({launch,stoppingDistance,time:race.time})
  console.log(car.name,weather,'sprint',race.time.toFixed(1)+'s','20 m/s stop',stoppingDistance.toFixed(1)+'m')
 }
 assert.ok(results[0].stoppingDistance<results[1].stoppingDistance&&results[1].stoppingDistance<results[2].stoppingDistance)
 assert.ok(results[0].launch>results[2].launch)
 stops.push(results.map(r=>r.stoppingDistance));launches.push(results.map(r=>r.launch))
}
assert.ok(stops[0][0]<stops[1][0]&&stops[2][2]<stops[0][2])
assert.ok(launches[0][0]>launches[1][0]&&launches[2][2]>launches[0][2])
const explore=createRun(false)
simulate(explore,'',225)
assert.equal(explore.drivers.length,1)
assert.ok(explore.drivers[0].s>finish&&!explore.done)
const back=createRun(false,1,true)
const reverse=simulate(back,'s',7)
assert.ok(reverse.s< -190&&reverse.velocity<=14.001)

// Verify indexed asphalt at every strip seam and exact deck clearance
// beneath the driving surface on each of the three crossings.
let previous,prevUV,prevProfile,bridges=0
for(let start=-288;start<finish+96;start+=96){
 const group=new Group(),roads=[],bridge=bridgeAt(start)
 terrain(group,start,96,roads,bridge)
 const {position:pos,uv,roadData:profile}=roads[0].geometry.attributes
 for(let j=0;j<193;j++){
  const k=j*25
  assert.equal(uv.getY(k),start+j/2)
  assert.equal(profile.getX(k),Math.fround(shoulder(start+j/2)))
  assert.ok(Number.isFinite(profile.getY(k)))
  if(j===0&&previous)for(let x=0;x<25;x++){
   const i=previous.count-25+x
   for(const [a,b] of [[uv,prevUV],[profile,prevProfile]]){
    assert.equal(a.getX(x),b.getX(i))
    assert.equal(a.getY(x),b.getY(i))
   }
   assert.deepEqual([pos.getX(x),pos.getY(x),pos.getZ(x)],[previous.getX(i),previous.getY(i),previous.getZ(i)])
  }
  const w=Math.hypot(pos.getX(k)-pos.getX(k+24),pos.getZ(k)-pos.getZ(k+24))
  assert.ok(w>=11.199)
  if(bridge){
   const deck=group.children[1].geometry.attributes.position
   for(let i=0;i<9;i++)assert.ok(pos.getY(k)-deck.getY(j*9+i)>.03)
  }
 }
 if(bridge)bridges++
 previous=pos;prevUV=uv;prevProfile=profile
 group.children.forEach(o=>o.geometry.dispose())
}
assert.equal(bridges,3)
console.log('All nine races, tire and drivetrain tests, reverse, spins, geometry and material seams and bridge clearances passed.')


// First bend assistance, preview and manual override.
for(let model=0;model<3;model++)for(let weather=0;weather<3;weather++){
 const r=createRun(true,model)
 autopilot(r,false)
 assert.equal(r.assist,1)
 let warning=false
 simulate(r,'w',1.4,weather,d=>{
  assert.equal(d.impact,0)
  if(r.brakeCue>0&&r.bendDir)warning=true
  for(const w of d.corners)assert.ok(Number.isFinite(w.travel)&&Math.abs(w.travel)<.1)
 })
 assert.ok(warning)
 assert.equal(r.assist,0)
}
const grid=createRun(true,0,false,true)
assert.ok(!grid.auto)
simulate(grid,'w',2.99)
assert.equal(grid.time,0)
assert.ok(grid.drivers.every(d=>d.velocity===0))
simulate(grid,'w',1.9)
assert.ok(grid.drivers.every(d=>d.velocity>0))
assert.ok(grid.drivers.slice(1).some(d=>d.pass))

const c=specs[0]
assert.ok(friction(c,surfaceAt(264,3,0,0))<friction(c,surfaceAt(264,-3,0,0)))
assert.ok(friction(c,surfaceAt(890,0,0,0,.8,forest))<friction(c,surfaceAt(890,0,0,0,.8,lake)))
assert.ok(friction(c,surfaceAt(0,1.3,0,1))>friction(c,surfaceAt(0,0,0,1)))
for(let model=0;model<3;model++){
 const d=createRun(false,model,true).drivers[0]
 d.ax=-7;d.ay=6
 for(let i=0;i<100;i++)contacts(d,specs[model],dt,0,0,0)
 assert.ok(d.pitch<0&&d.roll>0&&d.corners[0].load>d.corners[3].load)
 d.ax=d.ay=0
 for(let i=0;i<160;i++)contacts(d,specs[model],dt,0,0,0)
 assert.ok(d.corners.every(w=>Math.abs(w.travel)<.001))
}

// Check both paths at the split and merge, including backing across
// the transitions, and verify the pavement meets the wide approach.
assert.ok(grade(1008,forest)-grade(1008,lake)>20)
for(const path of [lake,forest]){
 for(const s of [768,1248]){
  for(const x of [-5.6,0,5.6]){
   const a=roadFrame(s,path*5.6+x,shared),b=roadFrame(s,x,path)
   assert.ok(Math.hypot(...a.map((v,i)=>v-b[i]))<.001)
  }
  for(const dir of [-1,1]){
   const run=createRun(false),d=run.drivers[0],enter=(dir>0)===(s===768)
   run.auto=false
   Object.assign(d,{s:s-dir*.04,path:enter?shared:path,x:enter?path*5.6:0,heading:0,velocity:10,along:10*dir,reverse:dir<0})
   const before=roadFrame(d.s,d.x,d.path)
   simulate(run,'',.01)
   assert.equal(d.path,enter?path:shared)
   assert.ok(Math.hypot(...roadFrame(d.s,d.x,d.path).map((v,i)=>v-before[i]))<.12)
  }
 }
 const run=createRun(false);run.choice=path
 let branched=false
 simulate(run,'',65,0,d=>{if(d.s>800&&d.s<1200){branched=true;assert.equal(d.path,path)}})
 assert.ok(branched&&run.drivers[0].s>1248)
}
for(let s=672;s<1344;s+=96){
 const group=new Group(),roads=[]
 forkTerrain(group,s,96,roads)
 assert.equal(roads.length,s===672||s===1248?1:2)
 for(const mesh of group.children){
  assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite))
  mesh.geometry.dispose()
 }
}

// Personal bests are scoped to the setup, and only manual runs qualify.
const db=new Map(),storage={getItem:key=>db.get(key),setItem:(key,data)=>db.set(key,data)}
const trial=createRun(true,1,false,true)
beginRecord(trial,2,storage)
for(let i=0;i<500;i++){step(trial,new Set('w'),.01,0,1);capture(trial)}
trial.done=true;capture(trial)
assert.equal(db.size,1)
const again=createRun(true,1,false,true)
beginRecord(again,2,storage)
assert.equal(again.record.best.time,trial.time)
assert.ok(playback(again.record.best,1.4).s>0)
assert.equal(playback(again.record.best,trial.time+.001),null)
for(const [model,w,standing] of [[0,2,true],[1,0,true],[1,2,false]]){
 const r=createRun(true,model,false,standing)
 beginRecord(r,w,storage)
 assert.equal(r.record.best,undefined)
 invalidate(r);r.done=true;capture(r)
}
const auto=createRun(true)
beginRecord(auto,0,storage);simulate(auto,'',4);capture(auto)
assert.ok(!auto.record.valid)
assert.equal(db.size,1)
console.log('Handover, standing grid, surface grip, suspension, both forks and ghost recordings passed.')

// Standard controls are continuous, but one press should switch modes once.
const pad={axes:[.09],buttons:Array.from({length:16},()=>({pressed:false,value:0}))}
assert.equal(readPad(pad).active,false)
pad.axes[0]=-.58
pad.buttons[7].value=.51
pad.buttons[12].pressed=true
const half=readPad(pad)
assert.deepEqual(half.pressed,['climb'])
assert.deepEqual(readPad(pad,half.held).pressed,[])
assert.ok(half.steer<0&&half.steer>-.58&&half.gas>.4&&half.gas<.55)
const blank=new Set()
function analogDrive(input,initial=0){
 const run=createRun(false,0,true),d=run.drivers[0]
 d.velocity=d.along=d.forward=initial
 for(let i=0;i<80;i++)step(run,blank,.01,0,0,input)
 return d
}
const slow=analogDrive({...half,steer:0}),fast=analogDrive({...half,steer:0,gas:1})
assert.ok(slow.velocity>0&&slow.velocity<fast.velocity)
assert.ok(analogDrive({...half,steer:0,gas:0,brake:.33},20).velocity>
          analogDrive({...half,steer:0,gas:0,brake:1},20).velocity)
assert.ok(analogDrive({...half,gas:0,brake:.8}).reverse)
assert.ok(analogDrive(half).steer<0)
assert.ok(analogDrive({...half,hand:true}).hand)
assert.equal(hillDistance(hillStart),0)
assert.equal(hillDistance(hillFinish),hillLength)
assert.equal(Math.round(hillLength),246)
for(let model=0;model<3;model++)for(let w=0;w<3;w++){
 const trial=createHill(model)
 assert.equal(trial.drivers.length,1)
 assert.equal(trial.drivers[0].path,forest)
 assert.ok(!trial.auto)
 autopilot(trial,true)
 simulate(trial,'',40,w)
 assert.ok(trial.done&&trial.split>0&&trial.split<trial.time)
 assert.ok(trial.drivers[0].s>=hillFinish)
}
const climb=createHill(0)
beginRecord(climb,0,storage)
for(let i=0;i<3500&&!climb.done;i++){
 step(climb,blank,.01,0,0,{steer:0,gas:1,brake:0,hand:false})
 capture(climb)
}
assert.ok(climb.done&&climb.record.saved)
const retry=createHill()
beginRecord(retry,0,storage)
assert.equal(retry.record.best.time,climb.time)
assert.equal(retry.record.best.split,climb.split)
assert.equal(playback(retry.record.best,0).s,hillStart)
const sprint=createRun(true,0,false,true)
beginRecord(sprint,0,storage)
assert.ok(!sprint.record.best)
console.log('Analog inputs, all nine hill climbs, split timing and event-specific personal bests passed.')

{
 const car=specs[0]
 assert.ok(friction(car,surfaceAt(1010,0,0,0,0,lake))<friction(car,surfaceAt(1010,0,0,0,0,forest)))
 assert.ok(friction(car,surfaceAt(526,0,0,1))<friction(car,surfaceAt(600,0,0,1)))
 assert.equal(surfaceAt(1380,1,1,0).water,0)
 assert.equal(surfaceAt(1380,1,0,1).snow,0)
 const manual=createRun(false,0,true)
 manual.settings.manual=true
 const d=simulate(manual,'w',1)
 assert.equal(motor(d).gear,1)
 step(manual,new Set(['shift','w']),dt,0,0)
 assert.ok(d.clutch&&shift(d,1,car))
 assert.equal(motor(d).gear,2)
 assert.ok(!shift(d,1,car))
 simulate(manual,'w',.1)
 assert.ok(!d.clutch&&d.shiftTime===0)
 d.forward=28
 assert.ok(!shift(d,-1,car))
 for(const abs of [false,true]){
  const stop=createRun(false,0,true),p=stop.drivers[0]
  p.forward=p.along=p.velocity=22
  stop.settings.abs=abs
  simulate(stop,'s',.3,1)
  assert.equal(p.locked,!abs)
  assert.ok(p.disc>0&&p.temp!==48&&p.corners.every(w=>Number.isFinite(w.temp)))
 }
 const visit=arrive(1,4,1440),p=visit.drivers[0]
 assert.equal(p.path,lake);assert.equal(p.s,2355);assert.equal(p.velocity,0)
 simulate(visit,'',.1)
 assert.equal(visit.traffic.length,0)
 visit.settings.traffic=true
 simulate(visit,'',.1)
 assert.ok(visit.traffic.some(c=>c.along<0&&c.path===forest))
 assert.ok(visit.traffic.some(c=>c.along>0&&c.path===lake))
 const film=replayHistory(),x=p.x,temp=p.corners[1].temp
 film.add(visit);p.x+=2;p.corners[1].temp=99;visit.time+=.1;film.add(visit)
 assert.equal(film.sample(0).drivers[0].corners[1].temp,temp)
 assert.ok(Math.abs(film.sample(.05).drivers[0].x-x-1)<1e-6)
 assert.equal(film.sample(.05).traffic.length,5)
 for(let i=0;i<1000;i++){visit.time+=.05;film.add(visit)}
 assert.ok(Math.abs(film.duration-929*.05)<1e-6)
 film.reset();assert.equal(film.sample(0),null)
 visit.settings.traffic=false;simulate(visit,'',.05);assert.equal(visit.traffic.length,0)
}
console.log('Gravel, ice, tunnel, clutch, ABS, heat, map travel, traffic and replay passed.')

// In wheel-local space the finger pads must stay put throughout a turn.
// Check both sides of the grip independently, including return to centre.
{
 const mount=new Group(),pose=gloves(mount,new MeshLambertMaterial())
 function sample(turn){
  pose(turn)
  mount.updateMatrixWorld(true)
  return mount.children.map(hand=>{
   const shell=hand.children[0]
   const points=shell.geometry.attributes.position
   const fingers=[],sleeve=[],contact=new Set()
   let thumb=false
   for(let i=0;i<points.count;i++){
    const p=new Vector3().fromBufferAttribute(points,i).applyMatrix4(shell.matrixWorld)
    assert.ok(Number.isFinite(p.lengthSq()))
    // Measure the actual torus surface. Check the driver-facing pad,
    // too, since a perfectly stable grip can still be anatomically wrong.
    const r=1000*Math.hypot(p.x,p.y),height=p.z*1000
    const gap=Math.hypot(r-gripRadius,height)-gripTube
    assert.ok(gap>-.1,'glove intersects the wheel')
    const along=gripRadius*(Math.atan2(p.y,Math.abs(p.x))-gripAngle)
    if(gap<.35&&height< -12)contact.add(Math.round(along))
    if(gap<.35&&height>10&&r<gripRadius-6&&along>24)thumb=true
    if(p.z<=.054)fingers.push(p.x,p.y,p.z)
    if(p.z>.11)sleeve.push(p.x,p.y,p.z)
   }
   assert.ok(thumb,'thumb is off the inner shoulder')
   const patches=[...contact].sort((a,b)=>a-b)
   const centres=patches.filter((x,i)=>!i||x-patches[i-1]>7)
   assert.equal(centres.length,4,'four separate fingers should wrap the rim')
   for(let i=1;i<4;i++)assert.ok(Math.abs(centres[i]-centres[i-1]-18)<4)
   assert.ok(fingers.length&&sleeve.length)
   return {fingers,sleeve}
  })
 }
 const centre=sample(0)
 for(const turn of [-.76,-.3,.3,.76]){
  sample(turn).forEach(({fingers,sleeve},i)=>{
   assert.deepEqual(fingers,centre[i].fingers)
   assert.notDeepEqual(sleeve,centre[i].sleeve)
  })
 }
 assert.deepEqual(sample(0),centre)
}
console.log('Cockpit grip alignment and wrist motion passed.')

{
 const {graphicsSettings}=await import('./src/quality.js')
 let saved='invalid'
 const storage={getItem:()=>saved,setItem:(_,v)=>{saved=v}}
 const graphics=graphicsSettings(false,storage)
 assert.equal(graphics.choice,'auto')
 assert.equal(graphics.level,2)
 const frames=(count,fps)=>{for(let i=0;i<count;i++)graphics.sample(1/fps)}
 for(const dt of [0,NaN,3])assert.equal(graphics.sample(dt),false)
 frames(38,30);assert.equal(graphics.level,1)
 frames(38,30);assert.equal(graphics.level,0)
 frames(300,60);assert.equal(graphics.level,0)
 frames(300,60);assert.equal(graphics.level,1)
 graphics.select('ultra');frames(180,20)
 assert.equal(graphics.level,2)
 assert.equal(graphicsSettings(true,storage).choice,'ultra')
 graphics.select('balanced');assert.equal(graphics.level,1)
 graphics.select('performance');assert.equal(graphics.level,0)
 graphics.select('auto');assert.equal(graphicsSettings(true,storage).level,0)
 const locked=graphicsSettings(true,{getItem(){throw Error()},setItem(){throw Error()}})
 locked.select('ultra');assert.equal(locked.level,2)
 console.log('Graphics presets, adaptive quality, persistence and storage fallback passed.')
}

// Both lanes, including opposing traffic and the two Explore junctions.
import {traffic} from './src/systems.js'
import {trafficWheel,poseTraffic,tireRadius} from './src/traffic.js'
import {bakeShelter} from './src/skylight.js'
import {Matrix4} from 'three'
{
 const root=new Group(),axle=1.38,wheels=[]
 for(const side of [-1,1])for(const z of [-axle,axle])wheels.push(trafficWheel(root,side,z,wheels.length%3))
 const car={root,axle,wheels}
 for(const wheel of wheels){
  const p=wheel.geometry.attributes.position
  let radius=0
  for(let i=0;i<p.count;i++)radius=Math.max(radius,Math.hypot(p.getY(i),p.getZ(i)))
  assert.ok(Math.abs(radius-tireRadius)<1e-6)
 }
 for(const s of [765,1008,1247,1437]){
  const run=arrive(0,4)
  run.settings.traffic=true;run.drivers[0].s=s
  traffic(run,.01,0,0)
  for(const d of run.traffic){
   d.s=s-5*d.sign;d.heading=null;d.yawTravel=d.wheel=0
  }
  for(let j=0;j<80;j++){
   traffic(run,.01,0,0)
   for(const d of run.traffic){
    poseTraffic(car,d)
    root.updateMatrixWorld()
    assert.ok(Math.abs(d.wheel-d.forward*.01*(j+1))<.026,'wheel follows actual lane length')
    for(const w of wheels){
     const upright=w.parent,local=upright.position
     assert.ok(Math.abs(w.rotation.x*tireRadius+d.wheel-local.x*d.yawTravel)<1e-6)
     assert.equal(w.rotation.y,0)
     assert.ok(local.z<0||upright.rotation.y===0)
     const center=w.getWorldPosition(new Vector3())
     assert.ok(Math.abs(center.y-tireRadius-grade(d.s-Math.cos(d.heading)*local.z,d.path))<.025)
     assert.ok(Math.abs(local.y-tireRadius)<.035,'tire clears fender')
    }
   }
  }
  const d=run.traffic[0],distance=d.wheel
  d.s+=700
  traffic(run,.01,0,0)
  assert.ok(d.wheel-distance<.17,'respawn does not spin the wheel')
 }
 const group=new Group(),roads=[]
 terrain(group,96,96,roads,false)
 const [x,y,z]=roadFrame(144)
 const m=new MeshLambertMaterial()
 m.userData.shelter=[1,.6]
 const canopy=new Matrix4().makeScale(9,8,1).setPosition(x,y+10,z)
 bakeShelter(group,new Map([[m,[null,[canopy]]]]),96,96)
 const shade=roads[0].geometry.attributes.shelter
 assert.ok(Math.max(...shade.array)>60)
 assert.equal(shade.getX(0),0)
 assert.equal(shade.getX(shade.count-1),0)
}
console.log('Traffic wheel radii, roll, contact, both junctions, respawns and procedural ground shade passed.')

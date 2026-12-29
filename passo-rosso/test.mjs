import assert from 'node:assert/strict'
import {Group} from 'three'
import {createRun,step,motor,finish,distance,specs,autopilot,recover} from './src/drive.js'
import {angle,shoulder,bridgeAt} from './src/math.js'
import {terrain} from './src/road.js'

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
  simulate(race,'',240,w,()=>{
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

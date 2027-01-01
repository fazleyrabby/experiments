import {abs,clamp,cos,sin,exp,min,max,lerp,sqrt,angle,wrap,curvature,slope,grade,shoulder,padCenter,shared,inFork,pathAt,lake,forest,smooth} from './math.js'

import {profiles,scout,tactics,wakes} from './rivals.js'
import {defaults,thermal,drivetrain,traffic,pickup} from './systems.js'
import {contacts,friction,surfaceAt,suspension,downforce} from './contact.js'

export const length=4800
const arc=[0]
while(arc.at(-1)<length){
 const ds=arc.length-.5
 arc.push(arc.at(-1)+Math.hypot(1,slope(ds),grade(ds+.5)-grade(ds-.5)))
}
export const finish=arc.length-1-(arc.at(-1)-length)/(arc.at(-1)-arc.at(-2))
export const distance=s=>s<=0?0:s>=finish?length:lerp(arc[Math.floor(s)],arc[Math.floor(s)+1],s%1)

// Survey the uphill half of the forest road from the hollow to the crest.
export const hillStart=786,hillFinish=1001
const hillArc=[0]
for(let s=hillStart;s<hillFinish;s++){
 const rise=grade(s+1,forest)-grade(s,forest)
 hillArc.push(hillArc.at(-1)+Math.hypot(1,slope(s+.5,forest),rise))
}
export const hillLength=hillArc.at(-1)
export function hillDistance(s){
 const t=clamp(s-hillStart,0,hillArc.length-1),i=Math.floor(t)
 return lerp(hillArc[i],hillArc[min(i+1,hillArc.length-1)],t-i)
}

// SI units. The grip values include each car's tire compound.
// Front is the static share of the load on the front axle.
export const specs=[
 {name:'Vento V12',layout:'RWD',mass:1380,power:555,launch:11.6,brakes:14.6,top:92,front:.433,cg:.385,inertia:1.23,
  grip:[1.38,.89,.39],lock:.585,response:8.7,stability:1.65,breakaway:.23,aero:.000088,bands:[0,23,36,49,62,74,85,93]},
 {name:'Corsa GT',layout:'RWD',mass:1530,power:424,launch:10.1,brakes:12.3,top:81,front:.53,cg:.49,inertia:1.46,
  grip:[1.17,.76,.35],lock:.715,response:7.6,stability:.94,breakaway:.42,aero:.00003,bands:[0,21,34,47,60,72,82]},
 {name:'Neve RX',layout:'AWD',mass:1260,power:301,launch:9.5,brakes:11.6,top:68,front:.555,cg:.54,inertia:1.12,
  grip:[1.09,.998,.70],lock:.66,response:10.7,stability:2.18,breakaway:.13,aero:.000021,bands:[0,17,27,37,47,58,69]}
]
const damp=(a,b,k,dt)=>lerp(a,b,1-exp(-k*dt))
const condition=()=>({temp:48,disc:0,fade:0,corners:suspension(),dirt:0,mud:0,moisture:0,snowpack:0,flow:0})
const conditionKeys=Object.keys(condition())
function saveCondition(d){
 return Object.fromEntries(conditionKeys.map(k=>[k,d[k]]))
}
// A paint change and recovery both keep the current tires. Parked cars
// retain their own condition until the next event.
const parked=new WeakMap()
export function switchModel(d,model){
 if(model===d.model)return
 if(!parked.has(d))parked.set(d,[])
 const garage=parked.get(d)
 garage[d.model]=saveCondition(d)
 Object.assign(d,garage[model]??condition(),{model})
 d.nextPreview=0
}
function driver(id,s,x,v){
 return {id,s,x,model:id%3,velocity:v,along:v,slide:0,heading:angle(s),spin:0,steer:0,forward:v,side:0,
  ...condition(),draft:0,gravel:0,powder:0,flame:0,gear:1,shiftTime:0,clutch:false,manual:false,steerInput:0,commit:-1,line:0,lineWeight:0,lapse:-2,nextPreview:0,water:0,puddle:0,pack:0,rolling:0,wheel:0,rearWheel:0,stamp:0,braking:false,hand:false,reverse:false,hold:0,slip:0,skid:0,
  ax:0,ay:0,pitch:0,roll:0,heave:0,impact:0,throttle:0,drift:0,drifting:false}
}
export function createRun(racing,model=0,pad=false,standing=false){
 standing=standing&&racing
 const drivers=Array.from({length:racing?6:1},(_,id)=>{
  const s=pad?padCenter:standing?id*4:[0,16,29,42,55,68][id]
  const d=driver(id,s,pad?0:id%2?-2.16:1.57,pad||standing?0:racing?36+id*.28:30)
  d.path=racing?0:shared
  return d
 })
 drivers[0].model=model
 return {settings:{...defaults},traffic:[],racing,pad,drivers,time:0,auto:!pad&&!standing,done:false,rank:6,standing,
  countdown:standing?3:0,assist:0,residual:0,choice:lake,brakeCue:0,bendDir:0}
}
export function createHill(model=0){
 const run=createRun(false,model)
 const d=driver(0,hillStart,0,0)
 Object.assign(d,{model,path:forest,heading:angle(hillStart,forest)})
 return {...run,hill:true,auto:false,standing:true,choice:forest,drivers:[d],countdown:3}
}
export function recover(run){
 const p=run.drivers[0]
 const lane=[1.7,-1.7,0].find(x=>!run.drivers.slice(1).some(o=>abs(o.s-p.s)<6&&abs(o.x-x)<2.3))
 Object.assign(p,driver(0,p.s,lane??1.7,0),saveCondition(p),{model:p.model,rolling:p.rolling,path:p.path,heading:angle(p.s,p.path)})
 run.assist=0
}
export function autopilot(run,enabled){
 const d=run.drivers[0]
 if(enabled&&(d.reverse||abs(wrap(d.heading-angle(d.s,d.path)))>.86||abs(d.x)>4.5))recover(run)
 run.assist=run.auto&&!enabled?1:0
 run.auto=enabled
}
function fork(run,d){
 if(run.racing)return
 const inside=inFork(d.s)
 if(inside&&d.path===shared){
  d.path=d.x<0?lake:forest
  d.x-=d.path*5.6
  run.choice=d.path
 }else if(!inside&&d.path!==shared){
  d.x+=d.path*5.6
  d.path=shared
 }
}
// Sample the speed envelope far enough ahead to warn the player before
// braking begins. Use the same local conditions when planning for rivals.
function preview(run,d,c,wet,snow){
 const v=d.velocity
 const route=d.path===shared?run.auto?run.choice:d.x<0?lake:forest:d.path
 const braking=1-d.fade
 const worn=1-.14*d.corners.reduce((m,w)=>max(m,w.wear),0)
 let limit=c.top,cue=0,dir=0,margin=Infinity
 for(let dist=0;dist<=180;dist+=9){
  const s=d.s+dist,path=pathAt(s,route)
  const k=curvature(s,path)
  if(abs(k)<.001)continue
  const q=surfaceAt(s,d.x,wet,snow,run.residual,path)
  // Avoid planning an entire turn on a narrow strip of compacted snow.
  q.packed=min(q.packed,.24)
  const mu=friction(c,q)*worn
  const corner=sqrt(mu*(8.05-1.16*snow)/(.00025+abs(k)))
  limit=min(limit,sqrt(corner**2+max(0,dist-11-4*snow)*mu*braking*(10.2-1.4*snow)))
  const room=dist-(v*v-corner*corner)/(mu*12.5*braking)
  if(v>corner+1.5&&room<margin&&room<v*1.24+6){
   margin=room;cue=corner;dir=Math.sign(k)
  }
 }
 if(!d.id){run.brakeCue=cue;run.bendDir=dir}
 d.limit=limit
 if(d.id)scout(run,d,c,wet,snow)
 d.nextPreview=run.time+.115
}

// Enter wide, clip the apex, then unwind. Commit to a pass for long
// enough to get alongside. An overlapping car always gets a full lane.
function pilot(run,d,c,mu){
 const {id,s,x,velocity:v,path}=d
 const style=profiles[id]
 const look=clamp(v*(.522-.102*style.risk),6,27)
 const turn=curvature(s+look*.54,path)
 const now=curvature(s,path),ahead=curvature(s+look*2.15,path)
 let aim=clamp(240*turn+75*now-162*ahead,-2.72,2.72)*clamp(mu*1.66,.47,1)
 let target=(id?46+id*.91+2.6*sin(run.time*.22+id*1.9):run.racing?53+1.9*sin(run.time*.23):32)*min(1,sqrt(mu/1.13))
 // Drivers in front take fewer risks as the pack stretches out.
 const lead=clamp((s-run.drivers[0].s-28)/165)
 const chase=clamp((run.drivers[0].s-s-18)/110)
 if(id)target=min(target+2.6*d.draft,d.limit)*style.pace*(.96-.295*lead+.077*chase)
 else target=min(target+2.6*d.draft,d.limit)
 if(!run.racing){
  const apron=shoulder(s,path)
  aim=path===shared&&s%1440>=672&&s%1440<1344?lerp(1.44,run.choice*5.6,smooth(apron/4.6)):aim*.38
 }
 if(!run.racing)for(const car of run.traffic){
  const gap=car.s-s
  if(car.path!==path||gap<0||gap>55)continue
  if(car.sign>0&&abs(car.x-aim)<2.5)target=min(target,car.velocity+(gap-13)*.66)
  if(car.sign<0&&gap<48)aim=max(aim,car.x+2.56)
 }
 if(run.racing){
  const plan=tactics(run,d,aim,ahead||turn)
  aim=plan.aim;target*=plan.factor
 }
 let left=-3.55,right=3.55
 for(const o of run.drivers){
  if(o===d)continue
  const gap=o.s-s
  if(abs(gap)<8.4){
   const side=x===o.x?id-o.id:x-o.x
   if(side>0)left=max(left,o.x+2.69)
   else right=min(right,o.x-2.69)
  }
  if(gap>0&&gap<24&&abs(x-o.x)<2.62){
   const closing=max(0,d.along-o.along)
   if(gap<11.6-3*style.risk+closing*(1.5-.54*style.risk))target=min(target,max(0,o.along)+(gap-9.2+2.3*style.risk)*1.16)
  }
 }
 if(run.racing)aim=clamp(aim,clamp(left,-3.55,3.55),clamp(right,-3.55,3.55))
 const error=wrap(angle(s,path)-d.heading)
 const steer=2.68*turn+clamp(aim-x,-3,3)*5.36/(look*look)+error*5.36/look-.07*(d.spin-turn*v)
 const demand=(target-d.along)*1.36
 return {steer,gas:clamp(demand/7),brake:clamp(-demand/9),hand:false,aim,assist:1}
}
function pedals(d,c,input,dt,pad){
 const digital=+input.has('d')-input.has('a')
 const up=input.has('w')?1:pad?.gas||0
 const down=input.has('s')?1:pad?.brake||0
 const hand=input.has(' ')||!!pad?.hand
 // Only a deliberate hold through a stop selects the opposite gear.
 const shift=d.reverse?up:down
 d.hold=shift>.22&&!hand&&d.velocity<.62?d.hold+dt:0
 if(d.hold>(d.reverse?.1:.26)){d.reverse=!d.reverse;d.hold=0}
 const brake=d.reverse?up:down
 const gas=(d.reverse?down:up)*(1-brake)
 // Ramp digital input for small corrections. Releasing or countersteering
 // returns to centre quickly. Analog input already has a continuous range.
 const speed=clamp(d.velocity/42)
 const opposite=d.steerInput*digital<0
 const rate=hand||!digital||opposite?14:lerp(9,5.6,speed)
 d.steerInput+=clamp(digital-d.steerInput,-rate*dt,rate*dt)
 const amount=digital?d.steerInput:pad?.steer||d.steerInput
 // Restore steering travel while steering into a slide. A deliberate
 // countersteer can then align the fronts with the direction of travel.
 const catchSlide=amount*d.slip>0?smooth((abs(d.slip)-.07)/.35):0
 const lock=c.lock/(1+(d.velocity/(hand?20:11.4+12*catchSlide))**1.97)
 return {steer:amount*lock,gas,brake,hand}
}

function integrate(d,c,ctl,dt,mu,wet,snow){
 const {gas,brake,hand}=ctl
 const heading=angle(d.s,d.path),relative=wrap(d.heading-heading)
 const cs=cos(relative),sn=sin(relative)
 // Resolve velocity in the car frame. Yaw and translation evolve independently.
 const u=d.along*cs+d.slide*sn,v=d.slide*cs-d.along*sn,speed=Math.hypot(u,v)
 const direction=d.reverse?-1:1
 d.steer=damp(d.steer,clamp(ctl.steer,-c.lock,c.lock),c.response,dt)
 d.throttle=damp(d.throttle,gas,gas?8:16,dt)
 d.hand=hand
 const trail=2.68*c.front,nose=2.68-trail
 const springs=d.corners
 const transfer=(springs[0].load+springs[2].load-springs[1].load-springs[3].load)/8
 const loadF=clamp(c.front+.58*transfer-.42*c.cg*d.ax/26.29,.25,.75)
 const grip=9.81*mu*(1+downforce(d,c))
 const awd=c.layout==='AWD'
 const power=min(c.launch,c.power*930/(c.mass*max(5,abs(u))))
 const drive=drivetrain(d,c,abs(u),d.throttle*(d.reverse?5.4:power)*direction,dt)
 const drag=(.17+speed*speed*(.00036*(1-.41*d.draft)+wet*.00013+snow*.00029))*clamp(speed*2)
 const requested=c.brakes*(1-d.fade)*brake
 const locked=!ctl.abs&&requested>grip*.97&&speed>1.3
 const stop=min(requested,grip*(locked?.68:.97))
 d.locked=locked
 const slipFront=Math.atan2(v+nose*d.spin,max(abs(u),2.7))-d.steer*clamp(u/2.7,-1,1)
 const slipRear=Math.atan2(v-trail*d.spin,max(abs(u),2.7))
 const powerSlide=clamp((abs(slipRear)-.085)*3.3)*d.throttle
 const catching=clamp(d.steer*slipRear*14)*(1-brake)
 const loss=hand?.93:powerSlide*c.breakaway*(1+.37*wet+.55*snow)*(1-.36*catching)
 const frontLimit=grip*loadF*d.frontGrip/mu,rearLimit=grip*(1-loadF)*d.rearGrip/mu
 const driveGrip=grip*(awd?.95:.74)*(hand?1:1-.39*clamp(abs(slipRear)*3)*(1-c.breakaway))
 const spinRatio=clamp((abs(drive)-driveGrip)/max(1,driveGrip))
 const wheelspin=ctl.tc||hand?0:spinRatio
 const engine=clamp(drive,-driveGrip,driveGrip)*(1-.23*wheelspin)
 thermal(d,dt,stop,+locked,wheelspin)
 const longitudinalFront=engine*(awd?.36:0)-stop*loadF*Math.sign(u)
 const longitudinalRear=engine*(awd?.64:1)-stop*(1-loadF)*Math.sign(u)
 const combined=(force,limit)=>sqrt(max(.12,1-.85*(force/limit)**2))
 const stiffness=10.8/sqrt(mu)
 const fyFront=-(locked?.09:1)*frontLimit*Math.tanh(slipFront*stiffness)*combined(longitudinalFront,frontLimit)
 const fyRear=-(locked?.12:1)*(1-.72*wheelspin)*rearLimit*Math.tanh(slipRear*stiffness*1.09)*(1-loss)*combined(longitudinalRear,rearLimit)
 const ax=longitudinalRear+longitudinalFront*cos(d.steer)-fyFront*sin(d.steer)
 const ay=fyFront*cos(d.steer)+longitudinalFront*sin(d.steer)+fyRear
 // Locked rears and throttle keep the inside wheel spinning. The differential
 // adds a yaw moment under power, proportional to grip and steering input.
 const diff=hand?direction*d.throttle*clamp(d.steer*3,-1,1)*grip*(awd?.11:.24)*clamp(speed/3):0
 const torque=(ay-fyRear)*nose-fyRear*trail+diff
 const yawDamping=(hand?.81:!ctl.esc?.42:c.stability*(1-powerSlide*.25))*(.57+.43*mu)
 // Differential braking helps catch a slide on release without cancelling a handbrake turn.
 const correction=hand||!ctl.esc?0:clamp(slipRear,-.68,.68)*clamp(speed/8)*(4.5+4*brake+2*(1-gas)+c.stability)
 d.spin+=dt*(torque/c.inertia-(yawDamping+(hand?0:catching*1.35))*d.spin+correction)
 d.spin=clamp(d.spin,-3.92,3.92)
 let lateral=ax*sn+ay*cs
 if(ctl.aim!==undefined){
  // Cruise uses stability control and a preview of the required centripetal
  // acceleration. The steering servo can counter a slide after a collision.
  const bend=curvature(d.s,d.path)*d.along**2
  const lane=clamp((ctl.aim-d.x)*5.8-4.25*d.slide,-grip*.67,grip*.67)
  const capacity=grip*sqrt(max(.49,1-(stop/grip)**2))
  lateral=lerp(lateral,clamp(bend+lane,-capacity,capacity),ctl.assist)
  const yawTarget=heading+Math.atan2(d.slide,max(6,d.along))+clamp(lateral*.004,-.064,.064)
  const rate=curvature(d.s,d.path)*d.along+wrap(yawTarget-d.heading)*7.5
  d.spin=damp(d.spin,rate,30*ctl.assist,dt)
 }
 const incline=(grade(d.s+.25,d.path)-grade(d.s-.25,d.path))*2/Math.hypot(1,slope(d.s,d.path))
 let a=d.along+dt*(ax*cs-ay*sn-9.81*incline*clamp(speed*1.5))
 let b=d.slide+dt*lateral
 const handDrag=hand?(gas?.48:4.6)*mu:0
 const resistance=(drag+handDrag+speed*.035*abs(sin(relative)))*dt
 const reduction=max(0,1-resistance/max(.001,Math.hypot(a,b)))
 a*=reduction;b*=reduction
 if(((brake||hand&&!gas)&&speed<.32)||(!gas&&speed<.055)){a=0;b=0;d.spin*=exp(-dt*15)}
 const limit=d.reverse?14:c.top
 if(Math.hypot(a,b)>limit){
  const k=max(limit, speed-8*dt)/Math.hypot(a,b);a*=k;b*=k
 }
 d.heading+=d.spin*dt
 const scale=Math.hypot(1,slope(d.s,d.path))*(1-curvature(d.s,d.path)*d.x)
 d.s+=a*dt/scale;d.x+=b*dt
 const delta=angle(d.s,d.path)-heading
 d.along=a*cos(delta)+b*sin(delta);d.slide=b*cos(delta)-a*sin(delta)
 d.ax=damp(d.ax,ax,9,dt);d.ay=damp(d.ay,lateral*cs-ax*sn,10,dt)
 d.impact*=exp(-dt*6)
 d.braking=brake>.03||hand
 d.skid=damp(d.skid,clamp((abs(slipRear)-.105)*2.1+(hand||locked?.67:wheelspin*.64))*clamp(speed/5),9,dt)
 d.rolling+=speed*dt
 d.wheel+=locked?0:u*dt
 d.rearWheel+=(locked||hand&&!gas?0:u+direction*wheelspin*16+direction*gas*d.skid*(awd?5:14))*dt
}
function constrain(d){
 const rel=d.heading-angle(d.s,d.path)
 // Project the chassis footprint onto the road normal, including during spins.
 const edge=5.54+shoulder(d.s,d.path)-abs(cos(rel))*1.06-abs(sin(rel))*2.33
 if(abs(d.x)<=edge)return
 const side=Math.sign(d.x)
 d.x=side*edge
 const hit=max(0,d.slide*side)
 if(hit<=0)return
 d.slide=-side*hit*.24
 // Scrubbing along the guardrail bleeds speed in proportion to side load.
 d.along*=1-min(.42,hit*.045)
 d.spin-=side*clamp(hit*.083,0,.89)*cos(rel)
 d.impact=clamp(hit*.135)
}
function collide(a,b){
 const da=a.heading-angle(a.s),db=b.heading-angle(b.s)
 const extent=(d,t)=>2.31*abs(cos(d-t))+1.04*abs(sin(d-t))
 const ds=(a.s-b.s)*Math.hypot(1,slope(a.s)),dx=a.x-b.x
 let depth=Infinity,nx=0,ns=0
 for(const axis of [da,db,da+Math.PI/2,db+Math.PI/2]){
  const proj=ds*cos(axis)+dx*sin(axis)
  const overlap=extent(da,axis)+extent(db,axis)-abs(proj)
  if(overlap<=0)return
  if(overlap<depth){
   const sign=proj<0?-1:1
   depth=overlap;nx=sin(axis)*sign;ns=cos(axis)*sign
  }
 }
 const impulse=max(0,(b.along-a.along)*ns+(b.slide-a.slide)*nx)*1.14
 const massA=specs[a.model].mass,massB=specs[b.model].mass
 for(const [d,k] of [[a,massB/(massA+massB)],[b,-massA/(massA+massB)]]){
  d.x+=depth*k*nx;d.s+=depth*k*ns/Math.hypot(1,slope(d.s,d.path))
  d.along+=impulse*k*ns;d.slide+=impulse*k*nx;d.impact=max(d.impact,clamp(impulse*.1))
 }
}
export function step(run,input,dt,wet,snow,pad=null){
 const {drivers,racing}=run,player=drivers[0]
 run.snow=snow
 run.residual=max(wet,run.residual*exp(-dt/21))
 if(run.countdown>0){
  run.countdown=max(0,run.countdown-dt)
  return
 }
 if(!run.time&&!run.standing&&!run.pad){
  const pace=1-.18*wet-.48*snow
  for(const d of drivers){d.forward*=pace;d.along*=pace;d.velocity*=pace}
 }
 const previousS=player.s
 run.time+=dt
 if(racing)wakes(drivers,dt)
 for(const d of drivers){
  const c=specs[d.model],mu=contacts(d,c,dt,wet,snow,run.residual)
  if(run.time>=d.nextPreview)preview(run,d,c,wet,snow)
  let ctl
  if(d.id||run.auto)ctl=pilot(run,d,c,mu)
  else{
   ctl=pedals(d,c,input,dt,pad)
   if(ctl.hand)run.assist=0
   if(run.assist>0){
    const guide=pilot(run,d,c,mu)
    const f=smooth(run.assist)*(ctl.steer?.32:1)
    ctl.aim=guide.aim
    ctl.assist=f
    ctl.steer=lerp(ctl.steer,guide.steer,f)
    ctl.brake=max(ctl.brake,f*guide.brake)
    ctl.gas*=1-ctl.brake
    run.assist=max(0,run.assist-dt/1.35)
   }
  }
  const manual=!d.id&&!run.auto
  const assists=manual?run.settings:defaults
  d.manual=assists.manual
  d.clutch=d.manual&&input.has('shift')
  ctl.abs=assists.abs;ctl.tc=assists.tc;ctl.esc=assists.esc
  integrate(d,c,ctl,dt,mu,d.water,d.powder)
  pickup(d,dt)
  if(run.hill&&d.s<hillStart-10){
   d.s=hillStart-10;d.along=max(0,d.along)
  }
  fork(run,d)
  constrain(d)
 }
 traffic(run,dt,wet,snow)
 for(let i=0;i<drivers.length;i++)for(let j=i+1;j<drivers.length;j++){
  const a=drivers[i],b=drivers[j]
  if(abs(a.s-b.s)<5.4&&abs(a.x-b.x)<5.4)collide(a,b)
 }
 for(const d of drivers){
  constrain(d)
  const yaw=d.heading-angle(d.s,d.path)
  d.velocity=Math.hypot(d.along,d.slide)
  d.forward=d.along*cos(yaw)+d.slide*sin(yaw)
  d.side=d.slide*cos(yaw)-d.along*sin(yaw)
  d.slip=Math.atan2(d.side,max(.5,abs(d.forward)))
  d.drifting=d.velocity>1.5&&abs(d.slip)>.19&&d.skid>.15
  d.drift=d.drifting?d.drift+d.velocity*dt:0
 }
 if(run.hill){
  const here=hillDistance(player.s)
  if(!run.split&&here>=hillLength*.5){
   const before=hillDistance(previousS)
   run.split=run.time-dt*(here-hillLength*.5)/(here-before)
  }
  if(player.s>=hillFinish){
   run.time-=dt*(player.s-hillFinish)/(player.s-previousS)
   player.stamp=run.time;run.done=true
  }
 }else if(racing){
  for(const d of drivers)if(d.s>=finish&&!d.stamp)d.stamp=run.time
  run.rank=1+drivers.filter(d=>d!==player&&(d.stamp||d.s>player.s)).length
  run.done=!!player.stamp
 }
}
export function motor(d){
 const bands=specs[d.model].bands,v=abs(d.forward)
 let gear=1
 while(gear<bands.length-1&&v>=bands[gear])gear++
 if(d.reverse)return {gear:'R',rpm:980+clamp(v/14)*5350}
 if(d.manual){
  gear=min(d.gear,bands.length-1)
  return {gear,rpm:d.clutch?930+d.throttle*7370:clamp(v/bands[gear]*8300,930,8300)}
 }
 const rev=clamp((v-bands[gear-1])/(bands[gear]-bands[gear-1]))
 const rpm=gear===1?930+rev*7370:5230+rev*3070
 return {gear,rpm:min(8300,rpm+2300*d.skid*d.throttle)}
}

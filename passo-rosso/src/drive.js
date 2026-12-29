import {abs,clamp,cos,sin,exp,min,max,lerp,sqrt,angle,wrap,curvature,slope,grade,shoulder,padCenter} from './math.js'

export const length=4800
const arc=[0]
while(arc.at(-1)<length){
 const ds=arc.length-.5
 arc.push(arc.at(-1)+Math.hypot(1,slope(ds),grade(ds+.5)-grade(ds-.5)))
}
export const finish=arc.length-1-(arc.at(-1)-length)/(arc.at(-1)-arc.at(-2))
export const distance=s=>s<=0?0:s>=finish?length:lerp(arc[Math.floor(s)],arc[Math.floor(s)+1],s%1)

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
export function gripAt(c,wet,snow){
 return c.grip[0]+(c.grip[1]-c.grip[0])*wet+(c.grip[2]-c.grip[0])*snow
}
const damp=(a,b,k,dt)=>lerp(a,b,1-exp(-k*dt))
function driver(id,s,x,v){
 return {id,s,x,model:id%3,velocity:v,along:v,slide:0,heading:angle(s),spin:0,steer:0,forward:v,side:0,
  rolling:0,wheel:0,rearWheel:0,stamp:0,braking:false,hand:false,reverse:false,hold:0,slip:0,skid:0,
  ax:0,ay:0,pitch:0,roll:0,heave:0,impact:0,throttle:0,drift:0,drifting:false}
}
export function createRun(racing,model=0,pad=false){
 const drivers=Array.from({length:racing?6:1},(_,id)=>
  driver(id,pad?padCenter:[0,19,38,55,75,94][id],pad?0:id%2?-2.16:1.57,pad?0:racing?40+id*.42:30))
 drivers[0].model=model
 return {racing,drivers,time:0,auto:!pad,done:false,rank:6,goal:1.57}
}
export function recover(run){
 const p=run.drivers[0]
 const lane=[1.7,-1.7,0].find(x=>!run.drivers.slice(1).some(o=>abs(o.s-p.s)<6&&abs(o.x-x)<2.3))
 Object.assign(p,driver(0,p.s,lane??1.7,0),{model:p.model,rolling:p.rolling})
}
export function autopilot(run,enabled){
 const d=run.drivers[0]
 if(enabled&&(d.reverse||abs(wrap(d.heading-angle(d.s)))>.86||abs(d.x)>4.5))recover(run)
 run.auto=enabled
}

// Use the same tire model for cruise and manual driving. Preview the next
// bend, request steering and pedals, and let the chassis choose its path.
function pilot(run,d,c,mu){
 const {id,s,x,velocity:v}=d
 const look=clamp(v*.47,6,27)
 const turn=curvature(s+look*.54)
 let aim=(id%2?-2.08:2.06)+.21*sin(s*.025+id)
 let target=(id?43+id*1.46+3.7*sin(run.time*.22+id*1.9):run.racing?53+1.9*sin(run.time*.23):32)*min(1,sqrt(mu/1.13))
 for(let dist=0;dist<=135;dist+=15){
  const limit=mu*8.55/(.00025+abs(curvature(s+dist)))
  target=min(target,sqrt(limit+max(0,dist-12)*mu*11))
 }
 let next=null
 for(const other of run.drivers){
  const gap=other.s-s
  if(gap>0&&gap<54&&(!next||other.s<next.s))next=other
  if(gap>0&&gap<20&&abs(x-other.x)<2.36)target=min(target,max(0,other.along)+(gap-8)*.99)
 }
 if(!id){
  if(next&&next.s-s<45)run.goal=next.x>0?-2.05:2.05
  if(!next&&run.drivers.every(o=>o===d||abs(o.s-s)>12))run.goal=1.57
  aim=run.goal
 }
 aim-=clamp(turn*51,-.49,.49)
 const error=wrap(angle(s)-d.heading)
 const steer=2.68*turn+clamp(aim-x,-3,3)*5.36/(look*look)+error*5.36/look-.07*(d.spin-turn*v)
 const demand=(target-d.along)*1.36
 return {steer,gas:clamp(demand/7),brake:clamp(-demand/9),hand:false,aim}
}
function pedals(d,c,input,dt){
 const left=+input.has('a'),right=+input.has('d')
 const up=input.has('w'),down=input.has('s'),hand=input.has(' ')
 // A gear change requires slowing to a stop and holding the opposite pedal.
 const shift=d.reverse?up:down
 d.hold=shift&&!hand&&d.velocity<.62?d.hold+dt:0
 if(d.hold>(d.reverse?.1:.26)){d.reverse=!d.reverse;d.hold=0}
 const brake=d.reverse?up:down
 const gas=!brake&&(d.reverse?down:up)
 const lock=c.lock/(1+(d.velocity/(hand?20:10.8))**1.97)
 return {steer:(right-left)*lock,gas:+gas,brake:+brake,hand}
}

function integrate(d,c,ctl,dt,mu,wet,snow){
 const {gas,brake,hand}=ctl
 const heading=angle(d.s),relative=wrap(d.heading-heading)
 const cs=cos(relative),sn=sin(relative)
 // Resolve velocity in the car frame. Yaw and translation evolve independently.
 const u=d.along*cs+d.slide*sn,v=d.slide*cs-d.along*sn,speed=Math.hypot(u,v)
 const direction=d.reverse?-1:1
 d.steer=damp(d.steer,clamp(ctl.steer,-c.lock,c.lock),c.response,dt)
 d.throttle=damp(d.throttle,gas,gas?8:16,dt)
 d.hand=hand
 const trail=2.68*c.front,nose=2.68-trail
 const loadF=clamp(c.front-c.cg*d.ax/26.29,.25,.75)
 const grip=9.81*mu*(1+c.aero*speed*speed)
 const awd=c.layout==='AWD'
 const power=min(c.launch,c.power*930/(c.mass*max(5,abs(u))))
 const drive=d.throttle*(d.reverse?5.4:power)*direction
 const drag=(.17+speed*speed*(.00036+wet*.00013+snow*.00029))*clamp(speed*2)
 const stop=min(c.brakes,grip*.97)*brake
 const slipFront=Math.atan2(v+nose*d.spin,max(abs(u),2.7))-d.steer*clamp(u/2.7,-1,1)
 const slipRear=Math.atan2(v-trail*d.spin,max(abs(u),2.7))
 const powerSlide=clamp((abs(slipRear)-.085)*3.3)*d.throttle
 const loss=hand?.93:powerSlide*c.breakaway*(1+.37*wet+.55*snow)
 const frontLimit=grip*loadF,rearLimit=grip*(1-loadF)
 const driveGrip=grip*(awd?.95:.74)*(hand?1:1-.39*clamp(abs(slipRear)*3)*(1-c.breakaway))
 const engine=clamp(drive,-driveGrip,driveGrip)
 const longitudinalFront=engine*(awd?.36:0)-stop*loadF*Math.sign(u)
 const longitudinalRear=engine*(awd?.64:1)-stop*(1-loadF)*Math.sign(u)
 const combined=(force,limit)=>sqrt(max(.12,1-.85*(force/limit)**2))
 const stiffness=10.8/sqrt(mu)
 const fyFront=-frontLimit*Math.tanh(slipFront*stiffness)*combined(longitudinalFront,frontLimit)
 const fyRear=-rearLimit*Math.tanh(slipRear*stiffness*1.09)*(1-loss)*combined(longitudinalRear,rearLimit)
 const ax=longitudinalRear+longitudinalFront*cos(d.steer)-fyFront*sin(d.steer)
 const ay=fyFront*cos(d.steer)+longitudinalFront*sin(d.steer)+fyRear
 // Locked rears and throttle keep the inside wheel spinning. The differential
 // adds a yaw moment under power, proportional to grip and steering input.
 const diff=hand?direction*d.throttle*clamp(d.steer*3,-1,1)*grip*(awd?.11:.24)*clamp(speed/3):0
 const torque=(ay-fyRear)*nose-fyRear*trail+diff
 const yawDamping=(hand?.81:c.stability*(1-powerSlide*.25))*(.57+.43*mu)
 // Differential braking helps catch a slide on release without cancelling a handbrake turn.
 const correction=hand?0:clamp(slipRear,-.68,.68)*clamp(speed/8)*(4.5+4*brake+2*(1-gas)+c.stability)
 d.spin+=dt*(torque/c.inertia-yawDamping*d.spin+correction)
 d.spin=clamp(d.spin,-3.92,3.92)
 let lateral=ax*sn+ay*cs
 if(ctl.aim!==undefined){
  // Cruise uses stability control and a preview of the required centripetal
  // acceleration. The steering servo can counter a slide after a collision.
  const bend=curvature(d.s)*d.along**2
  const lane=clamp((ctl.aim-d.x)*5.8-4.25*d.slide,-grip*.67,grip*.67)
  const capacity=grip*sqrt(max(.49,1-(stop/grip)**2))
  lateral=clamp(bend+lane,-capacity,capacity)
  const yawTarget=heading+Math.atan2(d.slide,max(6,d.along))+clamp(lateral*.004,-.064,.064)
  const rate=curvature(d.s)*d.along+wrap(yawTarget-d.heading)*7.5
  d.spin=damp(d.spin,rate,30,dt)
 }
 const incline=(grade(d.s+.25)-grade(d.s-.25))*2/Math.hypot(1,slope(d.s))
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
 const scale=Math.hypot(1,slope(d.s))*(1-curvature(d.s)*d.x)
 d.s+=a*dt/scale;d.x+=b*dt
 const delta=angle(d.s)-heading
 d.along=a*cos(delta)+b*sin(delta);d.slide=b*cos(delta)-a*sin(delta)
 d.ax=damp(d.ax,ax,9,dt);d.ay=damp(d.ay,lateral*cs-ax*sn,10,dt)
 d.pitch=damp(d.pitch,clamp(d.ax*c.cg*.008,-.055,.046),11,dt)
 d.roll=damp(d.roll,clamp(d.ay*c.cg*.011,-.08,.08),9,dt)
 d.impact*=exp(-dt*6)
 d.braking=!!brake||hand
 d.skid=damp(d.skid,clamp((abs(slipRear)-.105)*2.1+(hand?.67:0))*clamp(speed/5),9,dt)
 d.rolling+=speed*dt
 d.wheel+=u*dt
 d.rearWheel+=(hand&&!gas?0:u+direction*gas*d.skid*(awd?5:14))*dt
}
function constrain(d){
 const rel=d.heading-angle(d.s)
 // Project the chassis footprint onto the road normal, including during spins.
 const edge=5.54+shoulder(d.s)-abs(cos(rel))*1.06-abs(sin(rel))*2.33
 if(abs(d.x)<=edge)return
 const side=Math.sign(d.x)
 d.x=side*edge
 const hit=max(0,d.slide*side)
 if(hit<=0)return
 d.slide=-side*hit*.24
 d.along*=1-min(.29,hit*.024)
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
  d.x+=depth*k*nx;d.s+=depth*k*ns/Math.hypot(1,slope(d.s))
  d.along+=impulse*k*ns;d.slide+=impulse*k*nx;d.impact=max(d.impact,clamp(impulse*.1))
 }
}
export function step(run,input,dt,wet,snow){
 const {drivers,racing}=run,player=drivers[0]
 run.time+=dt
 for(const d of drivers){
  const c=specs[d.model],mu=gripAt(c,wet,snow)
  const ctl=d.id||run.auto?pilot(run,d,c,mu):pedals(d,c,input,dt)
  integrate(d,c,ctl,dt,mu,wet,snow)
  constrain(d)
 }
 for(let i=0;i<drivers.length;i++)for(let j=i+1;j<drivers.length;j++){
  const a=drivers[i],b=drivers[j]
  if(abs(a.s-b.s)<5.4&&abs(a.x-b.x)<5.4)collide(a,b)
 }
 for(const d of drivers){
  constrain(d)
  const yaw=d.heading-angle(d.s)
  d.velocity=Math.hypot(d.along,d.slide)
  d.forward=d.along*cos(yaw)+d.slide*sin(yaw)
  d.side=d.slide*cos(yaw)-d.along*sin(yaw)
  d.slip=Math.atan2(d.side,max(.5,abs(d.forward)))
  d.drifting=d.velocity>1.5&&abs(d.slip)>.19&&d.skid>.15
  d.drift=d.drifting?d.drift+d.velocity*dt:0
 }
 if(racing){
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
 const rev=clamp((v-bands[gear-1])/(bands[gear]-bands[gear-1]))
 const rpm=gear===1?930+rev*7370:5230+rev*3070
 return {gear,rpm:min(8300,rpm+2300*d.skid*d.throttle)}
}

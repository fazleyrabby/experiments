import {abs,clamp,max,min,wrap,roadFrame,pathAt,shared,forest,lake,shoulder,smooth,sin} from './math.js'

export const defaults={abs:true,tc:true,esc:true,manual:false,traffic:false,hands:true}
export function shift(d,direction,spec){
 const gear=clamp(d.gear+direction,1,spec.bands.length-1)
 if(d.reverse||d.shiftTime>0||gear===d.gear||abs(d.forward)>spec.bands[gear]*1.08)return false
 d.gear=gear
 d.shiftTime=d.clutch?.045:.26
 d.flame=direction>0&&d.throttle>.42?.14:0
 return true
}
export function drivetrain(d,spec,speed,drive,dt){
 d.shiftTime=max(0,d.shiftTime-dt)
 d.flame=max(0,d.flame-dt)
 if(d.lastThrottle>.72&&d.throttle<=.72&&speed>19)d.flame=.14
 d.lastThrottle=d.throttle
 if(!d.manual||d.reverse)return drive
 const top=spec.bands[d.gear],ratio=speed/top
 if(d.clutch||d.shiftTime>0)return 0
 if(ratio>1)return -min(5,(ratio-1)*75)
 return drive*(1-.085*(d.gear-1))*clamp(.45+ratio*2+(d.gear===1?.55:0))
}
// Disc heat is normalized from ambient to the top of the useful range.
// Brake work scales with speed and achieved deceleration, not pedal travel.
export function thermal(d,dt,braking,locked,wheelspin){
 const speed=d.velocity,snow=d.powder
 const ambient=22-19*snow-9*d.water
 const cooling=.018+.014*d.water+.024*snow+speed*.00035
 const air=.042+.0015*speed*(1-.35*d.draft)+d.water*.26+snow*.18
 const work=braking*speed*[.00071,.00088,.00081][d.model]
 let temp=0,disc=0,fade=0
 for(const [i,w] of d.corners.entries()){
  const rear=i%2
  const bias=rear?.75:1.25
  w.heat=clamp(w.heat+dt*(work*bias-w.heat*air))
  const slip=(rear?d.skid*19+wheelspin*12:0)+locked*12
  const heat=(speed*.037+abs(d.ay)*.157+braking*speed*.0046*bias+slip)*w.load
  w.temp=clamp(w.temp+dt*(heat-(w.temp-ambient)*cooling),-5,160)
  w.pressure=45.7*(w.temp+273.15)/321.15-14.7
  const scrub=1+slip*.95+abs(d.ay)*.093+d.gravel*.9
  const hot=1+2.4*clamp((w.temp-92)/48)
  w.wear=clamp(w.wear+speed*dt*scrub*hot*w.load*(1-.6*snow-.28*d.water)/98000)
  temp+=w.temp*.25
  disc=max(disc,w.heat)
  fade+=smooth((w.heat-.63)/.36)*bias*.25
 }
 d.disc=disc;d.temp=temp;d.fade=fade*.43
}

// Accumulation belongs to the car. Driving on clean wet pavement rinses
// mud away, while meltwater and road dust remain after the sky clears.
export function pickup(d,dt){
 const v=d.velocity,metres=v*dt
 const dust=metres*(.000042+.0048*d.gravel+.00071*d.skid)*(1-d.powder)
 const slurry=d.gravel*d.water*metres*.009
 const wash=dt*d.water*(.042+v*.0027)*(1-d.gravel)
 d.dirt=clamp(d.dirt+dust*(1-d.dirt)-wash*d.dirt)
 d.mud=clamp(d.mud+slurry*(1-d.mud)-wash*d.mud*.61)
 const melt=d.snowpack*dt*(.032*(1-d.powder)+.28*d.water+.0013*v)
 d.snowpack=clamp(d.snowpack+dt*d.powder*(.11+.0024*v)*(1-d.snowpack)-melt)
 d.moisture=clamp(d.moisture+(1-d.moisture)*(dt*d.water*1.8+melt)-dt*d.moisture*(.039+v*.003))
 d.flow+=dt*d.moisture*(.07+v*.005)
}

// Civilian traffic follows the two lanes independently of the player.
// Recycle vehicles only once they leave the streamed area.
function lane(s,route,sign){
 const path=pathAt(s,route)
 const approach=path===shared&&s>0&&s%1440>=672&&s%1440<1344
 const x=sign*2.34+(approach?route*shoulder(s,path):0)
 return {path,x,point:roadFrame(s,x,path)}
}
export function traffic(run,dt,wet,snow){
 const p=run.drivers[0]
 if(run.racing||run.hill||run.pad||!run.settings.traffic){run.traffic=[];return}
 if(!run.traffic.length){
  run.traffic=[56,102,221,-88,315].map((delta,i)=>({
   id:i+1,model:i%3,s:p.s+delta,sign:i%2?-1:1,route:i%3?forest:lake,side:0,
   hand:false,puddle:0,skid:0,braking:false,throttle:.3,forward:0,wheel:0,yawTravel:0
  }))
 }
 for(const car of run.traffic){
  const {sign,route}=car
  const gap=car.s-p.s
  if(abs(gap)>364)car.s-=Math.sign(gap)*700
  const speed=(sign===1?16:18)*(1-.21*wet-.38*snow)
  // Measure the lane itself, including the approach flare and altitude.
  // Sampling after recycling keeps the 700 m teleport out of the odometer.
  const [ax,ay,az]=lane(car.s,route,sign).point
  const [bx,by,bz]=lane(car.s+.5*sign,route,sign).point
  car.s+=dt*sign*speed*.5/Math.hypot(bx-ax,by-ay,bz-az)
  const {path,x,point:[cx,cy,cz]}=lane(car.s,route,sign)
  const heading=Math.atan2(bx-ax,az-bz)
  if(abs(gap)<=364&&car.heading!=null)car.yawTravel+=wrap(heading-car.heading)
  car.heading=heading;car.path=path;car.x=x
  car.velocity=car.forward=speed;car.along=sign*speed;car.water=wet
  car.wheel+=Math.hypot(cx-ax,cy-ay,cz-az)
  if(path!==p.path||abs(car.s-p.s)>4.55||abs(car.x-p.x)>1.95)continue
  const side=Math.sign(p.x-car.x)||1
  p.x=car.x+side*1.96
  p.slide=side*max(1,abs(p.slide)*.35);p.along*=.58;p.impact=.9
 }
}

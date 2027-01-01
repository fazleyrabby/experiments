import {abs,clamp,cos,sin,lerp,max,smooth,angle,curvature,slope,grade,forest,lake,shared,shoulder,inFork,tunnel} from './math.js'

// These masks also drive the asphalt shader. Wetness lingers after a
// shower, particularly under the canopy and in the waterfall run-off.
export function surfaceAt(s,x,wet,snow,residual=wet,path=0){
 if(path===shared&&s%1440>672&&s%1440<1344)x-=Math.sign(x)*shoulder(s,path)
 const shade=path===forest?1:path===lake?.08:smooth((sin(.022*s-1.7)+.46)*.73)
 const falls=smooth((29-abs(s%1440-264))/20)*smooth((x+1.4)/5)
 const pool=smooth((sin(.131*s+sin(.47*x)*1.7)+cos(.77*x-.061*s)-.81)*1.22)
 const water=tunnel(s)?0:max(wet,residual*(.15+.85*shade),.46*falls)*(1-snow)
 const puddle=water*max(pool,.98*falls)
 const rut=abs(abs(abs(x)-2.17+.11*sin(s*.28)+.04*sin(s*1.17))-.876)
 const packed=1-smooth((rut-.09)/.25)
 const gravel=path===lake?smooth((89-abs(s%1440-1010))/14):0
 const ice=snow*smooth((44-abs(s%1440-526))/12)
 return {water,puddle,packed,snow:tunnel(s)?0:snow,gravel,ice}
}
export function friction(c,q){
 const [dry,wet,ice]=c.grip
 const base=lerp(dry,wet,q.water)*(1-q.snow)+q.snow*ice*(.82+.34*q.packed)-q.puddle*wet*.19
 return base*(1-.39*q.gravel*(1-q.snow))*(1-.45*q.ice)
}
export const wheelCorners=[[-1,-1.34],[-1,1.34],[1,-1.34],[1,1.34]]
export function suspension(){
 return wheelCorners.map(()=>({temp:48,pressure:31,wear:0,heat:0,height:0,velocity:0,road:0,travel:0,load:1}))
}
// Gauge pressure in psi, approximating a fixed tire volume. Each car
// starts on preheated tires at its nominal pressure.
export function tireEfficiency(w,snow){
 const temp=1-.08*clamp((60-w.temp)/50)-.23*clamp((w.temp-95)/50)
 const pressure=1-.115*clamp(((w.pressure-33)/10)**2)
 return temp*pressure*(1-(.18+.16*snow)*w.wear**1.3)
}
export const downforce=(d,c)=>c.aero*d.velocity*d.velocity*(1-.36*d.draft)
// Per-corner sprung masses. Road inputs move the hubs, while the four
// springs carry the body. Positive travel is bump, negative is droop.
export function contacts(d,c,dt,wet,snow,residual){
 const {s,x,path,model}=d
 const rel=d.heading-angle(s,path),sn=sin(rel),cs=cos(rel)
 const k=curvature(s,path),scale=Math.hypot(1,slope(s,path))*(1-k*x)
 const h=grade(s,path),rise=grade(s+.5,path)-grade(s-.5,path)
 const rate=[17.6,13.5,11.4][model],limit=[.050,.068,.092][model]
 const damping=[.74,.62,.54][model]
 let front=0,rear=0,pitch=0,roll=0,heave=0,water=0,puddle=0,pack=0,gravel=0,powder=0
 for(let i=0;i<4;i++){
  const [side,z]=wheelCorners[i],w=d.corners[i]
  const across=x+side*.884*cs-z*sn
  const station=s-(z*cs+side*.884*sn)/scale
  const q=surfaceAt(station,across,wet,snow,residual,path)
  water+=q.water/4;puddle+=q.puddle/4;pack+=q.packed/4;gravel+=q.gravel/4;powder+=q.snow/4
  const kerb=smooth((abs(across)-4.92)/.28)*smooth((abs(k)-.0048)/.0024)
  const ripple=q.gravel*.011*sin(station*6+across)+.003*sin(1.41*station+across)+.002*sin(3.17*station-across)
  const seam=.013*max(0,cos((station-480)*Math.PI/48))**300
  w.road=clamp(grade(station,path)-h-rise*(station-s)+ripple+seam+
   kerb*(.016+.011*sin(station*4.84))+snow*(1-q.packed)*.009,-.014,.046)
  const transfer=c.cg*(d.ax*Math.sign(z)/13.14-d.ay*side/10.5)
  const aero=downforce(d,c)
  const target=w.road-limit*(transfer+.4*aero)+.012*d.impact
  // The bump stop adds spring force near full compression. Rebound
  // damping settles the outside pair after the driver unwinds the wheel.
  const compression=(w.road-w.height)/limit
  const stop=limit*.92*max(0,compression-.73)**2
  const rebound=w.velocity>0?1.13:.94
  w.velocity+=dt*(rate*rate*(target+stop-w.height)-2*damping*rebound*rate*w.velocity)
  w.height+=dt*w.velocity
  w.travel=clamp(w.road-w.height,-limit,limit)
  w.load=clamp(1+w.travel/limit,.35,1.8)
  heave+=w.height/4;pitch-=w.height*Math.sign(z)/5.36;roll+=w.height*side/3.536
  const mu=friction(c,q)*tireEfficiency(w,q.snow)*(.5-.059*(w.load-1)**2)
  if(z<0)front+=mu
  else rear+=mu
 }
 Object.assign(d,{pitch,roll,heave,water,puddle,pack,gravel,powder,frontGrip:front,rearGrip:rear})
 return (front+rear)*.5
}

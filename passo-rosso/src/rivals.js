import {abs,clamp,cos,lerp,max,min,smooth,slope} from './math.js'
import {surfaceAt,friction} from './contact.js'

// One fixed profile per grid slot. Preview and mistakes run on simulation
// time so repeated starts have the same opponents at any display refresh.
export const profiles=[
 {pace:1,risk:.51,defend:.54},
 {pace:1.034,risk:.96,defend:.47},
 {pace:.985,risk:.28,defend:.34},
 {pace:1.009,risk:.61,defend:.98},
 {pace:1.021,risk:.81,defend:.72},
 {pace:.972,risk:.15,defend:.18}
]

// Resolve wakes before integration so no one gets the next car's future pose.
export function wakes(drivers,dt){
 for(const d of drivers){
  let strength=0
  if(d.along>12&&d.forward>12)for(const leader of drivers){
   const gap=leader.s-d.s
   if(gap<=4||gap>=42||leader.forward<14||leader.along<14)continue
   const metres=gap*Math.hypot(1,slope(d.s))
   const aligned=smooth((cos(d.heading-leader.heading)-.87)/.12)
   const overlap=1-smooth(abs(d.x-leader.x)/(2+.022*metres))
   const wake=(1-smooth((metres-6)/36))*aligned*overlap*smooth((leader.along-14)/21)
   strength=max(strength,wake)
  }
  d.draft=lerp(d.draft,strength,1-Math.exp(-dt*(strength>d.draft?5:9)))
 }
}

// Probe both tire tracks. A wet entry may have a dry outside line and
// the packed tracks in snow can be faster than the geometric apex.
export function scout(run,d,c,wet,snow){
 const style=profiles[d.id]
 const ahead=clamp(d.velocity*.6,7,30)
 const conditions=max(wet,snow,run.residual)
 let best=-Infinity,line=0
 if(conditions>.025||abs((d.s+ahead)%1440-264)<34){
  for(const x of [-2.8,-2.1,-1.5,0,1.5,2.1,2.8]){
   let grip=0
   for(const station of [d.s+ahead,d.s+ahead+9]){
    for(const tire of [-.884,.884]){
     grip+=friction(c,surfaceAt(station,x+tire,wet,snow,run.residual,d.path))
    }
   }
   const value=grip*.25-.009*abs(x-d.x)-.006*abs(x)
   if(value>best){best=value;line=x}
  }
 }
 d.line=lerp(d.line,line,.29)
 d.lineWeight=best===-Infinity?0:(.76-.33*style.risk)*max(.42,conditions)
 // An occasional missed apex costs speed. Never initiate a move into
 // a car that's beside us and never disturb the player's steering.
 if(run.time>=(d.nextLapse??(11+d.id*3.4))&&d.limit<d.velocity+2){
  const busy=run.drivers.some(o=>o!==d&&abs(o.s-d.s)<13)
  if(!busy&&d.velocity>10){
   d.lapse=run.time
   d.nextLapse=run.time+34+17*(1-style.risk)+d.id*1.8-8*conditions
  }
 }
}

export function tactics(run,d,aim,turn){
 const style=profiles[d.id],risk=style.risk
 const {s,x,along}=d
 const next=nearest(run,d,1),behind=nearest(run,d,-1)
 let factor=1
 if(d.id){
  aim=lerp(aim,d.line,d.lineWeight)
  const elapsed=run.time-d.lapse
  if(elapsed>=0&&elapsed<1.55){
   const error=Math.sin(elapsed*Math.PI/1.55)
   aim-=Math.sign(turn)*error*(.54+risk*.68)
   factor-=.14*error
  }
 }
 let move='line'
 if(run.time>=d.commit&&next&&next.s-s<23+risk*13&&
   (next.along<along+.5+1.4*risk||next.s-s<16)){
  let best=-Infinity,pass=0
  for(const side of [-1,1]){
   const lane=side*2.64
   if(abs(lane-next.x)<2.3)continue
   const occupied=run.drivers.some(o=>{
    if(o===d||o===next)return false
    const gap=o.s-s+(o.along-along)*.63
    return gap> -7&&gap<13-4*risk&&abs(o.x-lane)<2.32
   })
   if(occupied)continue
   const score=.4*abs(lane-next.x)-.22*abs(lane-x)+side*aim*.27
   if(score>best){best=score;pass=side}
  }
  if(pass){
   d.pass=pass
   d.commit=run.time+1.29+.51*risk
  }
 }
 if(run.time<d.commit){
  aim=d.pass*2.61;move='pass'
 }else if(behind&&behind.along>along+.4&&behind.s<s-8&&
          behind.s>s-11-14*style.defend&&abs(turn)>.001){
  // One defensive move per challenge, only before overlap.
  if(run.time>=(d.coverAgain??0)){
   d.cover=clamp(turn*418,-2.26,2.26)
   d.coverUntil=run.time+1.08
   d.coverAgain=run.time+3.5
  }
  if(run.time<d.coverUntil){
   aim=lerp(aim,d.cover,style.defend)
   move='cover'
  }
 }
 d.move=move
 return {aim,factor}
}
function nearest(run,d,sign){
 let gap=sign>0?45:26,car=null
 for(const o of run.drivers){
  const delta=(o.s-d.s)*sign
  if(delta>4.8&&delta<gap){gap=delta;car=o}
 }
 return car
}

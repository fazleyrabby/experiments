export const clamp=(x,a=0,b=1)=>max(a,min(b,x)), lerp=(a,b,t)=>a+(b-a)*t
export const {sin,cos,abs,pow,sqrt,PI,exp,floor,max,min}=Math
// Alternating forest bends ease back onto the original bridge approaches.
function switchbacks(s){
 if(s<0)return 0
 const t=s%1440
 const u=clamp(Math.min(t/104,(440-t)/101))
 const v=clamp(Math.min((t-810)/140,(1240-t)/140))
 return u*u*(3-2*u)*12.5*sin(.033*s-.6)+v*v*(3-2*v)*10*sin(.024*s+1.4)
}
export const bend=s=>switchbacks(s)+32*sin(.009*s-.8)+14*sin(.019*s+1.92)+47*sin(.0049*s+.1)
export const grade=s=>2.65*sin(.013*s+.8)+4.4*sin(.005*s-.56)+.59*sin(.032*s+2.3)
export const slope=s=>(bend(s+.25)-bend(s-.25))*2

export const angle=s=>Math.atan(slope(s))
export const wrap=a=>Math.atan2(sin(a),cos(a))
export const curvature=s=>(angle(s+.5)-angle(s-.5))/Math.hypot(1,slope(s))
// A paved practice area connected to the road immediately before the start.
export const padCenter=-144
export function shoulder(s){
 const u=clamp((120-abs(s-padCenter))/68)
 return 24*u*u*(3-2*u)
}
export const bridgeAt=s=>s>=0&&s%1440>=480&&s%1440<576
export function roadFrame(s,x=0){
 const m=slope(s),f=Math.hypot(1,m)
 return [bend(s)+x/f,grade(s),-s+m*x/f]
}

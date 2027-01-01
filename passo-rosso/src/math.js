export const clamp=(x,a=0,b=1)=>max(a,min(b,x)), lerp=(a,b,t)=>a+(b-a)*t
export const {sin,cos,abs,pow,sqrt,PI,exp,floor,max,min}=Math
export function smooth(t){t=clamp(t);return t*t*(3-2*t)}
// Alternating forest bends ease back onto the original bridge approaches.
function switchbacks(s){
 if(s<0)return 0
 const t=s%1440
 const u=clamp(Math.min(t/104,(440-t)/101))
 const v=clamp(Math.min((t-810)/140,(1240-t)/140))
 return smooth(u)*12.5*sin(.033*s-.6)+smooth(v)*10*sin(.024*s+1.4)
}
const pass=s=>switchbacks(s)+32*sin(.009*s-.8)+14*sin(.019*s+1.92)+47*sin(.0049*s+.1)
// Race uses path 0. The two Explore roads share path 2 outside the fork.
// At either throat the tangent is straight, so one double-width strip
// joins two single-width strips without a change in position or heading.
export const shared=2,lake=-1,forest=1
export const inFork=s=>s%1440>=768&&s%1440<1248
export const pathAt=(s,choice)=>choice&&inFork(s)?choice:choice?shared:0
export function spread(s){
 // Leave one flat mesh row for the finite-difference tangents at the seams.
 const u=clamp((s%1440-768.5)/479)
 return sin(PI*u)**2
}
export function bend(s,path=0){
 const t=s%1440
 if(!path||t<672||t>=1344)return pass(s)
 const shift=t<1008?t-768:t-1248
 const base=abs(shift)<88?lerp(pass(s-shift),pass(s),smooth((abs(shift)-.5)/87.5)):pass(s)
 if(path===shared)return base
 const width=path===lake?41:51+12*sin((t-768)*.037)
 return base+path*(5.6+width*spread(s))
}
export function grade(s,path=0){
 const y=2.65*sin(.013*s+.8)+4.4*sin(.005*s-.56)+.59*sin(.032*s+2.3)
 return path===forest?y+23*spread(s):path===lake?lerp(y,-5.7,spread(s)):y
}
export const slope=(s,path)=>(bend(s+.25,path)-bend(s-.25,path))*2
export const angle=(s,path)=>Math.atan(slope(s,path))
export const wrap=a=>Math.atan2(sin(a),cos(a))
export const curvature=(s,path)=>(angle(s+.5,path)-angle(s-.5,path))/Math.hypot(1,slope(s,path))
export const padCenter=-144
export function turnout(s){
 if(s<0)return 0
 const t=s%1440
 return 8*smooth((45-min(abs(t-432),abs(t-624)))/22)
}
export const tunnel=s=>s>=0&&s%1440>=1344
export function shoulder(s,path){
 if(s>=0&&turnout(s)>0)return turnout(s)
 if(path===shared&&s>=0)return 5.6*smooth((336-abs(s%1440-1008))/96)
 return 24*smooth((120-abs(s-padCenter))/68)
}
export const bridgeAt=s=>s>=0&&s%1440>=480&&s%1440<576
export function roadFrame(s,x=0,path=0){
 const m=slope(s,path),f=Math.hypot(1,m)
 return [bend(s,path)+x/f,grade(s,path),-s+m*x/f]
}

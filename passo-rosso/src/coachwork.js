import {T,PI,cos,sin,clamp,smooth,lerp,V,mesh,box,tube,lambert,surface} from './core.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {carbon} from './finish.js'

const alcantara=lambert(0x272933,{side:T.DoubleSide})
const belts=lambert(0x9d1812)
const seal=lambert(0x101115,{side:T.DoubleSide})

// Built below the glass. Use the same belt line as the outer panels, so
// a change to a roof profile also moves the seat backs and harness bar.
export function interior(shell,belt,top,rally=false){
 const low=top<1.25
 const head=top-.152
 const z=low?.29:.42
 function pad(m,x,y,z,w,h,d,r,tilt=0){
  mesh(shell,new RoundedBoxGeometry(w,h,d,2,r),m,x,y,z).rotation.x=tilt
 }
 pad(alcantara,0,belt+.016,-.575,1.256,.072,.26,.05)
 pad(seal,-.322,belt+.066,-.422,.347,.096,.184,.063)
 mesh(shell,new T.TorusGeometry(.145,.016,7,32),carbon,-.342,belt+.067,-.317).rotation.x=-.37
 box(shell,seal,0,belt+.017,low?1.07:1.23,1.29,.048,low?.65:.76)
 pad(seal,0,top-.135,-.277,.241,.061,.043,.02)
 box(shell,seal,0,top-.084,-.267,.021,.086,.032)
 // Interior tub masks the section of painted floor beneath the glass.
 pad(seal,0,belt+.021,.077,1.348,.051,low?1.47:1.565,.024)
 for(const s of [-1,1]){
  const x=s*.35
  pad(alcantara,x,head-.156,z,.444,.354,.113,.054,.24)
  pad(seal,x,head,z+.028,.258,.166,.117,.058,.22)
  for(const t of [-1,1]){
   pad(seal,x+t*.177,head-.133,z-.047,.108,.251,.147,.04,.26)
   pad(belts,x+t*.076,head-.139,z+.071,.041,.22,.017,.007,.24)
  }
  if(!low)tube(shell,rally?belts:carbon,[[s*.76,belt,.36],[s*.615,head+.059,.454],[-s*.65,belt,1.391]],.023)
 }
}

// Loft a curved fascia across a set of [height, half width, depth] sections.
// Depth is measured outwards from the local front or rear datum.
export function fascia(shell,mat,end,bow,rows){
 const sign=Math.sign(end)
 const curve=new T.CatmullRomCurve3(rows.map(([h,w,d])=>V(w,h,d)))
 const profiles=Array.from({length:3*(rows.length-1)+1},(_,i)=>curve.getPoint(i/(3*(rows.length-1))))
 mesh(shell,surface(44,profiles.length-1,(u,v,i,j)=>{
  const {x:w,y,z}=profiles[j],x=(u*2-1)*w
  return [x,y,end+sign*(z-bow*x**4)]
 },sign<0),mat)
}

export function ribbon(shell,mat,side,outline,depth){
 // Twin splines specify the top and bottom of a flush trim piece.
 const edge=k=>new T.CatmullRomCurve3(outline.map(([x,y,h,z])=>V(x,y+h*k,z)))
 const lower=edge(-.5),upper=edge(.5)
 mesh(shell,surface(32,6,(u,v)=>{
  const p=lower.getPoint(u).lerp(upper.getPoint(u),v)
  return [side*p.x,p.y,p.z+depth*sin(PI*v)]
 },side<0),mat)
}

// Side character line, door perimeter and rocker, evaluated on the same
// curved sheet as the body so seams remain flush at the flared arches.
export function doors(shell,paint,metal,side,sample,belt,low){
 const point=(z,y,offset=.003)=>[side*(sample(z,y)+offset),y,z]
 const edge=([z1,h1],[z2,h2])=>Array.from({length:9},(_,i)=>point(lerp(z1,z2,i/9),lerp(h1,h2,i/9)))
 const outline=low?[[-.765,.72],[-.806,.492],[-.751,.243],[-.677,.216],[.184,.222],[.468,.669],[.446,.735]]:
  [[-.781,belt-.035],[-.824,.5],[-.716,.282],[-.62,.249],[.394,.249],[.52,.32],[.649,belt-.047]]
 tube(shell,seal,outline.slice(1).flatMap((p,i)=>edge(outline[i],p)).concat([point(...outline.at(-1))]),.0036,68)
 const z=low?.283:.423,y=belt-(low?.089:.112)
 for(const [mat,w,h,b] of [[seal,.192,.043,.003],[metal,.144,.019,.009]]){
  mesh(shell,new RoundedBoxGeometry(.018,h,w,2,.009),mat,...point(z,y,b))
 }
 mesh(shell,surface(22,5,(u,v)=>{
  const z=-.96+1.919*u
  return [side*(.98+.086*v+.012*sin(u*PI)),.143+.038*sin(v*PI)+.037*u**6,z]
 },side>0),carbon)
 if(low){
  // Deep scallop feeding the intake with a raised painted leading edge.
  const top=v=>.286+.464*v**.74
  const bottom=v=>.207+.095*v*v
  const wall=(v,u)=>{
   const z=.099+.749*v+.06*u,y=lerp(bottom(v),top(v),u)
   return [side*(sample(z,y)+.01+.035*v),y,z]
  }
  mesh(shell,surface(22,8,wall,side>0),seal)
  mesh(shell,surface(22,5,(v,u)=>{
   const [x,y,z]=wall(v,1)
   return [x+side*(.026*sin(PI*u)+.01),y-.026+u*.048,z]
  },side>0),paint)
  mesh(shell,surface(24,6,(v,u)=>{
   const t=smooth(clamp((v-.52)*2.09))
   const [x,y,z]=wall(v,.036+.754*t)
   return [x+side*(.013+.038*sin(PI*u)),y-.013+u*(.023+.081*v),z+.018*u]
  },side>0),paint)
  for(let i=0;i<3;i++){
   const p=wall(.93,.19+i*.18)
   box(shell,carbon,p[0]+side*.013,p[1],p[2],.03,.014,.13).rotation.x=-.15
  }
 }
}

// Rolled titanium outlet. A dark bore behind the lip keeps the exhaust
// hollow at oblique angles. The flare and inner liner share the same axis.
export function outlet(shell,x,y,z,r,aspect,steel,heat){
 const lip=[[1.06,-.139],[1.04,-.012],[1,0],[.932,.001],[.891,-.006],[.84,-.066]]
 for(const [start,end,m] of [[0,1,carbon],[1,3,steel],[3,5,heat]]){
  mesh(shell,surface(36,end-start,(u,v,i,j)=>{
   const [radius,d]=lip[start+j],a=2*PI*u
   return [x+aspect*r*radius*cos(a),y+r*radius*sin(a),z+d-.012*sin(a)]
  }),m)
 }
 const hole=mesh(shell,new T.CircleGeometry(.91*r,36),seal,x,y,z-.024)
 hole.scale.x=aspect
}

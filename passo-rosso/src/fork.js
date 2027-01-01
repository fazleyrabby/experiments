import {inVillage} from './riva.js'
import {T,V,sin,cos,PI,rng,min,max,abs,smooth,lerp,mesh,canvasMap,basic,surface} from './core.js'
import {angle,shoulder,inFork,shared,lake,forest,spread} from './math.js'
import {point,pavement,earth,landPoint,widths} from './road.js'

// Cross sections at the entrances use the same sampling as the main road.
export function verge(s,r,side,path){
 const blend=smooth((336-abs(s%1440-1008))/74)
 const dist=r-5.46
 const h=side<0?-min(22,max(0,dist-.8)*.89):max(0,dist-1.4)*(.69+.26*sin(s*.029))
 const bump=.34*sin(s*.24+r)*sin(r*1.2)+.21*cos(s*.71-r)
 const p=point(s,side*(min(15,r)+shoulder(s,path)),h-.068+bump*smooth(dist/3),path)
 p.x+=side*max(0,r-15)
 if(blend<1)p.lerp(landPoint(s,r,side),1-blend)
 return p
}
export function forkTerrain(group,start,len,roads){
 const split=inFork(start)
 for(const side of [lake,forest]){
  const path=split?side:shared
  if(split||side===lake)pavement(group,start,len,roads,path)
  mesh(group,surface(widths.length-1,len,(u,v,i)=>verge(start+v*len,widths[i],side,path).toArray(),side<0),earth).receiveShadow=true
 }
 if(split)mesh(group,surface(36,len*2,(u,v)=>{
  const s=start+v*len
  return median(s,u).toArray()
 }),earth).receiveShadow=true
}
export function median(s,u){
 const p=point(s,5.55,-.082,lake),q=point(s,-5.55,-.082,forest)
 p.lerp(q,u)
 p.y+=(2.4+1.22*sin(s*.088+u*13)+.72*cos(s*.22+u*27))*sin(u*PI)*spread(s)
 return p
}
let boards
function signs(){
 return boards??=[['↖   LAGO','#115685'],['BOSCO   ↗','#15604e']].map(([name,bg])=>basic(0xffffff,{map:canvasMap(768,170,c=>{
  c.fillStyle=bg;c.fillRect(0,0,768,170)
  c.strokeStyle=c.fillStyle='#faf7ec';c.lineWidth=6;c.strokeRect(9,9,750,152)
  c.font='bold 93px Arial';c.textAlign='center';c.fillText(name,384,118)
 })}))
}
export function decorateFork(start,len,add,{steel,iron,reflector,plants,treeGeo,stone,rockGeo,grasses,plane,wood}){
 const random=rng(start+392),split=inFork(start)
 const tree=(p,h)=>{
  p.y-=.6
  const m=plants[+(random()>.5)],a=random()*PI
  add(m,p,h*.54,h,1,a,treeGeo);add(m,p,h*.54,h,1,a+PI/2,treeGeo)
  add(wood,p.clone().add(V(0,h*.21,0)),.19,h*.45,.19,a)
 }
 const beam=(m,a,b,w,h)=>{
  const dir=b.clone().sub(a)
  add(m,a.clone().lerp(b,.5),w,h,dir.length()+.035,-Math.atan2(dir.x,-dir.z),undefined,0,Math.atan2(dir.y,Math.hypot(dir.x,dir.z)))
 }
 if(start%1440===672){
  const s=start+25,yaw=-angle(s,shared)
  for(const side of [-1,1])add(steel,point(s,side*6.92,3.4,shared),.185,7,.185,yaw)
  add(iron,point(s,0,6.71,shared),14,.23,.24,yaw)
  signs().forEach((m,i)=>add(m,point(s,(2*i-1)*3.09,6.26,shared),5.98,1.33,1,yaw,plane))
 }
 for(const side of [lake,forest]){
  const path=split?side:shared
  for(const edge of split?[1,-1]:[1]){
   const at=(s,h)=>point(s,side*edge*(5.79+shoulder(s,path)),h,path)
   for(let s=start;s<start+len;s+=2){
    if(edge<0&&spread(s)<.013)continue
    const yaw=-angle(s,path)
    for(const h of [.39,.638])beam(steel,at(s,h),at(s+2,h),.136,.158)
    if(s%4===0)add(iron,at(s,.28),.149,.88,.153,yaw)
    if(s%12===0)add(reflector,at(s,.75),.132,.11,.16,yaw)
   }
  }
  for(let i=0;i<370;i++){
   const s=start+len*random(),r=6+random()**2*8.7,p=verge(s,r,side,path)
   if(i<215)add(grasses,p,1.31,.15+.54*random(),1,PI*random(),treeGeo)
   else{
    const size=min((r-5.65)*.41,.21+random()**2*1.6)
    add(stone,p,size,size*(.44+random()),size*1.33,PI*random(),rockGeo)
   }
  }
  if(side>0)for(let i=0;i<165;i++){
   const s=start+len*random(),r=8.6+random()**1.4*47
   tree(verge(s,r,side,path),8+random()*17)
  }
 }
 if(split)for(let i=0;i<156;i++){
  const s=start+len*random(),u=.11+.78*random()
  if(!inVillage(s,u)&&min(u,1-u)*spread(s)>.057)tree(median(s,u),8+random()*14)
 }
}

import {T,V,PI,cos,sin,angle,lake,lambert,customize,canvasMap} from './core.js'
import {point} from './road.js'

// Keep the footprints clear in both the cypress and pine scatter passes.
export function inVillage(s,u){
 const t=s%1440
 return t>966&&t<1049&&u<.32
}

const plaster=[0xf2d6ac,0xc97d59,0xe6ae64].map(color=>{
 const material=customize(lambert(color),'rivaLime',`
  float patina=fb(vec2(wp.x+wp.z,wp.y)*1.26);
  diffuseColor.rgb*=(.64+.65*patina)*(.74+.28*smoothstep(.54,.85,st.y));
 `)
 material.userData.shelter=[1.27,2.2]
 return material
})
const roof=customize(lambert(0x9f4427),'terracotta',`
 vec2 tiles=wp.xz*vec2(4.8,3.2);
 float rib=.5+.5*sin(tiles.y*6.283);
 float course=smoothstep(.01,.16,fract(tiles.x));
 diffuseColor.rgb*=(.53+rib*.45+fb(floor(tiles))*.51)*(.49+.51*course);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.84,.89,.97),snow*.96);
`)
const slate=lambert(0x263738),sage=lambert(0x385450),trim=lambert(0xf1e2bf),cedar=lambert(0x77432e)
const sandstone=customize(lambert(0xb69974),'rivaBlock',`
 vec2 p=vec2(wp.x+wp.z,wp.y)*vec2(1.21,2.61);
 p.x+=floor(p.y)*.5;
 vec2 seam=smoothstep(vec2(.435),vec2(.497),abs(fract(p)-.5));
 diffuseColor.rgb*=(.27+.72*n(floor(p))+.41*fb(p*3.))*(1.-.61*max(seam.x,seam.y));
`)
const glow=customize(lambert(0x233039),'rivaWindow','',`
 float lit=smoothstep(.25,.65,n(floor(wp.xz*.53)));
 outgoingLight+=vec3(2.,.88,.29)*(.19+lit)*(.71*golden+night);
`)
let clock
function clockMaterial(){
 return clock??=customize(lambert(0xffffff,{map:canvasMap(256,256,c=>{
 c.fillStyle='#403c33';c.fillRect(0,0,256,256);c.translate(128,128)
 c.fillStyle='#f7e4b0';c.beginPath();c.arc(0,0,115,0,PI*2);c.fill()
 c.fillStyle='#312a20'
 for(let i=0;i<60;i++){
  c.fillRect(i%5?-1:-4,-107,i%5?2:8,i%5?7:23);c.rotate(PI/30)
 }
 c.rotate(1.12);c.fillRect(-5,-91,10,99);c.rotate(-2.16);c.fillRect(-6,-63,12,71)
})}),'rivaClock','','outgoingLight+=diffuseColor.rgb*vec3(1.4,.72,.26)*(night+.56*golden);')
}
const clockFace=new T.CircleGeometry(.5,48)
const copper=lambert(0x3b6a62),spire=new T.ConeGeometry(.707,1,4).rotateY(PI/4)
function frame(add,station,x,lift){
 const p=point(station,x,lift,lake),a=-angle(station,lake)
 return (m,u,h,v,w,b,d,turn=0,tilt=0,geometry)=>{
  const q=p.clone().add(V(u*cos(a)+v*sin(a),h,v*cos(a)-u*sin(a)))
  add(m,q,w,b,d,a+turn,geometry,tilt)
 }
}
function villa(put,index,floors){
 const h=3.1*floors,w=4.32
 put(sandstone,0,-3,0,10,6.2,10.3)
 put(trim,0,.12,0,10.26,.26,10.47)
 put(plaster[index%3],0,h/2,0,8,h,w*2)
 for(const side of [-1,1]){
  put(roof,side*2.25,h+.67,0,4.91,.28,9.75,0,-side*.36)
  put(cedar,side*2.25,h+.51,0,4.89,.21,9.71,0,-side*.36)
 }
 for(let j=0;j<9;j++)put(plaster[index%3],0,h+j*.16,0,8-j*.854,.18,w*2)
 put(trim,1.65,h+1.41,-1.88,.77,2.31,.71)
 put(roof,1.65,h+2.57,-1.88,.93,.22,.87)
 for(let k=0;k<floors;k++){
  const y=1.68+k*3.1
  for(const t of [-2.71,0,2.71]){
   put(glow,-4.026,y,t,.09,1.94,1.08)
   put(glow,t,y,w+.03,1.12,1.94,.09)
   put(trim,t,y,w+.095,.05,1.93,.051)
   put(trim,-4.085,y,t,.051,1.93,.05)
   put(trim,t,y+.33,w+.095,1.15,.046,.051)
   put(trim,-4.085,y+.33,t,.051,.046,1.12)
   put(trim,-4.12,y-1.03,t,.32,.12,1.42)
   put(trim,t,y-1.03,w+.11,1.42,.12,.31)
   for(const side of [-1,1]){
    put(sage,-4.1,y,t+side*.81,.14,1.93,.47)
    put(sage,t+side*.82,y,w+.08,.47,1.93,.14)
   }
  }
  if(!k)continue
  put(trim,-4.48,y-1.24,0,1.04,.21,8.1)
  put(slate,-4.97,y-.25,0,.076,.073,8.08)
  for(let j=-16;j<=16;j++)put(slate,-4.97,y-.74,j*.25,.044,.99,.044)
 }
 if(index%2===0)for(let j=-8;j<=8;j++)put(j%2?trim:roof,-4.82,2.72,j*.444,1.91,.135,.445,0,.24)
}
function campanile(put){
 put(sandstone,0,-2,0,7.5,7,7.5)
 put(plaster[0],0,7,0,5.14,15,5.14)
 for(const y of [1,10,14.5,18.73])put(trim,0,y,0,5.74,.41,5.74)
 for(const x of [-2.17,2.17])for(const z of [-2.17,2.17])put(trim,x,16.5,z,.81,4.41,.81)
 for(let i=0;i<4;i++){
  const a=i*PI/2
  put(clockMaterial(),2.59*sin(a),12.35,2.59*cos(a),3.08,3.08,1,a,0,clockFace)
  put(trim,2.14*sin(a),16.48,2.14*cos(a),.26,4.27,.26,a)
  put(slate,1.38*sin(a),7,1.38*cos(a),.31,3.1,2.41,a)
 }
 put(cedar,0,18.26,0,4.97,.49,4.97)
 put(copper,0,22.12,0,6.21,6.44,6.21,0,0,spire)
 put(slate,0,25.67,0,.097,1.96,.097)
 put(slate,0,26.14,0,.89,.085,.085)
}
export function riva(add,start){
 for(const [i,offset] of [17,30,56,69,81].entries())
  villa(frame(add,start+offset,16+(i%2)*3,2.34+(i%2)*1.54),i,i%2?3:2)
 campanile(frame(add,start+43,15,1.75))
 // Walkway follows the bank. Take the gangway out to a level quay.
 const landing=frame(add,start+18,-11,0)
 const h=-8.9-point(start+18,0,0,lake).y
 for(let i=0;i<3;i++){
  const x=-3.45-i*7.31,z=i===0?0:-4
  landing(cedar,x,h+.71,z,7.4,.37,2.17)
  if(i===0)landing(cedar,-7,h+.71,-2,1.47,.39,6.2)
  for(let j=0;j<23;j++)landing(trim,x+j*.32-3.51,h+.938,z,.301,.09,2.2)
  for(const end of [-1,1])for(const side of [-1,1]){
   const a=x+end*3.46,b=z+side*1.03
   landing(cedar,a,h+.18,b,.24,3.41,.24)
   landing(trim,a,h+1.78,b,.264,.25,.264)
  }
 }
 landing(cedar,1.18,h+1.48,0,4,.21,1.8,0,.27)
 for(const z of [-4.83,-3.17]){
  landing(slate,-20.8,h+2.71,z,.085,3.78,.085)
  landing(glow,-20.8,h+4.68,z,.32,.52,.32)
  landing(copper,-20.8,h+4.99,z,.48,.22,.48,0,0,spire)
 }
}

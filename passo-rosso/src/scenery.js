import {T,V,PI,sin,cos,abs,min,max,rng,canvasMap,mesh,surface,customize,lambert,spread,inFork,forest,lake,shared} from './core.js'
import {inVillage,riva} from './riva.js'
import {point,landPoint} from './road.js'
import {field} from './sky.js'
import {verge,median} from './fork.js'

// Limestone beds, split along a gently dipping seam. Texture coordinates are
// continuous across the facets, even where the alignment folds back on itself.
const limestone=customize(lambert(0xffffff,{flatShading:true,side:T.DoubleSide}),'limestone',`
 vec2 p=vec2(wp.z+.39*wp.x,wp.y);
 float silt=fb(p*.85),chips=fb(p*9.);
 float bed=p.y+.23*p.x+1.7*silt+.21*chips;
 float band=n(vec2(.065*p.x,floor(bed*1.7)));
 float crack=smoothstep(.016,.092,abs(fract(bed*1.7)-.5)+fwidth(bed)*.3);
 float veins=fb(vec2(p.x*1.51,bed*6.));
 float top=abs(normalize(cross(dFdx(wp),dFdy(wp))).y);
 vec3 rock=mix(vec3(.066,.074,.082),vec3(.42,.369,.301),.47*band+.53*veins);
 float growth=smoothstep(.66,1.07,top*.45+silt+.21*chips);
 rock=mix(rock,vec3(.078,.119,.027),growth);
 rock*=(.38+.72*chips+.35*veins)*(.59+.41*crack)*(1.-wet*.41);
 diffuseColor.rgb=mix(rock,vec3(.78,.86,.96),snow*smoothstep(.43,.91,top+.35*chips));
`)
function outcrop(group,start,path){
 const r=rng(start+124),peak=11+11*r(),lean=r()*.32
 const g=surface(76,24,(u,v,i,j)=>{
  const s=start+6+84*u
  const lift=sin(PI*u)**.63*(peak+field(s*.093,1)*6+field(s*.38,v)*2)
  const h=lift*min(1,v*1.2)-3-max(0,v-.83)*95
  const split=field(s*.27+v*.83,Math.floor(j/3))+.48*field(s*.88,j)
  const x=7.72+split*2.1+lean*max(0,h)+max(0,v-.79)*38
  return point(s,x,h+.55*field(s*.46,j),path).toArray()
 })
 const o=mesh(group,g,limestone)
 o.castShadow=o.receiveShadow=true
}
function meadow(color,seed){
 const random=rng(seed)
 const map=canvasMap(384,192,c=>{
  for(let i=0;i<95;i++){
   const x=random()*352+16,y=15+random()*132
   c.strokeStyle=i%2?'#768139':'#536222';c.lineWidth=2
   c.beginPath();c.moveTo(x+random()*33-16,192);c.quadraticCurveTo(x-11,y+40,x,y);c.stroke()
   if(i%3)continue
   c.fillStyle=i%4?color:'#fff3cd'
   for(let j=0;j<6;j++){
    const a=j*PI/3
    c.beginPath();c.ellipse(x+4*cos(a),y+4*sin(a),5,2.6,a,0,PI*2);c.fill()
   }
   c.fillStyle='#eda310';c.fillRect(x-2,y-2,5,5)
  }
 })
 const m=customize(lambert(0xffffff,{map,alphaTest:.36,side:T.DoubleSide}),'meadow',
  'diffuseColor.rgb*=.45+st.y*.75;', 'outgoingLight+=diffuseColor.rgb*.24*(1.-night);')
 m.userData.flowers=true
 return m
}
const blooms=[meadow('#ffc42f',435),meadow('#aa8cff',876)]
const cypress=customize(lambert(0x354822),'cypress',`
 float needles=fb(wp.xz*5.+wp.y*vec2(.4,8.));
 diffuseColor.rgb*=.42+1.32*needles;
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.71,.8,.89),snow*smoothstep(.33,.76,needles));
`)
cypress.userData.shelter=[3.25,1.31]
const crown=surface(12,20,(u,v,i,j)=>{
 const r=sin(PI*v)**.51*(1.32-.73*v)*(.72+.44*field(i%12,j))
 return [cos(2*PI*u)*r,v,sin(2*PI*u)*r]
},true)
const ivory=customize(lambert(0xfff7e6,{side:T.DoubleSide}),'sailcloth',`
 float edge=abs(fract(st.y*7.)-.5);
 diffuseColor.rgb*=1.-.14*smoothstep(.47,.498,edge);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.11,.21,.32),smoothstep(.87,.9,st.y));
`,'outgoingLight+=diffuseColor.rgb*.25*(1.-night);')
const hull=lambert(0x17374c,{side:T.DoubleSide}),mast=lambert(0x4e4c44),deck=lambert(0xe4dac4)
const sail=surface(12,14,(u,v)=>[u*(1-v),v,(1-v)*.176*sin(PI*u)])
const keel=surface(28,6,(u,v,i,j)=>{
 const x=u*2-1,w=(1-x*x)*(.89-.31*x)+.02
 const [y,z]=[[-.19,-.78],[.18,-.96],[.65,-1],[.65,0],[.65,1],[.18,.96],[-.19,.78]][j]
 return [x*(3.58+v*.09),y+.26*x*x*x*x,w*z]
})
function sailboat(add,p,yaw,size,moored=false){
 const at=(x,y,z=0)=>p.clone().add(V(x*cos(yaw)+z*sin(yaw),y,z*cos(yaw)-x*sin(yaw)).multiplyScalar(size))
 const box=(m,x,y,z,w,h,d,tilt=0)=>add(m,at(x,y,z),size*w,size*h,size*d,yaw,undefined,tilt)
 add(hull,p,size,size,size,yaw,keel)
 box(mast,0,4,0,.067,8,.067)
 box(deck,-.25,.79,0,2.75,.34,1.38)
 box(mast,-.27,.92,0,2.31,.15,1.41)
 box(deck,-.26,1.03,0,2.53,.085,1.49)
 box(mast,-1.46,1.33,0,3.06,.057,.064)
 for(const side of [-1,1]){
  const x=side*3.12
  box(mast,x*.5,4.42,0,.019,7.78,.019,Math.atan(x/7.14))
 }
 if(moored){
  box(deck,-1.49,1.47,0,2.78,.21,.22)
 }else{
  add(ivory,at(.095,1.12),size*2.89,6.65*size,size,yaw,sail)
  add(ivory,at(-.073,1.39),-size*2.96,6.35*size,size,yaw,sail)
 }
}
export function scenery(group,start,fork,add,{wood,stone,rockGeo,treeGeo}){
 const t=start%1440,r=rng(start+4964)
 if(start<0||[384,480,576,1344].includes(t))return
 const split=fork&&inFork(start)
 if([96,288,768,960,1056,1152].includes(t))outcrop(group,start,split?forest:0)
 for(let i=0;i<22;i++){
  const s=start+5+86*r(),side=r()<.53?1:-1
  if(side===1&&abs(s%1440-264)<17)continue
  const mat=blooms[+(r()>.57)]
  for(let j=0;j<11;j++){
   const a=s+r()*7-3.5,d=6.12+r()*2.58
   const p=fork?verge(a,d,side,split?side:shared):landPoint(a,d,side)
   p.y-=.095
   add(mat,p,1.19,.44+.62*r(),1,PI*r(),treeGeo)
  }
 }
 if(!split)return
 // The median rises from the lake to the Bosco road. Use the same surface
 // sampler as the road builder and leave both junctions clear.
 for(let i=0;i<142;i++){
  const s=start+96*r(),u=.026+.33*r()**2
  if(inVillage(s,u)||spread(s)*u<.019)continue
  const p=median(s,u)
  if(i<19){
   const h=6+8*r()
   add(wood,p.clone(),.23,h*.29,.23)
   p.y+=h*.088
   add(cypress,p,h*.112,h,h*.112,PI*r(),crown)
  }else{
   const w=.28+1.18*r()**2
   add(stone,p,w,w*.61,w*1.26,PI*r(),rockGeo)
  }
 }
 for(let i=0;i<55;i++){
  const s=start+r()*96,d=6.3+(point(s,0,0,lake).y+8.9)/.89
  const p=verge(s,d, -1,lake),w=.34+r()*1.48
  add(stone,p,w,w*.75,w*1.38,r()*PI,rockGeo)
 }
 if(t===960){
  riva(add,start)
  // Low garden terraces and paired cypresses along the village frontage.
  for(const offset of [11,23,37,48,63,75,88]){
   for(const delta of [-1.32,1.32]){
    const p=median(start+offset+delta,.042)
    const h=4.1+3.6*r()
    add(wood,p,.18,h*.32,.18)
    p.y+=h*.093
    add(cypress,p,h*.136,h,h*.136,PI*r(),crown)
   }
  }
  for(let i=0;i<157;i++){
   const p=median(start+10+78*r(),.028+.038*r()),w=.48+.69*r()
   p.y-=.16
   add(cypress,p,w,w*(.68+.81*r()),w,PI*r(),crown)
  }
  for(const [s,x,yaw] of [[21,-22,.11],[29,-27,.14],[29,-18,.12]]){
   const p=point(start+s,x,0,lake);p.y=-8.9
   sailboat(add,p,yaw,1.22,true)
  }
 }
 if(t===960||t===1056){
  const p=point(start+58,-13,0,lake)
  p.x-=46;p.y=-8.9
  sailboat(add,p,t===960?.53:-.87,t===960?1.84:1.11)
  sailboat(add,p.clone().add(V(-27,0,-32)),1.02,.93)
 }
}

import {bakeShelter} from './skylight.js'
import {scenery} from './scenery.js'
import {alpine,lightVillage} from "./alpine.js"
import {forkTerrain,decorateFork} from './fork.js'
import {cascade} from './cascade.js'
import {forest} from './forest.js'
import {T,PI,sin,cos,abs,max,min,floor,clamp,rng,V,C,canvasMap,lambert,basic,mesh,customize,U,glow,halo,boxGeo,surface} from './core.js'
import {widths,point,bend,grade,slope,landPoint,terrain} from './road.js'
import {shoulder,bridgeAt} from './math.js'
import {field} from './sky.js'
const random=rng(6183)
function foliage(pine){
 return canvasMap(512,1024,(c,w,h)=>{
  const r=random
  function line(x,y,a,b,t,col){
   c.strokeStyle=col;c.lineWidth=t;c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke()
  }
  function twig(x,y,dx,dy,level,l){
   const f=.77+r()*.34
   line(x,y,x+dx,y+dy,level*1.3+.7,'#362e21')
   if(level>0){
    for(let i=0;i<7;i++){
     const t=.25+r()*.75
     twig(x+t*dx,y+t*dy,(dx*.28+dy*(r()-.5))*.88,(dy*.41+(r()-.65)*abs(dx))*.89,level-1,l+r()*.14)
    }
   }else{
    const light=(l*.81+.19*r())*f
    c.fillStyle=pine?'hsl('+(106+r()*36)+',24%,'+light*29+'%)':'hsl('+(75+r()*36)+',32%,'+light*34+'%)'
    for(let k=0;k<17;k++){
     const t=r(),s=1+r()*3
     c.fillRect(x+dx*t+(r()-.5)*17,y+dy*t+(r()-.5)*14,s,s*1.6)
    }
   }
  }
  if(pine){
   line(256,h,252,58,9,'#37281d')
   for(let i=0;i<175;i++){
    const t=1-i/175,y=27+t*843,a=i*2.3999,d=cos(a)*(11+184*t**.86)*(.49+.51*r())
    const sag=abs(d)*(.12+.48*r()),lift=.31*abs(d)*r()+7
    const value=14+r()*18+6*(1-t)
    for(let j=0;j<72;j++){
     const u=j/72,x=254+u*d,py=y+sag*(u-.25*u*u)-lift*u**4
     const size=4+(1-u)*r()*23
     line(x,py,x+(r()-.39)*size*Math.sign(d),py-size*(r()-.27),1.9,'hsl(126,21%,'+(value+r()*8)+'%)')
     if(j%2===0)line(x,py,x+(r()-.36)*size*Math.sign(d),py+size*r(),1.5,'hsl(112,22%,'+(value*.72)+'%)')
    }
   }
  }else{
   line(256,h,252,742,20,'#453727')
   for(let i=0;i<45;i++){
    const a=(r()-.5)*1.98
    twig(254,843+78*r(),sin(a)*163,-(69+156*r())*cos(a),3,.41+.54*r())
   }
  }
 })
}
const plants=[true,true,false].map((pine,i)=>customize(lambert(0xffffff,{map:foliage(pine),alphaTest:.27,side:T.DoubleSide}),'branches',`
 float light=diffuseColor.g+diffuseColor.r;
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.76,.85,.945)*(.42+.63*st.y),snow*smoothstep(.072,.241,light+fb(wp.xy*4.)*.081));
`,`outgoingLight+=diffuseColor.rgb*(.19+.21*st.y)*(1.-night);`))
const grassMap=canvasMap(512,160,c=>{
 for(let i=0;i<1400;i++){
  let x=random()*512,y=160-random()**2*145
  c.fillStyle='hsl('+(60+random()*47)+',44%,'+(18+random()*25)+'%)'
  c.beginPath();c.moveTo(x-1,160);c.lineTo(x+random()*42-14,y);c.lineTo(x+2,160);c.fill()
 }
})
const grasses=customize(lambert(0xffffff,{side:T.DoubleSide,map:grassMap,alphaTest:.4}),'grass','diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.78,.82),snow*.89);')
const stone=customize(lambert(0x6b675e,{flatShading:true}),'stone',`
 vec2 q=wp.xz+wp.y*vec2(.75,.8);
 float k=fb(vec2(q.y,wp.y*4.+q.x*.37+fb(q)));
 float moss=smoothstep(.39,.72,fb(q*.73)+.31*k);
 diffuseColor.rgb*=.14+1.16*k+.59*(fb(q*11.)-.5);
 diffuseColor.rgb*=mix(vec3(1.),vec3(.48,.89,.34),moss);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.84,.88,.98),snow*smoothstep(.24,.56,k));
`)
const rockGeo=new T.DodecahedronGeometry(1,1),pos=rockGeo.attributes.position
for(let i=0;i<pos.count;i++){
 let x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
 pos.setXYZ(i,x+.35*field(x*6,z*5),y*.89+field(y*3,x*2)*.36,z+.3*field(z*4,y*4))
}
rockGeo.computeVertexNormals()
const oxide=lambert(0xb84123),deck=lambert(0x77767a)
const steel=customize(lambert(0x858987),'zinc',`
 float stain=fb(wp.xz*.81+wp.y*12.);
 diffuseColor.rgb*=.61+.54*stain+.31*n(wp.xz*63.);
`,`
 vec3 N=normalize((vec4(normal,0.)*viewMatrix).xyz);
 float edge=pow(1.-sat(dot(N,normalize(cameraPosition-wp))),4.);
 outgoingLight+=vec3(.7,.81,.96)*(.04+.24*edge)*(.37+.63*abs(N.y))*(1.-night*.89);
`),iron=lambert(0x323337),wood=lambert(0x645046),stripe=lambert(0xe9e6d7)
const reflector=basic(0xff4c11),cable=lambert(0x161515),lamp=basic(0xffdd99),light=halo(0xffac5c)
const arrow=[-1,1].map(side=>basic(0xffffff,{map:canvasMap(256,320,(c,w,h)=>{
 c.fillStyle='#ffa914';c.fillRect(0,0,w,h);c.strokeStyle='#1e1d1a';c.lineWidth=9;c.strokeRect(6,6,w-12,h-12)
 c.beginPath();c.lineWidth=77;c.moveTo(128-side*54,14);c.lineTo(128+side*59,160);c.lineTo(128-side*54,306);c.stroke()
})}))
const cone=lambert(0xff4a0a),stripeCone=lambert(0xe0e0d9)
const coneGeo=new T.CylinderGeometry(.15,1,1,12),coneBand=new T.CylinderGeometry(.78,1,1,12)
const plane=new T.PlaneGeometry(),treeGeo=plane.clone().translate(0,.5,0)
const tmp=new T.Object3D()
for(const m of plants)m.userData.shelter=[.86,.47]
stone.userData.shelter=[1.46,1.62]
function makeSection(start,len,fork){
 const group=new T.Group(),roads=[],batches=new Map()
 const bridge=bridgeAt(start)
 if(fork)forkTerrain(group,start,len,roads)
 else terrain(group,start,len,roads,bridge)
 function add(m,p,w,h,d,ry=0,geo=boxGeo,rz=0,rx=0){
  if(!batches.has(m))batches.set(m,[geo,[]])
  tmp.rotation.set(rx,ry,rz,'YXZ');tmp.position.copy(p);tmp.scale.set(w,h,d);tmp.updateMatrix()
  batches.get(m)[1].push(tmp.matrix.clone())
 }
 function branch(mat,a,b,width,geo){
  const axis=b.clone().sub(a)
  if(!batches.has(mat))batches.set(mat,[geo,[]])
  tmp.position.copy(a).lerp(b,.5);tmp.scale.set(width,axis.length()+.08,width)
  tmp.quaternion.setFromUnitVectors(V(0,1,0),axis.normalize());tmp.updateMatrix()
  batches.get(mat)[1].push(tmp.matrix.clone())
 }
 alpine(group,start,add,plane)
 scenery(group,start,fork,add,{wood,stone,rockGeo,treeGeo})
 const village=start%1440===576,lookout=start%1440===384,gallery=start%1440===1344
 if(fork)decorateFork(start,len,add,{steel,iron,reflector,plants,treeGeo,stone,rockGeo,grasses,plane,wood})
 else if(!gallery){
 if(!bridge&&!village&&!lookout)forest(start,len,add,branch)
 if(start%1440===192)cascade(group,start,add,stone,rockGeo)
 const r=rng(start+849)
 if(!bridge)for(let i=0;i<500;i++){
  let s=start+len*r(),side=r()<.57?1:-1
  const dist=(village?39:18)+pow2(r())*139
  if((side<0&&sin(s*.009-.88)<.49&&r()<.971)||field(s*.018,dist*.031)<.32)continue
  const p=landPoint(s,dist,side),bush=r()<.42
  const size=bush?4+r()*6:6+11*r(),w=size*(bush?1.35:.52+r()*.24)
  if(p.y< -8.58)continue
  p.y-=.44
  const mat=plants[bush?2:floor(r()*2)]
  const angle=r()*.9-.45
  add(mat,p,w,size,1,angle,treeGeo)
  if(dist<55)add(mat,p,w,size,1,angle+PI/2,treeGeo)
 }
 if(!bridge&&!village)for(let i=0;i<820;i++){
  const s=start+len*r(),side=r()>.5?1:-1,d=5.85+r()**2*10
  const p=landPoint(s,d,side);p.y-=.194
  if(side>0&&abs(s%1440-264)<7&&d>7)continue
  if(i<660)add(grasses,p,min((d-5.54)*1.5,1.5+r()*1.72),.246+r()*.43,1,r()*PI,treeGeo)
  else{
   const w=min((d-5.63)*.51,d<7.5?.09+r()*.18:.28+r()**2*(side>0?1.52:.71))
   add(stone,p,w,w*(.42+r()),w*(.76+r()),PI*r(),rockGeo,r()*.49)
  }
 }
 for(let s=start;s<start+len;s+=4){
  let yaw=-Math.atan(slope(s))
  const pad=shoulder(s)
  if(pad>0){
   for(const sign of [-1,1]){
    const x=sign*(5.87+pad)
    add(steel,point(s,x,.31),.123,.783,.131,yaw)
    add(reflector,point(s,x,.66),.138,.093,.138,yaw)
    if(s<0&&s%8===0){
     add(iron,point(s,sign*(pad+5.03),.035),.44,.07,.44,yaw)
     add(cone,point(s,sign*(pad+5.03),.345),.202,.64,.202,yaw,coneGeo)
     add(stripeCone,point(s,sign*(pad+5.03),.37),.126,.105,.126,yaw,coneBand)
    }
   }
   continue
  }
  add(steel,point(s,-5.87,.31),.123,.783,.131,yaw)
  add(steel,point(s,5.87,.31),.123,.783,.131,yaw)
  if(bridge){
   if(s%12===0)for(const sign of [-1,1]){
    add(reflector,point(s,5.79*sign,.641),.052,.073,.111,yaw)
   }
   continue
  }
  if(s%12===0){
   add(reflector,point(s,-5.789,.641),.052,.073,.111,yaw)
   add(stripe,point(s,5.933,.414),.116,.931,.112,yaw)
   add(iron,point(s,5.933,.746),.119,.178,.117,yaw)
   add(reflector,point(s,5.933,.753).add(V(0,0,.067)),.072,.096,.027,yaw)
   const curve=slope(s+24)-slope(s-24)
   if(abs(curve)>.37&&s%24===0){
    const dir=Math.sign(curve),side=-6.35*dir
    add(iron,point(s,side,.93),.083,1.85,.084,yaw)
    add(arrow[dir>0?1:0],point(s,side,1.73).add(V(0,0,.07)),.79,1,1,yaw,plane)
   }
  }
  if(s%48!==0)continue
  const pole=(h,dx=0)=>point(s,-6.89+dx,h)
  if(s%1440>330&&s%1440<1296||s<0){
   add(wood,pole(4.3),.177,8.93,.177,yaw)
   add(wood,pole(8.4),2.19,.149,.144,yaw)
   for(const dx of [-.87,0,.87]){
    add(iron,pole(8.59,dx),.088,.362,.092,yaw)
    if(bridgeAt(s+48)||shoulder(s+48)>0||(s+48)%1440>=0&&(s+48)%1440<=330)continue
    const a=pole(8.74,dx),b=point(s+48,-6.89+dx,8.74)
    let prev=a
    for(let j=1;j<=10;j++){
     const u=j/10,p=a.clone().lerp(b,u);p.y-=5.32*u*(1-u)
     const delta=p.clone().sub(prev)
     tmp.position.copy(prev).lerp(p,.5);tmp.scale.set(.032,.032,delta.length()+.012)
     tmp.quaternion.setFromUnitVectors(V(0,0,1),delta.normalize());tmp.updateMatrix()
     if(!batches.has(cable))batches.set(cable,[boxGeo,[]])
     batches.get(cable)[1].push(tmp.matrix.clone());prev=p
    }
   }
  }
  add(iron,point(s,6.58,3.34),.118,6.75,.118,yaw)
  add(steel,point(s,5.66,6.84),2.05,.092,.096,yaw,boxGeo,-.244)
  add(iron,point(s,4.46,7.041),.96,.142,.407,yaw)
  add(lamp,point(s,4.46,6.963),.84,.039,.32,yaw)
  const p=point(s,4.46,6.89);glow(group,p.x,p.y,p.z,3.8,3.4,light)
 }
 if(bridge){
  // Seat boulders and saplings on the actual gorge vertices. Keep the
  // abutments clear and skip the submerged bed through the middle.
  const seed=rng(start+1147)
  for(const bank of group.children.filter(o=>o.userData.riverbank)){
   const positions=bank.geometry.attributes.position
   for(let j=0;j<350;j++){
    const i=5+floor(seed()*15),row=1+floor(seed()*95)
    const p=V().fromBufferAttribute(positions,row*widths.length+i)
    if(p.y< -9.2)continue
    if(j<245){
     const w=min((widths[i]-6.8)*.48,.46+seed()*2.56)
     add(stone,p,w,w*(.5+seed()*.5),w*1.14,seed()*PI,rockGeo,seed()*.64-.32)
    }else if(p.y> -7.7&&widths[i]>11){
     const h=4+seed()*9,mat=plants[j%3]
     p.y-=.65
     for(const a of [.17,1.74])add(mat,p,h*(j%3===2?1.12:.59),h,1,a,treeGeo)
    }
   }
  }
  // Weathering-steel through arch, with separate tension rods and cross braces.
  function beam(mat,a,b,w,d=w){
   const delta=b.clone().sub(a)
   tmp.position.copy(a).lerp(b,.5);tmp.scale.set(w,d,delta.length()+.028)
   tmp.quaternion.setFromUnitVectors(V(0,0,1),delta.normalize());tmp.updateMatrix()
   if(!batches.has(mat))batches.set(mat,[boxGeo,[]])
   batches.get(mat)[1].push(tmp.matrix.clone())
  }
  const arch=i=>19.5*(1-(i/24-1)**2)
  for(let i=0;i<48;i++){
   const s=start+i*2

   for(const side of [-1,1]){
    const x=side*6.26
    const a=point(s,x,arch(i)),b=point(s+2,x,arch(i+1))
    beam(oxide,a,b,.611,.64)
    beam(oxide,point(s,x,-.313),point(s+2,x,-.313),.55,.86)
    if(i%2===0&&i>0){
     beam(steel,a,point(s,x,0),.087)
     beam(oxide,a,point(s,x,arch(i)-.725),.387)
    }
    if(i%4===0&&i>=8&&i<=36)beam(oxide,a,point(s+8,-x,arch(i+4)),.213)
    if(i===0||i===46)beam(deck,point(s,x,-.425),point(s,x,-21),2,4)
   }
   if(i%4===0&&i>=8&&i<=40){
    beam(oxide,point(s,-6.25,arch(i)),point(s,6.25,arch(i)),.433)
    add(lamp,point(s,0,arch(i)-.28),2,.124,.33,-Math.atan(slope(s)))
   }
  }
  const right=mesh(group,surface(6,len/2,(u,v,i)=>point(start+len*v,5.8-[0,.066,.063,0,.063,.066,0][i],.343+.331*u).toArray()),steel)
  right.castShadow=right.receiveShadow=true
 }
 if(!bridge)for(const side of [-1,1]){
  const drift=mesh(group,surface(14,len*2,(u,v)=>{
   const s=start+v*len
   const r=5.03+u*4.05+(.43*field(s*.47,u)+.73*field(.13*s,u)-.38)
   const p=landPoint(s,r,side)
   p.y+=Math.sin(PI*u)**.68*(.49+.55*field(s*.57,r*1.18)+.36*field(s*.17,side))
   return p.toArray()
  },side<0),snowbank)
  drift.receiveShadow=true;drift.userData.bank=true
 }
 if(!bridge){
  const right=mesh(group,surface(6,len,(u,v,i)=>point(start+len*v,5.8+shoulder(start+len*v)-[0,.066,.063,0,.063,.066,0][i],.343+.331*u).toArray()),steel)
  right.castShadow=right.receiveShadow=true
 }
 const rail=mesh(group,surface(6,len,(u,v,i)=>point(start+len*v,-5.8-shoulder(start+len*v)+[0,.066,.063,0,.063,.066,0][i],.343+.331*u).toArray()),steel)
 steel.side=T.DoubleSide;rail.castShadow=rail.receiveShadow=true
 }
 bakeShelter(group,batches,start,len)
 for(const [mat,[g,list]] of batches){
  const m=new T.InstancedMesh(g,mat,list.length)
  list.forEach((x,i)=>m.setMatrixAt(i,x))
  m.castShadow=!mat.userData.flowers&&mat!==grasses&&mat!==cable&&!mat.isMeshBasicMaterial
  m.receiveShadow=true;group.add(m)
 }
 // Tiny grass and hardware do not resolve in the paint reflections.
 for(const o of group.children){
  const m=o.material
  if(m===grasses||m===cable||m===reflector||m?.userData.flowers)o.layers.set(1)
  if(m?.userData.flowers||m===grasses)o.userData.near=true
  if(o.castShadow)o.userData.caster=true
 }
 return {group,roads,fork}
}
const snowbank=customize(lambert(0xffffff,{side:T.DoubleSide}),'snowbank',`
 float powder=fb(wp.xz*3.+wp.y*2.);
 diffuseColor.rgb=vec3(.82,.894,1.)*(.745+.44*powder);`,`
 float through=pow(sat(dot(normalize(wp-cameraPosition),sunDir)),4.);
 outgoingLight+=vec3(.41,.56,.81)*(.1+through*.18)*(1.-night)*powder;
`)
const pow2=x=>x*x
const distantRock=new T.DodecahedronGeometry(1,0)
export function world(scene){
 const parts=new Map()
 return (s,night,exploring,level=2)=>{
  const radius=3+level
  const forkAt=i=>exploring&&i%15>=7&&i%15<14
  lightVillage()
  light.opacity=night*.91;lamp.color.set(0xffc574).multiplyScalar(1+night*5)
  const now=floor(s/96)
  for(const [i,{group,fork}] of parts)if(i<now-radius||i>now+radius||fork!==forkAt(i)){
   group.traverse(o=>{if(o.isInstancedMesh)o.dispose();else if((o.isMesh||o.isPoints)&&!o.isSprite){o.geometry.dispose();if(o.material.userData.local)o.material.dispose()}})
   scene.remove(group);parts.delete(i)
  }
  for(let i=now-radius;i<=now+radius;i++)if(!parts.has(i)){
   const section=makeSection(i*96,96,forkAt(i));parts.set(i,section);scene.add(section.group)
  }
  for(const [i,{group}] of parts){
   const distance=max(0,abs(i*96+48-s)-48)
   for(const o of group.children){
    const data=o.userData
    if(data.bank){
     o.visible=U.snow.value>.05;o.position.y=(U.snow.value-1)*1.56
    }
    if(data.near)o.visible=distance<68+level*39&&(!o.material.userData.flowers||U.snow.value<.35)
    if(data.caster)o.castShadow=distance<68
    if(o.material===stone)o.geometry=distance>56+level*29?distantRock:rockGeo
   }
  }
  return parts
 }
}

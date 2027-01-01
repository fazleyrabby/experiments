import {T,PI,sin,cos,max,V,mesh,surface,lambert,basic,customize,canvasMap,angle,rng,glow,halo,U} from './core.js'
import {point} from './road.js'
const zinc=lambert(0x505961),red=lambert(0xc83a1c),cream=customize(lambert(0xe8dab9),'stucco',`
 float lime=fb(vec2(wp.x+wp.z,wp.y)*2.);
 diffuseColor.rgb*=(.52+.74*lime+.14*n(wp.xz*24.+wp.y*58.))*(.85+.15*smoothstep(.0,.2,st.y));
 `)
cream.userData.shelter=[1.28,2.6]
function boards(color){
 return customize(lambert(color),'timber',`
  vec2 uv=vec2(wp.x+wp.z,wp.y)*vec2(1.,4.2);
  float seam=smoothstep(.42,.5,abs(fract(uv.y)-.5));
  diffuseColor.rgb*=(.39+.65*fb(uv*vec2(.7,6.))+.34*n(floor(uv.y)*vec2(2.,5.)))*(1.-.58*seam);
 `)
}
const wood=boards(0x794333),timber=boards(0xa96840)
const slate=customize(lambert(0x453b38),'slate',`
 vec2 tiles=wp.xz*vec2(3.45,2.6);
 tiles.y+=floor(tiles.x)*.5;
 vec2 joint=smoothstep(vec2(.43),vec2(.5),abs(fract(tiles)-.5));
 diffuseColor.rgb*=(.48+fb(tiles)+.35*n(floor(tiles)))*(1.-.42*max(joint.x,joint.y));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.83,.89,.99),snow*.94);`)
const light=basic(0xffde98),led=customize(basic(0xfff8df),'stripLight','','outgoingLight*=3.4;')
const lantern=customize(basic(0xffdfa5),'lantern','','outgoingLight*=.42+night*5.+2.*golden;')
const glowLight=halo(0xffab58)
const petals=customize(lambert(0xb93331),'geranium',`
 float bud=fb(wp.xz*22.+wp.y*vec2(8.,12.));
 diffuseColor.rgb=mix(vec3(.042,.11,.025),vec3(.77,.029,.045),smoothstep(.48,.61,bud));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.76,.84,.95),snow*.91);
`)
const bunch=new T.IcosahedronGeometry(1,0)
const windowPane=customize(lambert(0x243846),'pane','',`
 // Each pane has a fixed room seed independent of the viewing angle.
 vec3 center=roomOrigin;
 float room=n(floor(vec2(center.x+center.z,center.y)*.64));
 float drape=.7+.3*smoothstep(.1,.26,st.x)+.1*cos(st.x*41.);
 vec3 warmth=mix(vec3(1.86,.69,.21),vec3(1.44,1.1,.67),room);
 outgoingLight+=warmth*drape*(.04+.96*smoothstep(.21,.4,room))*(.02+night+golden*.63);
`)
function sign(text,color){
 return basic(0xffffff,{side:T.DoubleSide,map:canvasMap(768,144,c=>{
  c.fillStyle=color;c.fillRect(0,0,768,144)
  c.textAlign='center';c.fillStyle='#fffbe8';c.font='italic 900 91px Arial';c.fillText(text,384,106,708)
 })})
}
const cafe=sign('CAFFÈ  ALPINO','#8a241b'),fuel=sign('ROSSO   /   98','#d42416'),vista=sign('BELVEDERE   P','#155082')
const lining=customize(lambert(0xffffff,{side:T.DoubleSide}),'gallery',`
 float level=st.y;
 float edge=abs(fract(st.x*16.)-.5);
 float stripe=1.-smoothstep(.01,.012,abs(level-.11));
 diffuseColor.rgb=mix(vec3(.42,.39,.326),vec3(.126,.124,.134),smoothstep(.16,.17,level));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.99,.125,.018),stripe);
 diffuseColor.rgb*=(.76+.39*fb(wp.xz+wp.y*2.))*(1.-.4*smoothstep(.482,.498,edge));`,`
 float pool=.5+.5*cos(st.x*100.531);
 float ledStrip=exp(-abs(level-.39)*7.)*smoothstep(.04,.75,pool);
 vec3 delta=wp-carPos;
 vec2 dir=normalize(carDir.xz);
 float reach=dot(delta.xz,dir);
 float offset=abs(dot(delta.xz,vec2(-dir.y,dir.x)));
 float beam=smoothstep(.4,1.,reach/max(1.,offset*3.2))*exp(-.049*max(0.,reach));
 float cutoff=1.-smoothstep(.63,1.86,delta.y-reach*carDir.y);
 vec3 shade=vec3(.098,.136,.195)+vec3(1.,.77,.53)*(.23*pool+ledStrip*1.51);
 outgoingLight=diffuseColor.rgb*(shade+vec3(.81,.91,1.)*beam*cutoff*3.4)+outgoingLight*.061;`)
function gallery(group,start,add){
 const profile=[[6.32,-1],[6.32,3.2]]
 for(let i=1;i<=24;i++)profile.push([6.32*cos(i*PI/24),3.2+5.45*sin(i*PI/24)])
 profile.push([-6.32,-1])
 function shell(scale,material){
  const g=surface(profile.length-1,96,(u,v,i)=>{
   const [x,h]=profile[i]
   return point(start+96*v,x*scale,h*scale).toArray()
  })
  const uv=g.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getY(i),profile[i%profile.length][1]/8.65)
  const o=mesh(group,g,material);o.castShadow=true
 }
 shell(1,lining);shell(1.12,slate)
 // Stone retaining facade and rock cover wrapping the tunnel barrel.
 const rock=customize(lambert(0x605849,{side:T.DoubleSide}),'portalRock',`
  float f=fb(wp.xz*.32+wp.y*vec2(.7,1.9));
  diffuseColor.rgb*=.27+f*1.08+fb(wp.xz*5.+wp.y*3.)*.44;
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.73,.8,.85),snow*smoothstep(.5,.78,f));`)
 rock.userData.local=true
 const ridge=(u,v)=>-2+sin(PI*u)**.76*(17+sin(PI*v)*12+sin(u*21+v*3)+1.45*cos(44*v+u*7))
 const mound=mesh(group,surface(60,96,(u,v)=>{
  return point(start+v*96,(2*u-1)*42,ridge(u,v)).toArray()
 }),rock)
 mound.castShadow=mound.receiveShadow=true
 for(const s of [start,start+96]){
  // Match the exact barrel and ridge vertices at both portals.
  mesh(group,surface(60,1,(u,v,i)=>{
   if(v)return point(s,(1-2*u)*42,ridge(1-u,(s-start)/96)).toArray()
   const [x,h]=profile[Math.round(u*(profile.length-1))]
   return point(s,x*1.21,h*1.21).toArray()
  }),rock)
  const g=surface(profile.length-1,1,(u,v,i)=>{
   const [x,h]=profile[i]
   return point(s,x*(1+.21*v),h*(1+.21*v)).toArray()
  })
  mesh(group,g,lining)
 }
 for(let s=start;s<start+96;s+=3){
  const yaw=-angle(s)
  for(const side of [-1,1]){
   add(zinc,point(s,side*5.94,.16),.66,.35,3.6,yaw)
   add(zinc,point(s,side*6.22,3.08),.19,.16,3.6,yaw)
   if(s%6===0){
    add(led,point(s,side*5.91,3.36),.36,.21,2.9,yaw)
    add(light,point(s,side*5.58,.41),.091,.13,.24,yaw)
   }
   if(s%24===0)add(red,point(s,side*6.09,1.6),.24,.93,.54,yaw)
  }
 }
}
const stream=customize(lambert(0x397c85,{side:T.DoubleSide}),'rapids',`
 float f=fb(vec2(st.x*36.+tick*1.5,st.y*11.)+fb(wp.xz*.45)*2.);
 float froth=smoothstep(.51,.71,f+.16*abs(st.y-.5));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.88,.94,1.),froth);`,
 `vec3 eye=normalize(cameraPosition-wp);
 vec3 ripple=normalize(vec3((f-.5)*.43,1.,(n(wp.xz*2.+tick)-.5)*.16));
 vec3 sky=textureLod(probe,reflect(-eye,ripple),2.).rgb;
 outgoingLight=mix(outgoingLight+vec3(.035,.093,.136)*(1.-night),sky,(1.-froth)*.67*pow(1.-sat(eye.y),2.));`,'uniform samplerCube probe;')
export function lightVillage(){
 glowLight.opacity=.87*U.night.value+.43*U.golden.value
}
export function alpine(group,start,add,plane){
 const t=start%1440
 if(t===1344){gallery(group,start,add);return}
 if(t===480){
  // Meltwater flowing out of the gorge, under the bridge and into the lake.
  const center=point(start+48)
  mesh(group,surface(140,16,(u,v)=>{
   const x=u*155-71
   return [center.x+x,-8.86+max(0,x+53)*.039+.05*sin(u*63+v*11),center.z+sin(u*16)*4+(v-.5)*(22-12*u)]
  }),stream).layers.set(1)
 }
 if(t!==576&&t!==384)return
 function local(s,x){
  const origin=point(s,x),a=angle(s)
  return (m,l,h,z,w,b,d,turn=0,tilt=0,geo)=>{
   const p=origin.clone().add(V(l*cos(a)-z*sin(a),h,z*cos(a)+l*sin(a)))
   add(m,p,w,b,d,turn-a,geo,tilt)
  }
 }
 if(t===384){
  const put=local(start+48,-14.4)
  put(zinc,0,1.55,0,.11,3.4,.11)
  put(vista,0,2.8,0,3.4,.65,1,0,0,plane)
  for(const z of [-11,-5,5,11]){
   put(timber,0,.5,z,.64,.14,2.2)
   put(timber,.29,.88,z,.095,.61,2.2)
   for(const side of [-1,1])put(zinc,0,.09,z+.84*side,.52,.78,.09)
  }
  return
 }
 const random=rng(start+91)
 function chalet(s,x,floors,shop){
  const put=local(s,x),h=3.3*floors,side=-Math.sign(x)
  put(cream,0,h*.5-8,0,8,h+16,9)
  put(wood,0,h-1.36,0,8.17,2.83,9.14)
  for(let j=0;j<10;j++)put(timber,0,h+.12+j*.286,0,8.22-j*.816,.31,9.12)
  for(const dir of [-1,1]){
   put(slate,dir*2.41,h+1.33,0,6,.29,10.41,0,-dir*.61)
   put(timber,dir*2.41,h+1.17,0,6,.23,10.36,0,-dir*.61)
   for(let k=0;k<floors;k++)for(const u of [-2.48,0,2.48]){
    const y=1.74+k*3.3
    for(const [m,w,b,d] of [[wood,1.62,1.97,.21],[windowPane,1.37,1.67,.25],[cream,.071,1.68,.27],[cream,1.4,.072,.27]]){
     put(m,dir*(4.08+d*.5),y,u,d,b,w)
     put(m,u,y,dir*(4.57+d*.5),w,b,d)
    }
    for(const e of [-1,1])put(shop?red:timber,dir*4.22,y,u+e*.97,.12,1.81,.36)
   }
  }
  put(cream,1.65,h+2.24,-2,.67,3.24,.62)
  put(zinc,1.65,h+3.99,-2,.83,.27,.76)
  put(wood,side*4.78,h-2.69,0,1.63,.22,9.53)
  put(timber,side*5.51,h-1.64,0,.14,.13,9.53)
  for(let i=-14;i<=14;i++)put(wood,side*5.5,h-2.18,i*.32,.11,1.14,.137)
  for(const z of [-3.1,-.91,1.44,3.4]){
   put(timber,side*5.65,h-1.81,z,.42,.23,1.61)
   for(let j=-2;j<=2;j++)put(petals,side*5.69,h-1.59,z+j*.29,.27,.16+random()*.14,.32,0,0,bunch)
  }
  if(shop){
   put(cafe,side*5.62,3.8,0,6.32,1.16,1,side*PI/2,0,plane)
   for(let j=-8;j<=8;j++)put(j%2?cream:red,side*5.15,2.96,j*.49,2.3,.157,.49,0,-side*.22)
  }
 }
 for(const side of [-1,1])for(let j=0;j<5;j++){
  if(side<0&&j===2)continue
  chalet(start+15+j*16,side*(20+random()*1.6),2+(random()>.76),side>0&&j===2)
 }
 for(const side of [-1,1])for(let i=0;i<4;i++){
  const s=start+12+i*24
  // Keep poles behind the parking bays and outside the driving surface.
  const p=local(s,side*14.28)
  p(zinc,0,2.52,0,.109,5.42,.109)
  p(zinc,-side*.76,5.19,0,1.61,.116,.115)
  p(zinc,-side*1.46,5.1,0,.75,.14,.42)
  p(lantern,-side*1.46,4.976,0,.58,.117,.34)
  const pos=point(s,side*12.82,4.89)
  glow(group,pos.x,pos.y,pos.z,4.2,4.2,glowLight)
 }
 const put=local(start+48,-14.8)
 put(cream,-.9,4.45,0,9.4,.47,13.2)
 put(red,-.9,4.73,0,9.54,.22,13.33)
 put(fuel,-.85,4.29,6.71,5.9,1.09,1,0,0,plane)
 for(const z of [-4.74,0,4.74]){
  put(cream,-.79,2.12,z,.42,4.8,.43)
  put(red,0,.62,z,.92,1.37,1.09)
  put(cream,0,1.58,z,.83,.73,1.08)
  put(zinc,.44,1.56,z,.057,.43,.87)
  put(light,.485,1.64,z,.067,.14,.56)
  put(led,1.41,4.19,z,.52,.08,2.4)
 }
}

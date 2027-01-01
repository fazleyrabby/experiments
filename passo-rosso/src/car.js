import {trafficWheel,tireRadius} from './traffic.js'
import {interior,fascia,ribbon,doors,outlet} from './coachwork.js'
import {lacquer,windshield,carbon,grille} from './finish.js'
import {T,PI,abs,smooth,lerp,min,max,clamp,pow,sin,cos,sqrt,V,C,ball,box,tube,mesh,canvasMap,lambert,basic,customize,glow,halo,surface} from './core.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Batch fixed coachwork. Keep rolling assemblies and light sprites separate.
function weld(group){
 const buckets=new Map()
 for(const o of group.children.slice()){
  if(!o.isMesh)continue
  o.updateMatrix()
  const g=o.geometry.clone().applyMatrix4(o.matrix)
  // Keep the shared vertices of the lofts and wheel faces. Only the
  // non-indexed bevels need an explicit index for the merged batch.
  if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i))
  if(!buckets.has(o.material))buckets.set(o.material,[])
  buckets.get(o.material).push(g);group.remove(o)
 }
 for(const [m,parts] of buckets){
  const o=mesh(group,mergeGeometries(parts),m)
  o.castShadow=!m.isMeshBasicMaterial&&!m.transparent;o.receiveShadow=true
 }
}
const dark=lambert(0x090a0d,{side:T.DoubleSide})
const chrome=customize(new T.MeshPhongMaterial({color:0x69707a,shininess:65,specular:0xffffff,side:T.DoubleSide}),'metal','',`
 vec3 N=normalize((vec4(normal,0.)*viewMatrix).xyz);
 vec3 r=reflect(normalize(wp-cameraPosition),N);
 outgoingLight+=textureLod(probe,r,2.18).rgb*(.24+.43*smoothstep(-.41,.31,r.y));
`,'uniform samplerCube probe;\n')
const rim=customize(new T.MeshPhongMaterial({color:0x424651,shininess:74,specular:0x999da5}),'satinAlloy','',`
 vec3 r=reflect(normalize(wp-cameraPosition),normalize((vec4(normal,0.)*viewMatrix).xyz));
 outgoingLight+=textureLod(probe,r,1.7).rgb*.29;
`,'uniform samplerCube probe;\n')
const tint=lacquer(0x0a131c,true)
const steel=new T.MeshPhongMaterial({color:0x878c95,shininess:85,specular:0xe4e7ef,side:T.DoubleSide})
const smoked=customize(new T.MeshPhongMaterial({color:0x260409,shininess:140,specular:0x58575b,side:T.DoubleSide}),'ruby','',`
 vec3 r=reflect(normalize(wp-cameraPosition),normalize((vec4(normal,0.)*viewMatrix).xyz));
 outgoingLight+=textureLod(probe,r,1.7).rgb*vec3(.081,.037,.04);
 outgoingLight+=vec3(.071,.002,.003)*(.72+.28*cos(localP.x*830.));
`,'uniform samplerCube probe;\n')
const white=basic(C(0xf3f9ff).multiplyScalar(2.45),{side:T.DoubleSide})
const redGlow=halo(0xff1505),beam=halo(0xfff7e9)
function plate(num){
 return customize(lambert(0xffffff,{map:canvasMap(512,120,(c,w,h)=>{
  c.fillStyle='#e3e1d2';c.fillRect(0,0,w,h);c.fillStyle='#183370';c.fillRect(0,0,44,h);c.fillRect(470,0,42,h)
  c.font='bold 94px Arial';c.fillStyle='#11161a';c.textAlign='center';c.fillText('PR  '+(817+num*13)+'  GT',256,96,397)
  c.fillStyle='white';c.font='bold 32px Arial';c.fillText('I',21,100)
  c.font='bold 19px Arial';c.fillText('26',491,45)
  for(let j=0;j<11;j++){
   c.beginPath();c.arc(21+12*cos(j*.571),32+12*sin(j*.571),1.9,0,2*PI);c.fill()
  }
  for(const x of [59,453]){c.beginPath();c.arc(x,59,5,0,2*PI);c.fillStyle='#545454';c.fill()}
  c.strokeStyle='#1117';c.lineWidth=4;c.strokeRect(2,2,508,116)
 })}),'enamelPlate','','outgoingLight+=.22*diffuseColor.rgb*(.51+night);')
}
const bronze=new T.MeshPhongMaterial({side:T.DoubleSide,color:0x996335,specular:0xe2c6a2,shininess:56})
const ice=lambert(0xe0e4de),gold=lambert(0xffac1d),scarlet=lambert(0xc41a0c)
function label(text,bg,fg,size=74){
 return basic(0xffffff,{side:T.DoubleSide,transparent:true,map:canvasMap(640,128,(c,w,h)=>{
  c.fillStyle=bg;c.fillRect(0,0,w,h)
  c.fillStyle=fg;c.font='italic 900 '+size+'px Arial';c.textAlign='center'
  c.fillText(text,w/2,64+size*.344,w-12)
 })})
}
const tire=customize(lambert(0x26272a,{side:T.DoubleSide}),'tread',`
 float lateral=abs(st.y-.5);
 float rimEdge=length(localP.yz);
 float rings=.09*cos(1538.*rimEdge)+.045*cos(2800.*rimEdge);
 diffuseColor.rgb*=1.+smoothstep(.28,.44,lateral)*(.33+rings+.14*sin(238.*atan(localP.y,localP.z)));
 float groove=abs(fract(st.y*9.)-.5);
 float slot=smoothstep(.38,.49,groove);
 float cuts=smoothstep(.74,.84,fract(st.x*62.+lateral*6.));
 diffuseColor.rgb*=.62+.55*n(st*vec2(628.,60.));
 diffuseColor.rgb*=1.-.74*max(slot,cuts)*(1.-smoothstep(.26,.46,lateral));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.47,.52),snow*.52*cuts);
`)
// Flatten the loaded contact patch after the wheel rotation has been applied.
const compileTire=tire.onBeforeCompile
tire.onBeforeCompile=shader=>{
 compileTire(shader)
 shader.vertexShader=shader.vertexShader.replace('wp=(modelMatrix*worldP).xyz;',`
  wp=(modelMatrix*worldP).xyz;
  float squash=max(0.,modelMatrix[3].y-.338-wp.y);
  transformed+=vec3(0.,squash,0.)*mat3(modelMatrix);
  transformed.x*=1.+squash*2.6;
 `)
}
const rotor=customize(new T.MeshPhongMaterial({color:0x676b70,specular:0x828586,shininess:25}),'vented',`
 float r=length(localP.yz),a=atan(localP.z,localP.y);
 float row=floor(r*54.);
 vec2 drill=vec2(fract(a*4.77465+row*.29)-.5,fract(r*54.)-.5);
 float hole=1.-smoothstep(.16,.235,length(drill*vec2(1.56,1.)));
 diffuseColor.rgb*=(.84+.17*sin(1724.*r))*(1.-.92*hole);
 diffuseColor.rgb*=.51+.49*smoothstep(.1,.14,r)*(1.-smoothstep(.175,.218,r));
 totalEmissiveRadiance*=smoothstep(.104,.139,r)*(1.-.9*hole)*(.7+.3*sin(410.*r));
`)
const calipers=[gold,scarlet,scarlet]
const rubberMarks=['VENTO    /    ZR 21','CORSA    /    SPORT','NEVE    /    ALPINE'].map(text=>{
 const map=canvasMap(512,512,(c,w,h)=>{
  c.translate(w/2,h/2);c.fillStyle='#b4b2a8';c.textAlign='center';c.font='bold italic 18px Arial'
  for(let j=0;j<2;j++){
   c.save();c.rotate(j*PI-text.length*.027)
   for(const l of text){c.fillText(l,0,-211);c.rotate(.054)}
   c.restore()
  }
  c.strokeStyle='#57585b';c.lineWidth=2
  for(const r of [197,226,230]){c.beginPath();c.arc(0,0,r,0,PI*2);c.stroke()}
 })
 return lambert(0xffffff,{map,alphaTest:.4,side:T.DoubleSide})
})
function wheel(group,side,z,simple,model=0){
 const axis=new T.Group();axis.position.set(.884*side,.354,z);group.add(axis)
 const spin=new T.Group();axis.add(spin)
 function drum(r,d,x,m,segments=48){
  const o=mesh(spin,new T.CylinderGeometry(r,r,d,segments),m,side*x,0,0);o.rotation.z=PI/2
 }
 // A rounded bead and shoulder, with a recessed barrel and an open face.
 const profile=[[-.15,.25],[-.159,.297],[-.149,.33],[-.131,.348],[-.112,.354],[0,.354],[.112,.354],[.131,.348],[.149,.33],[.159,.297],[.15,.25]]
 mesh(spin,surface(simple?36:72,10,(u,v,i,j)=>{
  const [x,r]=profile[j];return [side*x,r*cos(u*2*PI),r*sin(u*2*PI)]
 },side<0),tire)
 drum(.253,.201,-.025,dark)
 drum(.211,.033,.095,rotor);drum(.108,.044,.108,rim)
 drum(.08,.051,.134,rim);drum(.044,.04,.163,carbon)
 drum(.035,.024,.181,model===1?bronze:steel)
 drum(.029,.014,.193,dark)
 for(const [r,w,x,m] of [[.265,.008,.15,carbon],[.253,.011,.151,model===1?bronze:model===2?ice:rim],[.261,.003,.16,steel],[.237,.004,.143,rim]]){
  mesh(spin,new T.TorusGeometry(r,w,6,48),m,side*x).rotation.y=PI/2
 }
 // A concave face, chamfered edges and a wider foot at the barrel.
 const arms=[5,7,12][model]
 const cross=[[-1,-.017],[-1,.001],[-.78,.006],[.61,.006],[1,0],[.91,-.017],[-1,-.017]]
 function spoke(a,b,r0,r1,w0,w1,m,depth){
  const p=(u,v,rise)=>{
   const theta=lerp(a,b,v),rad=lerp(r0,r1,v)
   const offset=u*lerp(w0,w1,v)*(1-.25*sin(PI*v))
   return [side*(.156+depth*sin(PI*v)+rise),rad*cos(theta)-offset*sin(theta),rad*sin(theta)+offset*cos(theta)]
  }
  mesh(spin,surface(6,simple?3:7,(u,v,i)=>p(cross[i][0],v,cross[i][1]),side>0),m)
  if(!simple&&model!==2)mesh(spin,surface(1,7,(u,v)=>p(-.77+u*.28,v,.0064),side>0),steel)
 }
 for(let i=0;i<arms;i++){
  const a=i*PI*2/arms
  if(model===2)spoke(a,a+.067,.047,.251,.013,.024,ice,.009)
  else if(model===1)spoke(a,a-.109,.044,.253,.027,.023,bronze,.011)
  else{
   spoke(a,a+.234,.051,.252,.026,.013,rim,.016)
   spoke(a+.048,a-.131,.058,.252,.017,.013,rim,.018)
  }
 }
 if(!simple){
  const logo=mesh(spin,new T.PlaneGeometry(.708,.708),rubberMarks[model],.16*side)
  logo.rotation.y=side*PI/2
  for(let i=0;i<5;i++){
   const a=i*2*PI/5
   const cap=mesh(spin,new T.CylinderGeometry(.015,.018,.018,12),dark,.162*side,.056*cos(a),.056*sin(a))
   cap.rotation.z=PI/2
   const bolt=mesh(spin,new T.CylinderGeometry(.009,.009,.014,6),steel,.175*side,.056*cos(a),.056*sin(a))
   bolt.rotation.z=PI/2
  }
  drum(.022,.01,.201,model===2?scarlet:gold,12)
  for(let j=-1;j<=1;j++)box(spin,dark,.207*side,0,.009*j,.003,.023,.004).rotation.x=.31
  const back=z<0?1:-1
  mesh(axis,new RoundedBoxGeometry(.046,.195,.077,2,.018),calipers[model],.117*side,0,.174*back)
  for(const y of [-.051,0,.051])box(axis,carbon,.142*side,y,.177*back,.008,.009,.041)
  weld(axis)
 }
 weld(spin);return spin
}
const models=[
 // z, half-width, deck height, crown of wheel arch, sill width
 [-2.31,.73,.44,.45,.81],[-2.24,.935,.51,.55,.97],[-2.07,1,.56,.66,1],
 [-1.8,1.014,.60,.766,1],[-1.34,1.033,.685,.858,1],[-.89,.982,.742,.785,1],
 [-.45,.962,.767,.747,.98],[.18,.98,.764,.745,.95],[.73,1.033,.782,.85,.985],
 [1.28,1.069,.818,.955,.99],[1.67,1.065,.852,.943,.98],[2.04,1.024,.899,.912,.99],[2.23,.968,.907,.888,.97]
]
// Use the HDR target's spare alpha channel as an exact moving-object
// mask. A car keeps its silhouette even as the chase camera pans.
const masked=new WeakSet()
function tagVehicle(o){
 if(!o.isMesh||o.material.transparent||masked.has(o.material))return
 const m=o.material,compile=m.onBeforeCompile,key=m.customProgramCacheKey()
 masked.add(m)
 m.customProgramCacheKey=()=>key+'-vehicle'
 m.onBeforeCompile=(shader,renderer)=>{
  compile.call(m,shader,renderer)
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
   '#include <opaque_fragment>\n gl_FragColor.a=0.;')
 }
}
export function makeCar(id,color,variant=id%3){
 const car=buildBody(id,color,variant)
 const reverse=new T.Group()
 // Recessed liners let the tires move independently of the fenders.
 for(const side of [-1,1])for(const z of [-1.34,1.34]){
  mesh(car.shell,surface(1,32,(u,v)=>{
   const a=v*PI
   return [side*(.68+.299*u),.354+.421*sin(a),z+.422*cos(a)]
  }),dark)
 }
 car.shell.add(reverse)
 for(const side of [-1,1]){
  const x=[.665,.352,.511][variant],z=[2.244,2.432,2.166][variant]
  box(reverse,white,side*x,[.437,.658,.699][variant],z,.105,.037,.025)
 }
 car.rotors=[]
 for(const wheel of car.wheels){
  const disc=wheel.children.find(o=>o.material===rotor)
  disc.material=rotor.clone()
  disc.material.onBeforeCompile=rotor.onBeforeCompile
  disc.material.customProgramCacheKey=rotor.customProgramCacheKey
  car.rotors.push(disc.material)
 }
 const flame=car.flame=new T.Group()
 car.shell.add(flame)
 const tips=variant===2?[-.673]:variant===1?[-.728,-.465,.465,.728]:[-.142,.142]
 for(const x of tips){
  const z=[2.346,2.497,2.20][variant],y=[.54,.248,.264][variant]
  const plume=mesh(flame,new T.ConeGeometry(.064,.305,10),basic(C(0xff6f22).multiplyScalar(3),{transparent:true,opacity:.72}),x,y,z+.132)
  plume.rotation.x=PI/2
  glow(flame,x,y,z+.083,.5,.35,halo(0x93c9ff))
 }
 flame.visible=false
 car.root.traverse(tagVehicle)
 car.reverse=reverse
 return car
}
function buildBody(id,color,variant){
 if(variant)return touringCar(id,color,variant===2)
 const hero=!id
 const root=new T.Group(),shell=new T.Group();root.add(shell)
 const paint=lacquer(color),tail=basic(C(0xff1004).multiplyScalar(3))
 const wheels=[]
 const panels=models.map(row=>row.slice())

 const profile=new T.CatmullRomCurve3(panels.map(([z,w,h])=>V(w,h,z)))
 const haunch=new T.CatmullRomCurve3(panels.map(([z,w,h,a,b])=>V(a,b,z)))
 const rows=[]
 const count=hero?176:80
 for(let i=0;i<=count;i++){
  const {x:w,y:h,z}=profile.getPoint(i/count),{x:a,y:b}=haunch.getPoint(i/count)
  const d=abs(abs(z)-1.34)
  const arch=d<.402?.354+sqrt(.402**2-d*d):.144
  rows.push({z,w,h,a,b,arch})
 }
 function flank({z,w,a,b,arch},y){
  const h=clamp((y-arch)/max(.02,a-.088-arch))
  const inset=.092*(1-smooth((abs(z)-.38)/.51))
  return w*lerp(b,1,h)-inset*sin(h*PI)**1.4+.021*sin(h*2*PI)*(1-h)
 }
 function width(z,y){
  const j=rows.findIndex(row=>row.z>=z),l=rows[j-1],r=rows[j]
  return lerp(flank(l,y),flank(r,y),(z-l.z)/(r.z-l.z))
 }
 for(const side of [-1,1]){
  const pts=rows.map(row=>{
   const {z,w,h,a,b,arch}=row
   const lip=max(a-.088,arch+.028)
   const scoop=smooth((-z-.6)/.72)*smooth((z+2.31)/.56)
   const points=[[0,h],[.22,h-.013*scoop],[.43,h-.037*scoop],[.514,h+.005],[.56,h+.033*scoop+.014],
    [.688,h*.56+a*.44],[.78,a-.009],[.837,a],[.89,a-.006],[.954,a-.034],[.99,a-.065]]
   for(let i=0;i<=10;i++){
    const y=lerp(lip,arch,i/10)
    points.push([flank(row,y)/w,y])
   }
   points.push([b-.055,arch-.006])
   return points.map(([r,y])=>[side*w*r,y,z-max(0,z-1.81)*.362*r**4])
  })
  mesh(shell,surface(pts[0].length-1,count,(u,v,i,j)=>pts[j][i],side>0),paint)
  for(const z of [-1.34,1.34]){
   const x=(z>0?1.039:1.018)*side
   // Rolled arch lips run down into the sill at both ends.
   mesh(shell,surface(6,40,(u,v)=>{
    const t=PI*clamp((v-.05)/.9),r=.399+.042*u
    const drop=max(0,abs(v-.5)-.45)*3.86
    return [side*((z>0?1.063:1.029)-.033*cos(t)**2+.018*sin(u*PI)),.354+r*sin(t)-drop,z+r*cos(t)]
   },side<0),paint)
   tube(shell,carbon,Array.from({length:21},(_,i)=>[x,.354+.39*sin(i*PI/20),z+.399*cos(i*PI/20)]),.012,32)
   wheels.push(wheel(root,side,z,!hero))
  }
  doors(shell,paint,rim,side,width,.764,true)
  tube(shell,carbon,[[.884*side,.8,-.79],[1.04*side,.847,-.72],[1.123*side,.871,-.72]],.021)
  ball(shell,carbon,1.12*side,.885,-.72,.137,.055,.084)
  ball(shell,paint,1.12*side,.91,-.73,.138,.041,.084)
  ball(shell,tint,1.12*side,.89,-.669,.11,.038,.024)
  if(hero){
   tube(shell,carbon,[[side*.473,.822,1.28],[side*.497,.876,1.85],[side*.54,.905,2.146]],.005)
  }
 }
 box(shell,dark,0,.297,0,1.49,.365,4.27)
 // Compound windscreen, tinted side glass and roof
 const cabin=
 [[-1.21,.692,.667],[-.52,.61,1.082],[-.23,.602,1.174],[.271,.61,1.203],[.6,.61,1.17],[1.02,.6,1.008],[1.69,.526,.822]]
 const dome=new T.CatmullRomCurve3(cabin.map(([z,w,h])=>V(w,h,z)))
 function glass(u,v){
  const {x:w,y:h,z}=dome.getPoint(v),x=u*2-1,t=abs(x)
  return [x*(w+.162*pow(t,8)),h-.066*x*x-(h-.773)*pow(t,13),z-.12*x*x*(v-.48)]
 }
 interior(shell,.759,1.198,false)
 mesh(shell,surface(52,44,glass,true),windshield(paint))
 mesh(shell,surface(18,12,(u,v)=>{let [x,y,z]=glass(.089+.822*u,(.298)+v*.292);return [x,y+.009,z]},true),carbon)
 for(const s of [-1,1]){
  const edge=Array.from({length:21},(_,i)=>glass(.5+s*.421,i/20))
  tube(shell,paint,edge,.027,32)
  tube(shell,paint,[edge[11],glass(.5+s*.46,.618),glass(.5+s*.496,.689),[.772*s,.806,1.23]],.042)
  tube(shell,carbon,[glass(.5+s*.427,.525),glass(.5+s*.47,.51),glass(.5+s*.498,.475)],.017)
  tube(shell,paint,[[s*.709,.736,-1],[s*.757,.753,.25],[s*.812,.859,.874],[s*.746,.927,1.366],[s*.595,.883,1.94]],.044)
 }
 // The deck pinches around the tail panel above the two venturi exits.
 const back=(x,y)=>2.237-.152*x**4-.102*max(0,.74-y)
 fascia(shell,grille,2.235,.15,[[.16,.85,-.07],[.29,.929,-.041],[.56,.964,.006],[.852,.959,.004]])
 fascia(shell,paint,2.24,.16,[[.754,.962,-.032],[.82,.985,.014],[.875,.979,.018],[.914,.955,-.009],[.901,.941,-.131]])
 fascia(shell,carbon,2.255,.16,[[.613,.929,-.03],[.713,.968,.011],[.813,.979,.018],[.828,.945,-.012]])
 fascia(shell,carbon,2.265,.14,[[.082,.896,-.022],[.166,.954,.009],[.216,.922,.023],[.265,.678,-.031]])
 // An upswept racing diffuser. The lower tunnel is wider at the outlet.
 mesh(shell,surface(40,8,(u,v)=>{
  const x=(u-.5)*1.972
  return [x,.071+.099*v+.027*cos(x*8),1.865+.451*v-.198*x**4]
 },true),carbon)
 for(const s of [-1,1]){
  for(let j=0;j<4;j++){
   const x=.203+j*.202
   mesh(shell,surface(9,3,(u,v)=>{
    const z=1.865+.494*u-.181*x**4
    return [s*(x+.026*u*v),.077+.128*v+.061*u*u*v,z]
   },s<0),carbon)
  }
  // Smoked optics, two tapered LED filaments and a comb of individual diodes.
  const band=(material,coords,d,b=.003)=>ribbon(shell,material,s,coords.map(([x,y,h])=>[x,y,h,back(x,y)+d]),b)
  band(smoked,[[.012,.782,.037],[.28,.765,.091],[.644,.708,.179],[.865,.729,.167],[.977,.76,.109]],.05,.009)
  band(tail,[[.014,.789,.012],[.26,.789,.014],[.62,.771,.021],[.853,.789,.022],[.974,.791,.009]],.068)
  band(tail,[[.277,.759,.005],[.453,.727,.012],[.69,.656,.021],[.843,.667,.021],[.976,.743,.008]],.073)
  for(let j=0;j<12;j++){
   const u=j/11,x=.527+u*.378
   const y=.734-.021*sin(PI*u)+.011*u
   box(shell,tail,s*x,y,back(x,y)+.066,.012,.019+.026*sin(PI*u),.012).rotation.z=-s*.58
  }
  band(paint,[[.225,.287,.055],[.5,.277,.076],[.82,.316,.099],[.936,.434,.092],[.984,.68,.17]],.03,.031)
  for(let j=0;j<4;j++){
   const x=.443+.115*j
   const fin=(u,v)=>{
    const y=.322+v*(.304-.028*j),X=x+.104*v+.026*sin(u*PI)
    return [s*X,y,back(X,y)+u*.092]
   }
   mesh(shell,surface(5,8,fin),carbon)
   tube(shell,carbon,[fin(1,.05),fin(1,.42),fin(1,.98)],.008,8)
  }
  tube(shell,paint,[[s*.959,.787,2.136],[s*.967,.639,2.133],[s*.964,.441,2.105],[s*.939,.353,2.113]],.023)
  for(let j=0;j<3;j++)tube(shell,carbon,[[s*.95,.259+j*.065,2.087],[s*1.021,.261+j*.065,1.966],[s*1.032,.271+j*.065,1.836]],.012)
  outlet(shell,s*.142,.54,2.34,.093,1.295,steel,bronze)
  glow(root,s*.76,.734,2.236,.81,.328,redGlow)
 }
 mesh(shell,new T.PlaneGeometry(.419,.061),label('V E N T O','transparent','#dbe1e5',93),0,.711,2.304)
 fascia(shell,carbon,2.29,.077,[[.184,.351,-.031],[.219,.367,.011],[.354,.319,.016],[.405,.229,-.017]])
 box(shell,dark,0,.294,2.307,.513,.131,.016)
 box(shell,plate(id),0,.295,2.318,.466,.108,.006)
 for(const side of [-1,1]){
  // Two thin flying buttresses span the engine vents.
  const bridge=[[.418,1.153,.272],[.476,1.128,.682],[.575,1.036,1.287],[.695,.881,1.852]]
  const spline=new T.CatmullRomCurve3(bridge.map(v=>V(...v)))
  mesh(shell,surface(16,24,(u,v)=>{
   const p=spline.getPoint(v),a=2*PI*u
   return [(p.x+cos(a)*(.053+.051*v))*side,p.y+sin(a)*.046,p.z]
  }),paint)
  mesh(shell,surface(7,14,(u,v)=>[side*(.351+.191*u+.041*v),.844+.073*v+.027*u,1.486+.54*v-.033*u]),carbon)
  for(let j=0;j<5;j++){
   box(shell,carbon,side*(.441+j*.009),.899+.008*j,1.555+j*.095,.19,.02,.032).rotation.x=.14
  }
 }
 // Twin banks under the engine cover, flanked by two heat shields.
 box(shell,carbon,0,.85,1.079,1.03,.065,.637)
 for(const s of [-1,1]){
  box(shell,scarlet,s*.236,.91,1.035,.199,.058,.544).rotation.z=-s*.204
  for(let k=0;k<6;k++){
   const z=.794+.081*k
   tube(shell,steel,[[s*.05,.917,z],[s*.139,.946,z],[s*.191,.923,z]],.017,8)
  }
 }
 // Engine cover with six separate profiled blades, nested in glass.
 for(let i=0;i<6;i++){
  const v=.641+i*.054
  mesh(shell,surface(20,5,(u,t)=>{
   let [x,y,z]=glass(.5+(u-.5)*(.595-.021*i),v+t*.027)
   return [x,y+.021+.019*t,z+.023*t]
  },true),carbon)
 }
 fascia(shell,carbon,2.224,.15,[[.881,.926,-.111],[.929,.957,-.014],[.962,.971,.069],[.974,.974,.073],[.952,.969,-.013],[.896,.946,-.149]])
 fascia(shell,paint,2.224,.15,[[.897,.953,-.074],[.922,.965,-.019],[.946,.971,.046]])
 box(shell,tail,0,.936,2.278,.434,.012,.014)
 // Split intakes and swept projector housings.
 fascia(shell,paint,-2.254,.139,[[.146,.934,-.065],[.219,.986,.04],[.345,.986,.045],[.48,.94,.043],[.545,.881,-.062],[.589,.84,-.179]])
 fascia(shell,grille,-2.347,.074,[[.161,.88,0],[.272,.888,-.002],[.361,.877,-.005],[.411,.83,-.011],[.441,.638,-.02],[.454,.528,-.026]])
 fascia(shell,carbon,-2.328,.118,[[.097,.995,.033],[.147,.994,.06],[.171,.957,.022],[.174,.923,-.163]])
 for(const s of [-1,1]){
  const path=(m,pts,r)=>tube(shell,m,pts.map(([x,y,z])=>[s*x,y,z]),r,28)
  path(paint,[[.35,.146,-2.364],[.46,.274,-2.331],[.527,.434,-2.307],[.621,.484,-2.284]],.026)
  path(paint,[[.931,.155,-2.288],[.935,.403,-2.226],[.833,.492,-2.244]],.031)
  path(carbon,[[.45,.146,-2.364],[.7,.172,-2.351],[.97,.225,-2.277],[1.007,.246,-2.03]],.017)
  for(let j=0;j<3;j++)box(shell,carbon,s*(.606+.092*j),.285,-2.333+.008*j,.018,.198,.062).rotation.z=s*.285
  const outline=[[.505,.488,.041,-2.321],[.681,.52,.116,-2.294],[.877,.548,.119,-2.217],[.959,.636,.078,-2.064],[.964,.694,.013,-1.929]]
  ribbon(shell,carbon,s,outline,-.016)
  for(let i=0;i<2;i++)ribbon(shell,white,s,outline.map(([x,y,h,z])=>[x,y+h*(i?.31:-.311),h*.121,z-.019]),-.002)
  for(let i=0;i<4;i++)ball(shell,white,s*(.648+.064*i),.518+.009*i,-2.31+.02*i,.019,.018,.012)
  const seam=Array.from({length:24},(_,i)=>{
   const row=rows[Math.round((.119+.265*i/23)*count)]
   const scoop=smooth((-row.z-.6)/.72)*smooth((row.z+2.31)/.56)
   return [s*row.w*.56,row.h+.033*scoop+.016,row.z]
  })
  tube(shell,dark,seam,.003,30)
  for(let i=0;i<3;i++){
   const z=-1.646+.105*i
   mesh(shell,surface(6,3,(u,v)=>[s*(.765+.158*u),.793+.026*i-.018*u+.011*v,z+.043*v+.018*u]),carbon)
  }
  path(chrome,[[0,.491,-2.301],[.018,.495,-2.298],[.047,.511,-2.295]],.006)
  glow(root,s*.765,.554,-2.354,1.13,.449,beam)
 }
 weld(shell)
 shell.scale.y=.966
 return {root,tail,wheels,shell,paint,hood:1.286}
}
export function lamps(night,weather,braking){
 redGlow.opacity=.16+night*.51+braking*.25+weather*.17;beam.opacity=.12+.64*night+weather*.3
}

function touringCar(id,color,rally){
 const root=new T.Group(),shell=new T.Group(),wheels=[]
 root.add(shell)
 const paint=lacquer(color),tail=basic(0xff1004),accent=lambert(0xf2f0eb,{side:T.DoubleSide})
 const top=rally?1.486:1.318,belt=rally?1.014:.931,back=rally?2.014:2.32
 const number=lambert(0xffffff,{side:T.DoubleSide,alphaTest:.36,map:canvasMap(384,384,(ctx,w,h)=>{
  ctx.fillStyle='#f2ebdb'
  if(rally){
   ctx.fillRect(0,0,384,384)
   ctx.fillStyle='#14161c';ctx.fillRect(0,0,384,79);ctx.fillRect(0,321,384,64)
   ctx.textAlign='center';ctx.font='italic 900 47px Arial';ctx.fillStyle='#fff'
   ctx.fillText('ALPINE  CUP',191,57)
   ctx.font='bold 31px Arial';ctx.fillText('PASSO   •   RX',191,364)
   ctx.font='italic 900 245px Arial';ctx.fillStyle='#111219';ctx.fillText(String(37+id),184,290)
   return
  }
  ctx.beginPath();ctx.arc(192,192,189,0,PI*2);ctx.fill()
  ctx.lineWidth=6;ctx.strokeStyle='#282624';ctx.beginPath();ctx.arc(192,192,175,0,PI*2);ctx.stroke()
  ctx.font='italic 900 216px Arial';ctx.fillStyle='#161719';ctx.textAlign='center';ctx.fillText(String((rally?37:68)+id),189,267)
 })})
 const wordmark=label(rally?'N E V E   R X':'C O R S A','transparent','#fff9e4',92)
 function rounded(mat,x,y,z,w,h,d,r=.035){
  return mesh(shell,new RoundedBoxGeometry(w,h,d,2,r),mat,x,y,z)
 }
 function disc(mat,x,y,z,r,d=.033){
  const o=mesh(shell,new T.CylinderGeometry(r,r,d,32),mat,x,y,z)
  o.rotation.x=PI/2;return o
 }
 // Flared fenders wrap around independent axles.
 function section(z){
  const a=abs(abs(z)-1.34),bump=Math.exp(-a*a*3.62)
  const end=max(0,abs(z)-1.85),w=.946+(rally?.103:.134)*bump-.35*end*end
  const h=belt+.022*sin(z*1.72)-max(0,-z-.9)**2*(rally?.052:.092)-.113*end**2
  const arch=a<.413?.355+sqrt(.413**2-a*a):.183
  return {w,h,arch,rim:h+(rally?.04:.076)*bump}
 }
 function flank(z,y){
  const {w,arch,rim}=section(z),v=clamp((y-arch)/max(.034,rim-.126-arch))
  const carve=(1-smooth((abs(z)-.46)/.446))*(rally?.037:.057)
  return w*(.981+.019*v)-carve*sin(v*PI)**2+.019*sin(PI*v*2)
 }
 function panel(z,t,side){
  const {w,h,rim,arch}=section(z)
  let X,Y
  if(t<7){
   const [x,y]=[[0,h+.027],[.52,h+.019],[.674,h],[.776,rim],[.867,rim+.018],[.939,rim-.006],[.984,rim-.048]][t]
   X=w*x;Y=y
  }else{
   Y=lerp(max(arch+.024,rim-.126),arch,(t-7)/10)
   X=flank(z,Y)
  }
  const trim=Math.sign(z)*smooth((abs(z)-1.81)/.446)*X**4*(z>0?.073:.119)
  return [X*side,Y,z-trim]
 }
 for(const side of [-1,1]){
  mesh(shell,surface(17,id?94:178,(u,v,i)=>panel(lerpZ(v),i,side),side>0),paint)
  for(const z of [-1.34,1.34]){
   mesh(shell,surface(8,32,(u,v)=>{
    const a=v*PI,zz=z+(.413+.073*u)*cos(a)
    return [panel(zz,7,side)[0]+side*(.007+.032*sin(PI*u)),.351+(.416+.071*u)*sin(a),zz]
   },side<0),rally?carbon:paint)
   const trim=[]
   for(let i=0;i<=28;i++){
    const a=i*PI/28,zz=z+.413*cos(a)
    trim.push([side*(section(zz).w+.014),.351+.415*sin(a),zz])
   }
   tube(shell,rally?carbon:paint,trim,rally?.033:.019,36)
   wheels.push(wheel(root,side,z,!!id,rally?2:1))
   if(rally)rounded(scarlet,.905*side,.207,z+.43,.311,.313,.032)
   const fender=[]
   for(let i=0;i<=18;i++){
    const a=i*PI/18,zz=z+.471*cos(a)
    const x=panel(zz,7,side)[0]+side*.022,y=.346+.474*sin(a)
    fender.push([x,y,zz])
    if(rally&&i%3===0)ball(shell,chrome,x+side*.024,y,zz,.009,.012,.012)
   }
   tube(shell,rally?carbon:paint,fender,rally?.038:.027,28)
   if(!rally)tube(shell,chrome,trim,.008,36)
  }
  rounded(carbon,.967*side,.166,0,.112,.103,1.91)
  rounded(paint,.964*side,.241,0,.09,.128,1.906)
  doors(shell,paint,chrome,side,flank,belt,false)
  mesh(shell,surface(18,16,(u,v)=>{
   const z=-.217-side*(u-.5)*.421,y=.393+v*.405
   return [side*(flank(z,y)+.004),y,z]
  }),number)
  if(rally){
   for(const [k,m] of [carbon,ice,scarlet].entries()){
    mesh(shell,surface(3,28,(u,v)=>{
     const z=.061+.968*v-k*.128+u*.118
     const y=.277+.624*v
     return [side*(flank(z,y)+.007),y,z]
    },side>0),m)
   }
   rounded(ice,side*1.016,.237,0,.024,.051,1.84)
   for(let i=0;i<4;i++)rounded(carbon,side*1.049,.901,.993+i*.096,.029,.131,.044,.01).rotation.x=.43
  }else{
   for(const y of [.271,.31])rounded(accent,.983*side,y,0,.044,.021,1.89,.009)
   for(let i=0;i<3;i++)rounded(chrome,side*.986,.511,.433+i*.066,.016,.169,.019).rotation.x=-.46
  }
  tube(shell,carbon,[[.878*side,belt,-.707],[1.072*side,belt+.094,-.689]],.026)
  rounded(paint,1.069*side,belt+.099,-.667,.245,.119,.16,.05)
  rounded(tint,1.068*side,belt+.099,-.587,.21,.079,.014)
 }
 function lerpZ(t){return -2.24+(back+2.24)*t}
 rounded(carbon,0,.41,0,1.73,.45,rally?3.93:4.23)
 const z0=rally?-.46:-.24,z1=rally?1.42:.62,z2=rally?1.962:1.98
 const loft=new T.CatmullRomCurve3([V(.883,belt-.026,-1.14),V(.723,top-.072,z0-.108),V(.693,top-.016,z0),V(rally?.727:.624,top,z1-.118),V(rally?.746:.658,top-.045,z1),V(.873,belt-.01,z2)])
 function pane(u,v){
  const {x:w,y:h,z}=loft.getPoint(v),x=2*u-1
  return [x*(w+(.915-w)*x**10),h-.071*x*x-(h-belt+.02)*x**14,z+(v-.45)*.167*x*x]
 }
 interior(shell,belt,top,rally)
 mesh(shell,surface(52,40,pane,true),windshield(paint))
 mesh(shell,surface(24,16,(u,v)=>{
  let [x,y,z]=pane(.061+u*.878,.362+v*.419);return [x,y+.014,z]
 },true),paint)
 for(const s of [-1,1]){
  const at=(u,v)=>pane(.5+s*u,v)
  const quarter=rally?.815:.755
  mesh(shell,surface(12,12,(u,v)=>{
   const f=quarter-.027*u+.084*v
   const [x,y,z]=at(.435+.065*u,f)
   return [x+s*.018,y+.008,z]
  },s>0),paint)
  const edge=Array.from({length:28},(_,i)=>at(.435,i/27))
  tube(shell,paint,edge,rally?.035:.042,38)
  tube(shell,paint,Array.from({length:15},(_,i)=>at(.439+.004*i,quarter+.064-i*.002)),rally?.044:.037)
  const divider=rally?.627:.671
  tube(shell,carbon,Array.from({length:14},(_,i)=>at(.433+i*.0051,divider-.028*i/13)),rally?.032:.023)
  tube(shell,carbon,Array.from({length:36},(_,i)=>at(.443,i/35)),.012)
  if(rally){
   for(const t of [.32,.68]){
    tube(shell,carbon,Array.from({length:10},(_,i)=>at(.444+.0058*i,t+.003*i)),.009)
   }
  }
  tube(shell,paint,[at(.5,.02),at(.5,.41),at(.5,.75),at(.5,.965)],.043)
  if(!rally){
   for(const [start,end] of [[0,.238],[.896,1]]){
    mesh(shell,surface(1,30,(u,v)=>{
     const z=lerpZ(start+v*(end-start)),y=panel(z,0,s)[1]
     return [s*(.025+.178*u),y+.004-.003*u,z]
    },s>0),accent)
   }
   mesh(shell,surface(1,16,(u,v)=>{
    let [x,y,z]=pane(.5+s*(.018+.127*u),.362+v*.419)
    return [x,y+.018,z]
   },s>0),accent)
  }
 }
 // Sculpt the bumper return, lamp recess and sill as continuous sections.
 fascia(shell,paint,back,.115,[[.256,.909,-.061],[.352,.961,.073],[.484,.969,.072],[.583,.941,.064],[.64,.935,.017],[.845,.941,.021],[belt-.025,.956,.055],[belt+.015,.91,-.048],[belt+.024,.852,-.161]])
 fascia(shell,carbon,back,.09,[[.109,.875,.061],[.187,.93,.094],[.296,.952,.09],[.356,.937,.076]])
 fascia(shell,grille,back,.067,[[.567,.83,.044],[.616,.933,.089],[.789,.956,.079],[.88,.904,.065],[.89,.781,.042]])
 rounded(dark,0,.45,back+.078,.576,.167,.049)
 box(shell,plate(id),0,.45,back+.107,.488,.113,.006)
 // Extend the hood return down around the lamp pockets.
 const brow=rally?.908:.805
 for(const side of [-1,1]){
  mesh(shell,surface(6,14,(u,v,i,j)=>{
   const [edge,y,z]=panel(-2.24,j+3,side)
   const x=abs(edge)
   const X=lerp(x,.892+.06*sin(PI*v),u)
   return [side*X,y-.023*u,lerp(z,-2.163+.052*v,u)-.034*sin(PI*u)*sin(PI*v)]
  },side<0),paint)
 }
 fascia(shell,paint,-2.24,.156,[[.162,.907,-.087],[.271,.946,.047],[.487,.947,.052],[brow-.115,.94,.071],[brow-.02,.893,.052],[brow+.04,.805,-.053],[brow+.059,.738,-.199]])
 fascia(shell,carbon,-2.283,.132,[[.112,.921,-.112],[.119,.977,.021],[.154,.998,.076],[.196,.969,.043],[.205,.935,-.124]])
 fascia(shell,grille,-2.303,.152,[[.196,.826,.019],[.3,.861,.035],[.488,.873,.018],[brow-.114,.879,.026],[brow-.067,.783,.011]])
 for(const s of [-1,1]){
  const line=(mat,pts,r)=>tube(shell,mat,pts.map(([x,y,z])=>[x*s,y,z]),r,28)
  line(paint,[[.438,.177,-2.35],[.502,.269,-2.335],[.548,.474,-2.309],[.654,.51,-2.306],[.893,.523,-2.222]],.028)
  line(paint,[[.89,.167,-2.269],[.916,.421,-2.21],[.921,.664,-2.207],[.861,brow-.019,-2.18]],.031)
  line(carbon,[[.919,.178,-2.284],[.977,.219,-2.165],[.986,.281,-2.069]],.023)
  for(let i=0;i<3;i++){
   const y=.252+.074*i
   line(rim,[[.566,y,-2.331],[.766,y,-2.299],[.874,y,-2.253]],.011)
  }
  if(!rally){
   line(chrome,[[0,.687,-2.337],[.073,.655,-2.342],[.165,.662,-2.336],[.235,.684,-2.331]],.006)
   line(steel,[[0,.682,-2.34],[.027,.647,-2.344],[0,.622,-2.345]],.009)
  }
  if(rally){
   const blade=(m,offset,w,d)=>ribbon(shell,m,s,[[.358,.823+offset,.008,back+d],[.553,.83+offset,w,back+d],[.796,.83+offset,w,back+d-.021],[.946,.851+offset,w*.54,back+d-.061]],.006)
   blade(smoked,-.044,.211,.121)
   blade(tail,.021,.031,.145)
   blade(tail,-.035,.016,.144)
   for(let j=0;j<7;j++){
    const x=.645+.038*j
    rounded(tail,s*x,.721+.007*j,back+.147-.064*x**4,.019,.087,.015,.005).rotation.z=-s*.38
   }
   rounded(white,s*.516,.702,back+.137,.116,.017,.017)
   rounded(carbon,s*.717,1.282,back-.213,.071,.615,.146).rotation.x=.223
   rounded(carbon,s*.716,1.029,back-.256,.177,.081,.308)
   rounded(carbon,s*.912,.506,back-.011,.048,.206,.106)
   rounded(scarlet,s*.362,.252,back+.101,.054,.158,.065).rotation.x=-.331
   for(let j=0;j<5;j++)rounded(carbon,s*(.192+.079*j),.226,back+.022,.017,.162,.211)
   rounded(carbon,s*1.014,1.573,back-.115,.045,.214,.435)
   line(white,[[.51,.814,-2.326],[.746,.816,-2.315],[.914,.808,-2.241],[.95,.733,-2.188]],.013)
   for(const x of [.16,.422]){
    disc(carbon,x*s,.617,-2.318,.129,.117)
    disc(tint,x*s,.617,-2.377,.109)
    disc(white,x*s,.617,-2.386,.058,.008)
    mesh(shell,new T.TorusGeometry(.093,.008,8,32),white,x*s,.617,-2.398)
   }
   if(s<0){
    outlet(shell,-.673,.264,back+.188,.101,1.08,steel,bronze)
   }
  }else{
   for(const x of [.465,.728]){
    const z=back+.114-.064*x**4
    disc(carbon,x*s,.742,z-.032,.135,.082)
    disc(smoked,x*s,.742,z+.007,.117,.027)
    disc(dark,x*s,.742,z+.022,.078,.017)
    disc(smoked,x*s,.742,z+.032,.055,.012)
    for(const [r,w,depth,m] of [[.125,.006,.012,chrome],[.101,.013,.027,tail],[.079,.004,.031,tail],[.045,.005,.037,tail]]){
     mesh(shell,new T.TorusGeometry(r,w,7,44),m,s*x,.742,z+depth)
    }
    outlet(shell,x*s,.248,back+.177,.077,1,steel,bronze)
    const front=-2.305+.134*x**4
    disc(carbon,s*x,.63,front+.04,.128,.154)
    disc(chrome,s*x,.63,front-.04,.107)
    disc(tint,s*x,.63,front-.052,.087)
    disc(white,s*x,.63,front-.06,.033)
    mesh(shell,new T.TorusGeometry(.092,.007,8,36),white,s*x,.63,front-.063)
   }
   line(chrome,[[0,.492,-2.334],[.488,.496,-2.318],[.81,.492,-2.26],[.915,.533,-2.195]],.012)
   rounded(accent,s*.114,belt-.026,back+.06,.178,.09,.009)
   rounded(carbon,.819*s,.452,back+.064,.09,.154,.013)
   for(let i=0;i<4;i++)box(shell,carbon,s*(.075+.102*i),.193,back-.02,.018,.144,.32)
  }
  glow(root,s*.67,.76,back+.176,.93,.54,redGlow);glow(root,s*.65,.651,-2.412,1.49,.621,beam)
 }
 if(rally){
  mesh(shell,surface(48,20,(u,v)=>{
   const x=(u-.5)*2.046,a=v*2*PI
   return [x,1.565+.031*sin(a)+.035*x*x+.021*cos(a),back-.108+.177*cos(a)]
  }),carbon)
  rounded(paint,0,1.602,back+.012,2.01,.037,.059)
  mesh(shell,new T.PlaneGeometry(.586,.104),wordmark,0,.759,back+.131)
  mesh(shell,new T.PlaneGeometry(.945,.096),label('NEVE    /    MOTORSPORT','#101217','#fff8e8',77),0,1.573,back+.067)
  tube(shell,carbon,[[.277,1.488,.666],[.272,1.774,.927]],.008,6)
  tube(shell,carbon,[[-.279,1.484,.667],[-.31,1.61,.826]],.007,6)
  rounded(ice,0,.592,back+.059,1.81,.035,.019)
  rounded(carbon,0,.362,back+.059,1.851,.044,.026)
  rounded(paint,0,top+.05,.004,.55,.11,.49,.05)
  rounded(dark,0,top+.06,-.239,.44,.056,.018)
  for(let j=0;j<5;j++)rounded(carbon,0,1.029-j*.013,-1.33-j*.104,.73,.034,.076)
 }else{
  mesh(shell,new T.PlaneGeometry(.452,.081),wordmark,0,.743,back+.125)
  // Raked rear louvers and a full-width ducktail for the V8 fastback.
  for(let j=0;j<8;j++){
   const v=.815+j*.022
   mesh(shell,surface(18,2,(u,t)=>{
    const [x,y,z]=pane(.109+u*.782,v)
    return [x,y+.031+t*.009,z+t*.117]
   },true),carbon)
  }
  mesh(shell,surface(32,6,(u,v)=>{
   const x=(u-.5)*1.942
   return [x,.922+v*.142-.033*x*x,back-.152+v*.209-.101*x*x]
  },true),paint)
  for(const side of [-1,1])mesh(shell,surface(2,6,(u,v)=>{
   const x=side*(.02+.181*u)
   return [x,.928+v*.142-.033*x*x,back-.152+v*.209-.101*x*x]
  },side>0),accent)
  tube(shell,chrome,[[-.951,1.037,back-.039],[0,1.071,back+.057],[.951,1.037,back-.039]],.011)
  tube(shell,carbon,[[-.951,.961,back-.101],[-.54,.999,back+.033],[0,1.006,back+.05],[.54,.999,back+.033],[.951,.961,back-.101]],.032)
 }

 // Shape the rear corners around the light clusters and expose a distinct
 // bumper, undertray and exhaust surround on each model.
 for(const s of [-1,1]){
  const path=(points,m,r)=>tube(shell,m,points.map(([x,y,z])=>[x*s,y,z]),r,22)
  path([[.28,.337,back+.09],[.705,.344,back+.099],[.902,.364,back+.028],[.96,.388,back-.224]],rally?carbon:chrome,rally?.021:.012)
  path([[.904,.536,back-.003],[.928,.467,back-.037],[.931,.429,back-.159]],carbon,.023)
  rounded(carbon,s*.889,.444,back+.016,.045,.144,.019,.009)
  rounded(tail,s*.889,.455,back+.029,.018,.091,.014,.005)
  for(const x of [.213,.433,.771])disc(chrome,s*x,.368,back+.101,.009,.013)
  if(rally){
   // Chevron livery continues over the hatch below the heated window.
   for(const [i,m] of [ice,scarlet,carbon].entries()){
    mesh(shell,surface(1,6,(u,v)=>{
     const x=.36+.179*v+.088*i+.068*u
     return [s*x,.38+.199*v,back+.072]
    }),m)
   }
   rounded(carbon,s*.679,.714,-2.297,.483,.166,.067)
   for(const x of [.535,.675,.815])rounded(white,s*x,.717,-2.334,.091,.064,.016,.008)
   for(const x of [.16,.422]){
    disc(chrome,s*x,.617,-2.379,.122,.015)
    for(let k=-2;k<=2;k++)box(shell,carbon,s*x,.617+.036*k,-2.402,.203-.015*k*k,.009,.008)
   }
   for(const z of [back-.244,back+.017]){
    box(shell,ice,1.038*s,1.573,z,.006,.167,.036).rotation.x=.38
    for(const y of [1.504,1.64])ball(shell,chrome,s*1.044,y,z,.007,.012,.012)
   }
   rounded(dark,s*.65,1.019,back-.006,.109,.049,.101)
   for(const y of [.224,.276])disc(chrome,s*.362,y,back+.15,.01,.02)
   for(const z of [-1.54,-1.415,-1.29,-1.165])rounded(carbon,s*.501,1.017,z,.158,.031,.068,.012)
  }else{
   // Brushed trim around the quad lamps, deep twin exhaust bezels,
   // inset hood scoops and a polished fuel filler on the left shoulder.
   path([[.264,.221,back+.157],[.324,.324,back+.141],[.588,.351,back+.12],[.854,.325,back+.09]],carbon,.024)
   path([[.287,.56,back+.081],[.671,.55,back+.084],[.924,.585,back-.023],[.963,.62,back-.205]],chrome,.009)
   for(const x of [.536,.602,.668])rounded(carbon,s*x,.467,back+.077-.078*x**4,.021,.115,.028,.009).rotation.z=-s*.47
   mesh(shell,surface(16,22,(u,v)=>{
    const z=-1.77+.703*v
    return [s*(.222+.266*u),section(z).h+.014+.104*sin(PI*u)**.36*(1-v)**.67,z]
   },s>0),paint)
   rounded(carbon,s*.352,.923,-1.767,.21,.047,.023,.017)
   for(const z of [-.831,-.739,-.647])rounded(carbon,s*1.002,.643,z,.049,.231,.046,.021).rotation.x=.32
   if(s<0){
    const x=panel(1.335,8,s)[0]-.021
    for(const [radius,offset,m] of [[.098,0,carbon],[.084,.009,chrome],[.061,.018,rim]]){
     mesh(shell,new T.CylinderGeometry(radius,radius,.018,36),m,x-offset,.875,1.335).rotation.z=PI/2
    }
    rounded(chrome,x-.031,.875,1.335,.016,.025,.123)
   }
  }
 }
 if(rally){
  for(let i=0;i<7;i++){
   const v=.845+i*.019
   tube(shell,carbon,Array.from({length:12},(_,k)=>{
    const [x,y,z]=pane(.132+k*.067,v)
    return [x,y+.003,z+.004]
   }),.0025)
  }
  tube(shell,carbon,[[0,1.056,1.977],[.117,1.109,1.957],[.515,1.139,1.93]],.013)
  rounded(carbon,0,1.441,1.552,.566,.073,.249)
  rounded(tail,0,1.45,1.683,.461,.019,.014)
 }else{
  rounded(carbon,0,.326,back+.128,.691,.084,.061)
  for(let j=-2;j<=2;j++)rounded(tail,j*.09,.328,back+.167,.079,.022,.011)
 }
 weld(shell)
 return {root,shell,wheels,paint,tail,hood:top+.131}
}

// Roof height, roof end, rear glass foot, half wheelbase, half length,
// paint and wheel design. All dimensions are in metres.
const trafficModels=[
 [1.51,1.57,1.986,1.397,2.29,0x50718b,0],
 [1.426,.884,1.747,1.383,2.33,0xe4dfd5,1],
 [1.604,1.298,1.915,1.352,2.246,0x345250,2],
 [1.362,.646,1.831,1.401,2.319,0x8d3027,0],
 [1.471,1.064,1.777,1.254,2.028,0xabafb6,1]
]
const rearLens=customize(basic(0xff2310),'trafficLED','','outgoingLight*=1.14+night*2.08+wet*.74;')
export function commuter(i){
 const [roof,roofEnd,back,axle,end,colour,style]=trafficModels[i]
 const root=new T.Group(),shell=new T.Group(),wheels=[]
 const paint=lacquer(colour),wagon=i===0||i===2,belt=roof*.23+.592
 root.add(shell)
 function panel(m,x,y,z,w,h,d,r=.008){
  return mesh(shell,new RoundedBoxGeometry(w,h,d,1,r),m,x,y,z)
 }
 const nose=-1.25,header=-.467
 const deck=z=>belt-.018-.163*smooth((-z-1.21)/(end-1.21))+.029*smooth((z-.47)/1.1)
 const width=z=>.912+.022*cos((abs(z)-axle)*3.14)-.089*smooth((abs(z)-end+.437)/.437)
 const arch=.388
 // Sample the curved cutouts explicitly. Neither the sill nor the floor
 // crosses the tire, including the nearly vertical edges of each arch.
 const stops=[-end]
 for(const z of [-axle,axle]){
  const start=stops.at(-1)
  for(let j=1;j<12;j++)stops.push(lerp(start,z-arch,j/12))
  stops.push(z-arch-.001)
  for(let j=0;j<=32;j++)stops.push(z-arch*cos(PI*j/32))
  stops.push(z+arch+.001)
 }
 for(let j=1;j<=10;j++)stops.push(lerp(axle+arch+.001,end,j/10))
 for(const side of [-1,1]){
  const rows=stops.map(z=>{
   const w=width(z),h=deck(z),dist=abs(abs(z)-axle)
   const lower=dist<=arch+.00001?tireRadius+sqrt(max(0,arch*arch-dist*dist)):.195
   return [[0,h+.037],[.502,h+.028],[w-.18,h+.018],[w-.126,h+.026],[w-.055,h+.01],
    [w-.019,h-.013],[w,h-.054],[w-.004,lerp(h-.057,lower,.24)],
    [w-.012,lerp(h-.057,lower,.52)],[w-.016,lerp(h-.057,lower,.82)],
    [w-.004,lower+.016],[w,lower],[w-.043,lower-.002]]
  })
  mesh(shell,surface(12,rows.length-1,(u,v,j,k)=>{
   const [x,y]=rows[k][j];return [side*x,y,stops[k]]
  },side>0),paint)
  for(const z of [-axle,axle]){
   wheels.push(trafficWheel(root,side,z,style))
   mesh(shell,surface(4,28,(u,v,j)=>{
    const [x,r]=[[.632,.399],[.849,.39],[.893,.387],[.906,.383],[.915,.381]][j]
    return [side*x,tireRadius+r*sin(PI*v),z+r*cos(PI*v)]
   }),dark)
   mesh(shell,surface(4,32,(u,v,j)=>{
    const r=arch+[0,.006,.015,.027,.036][j],a=PI*v
    const station=z+r*cos(a)
    return [side*(width(station)+.003+.011*sin(u*PI)),tireRadius+r*sin(a),station]
   },side<0),i===2?dark:paint)
   panel(dark,side*.668,.439,z,.04,.527,.749)
  }
  panel(dark,side*.884,.182,0,.065,.075,(axle-arch)*2,.019)
  panel(rim,side*.918,.207,0,.011,.016,(axle-arch)*1.97)
  // Glass, door frames and belt trim share a curved side profile.
  const glassPoint=(u,v,lift=0)=>{
   const front=lerp(nose,header,v),z=lerp(front,lerp(back,roofEnd,v),u)
   const x=lerp(.844,.679,v)+sin(v*PI)*.038+lift
   return [side*x,lerp(deck(z)+.007,roof-.047,v)+.024*sin(u*PI),z]
  }
  mesh(shell,surface(22,9,(u,v)=>glassPoint(u,v)),tint)
  // Taper each pillar into the roof and belt rather than ending a
  // cylindrical trim piece in mid-air at the corner of the glass.
  for(const [a,b,mat] of [[0,.031,paint],[.477,.514,dark],[wagon?.929:.906,1,paint]]){
   mesh(shell,surface(7,12,(u,v)=>{
    const t=lerp(a,b,u),lip=.014+.013*sin(PI*u)
    const p=glassPoint(t,v,lip)
    p[1]+=.036*v**6-.018*(1-v)**6
    if(a===0)p[2]-=.024*(1-u)
    if(b===1)p[2]+=.024*u
    return p
   },side>0),mat)
   for(const edge of [a,b])tube(shell,mat,Array.from({length:8},(_,j)=>glassPoint(edge,j/7,.007)),.017,9)
  }
  if(wagon)tube(shell,dark,[glassPoint(.792,0),glassPoint(.8,.5),glassPoint(.806,1)],.024,6)
  for(const v of [0,1])tube(shell,v?paint:rim,Array.from({length:13},(_,j)=>glassPoint(j/12,v,.006)),v?.029:.014,16)
  const doorPoint=(z,y)=>[side*(width(z)-.009+.013*smooth((y-.65)/.17)),y,z]
  const pillar=glassPoint(.48,0)[2]
  for(const z of [-axle+.49,pillar,axle-.456]){
   tube(shell,dark,[doorPoint(z,.243),doorPoint(z-.018,.523),doorPoint(z,deck(z)-.04)],.0045,10)
  }
  for(const z of [pillar-.136,axle-.571]){
   panel(dark,side*(width(z)-.001),belt-.108,z,.023,.039,.163)
   panel(chrome,side*(width(z)+.012),belt-.099,z,.012,.015,.138)
  }
  panel(dark,side*.923,belt+.029,-.814,.196,.047,.077)
  panel(paint,side*1.026,belt+.066,-.827,.211,.112,.166,.047)
  panel(tint,side*1.026,belt+.065,-.742,.173,.079,.009)
  if(wagon){
   panel(rim,side*.574,roof+.055,(roofEnd+header)*.5,.048,.039,roofEnd-header-.259,.017)
   for(const z of [header+.21,roofEnd-.21])panel(dark,side*.574,roof+.01,z,.068,.078,.16,.024)
  }
  // Wrap the lamp cluster into the rear quarter.
  panel(smoked,side*(width(end-.149)-.015),deck(end)-.13,end-.155,.048,.128,.255,.019).rotation.y=-side*.236
  panel(rearLens,side*width(end-.142),deck(end)-.106,end-.144,.032,.021,.226).rotation.y=-side*.236

 }
 for(const rear of [false,true]){
  const a=rear?back:nose,b=rear?roofEnd:header
  mesh(shell,surface(24,11,(u,v)=>{
   const t=2*u-1,z=lerp(a,b,v)
   return [t*(lerp(.844,.679,v)+sin(v*PI)*.038),lerp(deck(a)+.007,roof-.047,v)+(.041+.019*sin(PI*v))*(1-t*t),z]
  },!rear),tint)
 }
 mesh(shell,surface(18,16,(u,v)=>{
  const x=u*2-1
  return [.698*x,roof+.029*sin(PI*v)-.054*x**6,lerp(header-.027,roofEnd+.029,v)]
 }),paint)
 panel(dark,0,.248,0,1.276,.126,end*2-.14)
 for(const sign of [-1,1]){
  const rear=sign===1,z=sign*end,w=width(z),h=deck(z)
  panel(paint,0,(h+.21)*.5,z-sign*.078,2*w+.013,h-.158,.223,.071)
  panel(dark,0,.206,z-sign*.064,1.66,.108,.24,.037)
  panel(rear?dark:grille,0,rear?.496:.414,z+sign*.038,rear?.57:1.014,rear?.171:.234,.029,.012)
  panel(plate(20+i),0,rear?.496:.43,z+sign*.062,.43,.102,.016)
  for(const side of [-1,1]){
   const x=.605*side,y=h-(rear?.133:.099)
   panel(rear?smoked:dark,x,y,z+sign*.031,.429,.15,.052,.026)
   for(const j of [-1,1])panel(rear?rearLens:white,x,y+j*.031,z+sign*.061,.383,j===1?.022:.013,.013)
   panel(rear?rearLens:white,x+side*.179,y,z+sign*.061,.023,.081,.013)
   panel(rear?smoked:grille,side*.666,.385,z+sign*.038,.214,.093,.023)
   if(rear)panel(rim,side*.632,.23,z+.068,.168,.063,.072,.022)
  }
  panel(chrome,0,h-.104,z+sign*.043,.089,.038,.023)
 }
 if(wagon||i===4)panel(paint,0,roof-.002,roofEnd+.086,1.405,.042,.216)
 else panel(paint,0,deck(end)+.042,end-.07,1.534,.048,.15)
 weld(shell);root.traverse(tagVehicle)
 return {root,wheels,axle,paint}
}

import {T,PI,abs,min,max,clamp,pow,sin,cos,sqrt,V,C,ball,box,tube,mesh,canvasMap,lambert,basic,customize,glow,halo,surface} from './core.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Batch fixed coachwork. Keep rolling assemblies and light sprites separate.
function weld(group){
 const buckets=new Map()
 for(const o of group.children.slice()){
  if(!o.isMesh)continue
  o.updateMatrix()
  const g=(o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()).applyMatrix4(o.matrix)
  if(!buckets.has(o.material))buckets.set(o.material,[])
  buckets.get(o.material).push(g);group.remove(o)
 }
 for(const [m,parts] of buckets){
  const o=mesh(group,mergeGeometries(parts),m)
  o.castShadow=!m.isMeshBasicMaterial;o.receiveShadow=true
 }
}
function lacquer(color,glass=false){
 return customize(new T.MeshPhongMaterial({color,side:T.DoubleSide,shininess:118,specular:0x333333}),glass?'tint':'coat','',`
   vec3 eye=normalize(wp-cameraPosition);
   vec3 N=normalize((vec4(normal,0.)*viewMatrix).xyz);
   float f=pow(1.-sat(dot(-eye,N)),3.8);
   vec3 r=reflect(eye,N);
   vec2 panelUV=localP.xy+localP.z*vec2(.351,.915);
   float speck=fb(panelUV*42.);
   // Local parallax for nearby crowns and a second, wider paint lobe.
   vec3 delta=wp-carPos-vec3(0.,1.12,0.);
   vec3 ray=normalize(r+delta*(.059/(1.+.017*dot(delta,delta))));
   vec3 env=textureLod(probe,ray,${glass?'0.48':'1.12'}+wet*.23).rgb;
   vec3 broad=textureLod(probe,ray,3.1).rgb;
   vec3 pavement=vec3(.084,.094,.107)*(1.-night*.89)*(1.-wet*.62);
   env=mix(env,pavement,smoothstep(.09,.46,-r.y)*.88);
   if(wet>.001){
    vec2 drop=fract(panelUV*73.)-.5;
    float bead=smoothstep(.63,.8,n(floor(panelUV*73.)))*(1.-smoothstep(.05,.24,length(drop)));
    env=mix(env,textureCube(probe,normalize(r+vec3(drop*3.,.2))).rgb,wet*bead);
   }
   vec3 tint=${glass?'vec3(.77,.88,.98)':'vec3(1.)'};
   outgoingLight=outgoingLight*(1.-f*.66)+env*tint*(${glass?'.213':'.074'}+f*.79);
   outgoingLight+=broad*diffuseColor.rgb*(.068+speck*.052)*(1.-f);
   float inSun=sat(length(reflectedLight.directDiffuse)/max(.002,length(diffuseColor.rgb))*2.);
   outgoingLight+=pow(sat(dot(r,sunDir)),600.)*vec3(5.,4.2,3.4)*inSun*(1.-cloud)*(1.-night);
   float frost=fb(panelUV*7.)*.68+speck*.32;
   float buildup=snow*smoothstep(.541,.716,frost+.11*max(N.y,0.)+.24*sat(.91-localP.y));
   outgoingLight=mix(outgoingLight,vec3(.69,.787,.89)*(.55+.44*speck+.41*max(0.,N.y))*(1.-.89*night),buildup*${glass?'.145':'.78'});
 `,'uniform samplerCube probe;\n')
}
const carbon=lambert(0x17191f,{side:T.DoubleSide}),dark=lambert(0x090a0d,{side:T.DoubleSide}),rubber=lambert(0x202125)
const chrome=customize(new T.MeshPhongMaterial({color:0x69707a,shininess:65,specular:0xffffff,side:T.DoubleSide}),'metal','',`
 vec3 N=normalize((vec4(normal,0.)*viewMatrix).xyz);
 vec3 r=reflect(normalize(wp-cameraPosition),N);
 outgoingLight+=textureLod(probe,r,2.18).rgb*(.24+.43*smoothstep(-.41,.31,r.y));
`,'uniform samplerCube probe;\n')
const rim=new T.MeshPhongMaterial({color:0x494c52,shininess:38,specular:0xaaaaaa})
const tint=lacquer(0x0a131c,true)
const white=basic(C(0xfff8ef).multiplyScalar(5))
const redGlow=halo(0xff1505),beam=halo(0xfff7e9)
const grille=customize(lambert(0x292934,{side:T.DoubleSide}),'grille',`
 vec2 q=localP.xy*92.;
 q.x+=mod(floor(q.y),2.)*.5;
 diffuseColor.rgb*=smoothstep(.32,.46,length(fract(q)-.5));
 diffuseColor.rgb+=snow*vec3(.54,.65,.75)*smoothstep(.47,.68,fb(localP.xy*19.)+(1.-localP.y)*.11);`)
function plate(num){
 return basic(0xffffff,{map:canvasMap(512,120,(c,w,h)=>{
  c.fillStyle='#e3e1d2';c.fillRect(0,0,w,h);c.fillStyle='#183370';c.fillRect(0,0,44,h);c.fillRect(470,0,42,h)
  c.font='bold 94px Arial';c.fillStyle='#11161a';c.textAlign='center';c.fillText('PR  '+(817+num*13)+'  GT',256,96,397)
  c.fillStyle='white';c.font='bold 32px Arial';c.fillText('I',21,100)
 })})
}
const bronze=new T.MeshPhongMaterial({color:0xc69250,specular:0xe2c6a2,shininess:56})
const ice=lambert(0xe0e4de),gold=lambert(0xffac1d),scarlet=lambert(0xc41a0c)
function label(text,bg,fg,size=74){
 return basic(0xffffff,{side:T.DoubleSide,transparent:true,map:canvasMap(640,128,(c,w,h)=>{
  c.fillStyle=bg;c.fillRect(0,0,w,h)
  c.fillStyle=fg;c.font='italic 900 '+size+'px Arial';c.textAlign='center'
  c.fillText(text,w/2,64+size*.344,w-12)
 })})
}
function wheel(group,side,z,simple,model=0){
 const axis=new T.Group();axis.position.set(.884*side,.354,z);group.add(axis)
 const spin=new T.Group();axis.add(spin)
 function drum(r,d,x,m,segments=48){
  const o=mesh(spin,new T.CylinderGeometry(r,r,d,segments),m,side*x,0,0);o.rotation.z=PI/2
 }
 drum(.354,.277,0,rubber);drum(.325,.30,0,rubber);drum(.283,.306,0,carbon);drum(.254,.311,0,dark)
 drum(.204,.32,0,rim);drum(.066,.37,0,chrome);drum(.048,.381,0,carbon)
 for(const [r,w,x,m] of [[.323,.031,.128,rubber],[.274,.01,.156,rim],[.256,.005,.16,chrome],[.227,.004,.16,rim]]){
  const o=mesh(spin,new T.TorusGeometry(r,w,8,48),m,side*x);o.rotation.y=PI/2
 }
 const arms=[5,5,14][model]
 for(let i=0;i<arms;i++){
  let a=i*PI*2/arms
  if(model===2){
   box(spin,ice,.178*side,.15*cos(a),.15*sin(a),.034,.236,.035).rotation.x=a
   continue
  }
  if(model===1){
   box(spin,bronze,.176*side,.146*cos(a),.146*sin(a),.048,.236,.071).rotation.x=a+.073
   box(spin,carbon,.202*side,.163*cos(a),.163*sin(a),.003,.096,.015).rotation.x=a+.073
   continue
  }
  box(spin,chrome,.178*side,.15*cos(a),.15*sin(a),.032,.235,.027).rotation.x=a-.263
  box(spin,rim,.173*side,.15*cos(a),.15*sin(a),.025,.222,.026).rotation.x=a+.22
  if(!simple){
   box(spin,chrome,.188*side,.15*cos(a),.15*sin(a),.004,.222,.005).rotation.x=a+.22
   ball(spin,chrome,.193*side,.042*cos(a*2),.042*sin(a*2),.008,.008,.008)
  }
 }
 if(model===2)drum(.082,.381,0,ice)
 if(model===1||model===2)mesh(spin,new T.TorusGeometry(.253,.015,8,48),model===1?bronze:ice,.164*side).rotation.y=PI/2
 if(!simple){
  for(let i=0;i<5;i++){
   const a=i*2*PI/5
   ball(spin,chrome,.202*side,.052*cos(a),.052*sin(a),.012,.012,.012)
  }
  box(axis,lambert(0xdb3817),.163*side,0,.177,.018,.18,.064)
  for(let i=0;i<4;i++)drum(.355,.009,i*.06-.09,dark)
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
 car.shell.add(reverse)
 for(const side of [-1,1]){
  const x=[.665,.352,.511][variant],z=[2.223,2.417,2.164][variant]
  box(reverse,white,side*x,[.437,.658,.699][variant],z,.105,.037,.025)
 }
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
 const count=hero?144:64
 for(let i=0;i<=count;i++){
  const {x:w,y:h,z}=profile.getPoint(i/count),{x:a,y:b}=haunch.getPoint(i/count)
  const d=abs(abs(z)-1.34)
  const arch=d<.402?.354+sqrt(.402**2-d*d):.144
  rows.push({z,w,h,a,b,arch})
 }
 for(const side of [-1,1]){
  const pts=rows.map(({z,w,h,a,b,arch})=>{
   const lip=max(a-.094,arch+.035)
   return [[0,h],[.30,h-.004],[.53,h+.012],[.688,h*.56+a*.44],[.78,a-.009],[.837,a],[.89,a-.006],[.954,a-.034],[.99,a-.071],[1,lip],[1.003,lip*.65+arch*.35],[b,arch+.018],[b-.004,arch],[b-.056,arch-.006]].map(([r,y])=>[side*w*r,y,z-max(0,z-1.63)*.253*r**4])
  })
  mesh(shell,surface(13,count,(u,v,i,j)=>pts[j][i],side>0),paint)
  for(const z of [-1.34,1.34]){
   const x=(z>0?1.039:1.018)*side
   tube(shell,carbon,Array.from({length:21},(_,i)=>[x,.354+.39*sin(i*PI/20),z+.399*cos(i*PI/20)]),.012,32)
   wheels.push(wheel(root,side,z,!hero))
  }
  box(shell,carbon,.962*side,.138,0,.153,.065,1.96)
  tube(shell,paint,[[side*1.01,.17,-.97],[side*1.018,.188,.28],[side*1.029,.33,.84]],.026)
  mesh(shell,surface(5,10,(u,v)=>[side*(1.001+.067*v+.01*sin(u*PI)),.235+u*(.18+.31*v)+.084*v,.34+.52*v+.11*u]),dark)
  tube(shell,carbon,[[.884*side,.8,-.79],[1.04*side,.847,-.72],[1.123*side,.871,-.72]],.021)
  ball(shell,carbon,1.12*side,.885,-.72,.137,.055,.084)
  ball(shell,paint,1.12*side,.91,-.73,.138,.041,.084)
  ball(shell,tint,1.12*side,.89,-.669,.11,.038,.024)
  if(hero){
   tube(shell,carbon,[[side*.973,.748,-.803],[side*.974,.56,-.81],[side*.954,.265,-.72],[side*.944,.242,.25],[side*.996,.67,.6]],.004)
   box(shell,carbon,.986*side,.694,.35,.016,.024,.145)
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
 mesh(shell,surface(44,40,glass,true),tint)
 mesh(shell,surface(18,12,(u,v)=>{let [x,y,z]=glass(.089+.822*u,(.298)+v*.292);return [x,y+.009,z]},true),carbon)
 for(const s of [-1,1]){
  const edge=Array.from({length:21},(_,i)=>glass(.5+s*.421,i/20))
  tube(shell,paint,edge,.027,32)
  tube(shell,paint,[edge[11],glass(.5+s*.46,.618),glass(.5+s*.496,.689),[.772*s,.806,1.23]],.042)
  tube(shell,carbon,[glass(.5+s*.427,.525),glass(.5+s*.47,.51),glass(.5+s*.498,.475)],.017)
  tube(shell,paint,[[s*.709,.736,-1],[s*.757,.753,.25],[s*.812,.859,.874],[s*.746,.927,1.366],[s*.595,.883,1.94]],.044)
 }
 // Rear valance, wraparound light blades, radiator slats and venturi tunnels
 const back=(x,y)=>2.237-.152*x**4-.102*max(0,.74-y)
 const rail=(m,x0,x1,y,h,d,lift=0)=>{
  mesh(shell,surface(28,1,(u,v)=>{
   const x=x0+(x1-x0)*u,Y=y+v*h+lift*x*x
   return [x,Y,back(x,Y)+d]
  }),m)
 }
 rail(grille,-.96,.96,.186,.697,0)
 rail(paint,-.96,.96,.809,.088,.007,-.026)
 rail(carbon,-.944,.944,.778,.057,.013,-.021)
 rail(tail,-.901,.901,.796,.013,.019,-.014)
 const badge=label('V E N T O','transparent','#dbe1e5',91)
 mesh(shell,new T.PlaneGeometry(.366,.066),badge,0,.714,2.273)
 for(const side of [-1,1]){
  // Optical guides wrap up into the shoulders. A second offset ribbon
  // follows the outer arm inside each smoked lens.
  for(const [rise,radius,mat,depth] of [[0,.043,carbon,.036],[0,.013,tail,.072],[-.041,.009,tail,.067]]){
   const path=[[.312,.787],[.469,.759],[.682,.654],[.883,.694],[.963,.772]].map(([x,y])=>[x*side,y+rise,back(x,y)+depth])
   tube(shell,mat,path,radius,25)
  }
  for(let j=0;j<6;j++){
   let x=.718+j*.031
   box(shell,tail,side*x,.646+j*.004,back(x,.65)+.048,.009,.023,.008).rotation.z=-side*.34
  }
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
 for(let i=0;i<7;i++){
  let x=.37+max(i-3,0)*.121
  for(const s of [-1,1]){
   rail(paint,Math.min(s*.945,s*x),Math.max(s*.945,s*x),.75-i*.042,.017,.017,-.021)

  }
 }
 rail(paint,-.359,.359,.751,.016,.022)
 box(shell,carbon,0,.359,2.208,1.45,.275,.067)
 box(shell,dark,0,.325,2.251,.536,.143,.04)
 box(shell,plate(id),0,.326,2.275,.492,.115,.006)
 for(const s of [-1,1]){
  // High-mounted hexagonal exhausts with heat-discolored inner tips.
  for(const [rad,z,m] of [[.137,2.259,carbon],[.114,2.292,chrome],[.096,2.302,bronze],[.086,2.309,dark]]){
   const tip=mesh(shell,new T.CylinderGeometry(rad,rad,.078,6),m,s*.142,.548,z)
   tip.scale.x=1.22;tip.rotation.x=PI/2
  }
  for(let i=0;i<4;i++){
   const x=.464+i*.103
   box(shell,carbon,s*x,.414,back(x,.414)+.041,.028,.201,.104).rotation.z=-s*.51
  }
  tube(shell,paint,[[s*.97,.439,2.1],[s*.848,.319,2.185],[s*.566,.241,2.289],[s*.338,.21,2.306]],.019)
  tube(shell,carbon,[[s*.98,.28,2.036],[s*.898,.182,2.127],[s*.54,.151,2.256],[s*.077,.184,2.256]],.045)
  box(shell,tail,s*.821,.322,2.18,.136,.016,.018)
  for(const x of [.17,.332,.674,.771])box(shell,carbon,s*x,.168,2.144,.018,.138,.357).rotation.x=-.14
 }
 // Slot vents over the engine and rolled trailing edge
 for(let i=0;i<6;i++){
  const v=.65+i*.051,{x:w,y:h,z}=dome.getPoint(v)
  box(shell,carbon,0,h+.004,z,.48-i*.023,.023,.088).rotation.x=.34
 }
 mesh(shell,surface(48,5,(u,v)=>{
  const x=(u-.5)*2.016
  return [x,.937+.029*v-.034*x*x,back(x,.91)-.147+.194*v]
 },true),carbon)
 tube(shell,paint,Array.from({length:13},(_,i)=>{const x=i/6-1;return [.93*x,.912-.026*x*x,back(x,.91)-.018]}),.021)
 // Front intakes, splitter and swept lamps
 box(shell,paint,0,.326,-2.208,1.78,.285,.194)
 box(shell,grille,0,.291,-2.313,1.094,.194,.022)
 box(shell,carbon,0,.143,-2.236,1.89,.051,.257)
 for(const s of [-1,1]){
  tube(shell,chrome,[[s*.338,.621,-1.61],[s*.406,.574,-1.994],[s*.445,.516,-2.195]],.006)
  for(let j=0;j<3;j++)box(shell,carbon,s*(.65+.082*j),.284,-2.328,.018,.193,.05).rotation.z=s*.28
  box(shell,dark,s*.738,.276,-2.311,.281,.181,.021)
  const path=[[s*.542,.492,-2.291],[s*.748,.52,-2.262],[s*.924,.585,-2.166],[s*.949,.67,-1.985]]
  tube(shell,carbon,path,.056);tube(shell,white,path.map(([x,y,z])=>[x,y+.035,z-.041]),.014)
  glow(root,s*.776,.586,-2.363,1.3,.57,beam)
  glow(root,s*.762,.754,2.231,.97,.421,redGlow)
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
 const top=rally?1.486:1.293,belt=rally?1.014:.954,back=rally?2.014:2.32
 const number=basic(0xffffff,{side:T.DoubleSide,transparent:true,map:canvasMap(384,384,(ctx,w,h)=>{
  ctx.fillStyle='#faf4df';ctx.beginPath();ctx.arc(192,192,189,0,PI*2);ctx.fill()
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
 function panel(z,t,side){
  const a=abs(abs(z)-1.34),bump=Math.exp(-a*a*4.24)
  const end=max(0,abs(z)-1.84),w=.947+(rally?.097:.133)*bump-.39*end*end
  const h=belt+.017*sin(z*1.72)-max(0,-z-.9)**2*(rally?.052:.092)-.16*end**2
  const arch=a<.416?.355+sqrt(.416**2-a*a):.182
  const rim=h+.046*bump
  const section=[[0,h+.027],[.52,h+.019],[.68,h],[.78,rim],[.86,rim+.012],[.948,rim-.009],[.991,rim-.053],[1,rim-.12],[1,max(arch+.025,rim-.202)],[.993,arch+.021],[.981,arch],[.916,arch-.017]]
  const [x,y]=section[t];return [w*side*x,y,z]
 }
 for(const side of [-1,1]){
  mesh(shell,surface(11,id?90:170,(u,v,i)=>panel(lerpZ(v),i,side),side>0),paint)
  for(const z of [-1.34,1.34]){
   const trim=[]
   for(let i=0;i<=28;i++)trim.push(panel(z+.412*cos(i*PI/28),10,side))
   tube(shell,rally?carbon:paint,trim,rally?.033:.019,36)
   wheels.push(wheel(root,side,z,!!id,rally?2:1))
   if(rally)rounded(scarlet,.905*side,.207,z+.43,.311,.313,.032)
   const fender=[]
   for(let i=0;i<=18;i++){
    const a=i*PI/18,zz=z+.471*cos(a)
    const x=panel(zz,7,side)[0]+side*.022,y=.346+.474*sin(a)
    fender.push([x,y,zz])
    if(i%3===0)ball(shell,chrome,x+side*.024,y,zz,.009,.012,.012)
   }
   tube(shell,rally?carbon:paint,fender,rally?.038:.027,28)
   if(!rally)tube(shell,chrome,trim,.008,36)
  }
  rounded(carbon,.967*side,.166,0,.112,.103,1.91)
  rounded(paint,.964*side,.241,0,.09,.128,1.906)
  tube(shell,carbon,[[.976*side,belt-.027,-.783],[.975*side,.48,-.784],[.965*side,.27,-.684],[.96*side,.27,.414],[.971*side,belt-.01,.584]],.004)
  rounded(chrome,.977*side,belt-.124,.384,.028,.037,.164)
  const decal=mesh(shell,new T.PlaneGeometry(.427,.427),number,.964*side,.619,-.222)
  decal.rotation.y=side*PI/2
  if(rally){
   for(const [k,m] of [carbon,ice,scarlet].entries()){
    mesh(shell,surface(1,14,(u,v)=>{
     const z=.061+.968*v-k*.128+u*.118
     const x=abs(panel(z,7,side)[0])+.006
     return [side*(x+.005),.272+.698*v,z]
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
 const z0=rally?-.48:-.28,z1=rally?1.39:.58,z2=rally?1.962:1.98
 const loft=new T.CatmullRomCurve3([V(.883,belt-.026,-1.14),V(.723,top-.072,z0-.108),V(.693,top-.016,z0),V(rally?.74:.644,top,z1-.118),V(rally?.761:.688,top-.045,z1),V(.873,belt-.01,z2)])
 function pane(u,v){
  const {x:w,y:h,z}=loft.getPoint(v),x=2*u-1
  return [x*(w+(.915-w)*x**10),h-.071*x*x-(h-belt+.02)*x**14,z+(v-.45)*.167*x*x]
 }
 mesh(shell,surface(52,36,pane,true),tint)
 mesh(shell,surface(24,16,(u,v)=>{
  let [x,y,z]=pane(.061+u*.878,.362+v*.419);return [x,y+.014,z]
 },true),paint)
 for(const s of [-1,1]){
  const at=(u,v)=>pane(.5+s*u,v)
  const edge=Array.from({length:28},(_,i)=>at(.435,i/27))
  tube(shell,paint,edge,rally?.035:.042,38)
  tube(shell,paint,[edge[20],at(.464,.821),at(.48,.88),at(.494,.957)],rally?.077:.064)
  tube(shell,carbon,[at(.436,.563),at(.476,.543),at(.493,.51)],rally?.029:.023)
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
 // Separate bumpers, recesses and optical elements.
 rounded(paint,0,.581,back-.093,1.85,belt-.217,.267,.085)
 rounded(carbon,0,.27,back-.054,1.854,.219,.234,.072)
 rounded(grille,0,.744,back+.041,1.786,rally?.239:.316,.062,.031)
 rounded(paint,0,belt-.025,back-.069,1.837,.097,.25)
 rounded(dark,0,.441,back+.042,.576,.177,.057)
 box(shell,plate(id),0,.445,back+.075,.508,.119,.006)
 rounded(paint,0,.489,-2.123,1.884,rally?.746:.59,.283,.092)
 rounded(grille,0,.411,-2.256,1.72,.305,.044)
 rounded(carbon,0,.154,-2.15,1.946,.075,.346)
 for(const s of [-1,1]){
  if(rally){
   rounded(dark,s*.657,.784,back+.087,.471,.221,.06)
   for(let j=0;j<3;j++)rounded(tail,s*.663,.736+j*.053,back+.125,.4,.033,.013)
   rounded(white,s*.516,.702,back+.119,.116,.021,.017)
   rounded(carbon,s*.717,1.282,back-.213,.071,.615,.146).rotation.x=.223
   rounded(carbon,s*.716,1.029,back-.256,.177,.081,.308)
   rounded(carbon,s*.912,.506,back-.011,.048,.206,.106)
   rounded(scarlet,s*.362,.252,back+.101,.054,.158,.065).rotation.x=-.331
   for(let j=0;j<5;j++)rounded(carbon,s*(.192+.079*j),.226,back+.022,.017,.162,.211)
   rounded(carbon,s*1.014,1.573,back-.115,.045,.214,.435)
   rounded(white,s*.645,.705,-2.269,.464,.112,.034)
   for(const x of [.16,.422]){
    disc(carbon,x*s,.617,-2.318,.129,.117)
    disc(white,x*s,.617,-2.381,.099)
   }
   if(s<0){
    disc(chrome,-.673,.264,back+.101,.105,.16)
    disc(dark,-.673,.264,back+.17,.085)
   }
  }else{
   for(const x of [.465,.728]){
    disc(dark,x*s,.747,back+.092,.129)
    disc(tail,x*s,.747,back+.113,.107)
    disc(carbon,x*s,.747,back+.123,.073)
    disc(tail,x*s,.747,back+.137,.037)
    disc(chrome,x*s,.251,back+.086,.077,.16)
    disc(dark,x*s,.251,back+.157,.061)
    disc(carbon,x*s,.632,-2.259,.119)
    disc(white,x*s,.632,-2.28,.098)
    disc(tint,x*s,.632,-2.299,.077)
   }
   rounded(accent,s*.114,belt-.026,back+.06,.178,.09,.009)
   rounded(carbon,.819*s,.452,back+.064,.09,.154,.013)
   for(let i=0;i<4;i++)box(shell,carbon,s*(.075+.102*i),.193,back-.02,.018,.144,.32)
  }
  glow(root,s*.67,.76,back+.176,.93,.54,redGlow);glow(root,s*.65,.651,-2.412,1.49,.621,beam)
 }
 if(rally){
  rounded(carbon,0,1.567,back-.125,2.04,.068,.345).rotation.x=-.105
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

 weld(shell)
 return {root,shell,wheels,paint,tail,hood:top+.131}
}

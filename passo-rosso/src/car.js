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
const tire=customize(lambert(0x26272a,{side:T.DoubleSide}),'tread',`
 float lateral=abs(st.y-.5);
 float groove=abs(fract(st.y*9.)-.5);
 float slot=smoothstep(.38,.49,groove);
 float cuts=smoothstep(.74,.84,fract(st.x*62.+lateral*6.));
 diffuseColor.rgb*=.62+.55*n(st*vec2(628.,60.));
 diffuseColor.rgb*=1.-.74*max(slot,cuts)*(1.-smoothstep(.26,.46,lateral));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.47,.52),snow*.52*cuts);
`)
const rotor=customize(new T.MeshPhongMaterial({color:0x969da1,specular:0x828586,shininess:25}),'vented',`
 float r=length(localP.yz),a=atan(localP.z,localP.y);
 float row=floor(r*54.);
 vec2 drill=vec2(fract(a*4.77465+row*.29)-.5,fract(r*54.)-.5);
 float hole=1.-smoothstep(.16,.235,length(drill*vec2(1.56,1.)));
 diffuseColor.rgb*=(.94+.12*sin(1724.*r))*(1.-.92*hole);
`)
const calipers=[gold,scarlet,scarlet]
const rubberMarks=['VENTO    /    ZR 21','CORSA    /    SPORT','NEVE    /    ALPINE'].map(text=>{
 const map=canvasMap(512,512,(c,w,h)=>{
  c.translate(w/2,h/2);c.fillStyle='#918f87';c.textAlign='center';c.font='bold italic 15px Arial'
  for(let j=0;j<2;j++){
   c.save();c.rotate(j*PI-text.length*.027)
   for(const l of text){c.fillText(l,0,-211);c.rotate(.054)}
   c.restore()
  }
  c.strokeStyle='#57585b';c.lineWidth=2
  for(const r of [201,230]){c.beginPath();c.arc(0,0,r,0,PI*2);c.stroke()}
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
 drum(.063,.072,.147,chrome);drum(.038,.043,.179,carbon)
 for(const [r,w,x,m] of [[.267,.009,.15,carbon],[.254,.009,.156,model===1?bronze:model===2?ice:chrome],[.227,.004,.139,rim]]){
  mesh(spin,new T.TorusGeometry(r,w,6,48),m,side*x).rotation.y=PI/2
 }
 const arms=[5,5,14][model]
 function spoke(a,b,r0,r1,w0,w1,m,depth){
  const start=V(side*.176,r0*cos(a),r0*sin(a))
  const end=V(side*.159,r1*cos(b),r1*sin(b))
  const mid=start.clone().lerp(end,.54);mid.x+=side*depth
  mesh(spin,surface(8,5,(u,v)=>{
   const p=start.clone().lerp(mid,v).lerp(mid.clone().lerp(end,v),v)
   const h=cos(u*2*PI)*(w0+(w1-w0)*v)
   return [p.x+side*.013*sin(u*2*PI),p.y-h*sin(a),p.z+h*cos(a)]
  },side<0),m)
 }
 for(let i=0;i<arms;i++){
  const a=i*PI*2/arms
  if(model===2)spoke(a,a+.044,.048,.256,.011,.02,ice,.022)
  else if(model===1){
   for(const dir of [-1,1])spoke(a+dir*.164,a+dir*.116,.043,.258,.019,.016,bronze,.026)
  }else{
   spoke(a,a+.218,.048,.251,.027,.015,rim,.034)
   spoke(a,a-.152,.052,.253,.015,.011,chrome,.032)
  }
 }
 if(!simple){
  const logo=mesh(spin,new T.PlaneGeometry(.708,.708),rubberMarks[model],.16*side)
  logo.rotation.y=side*PI/2
  for(let i=0;i<5;i++){
   const a=i*2*PI/5
   const bolt=mesh(spin,new T.CylinderGeometry(.01,.01,.019,6),chrome,.19*side,.05*cos(a),.05*sin(a))
   bolt.rotation.z=PI/2
  }
  drum(.023,.009,.204,model===2?scarlet:gold,12)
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
   return [[0,h],[.30,h-.004],[.53,h+.012],[.688,h*.56+a*.44],[.78,a-.009],[.837,a],[.89,a-.006],[.954,a-.034],[.99,a-.071],[1,lip],[1.003,lip*.65+arch*.35],[b,arch+.018],[b-.004,arch],[b-.056,arch-.006]].map(([r,y])=>[side*w*r,y,z-max(0,z-1.81)*.362*r**4])
  })
  mesh(shell,surface(13,count,(u,v,i,j)=>pts[j][i],side>0),paint)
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
  box(shell,carbon,.962*side,.138,0,.153,.065,1.96)
  mesh(shell,surface(3,24,(u,v)=>{
   const z=-.91+1.82*v
   return [side*(1.004+.072*u+.033*v),.103+.022*u+.065*v**4,z]
  }),carbon)
  tube(shell,paint,[[.996*side,.201,.15],[1.043*side,.287,.49],[1.076*side,.438,.742],[1.054*side,.772,.913]],.021)
  for(let j=0;j<4;j++){
   tube(shell,carbon,[[side*1.067,.322+.064*j,.519+.034*j],[side*1.076,.356+.081*j,.74+.014*j]],.011)
  }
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
 // Recessed centre brake strip and a layered carbon diffuser.
 rail(carbon,-.37,.37,.893,.054,.022)
 rail(tail,-.324,.324,.911,.013,.027)
 mesh(shell,surface(40,6,(u,v)=>{
  const x=(u-.5)*1.96
  return [x,.085+.071*v+.027*cos(x*8),1.918+.41*v-.212*x**4]
 },true),carbon)
 for(const s of [-1,1]){
  tube(shell,chrome,[[s*.366,.21,2.331],[s*.54,.225,2.313],[s*.818,.262,2.222]],.008)
  for(let j=0;j<5;j++)box(shell,carbon,s*(.41+j*.099),.222,2.17-j*.027,.022,.22,.301).rotation.x=-.28
  for(let j=0;j<3;j++)tube(shell,carbon,[[s*.941,.249+j*.065,2.024],[s*1.042,.254+j*.065,1.955],[s*1.043,.261+j*.065,1.849]],.017)
 }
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
 mesh(shell,new RoundedBoxGeometry(1.81,.285,.196,3,.068),paint,0,.326,-2.208)
 for(const side of [-1,1]){
  tube(shell,paint,[[side*.469,.188,-2.33],[side*.594,.43,-2.31],[side*.802,.449,-2.266],[side*.942,.365,-2.204]],.032)
  tube(shell,carbon,[[side*.388,.126,-2.374],[side*.703,.134,-2.348],[side*.963,.164,-2.269],[side*1.023,.209,-2.025]],.028)
  for(let i=0;i<3;i++)tube(shell,carbon,[[side*.778,.735+i*.026,-1.66+i*.086],[side*.902,.727+i*.026,-1.636+i*.086]],.015)
  tube(shell,chrome,[[0,.473,-2.302],[side*.043,.495,-2.29]],.007)
 }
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
   mesh(shell,surface(8,32,(u,v)=>{
    const a=v*PI,zz=z+(.413+.073*u)*cos(a)
    return [panel(zz,7,side)[0]+side*(.007+.041*sin(PI*u)),.351+(.416+.071*u)*sin(a),zz]
   },side<0),rally?carbon:paint)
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

 // Shape the rear corners around the light clusters and expose a distinct
 // bumper, undertray and exhaust surround on each model.
 for(const s of [-1,1]){
  const path=(points,m,r)=>tube(shell,m,points.map(([x,y,z])=>[x*s,y,z]),r,22)
  path([[.28,.337,back+.09],[.705,.344,back+.099],[.902,.364,back+.028],[.96,.388,back-.224]],rally?carbon:chrome,rally?.021:.012)
  path([[.904,.536,back+.017],[.944,.467,back-.037],[.959,.429,back-.159]],carbon,.023)
  rounded(carbon,s*.889,.444,back+.066,.045,.144,.019,.009)
  rounded(tail,s*.889,.455,back+.08,.018,.091,.014,.005)
  for(const x of [.213,.433,.771])disc(chrome,s*x,.368,back+.101,.009,.013)
  if(rally){
   // Chevron livery continues over the hatch. The rear wiper sweeps
   // across a heated window between the wing stays.
   for(const [i,m] of [ice,scarlet,carbon].entries()){
    mesh(shell,surface(1,6,(u,v)=>{
     const x=.36+.179*v+.088*i+.068*u
     return [s*x,.38+.199*v,back+.072]
    }),m)
   }
   rounded(carbon,s*.675,.74,-2.276,.518,.163,.051)
   for(const x of [.535,.675,.815])rounded(white,s*x,.74,-2.302,.107,.088,.016,.008)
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
   for(const z of [-.418,.23])path([[.907,belt,z],[.782,top-.146,z+.142]],carbon,.019)
  }else{
   // Brushed trim around the quad lamps, deep twin exhaust bezels,
   // inset hood scoops and a polished fuel filler on the left shoulder.
   for(const x of [.465,.728]){
    for(const [r,z,m] of [[.119,.12,chrome],[.086,.134,tail],[.076,.145,carbon]]){
     mesh(shell,new T.TorusGeometry(r,.006,7,40),m,x*s,.747,back+z)
    }
    mesh(shell,new T.TorusGeometry(.072,.008,7,36),chrome,s*x,.251,back+.169)
    mesh(shell,new T.TorusGeometry(.106,.009,7,36),chrome,s*x,.632,-2.306)
   }
   path([[.264,.221,back+.157],[.324,.324,back+.141],[.588,.351,back+.12],[.854,.325,back+.09]],carbon,.024)
   path([[.287,.56,back+.081],[.671,.55,back+.084],[.924,.585,back-.023],[.963,.62,back-.205]],chrome,.009)
   for(const x of [.536,.602,.668])rounded(carbon,s*x,.467,back+.061,.021,.115,.028,.009).rotation.z=-s*.47
   rounded(paint,s*.352,.95,-1.453,.258,.103,.557,.045).rotation.x=-.11
   rounded(carbon,s*.352,.934,-1.733,.217,.053,.039,.017)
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
  rounded(carbon,0,1.459,1.637,.549,.055,.074)
  rounded(tail,0,1.463,1.679,.466,.023,.014)
 }else{
  rounded(carbon,0,.326,back+.128,.691,.084,.061)
  for(let j=-2;j<=2;j++)rounded(tail,j*.09,.328,back+.167,.079,.022,.011)
 }
 weld(shell)
 return {root,shell,wheels,paint,tail,hood:top+.131}
}

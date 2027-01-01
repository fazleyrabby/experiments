import {T,U,V,C,mesh,glsl,clamp,min,max,sin,cos,rng} from './core.js'
import {graphicsSettings} from './quality.js'
import {cabin} from './cabin.js'
import {tunnel,lake as lakeRoad} from './math.js'
import {mountains} from './sky.js'
import {world} from './land.js'
import {grade,slope} from './math.js'

function weatherFx(scene){
 const count=4500,geo=new T.BufferGeometry(),pts=[],r=rng(943)
 for(let i=0;i<count;i++)pts.push(r(),r(),r())
 geo.setAttribute('position',new T.Float32BufferAttribute(pts,3))
 U.travel={value:0};U.res={value:1}
 const particles=new T.Points(geo,new T.ShaderMaterial({
  uniforms:U,transparent:true,depthWrite:false,
  vertexShader:glsl+`
   uniform float travel,res;
   varying float a;
   void main(){
    vec3 d=vec3(48.,13.,52.);
    vec3 p=position*d;
    p.y-=tick*mix(18.,2.6,snow);
    p.x+=tick*1.49+snow*sin(5.*tick+position.y*90.)*.32;
    p.x-=cameraPosition.x;p.z-=cameraPosition.z;
    p=mod(p,d)-vec3(24.,4.,26.);
    vec4 v=viewMatrix*vec4(cameraPosition+p,1.);
    gl_Position=projectionMatrix*v;
    gl_PointSize=clamp(res*mix(.25,.051,snow)/max(.1,-v.z),1.5,43.);
    a=smoothstep(.33,3.,-v.z)*smoothstep(0.,8.,24.-length(p.xz));
   }`,
  fragmentShader:glsl+`
   varying float a;
   void main(){
    vec2 q=gl_PointCoord-.5;
    q.x+=q.y*.17;
    q.x*=mix(12.,1.,snow);
    float k=1.-smoothstep(.08,.5,length(q));
    gl_FragColor=vec4(vec3(.72,.84,1.)*(1.-night*.46),k*a*(.34*wet+snow*.85));
   }`
 }))
 particles.frustumCulled=false;scene.add(particles)
 return particles
}
export function pipeline(canvas,output){
 let interior,storage
 if(!output)try{storage=window.localStorage}catch{}
 const mobile=!output&&(innerWidth<720||matchMedia('(pointer: coarse)').matches)
 const graphics=graphicsSettings(mobile,storage)
 const renderer=new T.WebGLRenderer({canvas,powerPreference:'high-performance',alpha:false})
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(39,1,.08,3300),mirrorCam=camera.clone()
 camera.layers.enable(1)
 const sun=new T.DirectionalLight(),hemi=new T.HemisphereLight()
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
 Object.assign(sun.shadow.camera,{left:-33,right:33,top:33,bottom:-33,near:.1,far:153})
 sun.shadow.normalBias=.023;sun.shadow.bias=-.00018;sun.shadow.radius=2.15
 scene.add(sun,sun.target,hemi)
 const hills=mountains(scene),stream=world(scene),particles=weatherFx(scene)
 scene.fog=new T.FogExp2()
 const fleet=new T.Group();scene.add(fleet)
 // The lake and the wet road sit on different planes. Keep their
 // projections separate so a rainy lakeside view can show both.
 const waterTarget=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType})
 U.lakeMap={value:waterTarget.texture};U.lakeMatrix={value:new T.Matrix4()};U.lakeMix={value:0}
 const lake=mesh(scene,new T.PlaneGeometry(1900,2800),new T.ShaderMaterial({uniforms:U,vertexShader:`
 varying vec3 q; void main(){q=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`,
 fragmentShader:glsl+`
 uniform sampler2D lakeMap;uniform mat4 lakeMatrix;uniform float lakeMix;
 uniform samplerCube probe; varying vec3 q;void main(){vec3 e=normalize(cameraPosition-q);
 float rip=fb(q.xz*vec2(.38,3.)+tick*.33);
 float ridge=fb(q.xz*vec2(.08,.4)-tick*.072);
 float glint=pow(sat(dot(reflect(-e,normalize(vec3(ridge-.5,1.,rip-.5))),sunDir)),56.);
 vec3 water=mix(vec3(.012,.119,.154)*(1.-night*.95),mist,sat(.1-e.y+cloud*.23+rip*.33+.19*ridge));
 water+=vec3(1.,.94,.82)*glint*(1.-night)*(1.-cloud);
 vec3 r=reflect(-e,normalize(vec3((ridge-.5)*.12,1.,(rip-.5)*.16)));
 water=mix(water,textureLod(probe,r,2.5).rgb,.52*pow(1.-sat(e.y),2.));
 if(lakeMix>0.){
  vec4 projected=lakeMatrix*vec4(q,1.);
  vec2 uv=projected.xy/projected.w*.5+.5;
  vec2 wave=vec2((ridge-.5)*.016,(rip-.5)*.052);
  vec3 image=texture2D(lakeMap,clamp(uv+wave,.002,.998)).rgb;
  float distanceFade=smoothstep(.022,.097,e.y);
  water=mix(water,image,lakeMix*distanceFade*(.36+.52*pow(1.-sat(e.y),3.)));
 }
 gl_FragColor=vec4(water,1.);}`}))
 lake.rotation.x=-Math.PI/2
 const cube=new T.WebGLCubeRenderTarget(mobile?160:(output?.width??innerWidth)>980?384:256,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
 const env=new T.CubeCamera(.25,3200,cube);U.probe.value=cube.texture
 const mirror=new T.WebGLRenderTarget(640,360,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
 U.mirror.value=mirror.texture
 const depth=new T.DepthTexture(1,1)
 const main=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthTexture:depth,samples:mobile?0:2})
 Object.assign(U,{exposure:{value:1},aperture:{value:0},focus:{value:7},inside:{value:0},sweep:{value:0},heat:{value:0},tailUV:{value:new T.Vector4()}})
 const post=new T.Scene(),screenCam=new T.Camera()
 const previousVP=new T.Matrix4(),currentVP=new T.Matrix4()
 Object.assign(U,{eye:{value:camera.position},vp:{value:currentVP},invVP:{value:new T.Matrix4()},priorVP:{value:previousVP},shutter:{value:0},zMap:{value:depth},sunScreen:{value:new T.Vector2()},frame:{value:main.texture},px:{value:new T.Vector2()}})
 // Filter bright areas before reducing resolution. A continuous halo
 // around small LEDs avoids the repeated rings of a sparse sample kernel.
 const highlights=new T.Scene(),bloom=new T.WebGLRenderTarget(1,1,{
  type:T.HalfFloatType,depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter
 })
 U.bloom={value:bloom.texture}
 const quad=new T.PlaneGeometry(2,2)
 const vertexShader='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}'
 mesh(highlights,quad,new T.ShaderMaterial({vertexShader,uniforms:U,fragmentShader:`
  uniform sampler2D frame;
  uniform vec2 px;
  varying vec2 v;
  vec3 bright(vec2 uv){
   vec3 c=texture2D(frame,uv).rgb;
   float peak=max(c.r,max(c.g,c.b));
   return c*smoothstep(.82,1.65,peak);
  }
  void main(){
   vec2 d=px*1.05;
   vec3 sum=bright(v+d)+bright(v-d);
   d.y=-d.y;
   sum+=bright(v+d)+bright(v-d);
   gl_FragColor=vec4(sum*.25,1.);
  }`})).frustumCulled=false
 mesh(post,quad,new T.ShaderMaterial({uniforms:U,vertexShader,
 fragmentShader:glsl+`
 uniform sampler2D frame,zMap,bloom;
 uniform vec2 sunScreen;
 float depthAt(vec2 c){return .08/(1.00002424-texture2D(zMap,c).r);}
 uniform vec2 px;
 uniform float residual,shutter,exposure,aperture,focus,inside,sweep,heat; uniform vec4 tailUV;
 uniform mat4 invVP,priorVP,vp;
 uniform vec3 eye;
 // Trace only smooth wet pixels. A miss leaves the planar reflection
 // intact, including objects behind the camera and outside the viewport.
 vec3 roadReflection(vec3 base,vec3 origin,vec3 normal,float mask,float jitter){
  vec3 incident=normalize(origin-eye);
  vec3 ray=reflect(incident,normal);
  float steps=detail>1.5?16.:9.;
  float previous=.06;
  for(int i=0;i<16;i++){
   if(float(i)>=steps)break;
   float u=(float(i)+.65+jitter*.36)/steps;
   float t=.14+u*u*24.;
   vec4 clip=vp*vec4(origin+ray*t,1.);
   if(clip.w<.1)break;
   vec2 q=.5+.5*clip.xy/clip.w;
   if(any(greaterThan(abs(q-.5),vec2(.498))))break;
   float diff=clip.w-depthAt(q);
   if(diff>=0.){
    if(diff>1.6+t*.12)break;
    // Refine the depth crossing to keep thin reflected silhouettes stable.
    for(int j=0;j<3;j++){
     float mid=.5*(previous+t);
     vec4 p=vp*vec4(origin+ray*mid,1.);
     vec2 lookup=.5+.5*p.xy/p.w;
     if(p.w>depthAt(lookup)){t=mid;q=lookup;}else previous=mid;
    }
    vec4 hit=texture2D(frame,q);
    float fade=1.-smoothstep(.34,.495,max(abs(q.x-.5),abs(q.y-.5)));
    float fres=pow(1.-sat(abs(dot(incident,normal))),3.);
    float weight=mask*fade*(.15+.47*fres)*(1.-smoothstep(12.,24.,t));
    if(hit.a<=1.)return mix(base,hit.rgb,weight);
    break;
   }
   previous=t;
  }
  return base;
 }
 varying vec2 v;
 void main(){
  vec2 uv=v,rad=v-.5;
  float noise=texture2D(grain,gl_FragCoord.xy/512.).b;
  if(heat>.04){
   vec2 wind=vec2(px.y/px.x,1.)*vec2(19.,12.);
   vec2 a=(uv-tailUV.xy)*wind,b=(uv-tailUV.zw)*wind;
   float plume=exp(-min(dot(a,a),dot(b,b)));
   vec2 turbulence=uv*vec2(114.,51.)-vec2(tick*.57,tick*6.7);
   uv+=heat*plume*.004*vec2(n(turbulence)-.5,n(turbulence*.64)-.5);
  }
  float lens=0.;
  if(wet>.001){
   vec2 p=uv*vec2(px.y/px.x,1.)*12.;
   vec2 h=texture2D(grain,(floor(p)+.5)/512.).gb;
   float slide=fract(tick*(.23+.31*h.y)+h.x*13.);
   vec2 d=fract(p)-.25-h*.5;
   d.y+=(slide*slide-.33)*.26*inside;
   d.y*=.89;
   float bead=wet*smoothstep(.58,.93,h.x)*smoothstep(.0,.19,slide)*(1.-smoothstep(.76,1.,slide))*(1.-smoothstep(.042,.105,length(d)));
   if(inside>.5){
    vec2 glass=rad*vec2(2.*px.y/px.x,2.);
    float wipe=0.;
    for(int j=0;j<2;j++){
     vec2 delta=glass-vec2(j==0?-.39:.56,-.482);
     float a=atan(delta.y,-delta.x);
     float arc=smoothstep(.18,.27,length(delta))*(1.-smoothstep(.84,.914,length(delta)));
     float blade=clamp((a-.045)/max(.01,wet*.84),0.,2.);
     float crossing=acos(1.-blade);
     float phase=mod(7.55*tick,6.2831853);
     float since=min(mod(phase-crossing,6.2831853),mod(phase+crossing,6.2831853));
     float clean=1.-smoothstep(.39,4.4,since);
     wipe=max(wipe,arc*step(.045,a)*step(a,.045+wet*1.68)*clean);
    }
    float trail=(1.-smoothstep(.004,.015,abs(d.x)))*smoothstep(.0,.055,d.y)*(1.-smoothstep(.06,.22,d.y));
    bead=(bead+trail*.26*step(.72,h.x)*slide*wet)*(1.-wipe);
    lens=bead*(.08+.19*smoothstep(-.04,.045,d.y));
   }
   uv+=d*bead*.44;
  }
  vec4 pixel=texture2D(frame,uv);
  vec3 col=pixel.rgb;
  float z=depthAt(uv);
  if(detail>.5&&(wet+residual>.01||abs(mod(carPos.z,1440.)-1176.)<54.)){
   vec4 hit=invVP*vec4(uv*2.-1.,texture2D(zMap,uv).r*2.-1.,1.);
   vec3 worldPos=hit.xyz/hit.w;
   vec3 N=normalize(cross(dFdx(worldPos),dFdy(worldPos)));
   if(pixel.a>1.07&&z<38.&&abs(N.y)>.92){
    N=normalize(mix(N,vec3(0.,sign(N.y),0.),.17));
    col=roadReflection(col,worldPos,N,sat(pixel.a-1.)*(1.-smoothstep(23.,38.,z)),noise);
   }
  }
  col+=vec3(.65,.78,.91)*lens*(1.-night*.79);
  if(aperture>.01){
   float radius=aperture*min(1.,abs(z-focus)/max(1.,z));
   if(radius>.3){
    vec3 sum=col;
    for(int i=0;i<20;i++){
     float a=2.4*float(i);
     vec2 off=vec2(cos(a),sin(a))*sqrt((float(i)+.5)*.05)*radius*px;
     sum+=texture2D(frame,uv+off).rgb;
    }
    col=sum/21.;
   }
  }
  if(shutter>0.&&pixel.a>.5){
   // Project each visible point into the previous camera. This captures
   // yaw, pitch, lateral slides and reverse as well as forward speed.
   vec4 world=invVP*vec4(uv*2.-1.,texture2D(zMap,uv).r*2.-1.,1.);
   vec4 last=priorVP*world;
   vec2 motion=(uv-last.xy/max(.001,last.w)*.5-.5)*shutter;
   float span=length(motion/px);
   if(span>.67){
    motion*=min(1.,.048/(span*px.y));
    float weight=1.;
    float taps=detail<.5?5.:10.;
    for(int i=0;i<10;i++){
     if(float(i)>=taps)break;
     vec2 sampleUV=uv+motion*((float(i)+noise)/taps-.5);
     float sampleZ=depthAt(sampleUV);
     vec4 tap=texture2D(frame,sampleUV);
     float w=smoothstep(.56,.94,sampleZ/z)*sat(tap.a);
     col+=tap.rgb*w;
     weight+=w;
    }
    col/=weight;
   }
  }
  // A subpixel filter keeps thin, high-contrast trim from sparkling.
  if(pixel.a<.95){
   vec2 d=px*.52;
   vec3 mean=texture2D(frame,uv+d).rgb+texture2D(frame,uv-d).rgb;
   d.y=-d.y;
   mean+=texture2D(frame,uv+d).rgb+texture2D(frame,uv-d).rgb;
   col=mix(col,mean*.25,.33);
  }
  vec3 halo=textureLod(bloom,uv,.6).rgb*.37+textureLod(bloom,uv,1.77).rgb*.39+textureLod(bloom,uv,3.14).rgb*.24;
  col+=halo*(.093+.077*night);
  float occlusion=0.;
  if(z<84.){
   float taps=detail<.5?4.:detail<1.5?7.:10.;
   for(int i=0;i<10;i++){
    if(float(i)>=taps)break;
    float a=2.4*float(i)+noise*.73;
    vec2 off=vec2(cos(a),sin(a))*px*(2.+float(i)*min(1.61,8./z+.63)*10./taps);
    float da=z-depthAt(uv+off),db=z-depthAt(uv-off);
    float range=.13*z;
    occlusion+=smoothstep(.002*z,.043*z,min(da,db)+.015*z)*exp(-(abs(da)+abs(db))/range);
    occlusion+=smoothstep(.01*z,.049*z,da)*exp(-abs(da)/range);
   }
   occlusion*=10./taps;
  }
  col*=1.-min(.51,occlusion*.068);
  vec2 ray=(sunScreen-v);
  float shaft=0.;
  float rays=detail<.5?7.:16.;
  if(dot(ray,ray)<1.5&&night<.99&&cloud<.93)for(int j=0;j<16;j++){
    if(float(j)>=rays)break;
    float k=(float(j)+noise)/rays;
    vec2 t=v+ray*k*.56;
    float a=smoothstep(28.,450.,depthAt(t));
    shaft+=a*(1.-k*.54);
  }
  float sun=exp(-length(ray*vec2(px.y/px.x,1.))*2.93);
  col+=vec3(1.,.723,.411)*shaft*(.752/rays)*sun*(1.-night)*(1.-cloud)*smoothstep(1.,12.,z);
  col=mix(col,col*vec3(1.045,.988,1.)+vec3(.012,.008,.014),snow*(1.-night));
  // Integrate drifting low cloud between the eye and the first surface.
  if(z>12.){
   vec4 endP=invVP*vec4(uv*2.-1.,texture2D(zMap,uv).r*2.-1.,1.);
   vec3 dir=normalize(endP.xyz/endP.w-carPos);
   float dist=min(z,170.),density=0.;
   float taps=detail<.5?3.:6.;
   for(int i=0;i<6;i++){
    if(float(i)>=taps)break;
    vec3 q=carPos+dir*dist*((float(i)+noise)/taps);
    density+=smoothstep(.28,.74,n(q.xz*.028+tick*.025))*exp(-abs(q.y-1.)*.088);
   }
   col=mix(col,mist,sat(density*dist*.00324/taps*(.3+cloud+golden*.62)));
  }
  col*=exposure;
  col*=1.075-.56*dot(rad,rad);
  // Give high-luminance highlights a gentle shoulder before display mapping.
  float intensity=max(col.r,max(col.g,col.b));
  float y=dot(col,vec3(.2126,.7152,.0722));
  col=mix(col,vec3(y),.12*smoothstep(.9,4.,intensity));
  col*=mix(vec3(.94,.994,1.075),vec3(1.044,1.012,.963),smoothstep(.02,.51,y));
  col=col*(2.51*col+.03)/(col*(2.43*col+.59)+.14);
  col=pow(clamp(col,0.,1.),vec3(.47));
  col=mix(col,vec3(dot(col,vec3(.22,.71,.07))),.074*(1.-night));
  col=col*.99+vec3(.012,.014,.019)*(1.-smoothstep(.04,.29,y));
  gl_FragColor=vec4(col+(noise-.5)*.018,1.);
 }`})).frustumCulled=false
 let inspect=false,level=2,capturing=false
 // AVC capture requires a single frame size across preset changes,
 // device rotation and transitions to the garage or photo camera.
 function lockCapture(active){
  capturing=active
  canvas.style.objectFit=active?'contain':''
  if(!active)resize()
 }
 function quality(dt){if(!capturing&&graphics.sample(dt))resize()}
 function selectQuality(name){graphics.select(name);resize()}
 function resize(){
  if(capturing)return
  const w=output?.width??innerWidth,h=output?.height??innerHeight
  // Stationary garage and photo views can afford a sharper car. Keep
  // the racing scale intact and stay within the same pixel budget.
  level=inspect||output?2:graphics.level
  U.detail.value=level
  const resolution=[1024,1536,2048][level]
  if(sun.shadow.mapSize.x!==resolution){
   sun.shadow.map?.dispose();sun.shadow.map=null
   sun.shadow.mapSize.set(resolution,resolution)
  }
  particles.geometry.setDrawRange(0,[1850,3100,4500][level])
  const density=inspect?max(1.4,devicePixelRatio):devicePixelRatio
  const d=output?1:min(density,Math.sqrt([1050000,1750000,2400000][level]/(w*h)),2)*[.76,.89,1][level]
  camera.aspect=w/h;camera.updateProjectionMatrix()
  renderer.setSize(Math.round(w*d),Math.round(h*d),false)
  bloom.setSize(Math.ceil(canvas.width/4),Math.ceil(canvas.height/4))
  main.setSize(canvas.width,canvas.height)
  const ratio=[.28,.37,.46][level]
  mirror.setSize(Math.ceil(canvas.width*ratio),Math.ceil(canvas.height*ratio))
  U.px.value.set(1/canvas.width,1/canvas.height);U.res.value=canvas.height
 }
 resize();if(!output)addEventListener('resize',resize)
 let frame=0,probeFrame=0,lastSky=-1,lastTime=0,lastMode=-1
 const previousPosition=V(),previousRotation=new T.Quaternion(),lastCapture=V()
 function draw(s,velocity,mode,path=0,driver=null,showHands=true){
  if(!output&&inspect!==(mode===-1)){
   inspect=mode===-1
   resize()
  }
  const cockpit=mode===4&&driver
  if(cockpit)interior??=cabin()
  const covered=tunnel(s),gold=U.golden.value
  U.inside.value=+!!cockpit
  U.sweep.value=U.wet.value*(.84-.84*cos(7.55*U.tick.value))
  U.sunDir.value.set(-.61+gold*.3+.065*sin(U.tick.value*.016),.79-.595*gold,-.51-.43*gold).normalize()
  const night=U.night.value,storm=U.cloud.value
  const parts=stream(s,night,!!path,level)
  U.travel.value=s
  camera.updateMatrixWorld()
  currentVP.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  U.invVP.value.copy(currentVP).invert()
  const fromRear=camera.getWorldDirection(V()).dot(U.carDir.value)
  U.heat.value=cockpit||mode===-1?0:clamp((fromRear-.28)*1.65)*((driver?.throttle||0)*.71+(driver?.flame||0)*4)
  if(U.heat.value>.04){
   const model=driver?.model??0
   const tail=U.carPos.value.clone().addScaledVector(U.carDir.value,-[2.48,2.59,2.31][model])
   tail.y+=[.59,.32,.33][model]
   const side=V().crossVectors(U.carDir.value,V(0,1,0))
   const a=tail.clone().addScaledVector(side,[-.14,-.6,-.673][model]).project(camera)
   const b=tail.addScaledVector(side,[.14,.6,-.673][model]).project(camera)
   U.tailUV.value.set(a.x,a.y,b.x,b.y).multiplyScalar(.5).addScalar(.5)
  }
  const dt=U.tick.value-lastTime
  const enteringStudio=mode===-1&&lastMode!==mode
  const cut=mode!==lastMode||dt<=0||dt>.1||previousPosition.distanceTo(camera.position)>9||previousRotation.angleTo(camera.quaternion)>.33
  U.shutter.value=cut?0:min(.95,.013/dt)*clamp(Math.abs(velocity)/8)
  lastTime=U.tick.value;lastMode=mode
  previousPosition.copy(camera.position);previousRotation.copy(camera.quaternion)
  const day=1-night
  U.mist.value.setRGB(.545,.724,.93).lerp(C(0x9baebe),storm).lerp(C(0x283b55),night)
  U.mist.value.lerp(C(0xf5aa79),gold*.67)
  scene.fog.color.copy(U.mist.value);scene.fog.density=.0032+storm*.0053
  hemi.color.set(0xcddffe).lerp(C(0x6e96d5),night);hemi.groundColor.set(0x968a7c).lerp(C(0x47537b),night)
  hemi.intensity=(1.46+storm*.51)*day+.34*night
  sun.color.set(0xffefd9).lerp(C(0xd8e9ff),storm).lerp(C(0x9abaff),night)
  sun.intensity=day*(4.18-storm*3.84)+.36*night
  sun.color.lerp(C(0xff9542),gold);hemi.color.lerp(C(0xefabb4),gold*.47)
  hemi.intensity*=1-.28*gold
  sun.intensity*=1-.11*gold
  sun.target.position.copy(U.carPos.value).addScaledVector(U.carDir.value,14)
  // Stabilize fine branch shadows as the chase camera moves.
  const axisX=V().crossVectors(V(0,1,0),U.sunDir.value).normalize()
  const axisY=V().crossVectors(U.sunDir.value,axisX)
  for(const axis of [axisX,axisY]){
   const step=66/sun.shadow.mapSize.x,offset=axis.dot(sun.target.position)
   sun.target.position.addScaledVector(axis,Math.round(offset/step)*step-offset)
  }
  sun.position.copy(sun.target.position).addScaledVector(U.sunDir.value,69)
  hills.position.copy(camera.position);lake.position.set(0,-8.9,-s)
  fleet.visible=false;particles.visible=false
  // A small rolling reflection probe sees just the nearest few sections.
  for(const [i,{group,roads}] of parts){
   group.visible=Math.abs(i*96+48-s)<162
   for(const o of roads)o.visible=false
  }
  lake.visible=false
  env.position.copy(U.carPos.value);env.position.y+=1.12
  const skyKey=night+storm*3+gold*1.5
  if(frame===0||lastCapture.distanceTo(env.position)>10||Math.abs(lastSky-skyKey)>.29||enteringStudio){
   env.update(renderer,scene);lastSky=skyKey
  }else if(frame%(3-level)===0){
   env.updateMatrixWorld()
   const side=[2,4,0,5,2,4,1,3,5][probeFrame++%9]
   renderer.setRenderTarget(cube,side)
   renderer.render(scene,env.children[side])
  }
  lastCapture.copy(env.position)
  U.lakeMix.value=path===lakeRoad&&level===2?clamp((203-Math.abs(s%1440-1008))/52):0
  if(U.lakeMix.value>0){
   waterTarget.setSize(Math.ceil(mirror.width*.75),Math.ceil(mirror.height*.75))
   mirrorCam.copy(camera);mirrorCam.layers.disable(1)
   mirrorCam.position.y=-17.8-camera.position.y
   const dir=camera.getWorldDirection(V());dir.y*=-1
   mirrorCam.up.set(0,1,0).applyQuaternion(camera.quaternion);mirrorCam.up.y*=-1
   mirrorCam.lookAt(mirrorCam.position.clone().add(dir))
   mirrorCam.updateMatrixWorld()
   // Oblique near plane at the waterline. From the reflected camera
   // the submerged bank would otherwise hide the hulls and the sky.
   const plane=new T.Plane(V(0,1,0),8.9).applyMatrix4(mirrorCam.matrixWorldInverse)
   const clip=new T.Vector4(...plane.normal.toArray(),plane.constant)
   const far=new T.Vector4(Math.sign(clip.x),Math.sign(clip.y),1,1).applyMatrix4(mirrorCam.projectionMatrixInverse)
   clip.multiplyScalar(2/clip.dot(far))
   const projection=mirrorCam.projectionMatrix.elements
   projection[2]=clip.x;projection[6]=clip.y;projection[10]=clip.z+1;projection[14]=clip.w
   mirrorCam.projectionMatrixInverse.copy(mirrorCam.projectionMatrix).invert()
   U.lakeMatrix.value.multiplyMatrices(mirrorCam.projectionMatrix,mirrorCam.matrixWorldInverse)
   renderer.setRenderTarget(waterTarget);renderer.render(scene,mirrorCam)
  }
  lake.visible=true
  fleet.visible=true
  if(U.wet.value+U.snow.value+U.residual.value>.003||Math.abs(s%1440-264)<140){
   // Reflect the full camera basis across the local tangent plane on hills.
   const m=slope(s,path),dy=(grade(s+.5,path)-grade(s-.5,path))/(1+m*m)
   const normal=V(-m*dy,1,dy).normalize()
   mirrorCam.copy(camera);mirrorCam.layers.disable(1)
   mirrorCam.position.sub(U.carPos.value).reflect(normal).add(U.carPos.value)
   const dir=camera.getWorldDirection(V()).reflect(normal)
   mirrorCam.up.set(0,1,0).applyQuaternion(camera.quaternion).reflect(normal)
   mirrorCam.lookAt(mirrorCam.position.clone().add(dir))
   mirrorCam.updateMatrixWorld()
   U.refMatrix.value.multiplyMatrices(mirrorCam.projectionMatrix,mirrorCam.matrixWorldInverse)
   renderer.setRenderTarget(mirror);renderer.render(scene,mirrorCam)
  }
  for(const {group,roads} of parts.values()){
   group.visible=true
   for(const o of roads)o.visible=true
  }
  if(cockpit)interior.reflect(renderer,scene,camera)
  particles.visible=storm>.001&&!covered
  renderer.shadowMap.needsUpdate=true
  renderer.setRenderTarget(main);renderer.render(scene,camera)
  const lightUV=camera.position.clone().addScaledVector(U.sunDir.value,100).project(camera)
  if(camera.getWorldDirection(V()).dot(U.sunDir.value)>.1)U.sunScreen.value.set(lightUV.x*.5+.5,lightUV.y*.5+.5)
  else U.sunScreen.value.set(-10,-10)
  renderer.setRenderTarget(bloom);renderer.render(highlights,screenCam)
  renderer.setRenderTarget(null);renderer.render(post,screenCam)
  if(cockpit)interior.draw(renderer,camera,driver,showHands)
  previousVP.copy(currentVP)
  frame++
 }
 return {camera,fleet,scene,draw,quality,graphics,selectQuality,lockCapture}
}

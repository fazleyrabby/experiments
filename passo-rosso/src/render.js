import {T,U,V,C,mesh,glsl,clamp,min,max,sin,cos,rng} from './core.js'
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
 const lake=mesh(scene,new T.PlaneGeometry(1900,2800),new T.ShaderMaterial({uniforms:U,vertexShader:`
 varying vec3 q; void main(){q=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`,
 fragmentShader:glsl+`
 varying vec3 q;void main(){vec3 e=normalize(cameraPosition-q);
 float rip=fb(q.xz*vec2(.38,3.)+tick*.33);
 float ridge=fb(q.xz*vec2(.08,.4)-tick*.072);
 float glint=pow(sat(dot(reflect(-e,normalize(vec3(ridge-.5,1.,rip-.5))),sunDir)),56.);
 vec3 water=mix(vec3(.012,.119,.154)*(1.-night*.95),mist,sat(.1-e.y+cloud*.23+rip*.33+.19*ridge));
 water+=vec3(1.,.94,.82)*glint*(1.-night)*(1.-cloud);
 gl_FragColor=vec4(water,1.);}`}))
 lake.rotation.x=-Math.PI/2
 const cube=new T.WebGLCubeRenderTarget(256,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
 const env=new T.CubeCamera(.25,3200,cube);U.probe.value=cube.texture
 const mirror=new T.WebGLRenderTarget(640,360,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
 U.mirror.value=mirror.texture
 const depth=new T.DepthTexture(1,1)
 const main=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthTexture:depth,samples:2})
 const post=new T.Scene(),screenCam=new T.Camera()
 const previousVP=new T.Matrix4(),currentVP=new T.Matrix4()
 Object.assign(U,{invVP:{value:new T.Matrix4()},priorVP:{value:previousVP},shutter:{value:0},zMap:{value:depth},sunScreen:{value:new T.Vector2()},frame:{value:main.texture},px:{value:new T.Vector2()}})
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
 uniform float shutter;
 uniform mat4 invVP,priorVP;
 varying vec2 v;
 void main(){
  vec2 uv=v,rad=v-.5;
  float noise=texture2D(grain,gl_FragCoord.xy/512.).b;
  if(wet>.001){
   vec2 p=uv*vec2(px.y/px.x,1.)*12.;
   vec2 h=texture2D(grain,(floor(p)+.5)/512.).gb;
   vec2 d=fract(p)-.25-h*.5; d.y*=.89;
   float bead=wet*smoothstep(.58,.93,h.x)*max(0.,sin(tick*1.9+h.y*90.))*(1.-smoothstep(.042,.088,length(d)));
   uv+=d*bead*.44;
  }
  vec4 pixel=texture2D(frame,uv);
  vec3 col=pixel.rgb;
  float z=depthAt(uv);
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
    for(int i=0;i<10;i++){
     vec2 sampleUV=uv+motion*((float(i)+noise)*.1-.5);
     float sampleZ=depthAt(sampleUV);
     vec4 tap=texture2D(frame,sampleUV);
     float w=smoothstep(.56,.94,sampleZ/z)*tap.a;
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
   col=mix(col,mean*.25,.43);
  }
  vec3 halo=textureLod(bloom,uv,.6).rgb*.37+textureLod(bloom,uv,1.77).rgb*.39+textureLod(bloom,uv,3.14).rgb*.24;
  col+=halo*(.093+.077*night);
  float occlusion=0.;
  if(z<84.){
   for(int i=0;i<10;i++){
    float a=2.4*float(i)+noise*.73;
    vec2 off=vec2(cos(a),sin(a))*px*(2.+float(i)*1.21);
    float da=z-depthAt(uv+off),db=z-depthAt(uv-off);
    float range=.13*z;
    occlusion+=smoothstep(.002*z,.043*z,min(da,db)+.015*z)*exp(-(abs(da)+abs(db))/range);
    occlusion+=smoothstep(.01*z,.049*z,da)*exp(-abs(da)/range);
   }
  }
  col*=1.-min(.51,occlusion*.068);
  vec2 ray=(sunScreen-v);
  float shaft=0.;
  if(dot(ray,ray)<1.5&&night<.99&&cloud<.93)for(int j=0;j<16;j++){
    float k=(float(j)+noise)/16.;
    vec2 t=v+ray*k*.56;
    float a=smoothstep(28.,450.,depthAt(t));
    shaft+=a*(1.-k*.54);
  }
  float sun=exp(-length(ray*vec2(px.y/px.x,1.))*2.93);
  col+=vec3(1.,.723,.411)*shaft*.047*sun*(1.-night)*(1.-cloud)*smoothstep(1.,12.,z);
  col=mix(col,col*vec3(1.045,.988,1.)+vec3(.012,.008,.014),snow*(1.-night));
  col*=1.075-.56*dot(rad,rad);
  col*=vec3(1.026,1.012,.995);
  col=col*(2.51*col+.03)/(col*(2.43*col+.59)+.14);
  col=pow(clamp(col,0.,1.),vec3(.47));
  col=mix(col,vec3(dot(col,vec3(.22,.71,.07))),.063*(1.-night));
  gl_FragColor=vec4(col+(noise-.5)*.018,1.);
 }`})).frustumCulled=false
 let renderScale=1,elapsed=0,frames=0
 function quality(dt){
  // Maintain motion on integrated graphics. The DOM HUD stays at native density.
  elapsed+=dt;frames++
  if(frames<72)return
  const fps=frames/elapsed
  const next=clamp(renderScale+(fps<29?-.1:fps>54?.05:0),.7,1)
  if(next!==renderScale){renderScale=next;resize()}
  elapsed=0;frames=0
 }
 function resize(){
  const w=output?.width??innerWidth,h=output?.height??innerHeight,d=output?1:min(devicePixelRatio,Math.sqrt(2400000/(w*h)),2)*renderScale
  camera.aspect=w/h;camera.updateProjectionMatrix()
  renderer.setSize(Math.round(w*d),Math.round(h*d),false)
  bloom.setSize(Math.ceil(canvas.width/4),Math.ceil(canvas.height/4))
  main.setSize(canvas.width,canvas.height);mirror.setSize(Math.ceil(canvas.width*.46),Math.ceil(canvas.height*.46))
  U.px.value.set(1/canvas.width,1/canvas.height);U.res.value=canvas.height
 }
 resize();if(!output)addEventListener('resize',resize)
 let frame=0,lastSky=-1,lastTime=0,lastMode=-1
 const previousPosition=V(),previousRotation=new T.Quaternion(),lastCapture=V()
 function draw(s,velocity,mode,path=0){
  const night=U.night.value,storm=U.cloud.value
  const parts=stream(s,night,!!path)
  U.travel.value=s
  camera.updateMatrixWorld()
  currentVP.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  U.invVP.value.copy(currentVP).invert()
  const dt=U.tick.value-lastTime
  const cut=mode!==lastMode||dt<=0||dt>.1||previousPosition.distanceTo(camera.position)>9||previousRotation.angleTo(camera.quaternion)>.33
  U.shutter.value=cut?0:min(.95,.013/dt)*clamp(velocity/8)
  lastTime=U.tick.value;lastMode=mode
  previousPosition.copy(camera.position);previousRotation.copy(camera.quaternion)
  const day=1-night
  U.mist.value.setRGB(.545,.724,.93).lerp(C(0x9baebe),storm).lerp(C(0x283b55),night)
  scene.fog.color.copy(U.mist.value);scene.fog.density=.0032+storm*.0053
  hemi.color.set(0xcddffe).lerp(C(0x6e96d5),night);hemi.groundColor.set(0xa89e85).lerp(C(0x47537b),night)
  hemi.intensity=(1.58+storm*.49)*day+.34*night
  sun.color.set(0xffefd9).lerp(C(0xd8e9ff),storm).lerp(C(0x9abaff),night)
  sun.intensity=day*(4.18-storm*3.84)+.36*night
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
  env.position.copy(U.carPos.value);env.position.y+=1.12
  const skyKey=night+storm*3
  if(frame===0||lastCapture.distanceTo(env.position)>10||Math.abs(lastSky-skyKey)>.29){
   env.update(renderer,scene);lastSky=skyKey
  }else{
   env.updateMatrixWorld()
   const side=[2,4,0,5,2,4,1,3,5][frame%9]
   renderer.setRenderTarget(cube,side)
   renderer.render(scene,env.children[side])
  }
  lastCapture.copy(env.position)
  fleet.visible=true
  if(U.wet.value+U.snow.value+U.residual.value>.003||Math.abs(s%1440-264)<140){
   // Reflect the full camera basis across the local tangent plane on hills.
   const m=slope(s,path),dy=(grade(s+.5,path)-grade(s-.5,path))/(1+m*m)
   const normal=V(-m*dy,1,dy).normalize()
   mirrorCam.copy(camera)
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
  particles.visible=storm>.001
  renderer.shadowMap.needsUpdate=true
  renderer.setRenderTarget(main);renderer.render(scene,camera)
  const lightUV=camera.position.clone().addScaledVector(U.sunDir.value,100).project(camera)
  if(camera.getWorldDirection(V()).dot(U.sunDir.value)>.1)U.sunScreen.value.set(lightUV.x*.5+.5,lightUV.y*.5+.5)
  else U.sunScreen.value.set(-10,-10)
  renderer.setRenderTarget(bloom);renderer.render(highlights,screenCam)
  renderer.setRenderTarget(null);renderer.render(post,screenCam)
  previousVP.copy(currentVP)
  frame++
 }
 return {camera,fleet,scene,draw,quality}
}

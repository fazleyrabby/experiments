import * as T from './vendor/three.module.min.js'

const tau = Math.PI*2
const V = (x,y,z) => new T.Vector3(x,y,z)
const clamp = T.MathUtils.clamp
export function random(seed) {
  return ()=> ((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
}

// Periodic wind waves. Store the slopes of the short waves as mipmapped detail.
function textures(){
  const n=512, size=n*n, rand=random(434), data=new Uint8Array(size*4)
  const dx=new Float32Array(size),dz=new Float32Array(size)
  const cos=Float32Array.from({length:n},(_,i)=>Math.cos(i*tau/n))
  for(let w=0;w<170;w++){
    const a=rand()*Math.PI, f=4*Math.pow(14,rand()), phase=rand()*n|0
    const kx=Math.round(f*Math.sin(a)*.78), kz=Math.round(f*Math.cos(a))
    for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i++){
      const h=cos[(x*kx+y*kz+phase)&511]*.022/f
      dx[i]+=kx*h;dz[i]+=kz*h
    }
  }
  for(let i=0;i<size;i++){
    data[i*4]=clamp(128+dx[i]*310,0,255)
    data[i*4+1]=clamp(128+dz[i]*310,0,255)
    data[i*4+2]=rand()*256
    data[i*4+3]=rand()*256
  }
  let tex=new T.DataTexture(data,n,n)
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.needsUpdate=true
  return tex
}

// Length, amplitude, bearing and phase. Both the buoyancy sampler and GLSL use this spectrum.
const waves=[[19,.121,.67,1],[12,.096,-.56,4],[8.7,.067,1.45,2],[6,.048,-1.28,5],
  [4.6,.038,.33,0],[3.3,.031,2.25,7],[2.4,.023,-.13,3],[1.68,.014,1.76,5],[1.19,.012,-1,6],[.84,.007,.4,2]]
  .map(([l,a,d,p])=>({x:tau/l*Math.cos(d),z:tau/l*Math.sin(d),a,w:Math.sqrt(9.81*tau/l),p}))
export function swell(x,z,t){
  let h=0
  for(const s of waves)h+=s.a*Math.sin(x*s.x+z*s.z-s.w*t+s.p)
  return h
}
const waveCode=waves.map(s=>`{
  vec2 k=vec2(${s.x},${s.z});
  float f=dot(k,pos.xz)-uTime*${s.w}+${s.p.toFixed(1)};
  float amp=${s.a}*chop;
  pos.y+=amp*sin(f);
  slope+=amp*k*cos(f);
}`).join('\n')

const common=`
uniform vec3 sun,zenith,horizon,band,cloudLight,cloudDark,seaTint;
uniform float uTime,day,chop,weather,night,glow;
uniform sampler2D noiseMap;
float noise2(vec2 p){
  vec2 u=fract(p);u=u*u*(3.-2.*u);
  return textureLod(noiseMap,(floor(p)+u+.5)/512.,0.).b;
}
float fractal(vec2 p){
  return 0.53*noise2(p)+.26*noise2(p*2.03)+.14*noise2(p*4.16)+.07*noise2(p*8.38);
}
vec3 skyColor(vec3 d){
  float h=max(0.,d.y),dist=length(d-sun);
  vec3 col=mix(horizon,band,1.-exp(-h*9.));
  col=mix(col,zenith,1.-exp(-h*h*8.7));
  col+=vec3(1.,.42,.12)*glow*(.34*exp(-dist*3.)+.45*exp(-dist*11.));
  return col;
}
vec3 display(vec3 c){return pow(max(c,vec3(0.)),vec3(2.2));}
`

// A hemispherical cloud atlas amortizes lighting and density integration over many frames.
const cloudFragment=common+`
varying vec2 uv0;
float density(vec3 p){
  vec3 cell=floor(p),g=fract(p);g=g*g*(3.-2.*g);
  vec2 q=cell.xy+vec2(37.,17.)*cell.z+g.xy;
  return mix(textureLod(noiseMap,(q+.5)/512.,0.).b,textureLod(noiseMap,(q+vec2(37.5,17.5))/512.,0.).b,g.z);
}
float field(vec3 p){
  return .54*density(p)+.255*density(p*2.07)+.13*density(p*4.21)+.075*density(p*8.56);
}
void main(){
  float a=(uv0.x-.5)*6.2831853,h=uv0.y*1.571;
  vec3 d=vec3(sin(a)*cos(h),sin(h),-cos(a)*cos(h));
  float slope=1./(d.y+.045);
  vec3 p=d*slope*1.5+vec3(uTime*.009,3.77,4.6);
  vec3 stepD=d*slope*.034;
  float alpha=0.,light=0.;
  for(int i=0;i<15;i++){
    float t=float(i)/14.;
    vec3 b=p*vec3(1.,2.15,1.);
    float f=field(b);
    float cloud=max(0.,f-.548+.222*weather-.14*pow(abs(t*2.-1.),2.));
    if(cloud>0.){
      float lit=clamp(.56+3.2*(f-field(b+sun*.24))+.44*t-cloud*1.9,0.,1.);
      float da=(1.-alpha)*(1.-exp(-cloud*1.15*sqrt(slope)));
      light+=lit*da;alpha+=da;
    }
    if(alpha>.99)break;
    p+=stepD;
  }
  gl_FragColor=vec4(light,alpha,0.,1.);
}`
const skyFragment=common+`
varying vec3 ray;
uniform sampler2D clouds;
void main(){
  vec3 d=normalize(ray);
  float h=max(.001,d.y),dist=length(d-sun);
  vec3 col=skyColor(d);
  vec2 uv=vec2(atan(d.x,-d.z)/6.2831853+.5,asin(h)/1.571);
  vec2 cl=texture2D(clouds,uv).rg;
  float light=cl.r/max(.001,cl.g);
  float alpha=cl.g*smoothstep(.002,.09,h);
  vec2 sheet=d.xz/(h+.03);
  float cirrus=fractal(sheet*vec2(4.,12.)+uTime*.015);
  col=mix(col,cloudLight,smoothstep(.48,.87,cirrus)*.24*smoothstep(.0,.25,h));
  vec3 cloud=mix(cloudDark,cloudLight,light);
  cloud+=glow*exp(-dist*3.5)*vec3(.95,.52,.24)*(.65+.5*light);
  col=mix(col,cloud,alpha*.98);
  col=mix(col,horizon,weather*.96*exp(-h*6.));
  float stars=texture2D(noiseMap,d.xy*1.4+d.z*.3).a;
  col+=night*smoothstep(.15,.5,h)*smoothstep(.942,1.,stars)*(1.-alpha);
  float disk=1.-smoothstep(.016,.0175,dist);
  col+=glow*(1.-alpha*.94)*(vec3(1.,.60,.31)*(.24*exp(-dist*7.)+.55*exp(-dist*25.)+.6*exp(-dist*55.))+disk*vec3(1.,1.,.85));
  col+=night*vec3(.65,.78,1.)*(1.-alpha)*(.18*exp(-dist*8.)+disk);
  col+=(texture2D(noiseMap,gl_FragCoord.xy/512.).a-.5)/190.;
  gl_FragColor=vec4(display(col),1.);
  #include <colorspace_fragment>
}`

const oceanVertex=`
uniform float uTime,chop;
varying vec3 world;
varying vec2 gradient;
void main(){
  vec3 pos=position+vec3(cameraPosition.x,0.,cameraPosition.z);
  vec2 slope=vec2(0.);
  ${waveCode}
  gradient=slope;world=pos;
  gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
}`
const oceanFragment=common+`
uniform mat4 mirrorVP;
uniform sampler2D reflection,trail,marine,coast;
uniform vec2 resolution;
uniform vec3 boat;
uniform vec2 forward;
uniform float speed;
varying vec3 world;
varying vec2 gradient;
void main(){
  vec3 eye=cameraPosition-world;
  float distanceXZ=length(eye.xz);
  vec3 V=normalize(eye);
  vec2 p=world.xz;
  vec2 r=p-boat.xz;
  vec2 local=vec2(dot(r,vec2(-forward.y,forward.x)),-dot(r,forward));
  vec2 tuv=r/96.+.5;
  vec2 wake=texture2D(trail,clamp(tuv,.0,1.)).rg*(1.-smoothstep(38.,48.,length(r)));
  vec2 drift=vec2(.033,-.056)*uTime;
  vec2 g1=texture2D(noiseMap,p*.103+drift).rg-.5;
  vec2 g2=texture2D(noiseMap,p*.216-drift*1.4).gr-.5;
  vec2 g3=texture2D(noiseMap,p*.55+drift*1.95).rg-.5;
  vec2 small=(g1*.44+g2*.33+g3*.23);
  float prop=length(vec2(local.x,(local.y-4.3)*.55));
  float churn=(1.-smoothstep(.3,2.3,prop))*.45;
  float turbulent=max(wake.r,churn);
  vec3 N=normalize(vec3(0.,1.,0.)-vec3(gradient.x,0.,gradient.y)-vec3(small.x,0.,small.y)*(chop+1.4*turbulent));
  vec3 R=reflect(-V,N);
  float fresnel=.045+.955*pow(1.-clamp(dot(V,N),0.,1.),4.);
  vec3 reflected=skyColor(vec3(R.x,abs(R.y),R.z));
  vec4 look=mirrorVP*vec4(p.x,0.,p.y,1.);
  vec2 uv=look.xy/look.w*.5+.5;
  vec2 warp=(mirrorVP*vec4(N.x,0.,N.z,0.)).xy;
  uv+=vec2(warp.x*.045,N.z*.08+N.x*.04+world.y*.16/max(3.,distanceXZ));
  vec2 edge=smoothstep(vec2(.0),vec2(.045),min(uv,1.-uv));
  vec3 mirror=pow(texture2D(reflection,uv).rgb,vec3(.4545));
  reflected=mix(reflected,mirror,.93*edge.x*edge.y);
  float facing=clamp(dot(N,sun)*.65+.35,0.,1.);
  float shadow=1.-smoothstep(.6,1.32,length(vec2(local.x*.48,local.y*.247)));
  vec3 sea=seaTint*(.53+.52*facing+.27*world.y)+vec3(.0,.042,.043)*max(0.,world.y+.4)*day;
  sea+=vec3(.03,.14,.126)*turbulent*day;
  vec2 depthMap=texture2D(coast,p/1120.+.5).rg;
  float shore=depthMap.r;
  sea+=vec3(.042,.25,.18)*shore*day;
  float wavelet=sin(shore*34.-uTime*1.68+g1.x*3.+world.y*2.);
  sea+=day*vec3(.25,.31,.26)*smoothstep(.64,1.,wavelet)*smoothstep(.58,.99,shore);
  float sheltered=smoothstep(.06,.98,depthMap.g);
  sea=mix(sea,vec3(.13,.205,.143)*(.75+shore*.38)*day,sheltered*.93);
  vec2 screen=gl_FragCoord.xy/resolution;
  vec4 animal=texture2D(marine,screen+N.xz*vec2(.005,.008));
  float visibility=(.59+.41*V.y)*(1.-weather*.62)*(1.-sheltered*.54);
  sea=mix(sea,pow(animal.rgb,vec3(.4545))*vec3(.87,1.,1.)+sea*.086,animal.a*visibility);
  vec3 col=mix(sea,reflected,pow(fresnel,.57)*.93);
  col*=1.-.68*shadow;
  vec3 H=normalize(sun+V);
  float spec=max(0.,dot(N,H));
  float gloss=pow(spec,460.)*1.35+pow(spec,75.)*.105;
  vec3 solar=mix(vec3(1.,.66,.33),vec3(1.,.99,.92),smoothstep(.05,.52,sun.y));
  col+=(solar*glow+night*vec3(.15,.2,.28))*gloss*(1.-shadow);
  if(turbulent>.005||chop>1.25){
    float f=fractal(p*3.+g1*.52+drift*4.);
    float detail=fractal(p*13.+g2+drift*3.);
    float crests=smoothstep(.37,.91,world.y+f*.34-.13)*smoothstep(1.25,2.3,chop)*.74;
    float foam=smoothstep(.68,1.15,max(turbulent,crests)*(.34+.74*f)+f*.51+detail*.42);
    vec3 white=mix(vec3(.18,.27,.36),vec3(.95,.98,.97),day)*(.61+.36*detail+.2*f);
    col=mix(col,white,foam*(1.-shadow*.65));
  }
  col=mix(col,horizon,1.-exp(-distanceXZ*(.00061+.004*weather*weather)));
  gl_FragColor=vec4(display(col),1.);
  #include <colorspace_fragment>
}`

// Concentric rings concentrate wave geometry near the viewer.
function grid(){
  const verts=[0,0,0],idx=[],segments=240
  for(let i=0;i<232;i++){
    const r=15*(Math.exp((i+1)*.0205)-1)*.36 + i*.022 + Math.pow(i/231,28)*2200
    for(let j=0;j<segments;j++){
      const a=tau*j/segments,b=i*segments+j+1,c=i*segments+(j+1)%segments+1
      verts.push(r*Math.sin(a),0,r*Math.cos(a))
      if(!i)idx.push(0,b,c)
      else idx.push(b-segments,b,c,c,c-segments,b-segments)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setIndex(idx)
  return geo
}

export function ocean(scene,renderer,coast){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=512
  const brush=canvas.getContext('2d'),trail=new T.CanvasTexture(canvas)
  trail.flipY=false
  const cloudRT=new T.WebGLRenderTarget(1536,384,{depthBuffer:false,wrapS:T.RepeatWrapping})
  const mirror=new T.WebGLRenderTarget(640,360,{colorSpace:T.SRGBColorSpace})
  const marine=new T.WebGLRenderTarget(800,450,{colorSpace:T.SRGBColorSpace})
  const values={coast,marine:marine.texture,resolution:new T.Vector2(),uTime:0,chop:1,day:1,night:0,glow:1,weather:0,speed:0,noiseMap:textures(),
    reflection:mirror.texture,mirrorVP:new T.Matrix4(),clouds:cloudRT.texture,trail,boat:V(),forward:new T.Vector2()}
  for(const key of ['sun','horizon','zenith','band','cloudDark','cloudLight','seaTint'])values[key]=V()
  const u=Object.fromEntries(Object.entries(values).map(([key,value])=>[key,{value}]))
  const cloudScene=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
  cloudScene.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:u,
    vertexShader:'varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:cloudFragment})))
  const sky=new T.Mesh(new T.SphereGeometry(2600,32,24),new T.ShaderMaterial({
    uniforms:u,side:T.BackSide,depthWrite:false,vertexShader:`varying vec3 ray;
    void main(){ray=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,fragmentShader:skyFragment
  }))
  sky.frustumCulled=false;sky.renderOrder=99
  const water=new T.Mesh(grid(),new T.ShaderMaterial({uniforms:u,vertexShader:oceanVertex,fragmentShader:oceanFragment,side:T.DoubleSide}))
  water.frustumCulled=false
  scene.add(sky,water)
  const cam=new T.PerspectiveCamera(), history=[]
  let last=-1,previous=-1
  function wash(t,boat,spd,dir,splashes){
    const x=boat.x,z=boat.z
    if(history.length&&Math.hypot(history[0].x-x,history[0].z-z)>8)history.length=0
    if(t-previous>.035){
      history.unshift({x,z,dx:dir.x,dz:dir.y,t,spd:Math.abs(spd)})
      previous=t
    }
    brush.fillStyle='black';brush.fillRect(0,0,512,512)
    brush.setTransform(512/96,0,0,512/96,256,256)
    brush.fillStyle='red'
    for(let i=history.length-1;i>=0;i--){
      const h=history[i],age=t-h.t
      if(age>6){history.pop();continue}
      let power=Math.min(1,h.spd/5)
      for(let side=-1;side<=1;side++){
        const offset=side*(1.12+age*(1.45+power*1.85))
        const back=side?.4:3.8+age*1.5
        brush.globalAlpha=Math.pow(1-age/6,2)*(side?.59*power:.065+.49*power)
        brush.beginPath()
        brush.arc(h.x-x-back*h.dx-offset*h.dz,h.z-z-back*h.dz+offset*h.dx,
          side?.27+.38*power+age*.4:.76+.6*power+age*.66,0,tau)
        brush.fill()
      }
    }
    for(const splash of splashes){
      const age=t-splash.t
      brush.globalAlpha=Math.max(0,1-age*.56)
      brush.strokeStyle='red';brush.lineWidth=.53
      brush.beginPath();brush.arc(splash.x-x,splash.z-z,.43+age*1.83,0,tau);brush.stroke()
    }
    brush.resetTransform();brush.globalAlpha=1;trail.needsUpdate=true
  }
  function render(camera,t,boat,spd,yaw,splashes){
    u.uTime.value=t;u.boat.value.copy(boat);u.speed.value=spd;u.forward.value.set(-Math.sin(yaw),-Math.cos(yaw))
    wash(t,boat,spd,u.forward.value,splashes)
    if(t-last>.23 || u.weather.value!==cam.userData.weather){
      renderer.setRenderTarget(cloudRT);renderer.render(cloudScene,ortho)
      last=t;cam.userData.weather=u.weather.value
    }
    const w=Math.min(960,Math.round(renderer.domElement.width*.55)),h=Math.round(w/camera.aspect)
    mirror.setSize(w,h)
    marine.setSize(w,h)
    u.resolution.value.set(renderer.domElement.width,renderer.domElement.height)
    camera.layers.set(1)
    renderer.shadowMap.autoUpdate=false
    renderer.setClearAlpha(0)
    renderer.setRenderTarget(marine);renderer.render(scene,camera)
    camera.layers.set(0)
    cam.projectionMatrix.copy(camera.projectionMatrix);cam.position.copy(camera.position);cam.position.y*=-1
    const dir=camera.getWorldDirection(V());dir.y*=-1
    cam.up.set(0,-1,0);cam.lookAt(cam.position.clone().add(dir))
    cam.userData.weather=u.weather.value
    cam.updateMatrixWorld()
    u.mirrorVP.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
    water.visible=false
    renderer.shadowMap.needsUpdate=true
    renderer.setRenderTarget(mirror);renderer.render(scene,cam)
    water.visible=true;renderer.setRenderTarget(null);renderer.render(scene,camera)
  }
  return {u,render}
}

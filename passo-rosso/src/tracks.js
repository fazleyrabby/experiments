import {T,U,clamp,cos,sin,V,mesh,rng,glowMap} from './core.js'
import {angle,slope,grade,curvature,roadFrame} from './math.js'

// Ring buffers keep marks and suspended rubber in world space after the
// contact patch rotates away. Sample the slope at each rear wheel.
export function tireTrails(scene){
 const capacity=1800,smokeCount=212,random=rng(883)
 const pos=new T.BufferAttribute(new Float32Array(capacity*18),3)
 const alpha=new T.BufferAttribute(new Float32Array(capacity*6),1)
 const across=new T.BufferAttribute(new Float32Array(capacity*6),1)
 for(let i=0;i<capacity;i++)across.array.set([0,1,1,0,1,0],i*6)
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('across',across)
 geometry.setAttribute('position',pos);geometry.setAttribute('intensity',alpha)
 const ribbons=mesh(scene,geometry,new T.ShaderMaterial({
  transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,side:T.DoubleSide,
  uniforms:{grain:U.grain},
  vertexShader:`attribute float intensity,across; varying float opacity,lane; varying vec2 ground;
   void main(){opacity=intensity;lane=across;ground=position.xz;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying float opacity,lane;varying vec2 ground;uniform sampler2D grain;
   void main(){
    float grit=texture2D(grain,ground*.11).r;
    float edge=smoothstep(.01,.13,min(lane,1.-lane)+.05*(grit-.5));
    float tread=1.-.43*smoothstep(.37,.49,abs(fract(lane*4.)-.5));
    gl_FragColor=vec4(.009,.008,.009,opacity*(.65+.58*grit)*edge*tread);
   }`
 }))
 ribbons.frustumCulled=false;ribbons.renderOrder=1
 const smoke=new T.BufferGeometry(),points=new T.BufferAttribute(new Float32Array(smokeCount*3),3)
 const sizes=new T.BufferAttribute(new Float32Array(smokeCount),1)
 const sand=new T.BufferAttribute(new Float32Array(smokeCount),1)
 smoke.setAttribute('sand',sand)
 const fades=new T.BufferAttribute(new Float32Array(smokeCount),1)
 smoke.setAttribute('position',points);smoke.setAttribute('diameter',sizes);smoke.setAttribute('fade',fades)
 const clouds=new T.Points(smoke,new T.ShaderMaterial({
  uniforms:{mistMap:{value:glowMap()},night:U.night,res:U.res,grain:U.grain,tick:U.tick},transparent:true,depthWrite:false,
  vertexShader:`attribute float diameter,fade,sand;varying float a,dust;uniform float res;
   void main(){vec4 p=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;
    gl_PointSize=clamp(diameter*res/max(1.,-p.z),1.,248.);dust=sand;a=fade*smoothstep(1.,3.,-p.z);}`,
  fragmentShader:`uniform sampler2D mistMap,grain;uniform float night,tick;varying float a,dust;
   void main(){
    float curl=texture2D(grain,(gl_PointCoord*7.+vec2(tick,tick*1.7))/512.).g;
    vec3 colour=mix(vec3(.68,.701,.716),vec3(.61,.442,.275),dust);
    gl_FragColor=vec4(colour*(1.-.84*night),a*texture2D(mistMap,gl_PointCoord).a*(.7+.65*curl));
   }`
 }))
 scene.add(clouds);clouds.frustumCulled=false;clouds.renderOrder=2
 let previous=null,lastCar=null,offset=0,head=0
 const particles=Array(smokeCount).fill(null)
 return (run,garage)=>{
  const d=run.drivers[0],now=U.tick.value
  ribbons.visible=clouds.visible=!garage
  if(garage)return
  if(lastCar!==d){
   previous=null;offset=0;particles.fill(null)
   alpha.array.fill(0);alpha.needsUpdate=true;lastCar=d
  }
  const intensity=clamp((d.skid-.21)*1.47)
  const sandCloud=d.gravel*clamp(d.velocity/21)
  if(intensity>.015||sandCloud>.05){
   const relative=d.heading-angle(d.s,d.path)
   const halfWidth=.126
   const patches=[-1,1].map(side=>[-1,1].map(edge=>{
    const lateral=side*.884+halfWidth*edge
    const along=-1.34*cos(relative)-lateral*sin(relative)
    const s=d.s+along/(Math.hypot(1,slope(d.s,d.path))*(1-curvature(d.s,d.path)*d.x))
    const p=V(...roadFrame(d.s,d.x,d.path))
    p.x+=-1.34*sin(d.heading)+lateral*cos(d.heading)
    p.z+=1.34*cos(d.heading)+lateral*sin(d.heading)
    p.y=grade(s,d.path)+.012;return p
   }))
   for(let i=0;i<2;i++){
    const [a,b]=patches[i],w=d.corners[2*i+1]
    if(intensity>.015&&previous&&a.distanceToSquared(previous[i][0])<16){
     const [c,e]=previous[i]
     for(const [j,p] of [c,e,b,c,b,a].entries()){
      pos.setXYZ(offset*6+j,p.x,p.y,p.z)
      alpha.setX(offset*6+j,intensity*clamp(w.load*.71,.25,1)*(.71-.4*d.water-.32*d.powder)*(1-.82*d.gravel))
     }
     offset=(offset+1)%capacity
     pos.needsUpdate=alpha.needsUpdate=true
    }
    const dry=clamp(1-d.powder-d.water)
    if(dry>.04){
     const drift=.54+d.skid*1.23
     particles[head]={p:a,t:now,dx:(random()-.41)*drift,dz:(random()-.5)*drift,
      scale:.72+random(),opacity:Math.max(intensity,sandCloud*.43)*dry*(.85+.38*w.wear)}
     sand.setX(head,d.gravel);sand.needsUpdate=true
     head=(head+1)%smokeCount
    }
   }
   previous=patches
  }else previous=null
  for(let i=0;i<smokeCount;i++){
   const q=particles[i]
   if(!q||now-q.t>1.8){fades.setX(i,0);continue}
   const t=now-q.t
   points.setXYZ(i,q.p.x+t*q.dx,q.p.y+.124+.61*t,q.p.z+t*q.dz)
   sizes.setX(i,(.55+2.61*t)*q.scale)
   fades.setX(i,.47*q.opacity*(1-t/1.8)**2)
  }
  points.needsUpdate=sizes.needsUpdate=fades.needsUpdate=true
 }
}

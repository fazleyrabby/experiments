import {T,U,clamp,cos,sin,V,mesh,rng,glowMap} from './core.js'
import {angle,slope,grade,curvature,roadFrame} from './math.js'

// Ring buffers keep marks and suspended rubber in world space after the
// contact patch rotates away. Sample the slope at each rear wheel.
export function tireTrails(scene){
 const capacity=1800,smokeCount=212,random=rng(883)
 const pos=new T.BufferAttribute(new Float32Array(capacity*18),3)
 const alpha=new T.BufferAttribute(new Float32Array(capacity*6),1)
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',pos);geometry.setAttribute('intensity',alpha)
 const ribbons=mesh(scene,geometry,new T.ShaderMaterial({
  transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,side:T.DoubleSide,
  vertexShader:`attribute float intensity; varying float opacity;
   void main(){opacity=intensity;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying float opacity;void main(){gl_FragColor=vec4(.009,.008,.009,opacity);}`
 }))
 ribbons.frustumCulled=false;ribbons.renderOrder=1
 const smoke=new T.BufferGeometry(),points=new T.BufferAttribute(new Float32Array(smokeCount*3),3)
 const sizes=new T.BufferAttribute(new Float32Array(smokeCount),1)
 const fades=new T.BufferAttribute(new Float32Array(smokeCount),1)
 smoke.setAttribute('position',points);smoke.setAttribute('diameter',sizes);smoke.setAttribute('fade',fades)
 const clouds=new T.Points(smoke,new T.ShaderMaterial({
  uniforms:{mistMap:{value:glowMap()},night:U.night,res:U.res},transparent:true,depthWrite:false,
  vertexShader:`attribute float diameter,fade;varying float a;uniform float res;
   void main(){vec4 p=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;
    gl_PointSize=clamp(diameter*res/max(1.,-p.z),1.,248.);a=fade*smoothstep(1.,3.,-p.z);}`,
  fragmentShader:`uniform sampler2D mistMap;uniform float night;varying float a;
   void main(){gl_FragColor=vec4(vec3(.68,.701,.716)*(1.-.84*night),a*texture2D(mistMap,gl_PointCoord).a);}`
 }))
 scene.add(clouds);clouds.frustumCulled=false;clouds.renderOrder=2
 let previous=null,lastCar=null,offset=0,head=0
 const particles=Array(smokeCount).fill(null)
 return (run,garage)=>{
  const d=run.drivers[0],now=U.tick.value
  if(lastCar!==d){
   previous=null;offset=0;particles.fill(null)
   alpha.array.fill(0);alpha.needsUpdate=true;lastCar=d
  }
  ribbons.visible=clouds.visible=!garage
  if(garage)return
  const intensity=clamp((d.skid-.21)*1.47)
  if(intensity>.015){
   const relative=d.heading-angle(d.s,d.path)
   const halfWidth=.13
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
    const [a,b]=patches[i]
    if(previous&&a.distanceToSquared(previous[i][0])<16){
     const [c,e]=previous[i]
     for(const [j,p] of [c,e,b,c,b,a].entries()){
      pos.setXYZ(offset*6+j,p.x,p.y,p.z)
      alpha.setX(offset*6+j,intensity*(.52-.3*d.water-.25*U.snow.value))
     }
     offset=(offset+1)%capacity
     pos.needsUpdate=alpha.needsUpdate=true
    }
    const dry=clamp(1-U.snow.value-d.water)
    if(dry>.04){
     particles[head]={p:a,t:now,dx:random()*1.7-.85,dz:random()*1.7-.85,scale:.72+random(),opacity:intensity*dry}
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

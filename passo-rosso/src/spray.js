import {T,V,U,clamp,cos,sin,abs,rng,glsl,mesh,box,canvasMap,basic,lambert} from './core.js'
import {point,slope} from './road.js'

export function spray(scene){
 const count=560,positions=[],index=[],rand=rng(973)
 U.splash={value:Array(6).fill(0)}
 U.speeds={value:Array(6).fill(0)}
 U.wake={value:Array.from({length:6},()=>new T.Vector3())}
 U.levels={value:Array(6).fill(0)}
 for(let i=0;i<6;i++)for(let j=0;j<count;j++){
  positions.push(rand(),rand(),rand());index.push(i)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geo.setAttribute('driver',new T.Float32BufferAttribute(index,1))
 const obj=new T.Points(geo,new T.ShaderMaterial({
  uniforms:U,transparent:true,depthWrite:false,
  vertexShader:glsl+`
  attribute float driver;
  uniform float levels[6],speeds[6],splash[6],res;
  uniform vec3 wake[6];
  varying float alpha,dust,redMist;
  void main(){
   int i=int(driver);
   float v=speeds[i];
   vec3 car=cars[i];
   vec2 f=vec2(sin(car.z),-cos(car.z)),r=vec2(-f.y,f.x);
   float t=fract(position.x+tick*(1.31+position.y*.3));
   float side=sign(position.y-.5);
   float back=t*v*(.13+.19*position.z);
   float fan=.43+2.65*fract(position.z*14.)+1.65*wake[i].z;
   vec2 p=car.xy-f*1.46-wake[i].xy*back+r*side*(.85+t*fan);
   float h=.094+t*(2.-t)*(.24+2.3*fract(position.y*2.)*position.z);
   h+=wake[i].z*4.2*t*(1.-t)*sat(v/26.);
   redMist=exp(-back*.64)*(.12+night*.36+brake*.21)*wet;
   vec4 z=viewMatrix*vec4(p.x,levels[i]+h,p.y,1.);
   gl_Position=projectionMatrix*z;
   dust=step(.26,position.z);
   gl_PointSize=clamp(res*mix(.023,(.097+1.74*t)*position.z,dust)/max(1.,-z.z),1.,155.);
   alpha=sat(v*.035)*sat((18.-back)*.13)*(1.-t)*(.46*splash[i]+snow)*mix(.79,.062,dust)*smoothstep(.8,3.,-z.z);
  }`,
  fragmentShader:glsl+`
   varying float alpha,dust,redMist;
   void main(){
    float fade=1.-smoothstep(.02,.5,length(gl_PointCoord-.5));
    vec3 col=mix(vec3(1.26,1.19,1.1),vec3(.51,.62,.76),wet)*(1.-.83*night);
    gl_FragColor=vec4(col+vec3(1.,.025,.005)*redMist,fade*alpha);
   }`
 }))
 obj.frustumCulled=false;scene.add(obj)
 return (run,garage)=>{
  obj.visible=!garage&&(U.snow.value>.01||run.drivers.some(d=>d.water>.01))
  geo.setDrawRange(0,count*run.drivers.length)
  for(const d of run.drivers){
   const dir=U.cars.value[d.id].z,side=d.side||0
   U.wake.value[d.id].set((d.forward*sin(dir)+side*cos(dir))/Math.max(1,d.velocity),(side*sin(dir)-d.forward*cos(dir))/Math.max(1,d.velocity),d.puddle||0)
   U.splash.value[d.id]=d.water+(d.puddle||0)*.67
   U.speeds.value[d.id]=d.velocity;U.levels.value[d.id]=point(d.s,0,0,d.path).y
  }
 }
}
export function gate(scene,s,path=0){
 const group=new T.Group();scene.add(group)
 group.position.copy(point(s,0,0,path));group.rotation.y=-Math.atan(slope(s,path))
 const frame=lambert(0x292934)
 for(const sign of [-1,1])box(group,frame,sign*5.36,3,0,.23,6,.3)
 box(group,frame,0,5.65,0,11,.91,.3)
 const map=canvasMap(1536,128,(ctx,w,h)=>{
  ctx.fillStyle='#dd231b';ctx.fillRect(0,0,w,h);ctx.fillStyle='white';ctx.textAlign='center';ctx.font='italic 900 85px Arial'
  ctx.fillText(path?'BOSCO    /    SUMMIT':'PASSO ROSSO    /    FINISH',w/2,96)
  for(let x=0;x<7;x++)for(let y=0;y<4;y++){
   ctx.fillStyle=(x+y)%2?'white':'#242530'
   ctx.fillRect(x*32,y*32,32,32);ctx.fillRect(w-32*(x+1),y*32,32,32)
  }
 })
 mesh(group,new T.PlaneGeometry(11,.916),basic(0xffffff,{map}),0,5.65,.153)
 return group
}

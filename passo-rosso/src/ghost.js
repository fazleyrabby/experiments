import {T,abs,clamp,angle,grade,slope,sin,cos} from './core.js'
import {point} from './road.js'
import {playback} from './records.js'

// Draw just the nearest surface in translucent ice blue, even through
// overlapping body panels. The ghost never enters the collision list.
export function ghost(fleet,options){
 const depth=new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide,transparent:true,depthWrite:true})
 const tint=new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,depthFunc:T.EqualDepth,
  uniforms:{fade:{value:1}},
  vertexShader:`varying vec3 N,E;
  void main(){
   vec4 p=modelViewMatrix*vec4(position,1.);
   gl_Position=projectionMatrix*p;
   N=normalMatrix*normal;E=-p.xyz;
  }`,
  fragmentShader:`varying vec3 N,E;uniform float fade;
  void main(){
   vec3 n=normalize(N);
   float rim=pow(1.-min(1.,abs(dot(n,normalize(E)))),2.);
   vec3 color=vec3(.04,.51,.88)*(.76+.38*n.y)+vec3(.46,1.1,1.3)*rim;
   gl_FragColor=vec4(color,fade*(.43+.5*rim));
  }`
 })
 const copies=[]
 return (run,show)=>{
  for(const o of copies)if(o)o.visible=false
  const d=run.drivers[0],r=run.record
  const g=show&&r?.valid&&playback(r.best,run.time)
  if(!g||abs(d.s-g.s)>210)return
  const separation=Math.hypot(d.s-g.s,d.x-g.x)
  if(separation<1)return
  let car=copies[d.model]
  if(!car){
   car=copies[d.model]=options[d.model].root.clone()
   const surfaces=[]
   car.traverse(o=>{
    if(o.isSprite||o.isMesh&&o.material.transparent)o.visible=false
    else if(o.isMesh)surfaces.push(o)
   })
   for(const o of surfaces){
    o.material=depth;o.castShadow=false;o.receiveShadow=false;o.renderOrder=3
    const color=new T.Mesh(o.geometry,tint);color.renderOrder=4;o.add(color)
   }
   fleet.add(car)
  }
  car.visible=true
  tint.uniforms.fade.value=clamp((separation-1)/4)
  car.position.copy(point(g.s,g.x,.005,d.path))
  const rel=g.heading-angle(g.s,d.path)
  const incline=Math.atan2(grade(g.s+.5,d.path)-grade(g.s-.5,d.path),Math.hypot(1,slope(g.s,d.path)))
  car.rotation.set(incline*cos(rel),-g.heading,-incline*sin(rel),'YXZ')
  const shell=car.children[0]
  shell.rotation.set(g.pitch,0,g.roll);shell.position.y=0
  for(const child of car.children)if(child.position.z<0)child.rotation.y=-g.steer
 }
}

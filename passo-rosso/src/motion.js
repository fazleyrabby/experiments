import {U,V,clamp,sin,cos,min,max,abs,exp,PI} from './core.js'
import {point} from './road.js'
import {angle,wrap,slope,grade,shoulder} from './math.js'

export function pose(d,car,garage){
 const {id,s,heading}=d,x=garage?0:d.x
 const road=angle(s,d.path),yaw=garage?road:heading,relative=yaw-road
 const incline=Math.atan2(grade(s+.5,d.path)-grade(s-.5,d.path),Math.hypot(1,slope(s,d.path)))
 const p=point(s,x,.005,d.path),body=car.shell
 car.root.position.copy(p)
 car.root.rotation.set(incline*cos(relative),-yaw,-incline*sin(relative),'YXZ')
 body.rotation.z=garage?0:d.roll
 body.rotation.x=garage?0:d.pitch
 body.position.y=garage?0:d.heave
 car.flame.visible=!garage&&d.flame>0
 const {layers,runoff}=car.paint.userData.finish
 layers.value.set(d.dirt,d.mud,d.moisture,d.snowpack)
 runoff.value=d.flow
 car.tail.color.setRGB(d.braking?7:2.48,d.braking?.096:.02,.006)
 car.reverse.visible=!garage&&d.reverse
 for(const [i,wheel] of car.wheels.entries()){
  const w=d.corners[i],side=Math.sign(wheel.parent.position.x)
  const glow=clamp((w.heat-.26)/.74)
  car.rotors[i].emissive.setRGB(5.6*glow**2,.58*glow**3,.029*glow**5)
  const flex=clamp(33/w.pressure,.79,1.23)
  wheel.parent.position.y=.354+(garage?0:w.road-.011*w.load*flex)
  wheel.scale.x=garage?1:1+.028*(w.load*flex-1)
  wheel.parent.rotation.z=side*((d.model===2?.012:.027)+(garage?0:w.travel*.43))
  const front=wheel.parent.position.z<0
  wheel.parent.rotation.y=front&&!garage?-d.steer:0
  wheel.rotation.x=garage?0:-(front?d.wheel:d.rearWheel)/.354
 }
 U.cars.value[id].set(p.x,p.z,yaw)
 if(!id){
  U.carPos.value.copy(p)
  U.carDir.value.set(0,0,-1).applyQuaternion(car.root.quaternion)
  U.brake.value=Number(d.braking)
 }
}

export function followCamera(camera){
 let heading=null,bank=0,reverseBlend=0,surge=0
 return (d,car,garage,orbit,mode,dt)=>{
  const {s,velocity,x}=d,p=U.carPos.value
  const tangent=angle(s,d.path),yaw=garage?tangent:d.heading
  const portrait=clamp((1.35-camera.aspect)*1.23)
  const speed=clamp(velocity/55,0,1.45)
  const slip=clamp(d.slip,-.86,.86)
  if(garage||heading===null||dt===0){heading=yaw;reverseBlend=0;bank=0;surge=0}
  const load=clamp((d.ax||0)/11,-1.24,1)
  surge+=(load-surge)*(1-exp(-dt*5.4))
  const texture=sin(s*.79)+.5*sin(s*1.2+1.8)+.34*sin(s*2.7)
  const gravel=d.path===-1&&abs(s%1440-1010)<80
  const vibration=texture*(gravel?.017:.005)*speed+sin(U.tick.value*34)*speed*speed*.003
  const bump=d.heave*.64+vibration*(mode===4?.51:1)+.027*d.impact*sin(74*U.tick.value)
  // Let the rear step out relative to the chase camera, then follow through a spin.
  reverseBlend+=((d.reverse?1:0)-reverseBlend)*(1-exp(-dt*5))
  const desired=yaw+slip*.67*clamp(velocity/9)+reverseBlend*PI
  heading+=wrap(desired-heading)*(1-exp(-dt*(d.hand?3.5:6.2)))
  bank+=(-d.roll*.38-bank)*(1-exp(-dt*5.5))
  const viewYaw=garage||mode===1?yaw:heading
  const dir=V(sin(viewYaw),0,-cos(viewYaw)),right=V(cos(viewYaw),0,sin(viewYaw))
  const incline=(grade(s+.5,d.path)-grade(s-.5,d.path))/Math.hypot(1,slope(s,d.path))
  dir.y=incline*cos(viewYaw-tangent)
  right.y=-incline*sin(viewYaw-tangent)
  const loc=(dz,y,dx=0)=>p.clone().addScaledVector(dir,dz).addScaledVector(right,dx).add(V(0,y,0))
  let focus,fov=40+speed*3.6+portrait*14
  if(garage){
   const radius=6.24+portrait*1.48
   camera.position.copy(loc(-radius*cos(orbit),1.53,radius*sin(orbit)))
   focus=loc(0,.33);fov=37+portrait*50
  }else if(mode===4){
   camera.position.copy(loc(.04,car.hood-.13+bump,-.28))
   const look=V(sin(yaw),incline*cos(yaw-tangent)+d.pitch*.47-.053+surge*.009,-cos(yaw))
   focus=camera.position.clone().addScaledVector(look,20);fov=63+portrait*20
  }else if(mode===1){
   camera.position.copy(loc(-.09,car.hood+bump,-.28))
   focus=loc(24,.39+d.pitch*11);fov=56+portrait*13
  }else{
   const high=mode===3,track=mode===2
   const radius=high?10.5+portrait:track?6.9:8.06+portrait*.86+surge*.27
   const lift=(high?4.21:track?1.35:2.54+portrait*.52)+bump
   const turn=clamp(d.spin,-1,1)
   camera.position.copy(loc(track?-5.8:-radius,lift,track?-3.84:turn*.38))
   // When the camera swings outside a hairpin, lift over banks and keep
   // the car framed. Preserve its orbit instead of clipping into the slope.
   const delta=camera.position.clone().sub(p)
   const station=s+(delta.x*sin(tangent)-delta.z*cos(tangent))/Math.hypot(1,slope(s,d.path))
   const out=x+delta.x*cos(tangent)+delta.z*sin(tangent)
   const edge=max(0,abs(out)-4.53-shoulder(station,d.path))
   if(edge>0){
    const trim=min(edge,max(0,abs(out-x)-4.5))
    camera.position.addScaledVector(V(cos(tangent),0,sin(tangent)),-Math.sign(out)*trim)
    camera.position.y+=min(5.6,.87*edge)
   }
   const toward=p.clone().sub(camera.position)
   const range=toward.length()
   const centered=track?.77:high?1.91:1.44
   focus=p.clone().add(V(0,centered,0))
   if(!track)focus.addScaledVector(right,turn*.32)
   fov+=track?2+portrait*31:high?4:2*abs(slip)
   fov+=max(0,radius-range)*4.3+surge*1.24
  }
  camera.fov=fov;camera.updateProjectionMatrix();camera.lookAt(focus)
  camera.rotateZ(garage?0:mode===1||mode===4?-d.roll:bank)
 }
}

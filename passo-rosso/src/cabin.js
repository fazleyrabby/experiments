import {T,PI,U,clamp,basic,lambert,mesh,box,ball,tube,canvasMap,customize} from './core.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {gloves,gripAngle,gripRadius,gripTube} from './gloves.js'
import {motor} from './drive.js'

// Render the driver compartment at a short near plane. World geometry
// keeps its own depth precision out to the mountain horizon.
export function cabin(){
 const room=new T.Scene(),eye=new T.PerspectiveCamera(63,1,.012,4)
 const rear=new T.PerspectiveCamera(30,3.8,.15,680)
 const target=new T.WebGLRenderTarget(608,160)
 const mirror=basic(0xffffff,{map:target.texture})
 const leather=new T.MeshPhongMaterial({color:0x181b20,shininess:9,specular:0x393939})
 const satin=new T.MeshPhongMaterial({color:0x505661,shininess:76,specular:0xcccccc})
 const accent=lambert(0xc92212),black=lambert(0x07090b)
 const light=new T.HemisphereLight(0xfff1e3,0x948795,2)
 const sun=new T.DirectionalLight(0xffebcc,1.5);sun.position.set(-2,3,2)
 room.add(light,sun)
 function panel(parent,m,x,y,z,w,h,d,r=.012){
  return mesh(parent,new RoundedBoxGeometry(w,h,d,3,r),m,x,y,z)
 }
 const dash=canvasMap(1024,320,()=>{}),ctx=dash.image.getContext('2d')
 function instruments(d){
  const {gear,rpm}=motor(d),c=ctx
  c.fillStyle='#06090e';c.fillRect(0,0,1024,320)
  c.textAlign='center'
  for(let i=0;i<40;i++){
   c.fillStyle=i>rpm/210?'#192431':i<27?'#39eed4':i<34?'#ffbc33':'#ff4736'
   c.fillRect(32+i*24,18,19,32)
  }
  c.fillStyle='#fff';c.font='italic 900 152px Arial'
  c.fillText(Math.round(d.velocity*3.6),424,198)
  c.fillStyle='#ff5439';c.fillText(gear,702,198)
  c.fillStyle='#d6e3ee';c.font='bold 36px Arial'
  c.fillText('KM/H',420,241);c.fillText('GEAR',698,241)
  c.fillText('RPM',148,130);c.fillText(Math.round(rpm),148,188)
  c.fillText('TYRE',877,130);c.fillText(Math.round(d.temp)+'°',877,188)
  dash.needsUpdate=true
 }
 panel(room,leather,.14,-.37,-.79,2.7,.335,.43,.068)
 panel(room,black,0,-.133,-.689,.48,.16,.156,.045)
 panel(room,satin,0,-.109,-.606,.406,.127,.021)
 panel(room,basic(0xffffff,{map:dash}),0,-.109,-.592,.398,.122,.008,.005)
 for(const side of [-1,1]){
  for(let j=0;j<7;j++)panel(room,black,side*.423,-.24-j*.011,-.574,.251,.006,.021)
  tube(room,accent,[[side*.23,-.231,-.58],[side*.6,-.22,-.576],[side*.938,-.174,-.59]],.003)
  tube(room,leather,[[side*.898,-.37,-.645],[side*.87,-.14,-.812],[side*.57,.455,-.781]],.058)
  tube(room,satin,[[side*.89,-.32,-.647],[side*.829,-.14,-.81],[side*.54,.447,-.78]],.007)
  panel(room,black,.422*side,-.076,-.515,.132,.061,.041,.018)
  const wing=panel(room,mirror,.422*side,-.076,-.492,.114,.047,.003,.009)
  wing.scale.x=-1
  const attr=wing.geometry.attributes.uv
  for(let i=0;i<attr.count;i++)attr.setX(i,(side<0?.58:.0)+attr.getX(i)*.42)
 }
 panel(room,leather,0,.54,-.795,2.07,.23,.27,.052)
 const rearUnit=new T.Group();room.add(rearUnit)
 panel(rearUnit,black,0,.064,-.016,.027,.14,.034)
 panel(rearUnit,leather,0,0,0,.275,.083,.033,.019)
 panel(rearUnit,mirror,0,0,.018,.253,.065,.004,.01).scale.x=-1
 const wheel=new T.Group();room.add(wheel)
 wheel.position.set(0,-.325,-.518);wheel.rotation.order='XYZ';wheel.rotation.x=-.21
 // Shade the two contact patches in wheel space so they follow the
 // grip exactly. Stitching sits in the inner seam of the leather.
 const rim=customize(leather.clone(),'rim',`
  float angle=atan(localP.y,abs(localP.x));
  float dist=abs(angle-${gripAngle});
  float contact=1.-smoothstep(.21,.41,dist);
  vec2 grainUV=st*vec2(930.,113.);
  float pores=n(grainUV)+.45*n(grainUV*2.);
  diffuseColor.rgb*=.58+.59*pores;
  float seam=(st.y-.293)*119.;
  float line=abs(seam);
  float phase=abs(fract(st.x*182.+seam*.065)-.5);
  float stitch=(1.-smoothstep(.26,.42,phase))*(1.-smoothstep(.33,.89,line));
  float detailFade=1.-smoothstep(.4,1.,fwidth(st.x)*182.);
  diffuseColor.rgb*=.57+.43*smoothstep(1.,2.6,line);
  diffuseColor.rgb=mix(diffuseColor.rgb,threadColor*.62,mix(.43,stitch,detailFade)*(1.-smoothstep(.42,1.13,line)));
 `,'outgoingLight*=1.-.79*contact*held;', 'uniform vec3 threadColor;uniform float held;')
 const held={value:1}
 const setupRim=rim.onBeforeCompile
 rim.onBeforeCompile=s=>{
  setupRim(s)
  s.uniforms.threadColor={value:accent.color};s.uniforms.held=held
 }
 mesh(wheel,new T.TorusGeometry(gripRadius*.001,gripTube*.001,24,112),rim)
 panel(wheel,accent,0,.157,0,.014,.039,.041,.004)
 for(const side of [-1,1]){
  panel(wheel,satin,side*.097,.007,0,.11,.041,.027).rotation.z=side*.12
  panel(wheel,black,side*.093,.012,.013,.074,.032,.015)
  for(let j=0;j<3;j++)ball(wheel,j?leather:accent,side*(.07+j*.022),.012,.025,.008,.008,.004)
  panel(room,satin,.103*side,-.244,-.580,.029,.115,.012)
 }
 panel(wheel,satin,0,-.099,0,.044,.119,.026)
 ball(wheel,black,0,0,.012,.077,.059,.032)
 for(let j=-1;j<2;j++)panel(wheel,accent,j*.013,0,.045,.008,.03,.004).rotation.z=-.46
 const hands=new T.Group();wheel.add(hands);const grip=gloves(hands,accent)
 const arms=[]
 for(const anchor of [-.39,.56]){
  const arm=new T.Group();room.add(arm);arms.push(arm)
  box(arm,black,.224,0,0,.45,.014,.016)
  box(arm,leather,.565,0,.002,.641,.022,.019)
  box(arm,satin,.543,.012,0,.5,.004,.011)
 }
 return {
  reflect(renderer,scene,camera){
   rear.position.copy(camera.position)
   rear.quaternion.copy(camera.quaternion)
   rear.rotateY(PI)
   renderer.setRenderTarget(target);renderer.render(scene,rear)
  },
  draw(renderer,camera,d,showHands){
   eye.aspect=camera.aspect;eye.fov=63+clamp(1-camera.aspect)*31;eye.updateProjectionMatrix()
   const width=Math.tan(eye.fov*PI/360)
   rearUnit.position.set(Math.min(.28,eye.aspect*.072),width*(eye.aspect<1?.388:.453),-.614)
   light.intensity=2.2-1.48*U.night.value;sun.intensity=1.78*(1-U.night.value)
   accent.color.set([0xd72512,0x3184ca,0xff870d][d.model])
   hands.visible=showHands;held.value=+showHands
   wheel.rotation.z=-.76*Math.tanh(d.steer*8.25)
   if(showHands)grip(wheel.rotation.z)
   wheel.position.y=-.326+d.heave*.25
   instruments(d)
   for(const [i,arm] of arms.entries()){
    arm.position.set((i?.56:-.39)*width,-.482*width,-1)
    arm.scale.setScalar(width)
    arm.rotation.z=PI-.045-U.sweep.value
   }
   renderer.autoClear=false;renderer.clearDepth();renderer.render(room,eye);renderer.autoClear=true
  }
 }
}

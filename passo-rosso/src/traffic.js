import {T,PI,cos,sin,lerp,clamp,mesh,surface,customize,U} from './core.js'
import {slope,grade,curvature} from './math.js'
import {point} from './road.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

export const tireRadius=.337
const rims=new Map()
// One draw per wheel. Build the rubber, machined face, disc and lugs
// in axle space so every part rolls about X even when the upright steers.
const finish=customize(new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,
 specular:0x292d31,shininess:48}),'trafficWheel',`
 float r=length(localP.yz);
 float steel=1.-smoothstep(.231,.243,r);
 float grainPattern=n(localP.yz*380.);
 float edge=cos(r*1280.)*.055+cos(r*335.)*.1;
 float tread=abs(fract(localP.x*33.)-.5);
 float cut=smoothstep(.38,.49,tread)*smoothstep(.314,.332,r);
 diffuseColor.rgb*=mix(.91+edge+.21*grainPattern-.61*cut,1.,steel);
`,`
 vec3 N=normalize((vec4(normal,0.)*viewMatrix).xyz);
 vec3 ref=reflect(normalize(wp-cameraPosition),N);
 outgoingLight+=textureLod(probe,ref,2.6).rgb*.24*steel*smoothstep(.04,.29,diffuseColor.r);
 float rotor=(1.-smoothstep(.176,.18,r))*step(.061,r)*(1.-step(.07,abs(localP.x)));
 float bore=abs(fract(atan(localP.z,localP.y)*3.82)-.5);
 float vents=(1.-smoothstep(.055,.13,bore))*(1.-smoothstep(.003,.006,abs(r-.156)));
 outgoingLight*=mix(.71,.86,steel)*(1.-rotor*(.2+.17*cos(r*737.)+.53*vents));
 outgoingLight*=mix(.52,1.,smoothstep(.12,.33,abs(localP.x)+r));
 outgoingLight*=1.-wet*.19*(1.-steel);
 outgoingLight+=vec3(.39,.43,.45)*snow*(1.-steel)*smoothstep(.56,.84,grainPattern);

`,'uniform samplerCube probe;')
function rollingAssembly(style){
 if(rims.has(style))return rims.get(style)
 const parts=[]
 function add(g,rgb){
  const c=new T.Color(rgb),p=g.attributes.position
  const color=new T.BufferAttribute(new Float32Array(p.count*3),3)
  for(let i=0;i<p.count;i++)color.setXYZ(i,c.r,c.g,c.b)
  g.setAttribute('color',color);parts.push(g)
 }
 function disc(x,r,depth,colour,y=0,z=0,count=32){
  add(new T.CylinderGeometry(r,r,depth,count).rotateZ(-PI/2).translate(x,y,z),colour)
 }
 const profile=[[-.112,.218],[-.119,.283],[-.109,.322],[-.089,.335],[-.066,tireRadius],
  [.066,tireRadius],[.089,.335],[.109,.322],[.119,.283],[.111,.236],[.099,.218]]
 add(surface(40,profile.length-1,(u,v,i,j)=>{
  const [x,r]=profile[j];return [x,r*cos(u*2*PI),r*sin(u*2*PI)]
 }),0x292b2f)
 disc(-.036,.226,.163,0x090c10)
 disc(.057,.178,.014,0x676764)
 disc(.084,.066,.045,0x35363a)
 const alloy=[0x878d93,0x717981,0xa2a5a5][style]
 for(const [r,x,w,c] of [[.224,.104,.01,alloy],[.233,.11,.003,0xbfc4c5],[.054,.113,.005,alloy]]){
  add(new T.TorusGeometry(r,w,5,40).rotateY(PI/2).translate(x,0,0),c)
 }
 const spokes=[5,7,10][style]
 for(let i=0;i<spokes;i++)for(const fork of style===0?[-1,1]:[0]){
  const section=[[-1,-.02],[-1,-.006],[-.73,0],[.69,0],[1,-.006],[1,-.02],[-1,-.02]]
  add(surface(6,4,(u,v,j)=>{
   const a=i*PI*2/spokes+.09*v+fork*(.18-.047*v),r=lerp(.048,.224,v)
   const [t,bevel]=section[j],w=t*(style===0?.012:style===1?.024:.014)*(.82+.28*v)
   return [.106+bevel+.007*sin(PI*v),r*cos(a)-w*sin(a),r*sin(a)+w*cos(a)]
  },true),alloy)
 }
 disc(.111,.035,.016,0x191b20)
 disc(.121,.022,.005,alloy)
 for(let j=0;j<5;j++)disc(.111,.006,.012,0x16191d,.044*cos(j*1.257),.044*sin(j*1.257),6)
 const geometry=mergeGeometries(parts)
 rims.set(style,geometry)
 return geometry
}
const caliperShape=new T.BoxGeometry(.029,.14,.056)
const brakePaint=new T.MeshPhongMaterial({color:0x88311b,shininess:27})
export function trafficWheel(root,side,z,style){
 const upright=new T.Group()
 upright.position.set(side*.799,tireRadius,z)
 root.add(upright)
 // Fixed caliper belongs to the steering upright, behind the rotating face.
 const wheel=mesh(upright,rollingAssembly(style),finish)
 const caliper=mesh(upright,caliperShape,brakePaint,side*.066,0,z<0?.138:-.138)
 caliper.scale.x=side
 wheel.scale.x=side;wheel.castShadow=wheel.receiveShadow=true
 return wheel
}
export function poseTraffic(car,d){
 const {root,wheels,axle}=car,{s,path,x,heading,sign}=d
 const k=curvature(s,path),scale=Math.hypot(1,slope(s,path)),metric=scale*(1-k*x)
 const ds=sign*axle/metric
 const pitch=Math.atan2(grade(s+ds,path)-grade(s-ds,path),2*axle)
 root.position.copy(point(s,x,0,path))
 root.rotation.set(pitch,-heading,0,'YXZ')
 const turn=clamp(k*sign/(1-k*x),-.09,.09)
 for(const wheel of wheels){
  const axis=wheel.parent,local=axis.position
  // Sample each wheel track separately across crests and off-camber bends.
  const station=s-sign*local.z/(metric-scale*k*local.x*sign)
  const lift=grade(station,path)-root.position.y+local.z*sin(pitch)
  local.y=tireRadius+clamp(lift/cos(pitch),-.034,.034)
  axis.rotation.y=local.z<0?-Math.atan2(2*axle*turn,1-local.x*turn):0
  // The outside tire covers extra distance through a bend.
  wheel.rotation.x=-(d.wheel-local.x*d.yawTravel)/tireRadius
 }
 U.cars.value[d.id].set(root.position.x,root.position.z,heading)
}

import {T,PI,sin,cos,mesh,surface,customize,smooth} from './core.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Local millimetres, +Y tangent to the rim and +Z toward the driver.
// Follow the actual torus instead of gripping a straight cylinder.
export const gripAngle=.39,gripRadius=157,gripTube=19
function section(rows,t){
 const i=Math.min(rows.length-2,Math.floor(t)),u=t-i
 const a=rows[Math.max(0,i-1)],b=rows[i],c=rows[i+1],d=rows[Math.min(i+2,rows.length-1)]
 return b.map((v,j)=>v+.5*u*(c[j]-a[j]+u*(2*a[j]-5*v+4*c[j]-d[j]+u*(3*(v-c[j])+d[j]-a[j]))))
}

// Give the inside of the glove and the valleys between fingers a softer,
// darker finish. The colour and cuff pattern stay attached as the wrist bends.
function fabric(geometry,paint){
 const {position:p,uv}=geometry.attributes
 const colors=[]
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
  const ao=.38+.62*smooth((Math.hypot(Math.hypot(x+gripRadius,y)-gripRadius,z)-gripTube+1)/16)
  const [rgb,k]=paint(uv.getX(i),uv.getY(i))
  const col=new T.Color(rgb).multiplyScalar(k*ao)
  colors.push(col.r,col.g,col.b)
 }
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 return geometry
}
// A glove follows the curved grip in two dimensions. The centre of each
// cross section travels around the rim while the digit spans a short arc
// along it. This keeps adjacent knuckles aligned even at the pinky.
function onRim(y,x,z){
 const a=y/gripRadius
 return [(gripRadius+x)*cos(a)-gripRadius,(gripRadius+x)*sin(a),z]
}
const fingers=[
 // centre along rim, half width, thickness, curl, taper toward little finger
 [27,9.25,10.1,2.21,-.5],
 [8.7,9.65,10.6,2.41,.1],
 [-9.4,9.1,9.9,2.29,.8],
 [-26,8.2,8.8,1.94,1.4]
]
function digit([centre,width,r,curl,drift]){
 // A flattened contact side follows the leather. The outer contour has
 // separate knuckle and joint pads, with a shorter last phalanx.
 const rows=[
  [1.22,.76,.72],[.94,1.17,1.07],[.71,1.21,1.10],
  [.53,1.19,1.08],[.24,1.06,1.03],[.04,1.04,1],
  [-.19,1.1,1],[-.34,1.07,.99],[-.72,.94,.96],
  [-1.03,.98,.95],[-1.22,.93,.91],[-1.51,.87,.9],
  [-curl+.29,.85,.89],[-curl+.15,.78,.8],[-curl+.04,.48,.52],[-curl,0,0]]
 const n=rows.length-1
 const g=surface(32,n*3,(u,v)=>{
  const [a,h,w]=section(rows,v*n)
  const t=2*PI*u,k=smooth(v/.41)
  const along=centre*(.92+.08*k)+drift*v+sin(t)*width*w
  const radius=gripTube+.05+r*(h*(1+cos(t))+(1-h)*smooth((v-.78)/.22))
  return onRim(along,cos(a)*radius,sin(a)*radius)
 })
 return fabric(g,(u,v)=>{
  const ridge=Math.abs(sin(2*PI*u))
  const fold=Math.exp(-((v-.32)**2)*3100)+Math.exp(-((v-.56)**2)*3100)
  const seam=ridge>.96&&centre<25
  return [seam?0x17191e:v>.58?0x24262b:0x383e49,(1-(centre<25?.64:.21)*ridge**5)*(1-.32*fold)]
 })
}
function thumb(){
 // Roll the pad from the front face onto the inside shoulder of the
 // rim. Tilt each cross-section perpendicular to the thumb centreline.
 const rows=[
  // distance along grip, angle, distance from rim centre, half thickness, half width
  [-33,1.38,53,7,10],[-21,1.52,46,13,16],[-9,1.63,39,16,18],
  [3,1.74,35,15.7,17],[14,1.89,34.2,15,15.6],[22,2.02,33,13.9,14.3],
  [29,2.14,31.8,12.7,13.7],[34,2.17,31.9,12.6,13],
  [39,2.18,31.3,12,12.4],[44,2.17,30.6,11.5,11.7],[48,2.15,29.7,10.5,10.9],
  [51.5,2.13,28.5,8.5,8.6],[54,2.12,27.3,5.5,5.5],[55.8,2.11,26.5,0,0]]
 return fabric(surface(40,52,(u,v)=>{
  const [y,a,d,r,h]=section(rows,v*(rows.length-1))
  const tilt=.39-.52*smooth((v-.39)/.34)
  const side=h*sin(2*PI*u),radius=d+r*cos(2*PI*u)
  const angle=a+side*cos(tilt)/d
  return onRim(y-side*sin(tilt),radius*cos(angle),radius*sin(angle))
 },true),(u,v)=>{
  const crease=Math.exp(-((v-.51)**2)*1900)
  const welt=Math.abs(u-.16)<.013
  return [welt?0x191d24:u>.16&&u<.72?0x242730:0x414855,1-.25*crease]
 })
}

// The web between the index finger and thumb is backed by the wheel.
function web(){
 return fabric(surface(32,20,(u,v)=>{
  const a=2*PI*u,y=-9+v*41
  const b=sin(v*PI)**.52
  return onRim(y,4+b*18*cos(a),32.4-6*v+b*10*sin(a))
 },true),()=>[0x252932,.91])
}

// Cross sections flatten over the metacarpals and round out at the
// wrist. The four knuckle contours fade into tendons under the fabric.
const palm=[
 [16,23,0,4,26],[22,23,0,10,34],[28,22,-1,14,38],
 [36,18,-3,18,40],[48,15,-11,21,40],[61,14,-24,21,37],
 [74,15,-40,19,32],[85,17,-51,18,29],[93,19,-59,20,28],
 [96,20,-62,25,33],[111,24,-77,28,36],[115,26,-81,27,35],
 [119,28,-85,32,39],[125,30,-91,35,42],[133,32,-99,34,41],
 [150,36,-116,40,46],[206,59,-162,49,54],[310,67,-266,53,62]]
function palmPoint(u,t,h=0){
 const [z,x,y,w,r]=section(palm,t)
 const blend=1-smooth((t-3)/4)
 const power=1-.43*blend
 const shaped=v=>Math.sign(v)*Math.abs(v)**power
 const c=shaped(cos(u)),s=shaped(sin(u))
 const a=.085+.42*(1-blend)
 const wrinkles=t>6&&t<8.8?1.1*sin(11*t+2*c)*sin((t-6)*PI/2.8):0
 const across=(w+h+wrinkles)*c,along=(r+h+wrinkles)*s
 const knuckles=cos((s*2.05+.03)*2*PI)
 const tension=(1.25-1.7*knuckles)*Math.max(0,c)*blend
 return [x+across*cos(a)-along*sin(a)+tension,y+along*cos(a)+across*sin(a),z]
}
function model(){
 const body=fabric(surface(112,(palm.length-1)*6,(u,v)=>palmPoint(2*PI*u,v*(palm.length-1))),(u,v)=>{
  const t=v*(palm.length-1)
  if(t>11.5)return [0x22252c,.85+.15*cos(t*6)]
  if(t>8.25)return [t<8.6||t>10.8?0x121417:0x21222b,1]
  if(t<4.5&&(u<.33||u>.7)){
   const darts=Math.abs(cos(2*PI*u))**4
   const fold=Math.exp(-((t-4.2)**2)*7)
   return [0x353a45,1-.23*darts-.38*fold*(.5+.5*cos(t*17))]
  }
  if(t>6.4)return [0x242731,.85+.15*sin(11*t+u*10)]
  const edge=smooth((u-.305)*24)
  return [u>.34&&u<.61?0x171a23:0x363d48,1-.26*edge]
 })
 const shell=mergeGeometries([body,web(),thumb(),...fingers.map(digit)])
 // Lay graphics directly on the curved back of the hand and cuff.
 const stripe=mergeGeometries([
  surface(4,32,(u,v)=>palmPoint(1.91+.10*u-.21*v,3.8+4.49*v,1.32)),
  surface(64,2,(u,v)=>palmPoint(u*2*PI,9.42+v*.17,.7))
 ])
 const badge=mergeGeometries([-1,0,1].map(i=>surface(12,3,(u,v)=>
  palmPoint(.91+u*.55,4.97+i*.48+u*.32+v*.23,.85))))
 // Reinforced saddle seam and doubled cuff stitching follow the cloth.
 const stitch=mergeGeometries([
  ...Array.from({length:21},(_,i)=>surface(1,2,(u,v)=>{
   const f=(i+v*.57)/21
   return palmPoint(1.82+.028*u-.23*f,3.93+4.19*f,1.08)
  })),
  ...Array.from({length:45},(_,i)=>surface(2,1,(u,v)=>
   palmPoint(2*PI*(i+u*.55)/45,9.82+.045*v,1.2)))
 ])
 return [shell,stripe,badge,stitch]
}

export function gloves(mount,accent){
 const cloth=customize(new T.MeshPhongMaterial({vertexColors:true,specular:0x292930,
  shininess:19,side:T.DoubleSide}),'glove',`
  vec2 weave=st*vec2(430.,760.);
  float yarn=n(weave);
  diffuseColor.rgb*=.64+.72*yarn;
  float knit=sin((weave.x+weave.y)*3.14)*sin((weave.x-weave.y)*3.14);
  diffuseColor.rgb*=1.+knit*.13*(1.-smoothstep(.2,.85,length(fwidth(weave))));
 `)
 const logo=new T.MeshLambertMaterial({color:0xc4cad2,side:T.DoubleSide})
 const thread=new T.MeshLambertMaterial({color:0x747981,side:T.DoubleSide})
 const geometry=model()
 let previous
 const hands=[-1,1].map(side=>{
  const hand=new T.Group()
  mount.add(hand)
  hand.scale.set(side*.001,.001,.001)
  hand.position.set(side*gripRadius*.001*cos(gripAngle),gripRadius*.001*sin(gripAngle),0)
  hand.rotation.z=side*gripAngle
  const sections=new Map()
  const batches=geometry.map((source,i)=>{
   const g=source.clone()
   mesh(hand,g,[cloth,accent,logo,thread][i])
   const {position,normal}=g.attributes
   const batch={position,normal,start:source.attributes.position.array,norms:source.attributes.normal.array}
   for(let j=0;j<position.count;j++){
    const z=position.getZ(j)
    if(z<=54)continue
    if(!sections.has(z))sections.set(z,new Map())
    const row=sections.get(z)
    if(!row.has(batch))row.set(batch,[])
    row.get(batch).push(j)
   }
   return batch
  })
  // Store the slice order once, including the matching embroidery.
  const slices=Array.from(sections,([z,row])=>({z,parts:Array.from(row)}))
  slices.sort((a,b)=>a.z-b.z)
  return {batches,side,slices}
 })
 return turn=>{
  if(previous===turn)return
  previous=turn
  for(const {side,batches,slices} of hands){
   const a=gripAngle+side*turn
   // Keep fingers fixed on the grip and integrate the forearm tangent
   // from the heel of the hand. This preserves length through a turn.
   let x0=14,y0=-18,z0=54
   for(const {z,parts} of slices){
    const mid=-a*smooth(((z+z0)*.5-54)/98),dz=z-z0
    x0+=(.23*cos(mid)+sin(mid))*dz;y0+=(.23*sin(mid)-cos(mid))*dz
    z0=z
    const theta=-a*smooth((z-54)/98),c=cos(theta),s=sin(theta)
    const x=.23*(z-54)+14,y=36-z
    const cx=x0-x*c+y*s,cy=y0-x*s-y*c
    for(const [{position,normal,start,norms},indices] of parts){
     for(const i of indices){
      const j=i*3,x=start[j],y=start[j+1]
      position.setXY(i,cx+x*c-y*s,cy+x*s+y*c)
      normal.setXY(i,norms[j]*c-norms[j+1]*s,norms[j]*s+norms[j+1]*c)
     }
    }
   }
   for(const {position,normal} of batches)position.needsUpdate=normal.needsUpdate=true
  }
 }
}

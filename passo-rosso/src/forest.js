import {T,V,PI,sin,cos,abs,min,max,rng,canvasMap,customize,lambert} from './core.js'
import {landPoint,point} from './road.js'
import {field} from './sky.js'

// A crown is a set of overlapping branch tips. Draw leaf silhouettes once,
// then vary the spread, pitch and exposure of each spray on the tree.
function spray(seed,hue){
 const r=rng(seed)
 const map=canvasMap(512,512,(ctx,w,h)=>{
  const clusters=[]
  for(let i=0;i<174;i++){
   const a=r()*2*PI,b=Math.sqrt(r())*(.74+.19*sin(5*a+seed)+.09*r())
   clusters.push([256+213*b*cos(a),258+193*b*sin(a),r()])
  }
  clusters.sort((a,b)=>b[1]-a[1])
  for(const [cx,cy,light] of clusters){
   const l=.36+.43*light+.43*(1-cy/h)
   ctx.strokeStyle='#433627';ctx.lineWidth=2.3
   ctx.beginPath();ctx.moveTo(256,311);ctx.quadraticCurveTo(cx,cy+42,cx,cy);ctx.stroke()
   const width=16+r()*29
   for(let i=0;i<65;i++){
    const a=r()*6.28,b=Math.sqrt(r()),x=cx+cos(a)*b*width,y=cy+sin(a)*b*width*.75
    const v=l*(.51+r()*.55+.25*(cy-y)/width)
    ctx.fillStyle='hsl('+(hue+19*r()-8*v)+', '+(28+18*r())+'%, '+(v*47)+'%)'
    ctx.beginPath();ctx.ellipse(x,y,3+r()*6,1.7+r()*2.3,a+.88,0,2*PI);ctx.fill()
   }
  }
 })
 map.anisotropy=1
 return map
}
const leaves=[82,101,70].map((h,i)=>customize(lambert(0xffffff,{
 map:spray(351+i*7,h),alphaTest:.39,side:T.DoubleSide
}),'canopy',`
 float v=st.y+.19*n(wp.xz*2.);
 float cluster=n(wp.xz*.47+wp.y*.22);
 diffuseColor.rgb*=vec3(1.04,.94,.93)*(.39+1.07*cluster);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.31,.58,.11))),.21);
 float dusting=smoothstep(.68,1.04,v+.15*n(wp.xy*4.));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.818,.93),snow*min(1.,dusting+.13));
`,`
 // Diffuse skylight and translucency prevent back-facing leaves going black.
 float back=pow(sat(dot(normalize(wp-cameraPosition),sunDir)),4.);
 vec3 transmission=vec3(1.23,1.,.52)*back*(1.-cloud)*.45;
 outgoingLight=outgoingLight*.86+diffuseColor.rgb*(vec3(.12,.15,.148)+
   (.089+v*.23+transmission)*mix(1.,.066,night))*mix(1.,.41,night);
`))
for(const mat of leaves)mat.userData.shelter=[.82,.155]
const bark=customize(lambert(0x655444),'bark',`
 vec2 barkUV=vec2(wp.x+wp.z,wp.y);
 float grainLine=fb(barkUV*vec2(13.,1.6));
 diffuseColor.rgb*=.24+1.1*grainLine+.54*n(barkUV*vec2(54.,5.));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.59,.655,.68),snow*.32);
`)
const trunk=new T.CylinderGeometry(.48,1,1,7,1,true)
const crown=new T.PlaneGeometry()
export function forest(start,len,add,beam){
 const r=rng(start+83624)
 const leaf=()=>leaves[r()<.19?2:r()<.48?1:0]
 for(const side of [-1,1]){
  for(let i=0;i<32;i++){
   const s=start+len*(i+r())/32
   const t=s%1440
   // The outside of the pass opens onto the valley.
   if(side<0&&((t>342&&t<680)||(t>1120&&t<1290)))continue
   if(side>0&&t>224&&t<295)continue
   const far=i%2===1
   const d=far?13+r()*12:7.33+r()*3.3
   const base=landPoint(s,d,side)
   if(base.y< -8)continue
   base.y-=.57
   const height=9.4+6.8*r()+(far?4:0)
   const fork=base.clone().add(V((r()-.5)*1.4,height*(.32+r()*.24),(r()-.5)*1.6))
   const radius=.117+r()*.21
   beam(bark,base,fork,radius,trunk)
   const mat=leaf()
   if(!far){
    // Break up the lower silhouette with smaller shoots on the trunk.
    for(let m=0;m<3;m++){
     const a=r()*PI*2
     const p=base.clone().lerp(fork,.38+.59*r())
     const tip=p.clone().add(V(cos(a)*1.64,1.35*r(),sin(a)*1.64))
     beam(bark,p,tip,.053,trunk)
     add(mat,tip,2.71,1.76,1,a,crown,r()-.5,.45)
    }
   }
   const count=far?4:7
   for(let j=0;j<count;j++){
    const a=(j+i)*2.4+.46*r(),u=j/(count-1),reach=(2.3+2.9*r())*(1-u*.81)
    const tip=fork.clone().add(V(cos(a)*reach,(.115+.47*u+r()*.15)*height,sin(a)*reach))
    // Let some upper branches reach across the road. Keep clearance
    // above the tall chase camera, even where the verge drops away.
    if(!far&&s>=0&&j===3&&sin(s*.062)>.03){
     const over=point(s+sin(a)*2,side*(1.61+2.09*r()),10.8+3.3*r())
     if(over.y>fork.y+1)tip.copy(over)
    }
    beam(bark,fork,tip,radius*(.21+.2*r()),trunk)
    const size=4.7+r()*4.3
    add(mat,tip,size,size*(.57+r()*.41),1,a,crown,r()-.5,.24+r()*.78)
    if(!far)add(mat,tip,size*.95,size*.66,1,a+1.57,crown,r()-.5,-.33-r()*.69)
   }
  }
  for(let j=0;j<110;j++){
   const s=start+len*r(),d=12+r()*41
   if(side<0&&s%1440>332&&s%1440<675)continue
   if(side>0&&abs(s%1440-264)<21&&d<25)continue
   const p=landPoint(s,d,side)
   if(p.y< -6)continue
   const w=4+r()*8.2
   p.y+=w*.32
   add(leaf(),p,w,w*1.42,1,r()*PI,crown,r()-.5)
  }
  // Shade-tolerant low growth and saplings close the gap beneath the canopy.
  for(let i=0;i<180;i++){
   const s=start+r()*len,t=s%1440,d=6.48+r()**1.6*12
   if(side>0&&t>232&&t<280)continue
   if(side<0&&t>342&&t<680&&d>8)continue
   const p=landPoint(s,d,side)
   const size=min((d-5.56)*1.65,1.16+(r()**2)*5*field(s*.087,d*.42))
   p.y+=size*.19
   const a=r()*PI,mat=leaf()
   add(mat,p,size*1.22,size,1,a,crown,r()-.5,.36)
   add(mat,p,size*1.28,size*.89,1,a+1.57,crown,r()-.5,-.45)
  }
 }
}

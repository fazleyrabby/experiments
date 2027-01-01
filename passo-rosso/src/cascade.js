import {T,U,glsl,V,abs,sin,cos,max,sqrt,clamp,rng,mesh,surface,customize,lambert,basic} from './core.js'
import {field} from './sky.js'
import {point} from './road.js'

const basalt=customize(lambert(0xffffff,{side:T.DoubleSide}),'basalt',`
 vec2 q=vec2(wp.z-.28*wp.x,wp.y);
 float grainRock=fb(q*5.6);
 float fissure=fb(vec2(q.x*.76,q.y*4.1+q.x*.74+grainRock*1.35));
 float moss=smoothstep(.37,.68,fb(q*.57)+grainRock*.4-.12);
 vec3 mineral=mix(vec3(.05,.052,.059),vec3(.266,.241,.204),fissure);
 vec3 lichen=mix(vec3(.025,.041,.016),vec3(.152,.202,.052),grainRock);
 diffuseColor.rgb=mix(mineral,lichen,moss)*(.3+grainRock*1.16+fissure*.25)*(1.-wet*.38);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.715,.799,.861),snow*smoothstep(.43,.78,fissure));
`)
const falling=customize(basic(0xffffff,{side:T.DoubleSide,transparent:true,depthWrite:false}),'fall',`
 float drop=st.y;
 float a=st.x+.009*sin(18.*drop+tick*2.)+.012*n(vec2(st.x*26.,drop*6.-tick));
 // Time to fall varies with the square root of the drop, stretching the
 // white water as it accelerates. Break the sheet into turbulent strands.
 float flow=sqrt(drop+.02)*2.-tick;
 float streak=fb(vec2(a*37.,flow*3.25));
 float foam=fb(vec2(a*178.,flow*8.5));
 float vein=fb(vec2(a*11.,flow*.53));
 float edge=1.-smoothstep(.29,.49,abs(a-.5)+.15*(.5-streak));
 float opacity=smoothstep(.29,.681,streak*.51+foam*.19+vein*.30);
 diffuseColor.a=edge*(.21+.79*opacity)*smoothstep(0.,.041,drop);
 diffuseColor.rgb=mix(vec3(.112,.242,.293),vec3(1.22,1.34,1.41),opacity*.72+foam*.33);
 diffuseColor.rgb*=mix(1.-.53*cloud,.084,night);
`)
const vapour=customize(basic(0xffffff,{side:T.DoubleSide,transparent:true,depthWrite:false}),'vapour',`
 float plume=fb(st*vec2(7.,3.)-vec2(tick*.17,tick*.72));
 float mask=1.-smoothstep(.05,.48,length(st-vec2(.5,.12)));
 diffuseColor.a=mask*(.27+plume*.64);
 diffuseColor.rgb=vec3(.81,.966,1.)*mix(1.-.46*cloud,.088,night);
`)

const pool=customize(basic(0xffffff,{side:T.DoubleSide}),'basin',`
 vec2 q=wp.xz;
 float ripple=fb(q*vec2(2.5,7.)+vec2(-tick*1.52,tick*.48));
 float wave=fb(q*vec2(4.,1.)+vec2(tick,-tick*.84));
 float white=smoothstep(.12,.6,ripple*.74+wave*.43-abs(st.x-.5)*.78-st.y*.21);
 diffuseColor.rgb=mix(vec3(.023,.134,.122),vec3(.68,.83,.88),white*white)*(1.-night*.93);
`)

// Ballistic spray at the impact line, then a lighter plume blown over
// the basin. All seeds are local to this section so a revisit is identical.
const sprayMist=new T.ShaderMaterial({
 uniforms:U,transparent:true,depthWrite:false,
 vertexShader:glsl+`
  attribute vec3 seed;
  varying float alpha;
  uniform float res;
  void main(){
   float fine=step(.67,seed.y);
   float life=fract(seed.x+tick*mix(1.37,.41,fine));
   vec3 p=position;
   p.x-=life*(.8+seed.z*2.1+fine*2.);
   p.z+=life*(seed.x-.5)*5.;
   p.y+=life*(1.-life)*6.7*seed.z+fine*life*2.4;
   vec4 q=viewMatrix*vec4(p,1.);
   gl_Position=projectionMatrix*q;
   gl_PointSize=clamp(res*mix(.045,.44+life*1.74,fine)/max(1.,-q.z),1.,146.);
   alpha=mix(.67,.087,fine)*sin(3.14159*life)*smoothstep(1.,4.,-q.z);
   if(detail<.5&&seed.x>.55)alpha=0.;
  }`,
 fragmentShader:glsl+`
  varying float alpha;
  void main(){
   float soft=1.-smoothstep(.06,.5,length(gl_PointCoord-.5));
   gl_FragColor=vec4(vec3(.87,.95,1.)*(1.-.42*cloud)*(1.-.88*night),alpha*soft);
  }`
})
function splash(group,mid){
 const r=rng(mid+13),points=[],seeds=[],geo=new T.BufferGeometry()
 for(let i=0;i<830;i++){
  const p=point(mid+10*(r()-.5),8.74+r(),.22)
  points.push(p.x,p.y,p.z);seeds.push(r(),r(),r())
 }
 geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
 geo.setAttribute('seed',new T.Float32BufferAttribute(seeds,3))
 geo.computeBoundingSphere();geo.boundingSphere.radius+=6
 const drops=new T.Points(geo,sprayMist)
 drops.renderOrder=3;drops.layers.set(1);group.add(drops)
}
export function cascade(group,start,add,stone,rockGeo){
 const r=rng(start+934)
 const mid=start+72
 splash(group,mid)
 const cliffHeight=s=>Math.pow(clamp(1-abs(s-mid+4)/39),.48)*(15.5+4*field(s*.17,1))
 const cols=130,rows=46
 const cut=surface(cols,rows,(u,v)=>{
  const s=mid-44+80*u
  const face=8.91+v*5.2+1.88*field(s*.35,v*5)+.65*field(s*1.61,15*v)
  const ledge=cliffHeight(s)*v-1.5+.33*field(s*.41,v*16)
  return point(s,face+max(0,v-.90)*83,ledge-max(0,v-.92)*130).toArray()
 })
 const cliff=mesh(group,cut,basalt)
 cliff.castShadow=cliff.receiveShadow=true
 // Embed each outcrop in an actual face vertex. The ridgeline and
 // the slope vary independently on each bend.
 for(let i=0;i<196;i++){
  const col=10+Math.floor(107*r()),row=4+Math.floor(35*r()**1.6)
  const p=V().fromBufferAttribute(cut.attributes.position,row*(cols+1)+col)
  const size=.45+1.53*r()
  if(abs(col/cols*80-44)<6||p.y<0)continue
  add(stone,p,size*.77,size*(.27+.33*r()),size*1.57,r()-.5,rockGeo,r()*.42-.14)
 }
 mesh(group,surface(36,6,(u,v)=>point(mid+22*(u-.5),6.35+6.1*v,.106).toArray()),pool)
 for(let i=0;i<50;i++){
  const s=mid+21*(r()-.5),size=.26+.47*r()
  add(stone,point(s,6.75+.37*r(),.09),size,size*.68,size*1.43,r(),rockGeo)
 }
 for(let j=0;j<3;j++){
  const offset=[0,3.25,-3.45][j]
  const width=[7.3,3.9,3.4][j]
  const water=surface(24,36,(u,v)=>{
   const s=mid+offset+(u-.5)*width*(.83+.47*v)
   const x=15.5-7.63*sqrt(v)+.23*cos(u*21+j)+.87*j
   const y=cliffHeight(s)*.85*(1-v)-.58
   return point(s,x,y).toArray()
  })
  mesh(group,water,falling).renderOrder=1
 }
 for(let j=0;j<2;j++){
  mesh(group,surface(22,1,(u,v)=>point(mid+17*(u-.5),7.1+j*1.71+.68*sin(u*5),v*(6.4+j*3)-.86).toArray()),vapour).renderOrder=2
 }
}

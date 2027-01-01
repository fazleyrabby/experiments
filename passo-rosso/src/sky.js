import {T,clamp,sin,cos,PI,abs,floor,min,max,lerp,V,C,mesh,U,surface,glsl} from './core.js'

const hash=(i,j)=>{let h=Math.imul(i,374761393)+Math.imul(j,668265263);h=Math.imul(h^h>>>13,1274126177);return ((h^h>>>16)>>>0)/4294967296}
export function field(x,y){
 const i=floor(x),j=floor(y)
 let a=x-i,b=y-j;a*=a*(3-2*a);b*=b*(3-2*b)
 return lerp(lerp(hash(i,j),hash(i+1,j),a),lerp(hash(i,j+1),hash(i+1,j+1),a),b)
}
function height(x,y){
 let h=0,w=.58,a=x*.007,b=y*.007
 for(let k=0;k<8;k++){
  const r=1-abs(field(a,b)*2-1)
  h+=r*r*w;w*=.49;[a,b]=[a*1.89+b*.71+13,b*1.89-a*.71+7]
 }
 return h
}
const vert=`
 varying vec3 pt;
 void main(){
  pt=position;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`
export function mountains(scene){
 const group=new T.Group();scene.add(group)
 const sky=mesh(group,new T.SphereGeometry(2600,48,24),new T.ShaderMaterial({
  uniforms:U,side:T.BackSide,depthWrite:false,vertexShader:vert,
  fragmentShader:glsl+`
   varying vec3 pt;
   void main(){
    vec3 d=normalize(pt);
    float y=max(d.y,0.),s=sat(dot(d,sunDir));
    vec3 blue=mix(vec3(.74,1.01,1.3),vec3(.058,.248,.61),pow(sat(y*1.7),.41));
    blue+=vec3(.73,.45,.18)*pow(s,10.)+vec3(2.2,1.4,.83)*pow(s,165.);
    vec3 deep=mix(vec3(.047,.076,.151),vec3(.001,.003,.014),pow(sat(y*1.45),.47));
    float star=texture2D(grain,floor(d.xy*860.+d.z*390.)/512.).g;
    deep+=step(.996,star)*.77*smoothstep(.14,.66,y);
    blue=mix(blue,mix(vec3(1.95,.64,.2),vec3(.095,.171,.386),smoothstep(.0,.72,y))+vec3(3.2,1.22,.34)*pow(s,18.),golden);
    vec3 col=mix(blue,deep,night);
    col+=mix(vec3(14.,10.,6.),vec3(.92,1.1,1.3),night)*smoothstep(.99984,.99992,s);
    col+=night*vec3(.24,.36,.5)*pow(s,200.);
    vec2 p=d.xz/(y+.045)*2.+tick*.014;
    float q=fb(p*.83);
    float a=fb(p*2.8+q*2.);
    float b=fb(p*7.+a);
    float v=.54*q+.32*a+.14*b;
    float cover=smoothstep(.534-cloud*.38,.679-cloud*.22,v);
    vec3 vapor=mix(vec3(2.,1.94,1.85),vec3(.59,.74,.91),smoothstep(.48,.69,v));
    vapor*=mix(1.,.16+.56*(1.-v),cloud);
    vapor*=mix(vec3(1.),vec3(.021,.036,.069),night);
    vapor*=mix(vec3(1.),vec3(1.25,.53,.32),golden);
    col=mix(col,vapor,cover);
    gl_FragColor=vec4(mix(mist,col,smoothstep(-.025,.125,d.y)),1.);
   }`
 }))
 sky.renderOrder=-12
 const geo=surface(720,150,(u,v)=>{
  const a=(u-.5)*PI*2,r=390+v*1230,x=sin(a)*r,z=-cos(a)*r
  const k=field(x*.002,z*.002),f=height(x+39*k,z+56*k)
  const m=(.83+.35*cos(5*a+1.1)+.11*sin(11*a))*(.65+.33*sin(a*3-1.35+v*6))
  const h=(v<.06? v/.06:1)*(55+(k*.63+f*.63)*r*.59*m+100*f)-64
  // Lower foothills reveal the isolated summit over the reservoir.
  const gap=clamp((abs(a+.614)-.19)*2.4)
  return [x,h*(.128+.225*gap*gap)-47*clamp(1-v/.06),z]
 },true)
 mesh(group,geo,new T.ShaderMaterial({uniforms:U,side:T.DoubleSide,vertexShader:vert,fragmentShader:glsl+`
  varying vec3 pt;
  void main(){
   vec3 N=normalize(cross(dFdx(pt),dFdy(pt)));
   vec2 q=pt.xz*.13+pt.y*vec2(.047,.13);
   float k=fb(q*.38),f=fb(q*2.53);
   float light=sat(dot(N,sunDir)+f*.43-.23);
   float h=pt.y+k*47.+f*16.-108.+snow*126.;
   float cap=smoothstep(0.,110.,h)*smoothstep(.53,.72,N.y*.71+f*.43+.12*k+snow*.15);
   vec3 rock=mix(vec3(.035,.083,.085),vec3(.221,.196,.179),smoothstep(10.,138.,h+snow*105.))*(.42+1.1*k);
   rock=mix(rock,vec3(.95,1.,1.07),cap);
   rock*=mix(vec3(.32,.461,.672)+vec3(1.39,1.16,.87)*light*(1.-cloud*.88),vec3(.021,.042,.078)*(.54+light),night);
   float haze=1.-exp(-length(pt)*(.00076+cloud*.0019)*exp(-max(0.,pt.y)*.003));
   haze+=.09*(1.-smoothstep(20.,155.,pt.y+fb(q*.04)*55.));
   gl_FragColor=vec4(mix(rock,mist,sat(haze)),1.);
  }`}))
 // Radial gullies run down from the caldera. Keep the whole peak on
 // the distant side of the surrounding ridges.
 const cone=surface(266,92,(u,v)=>{
  const a=u*PI*2,r=39+v*985
  const x=sin(a)*r,z=cos(a)*r
  const foot=1-v
  const channel=(field(sin(a)*38+v*2,cos(a)*38+v*3)-.5)*25
  const rock=(height(x*2,z*2)-.42)*24
  const h=414*foot**1.65+(channel+rock)*(.35+sin(v*PI)*.79)-15-65*clamp((v-.9)*10)
  return [x-1221,h,z-1735]
 },true)
 mesh(group,cone,new T.ShaderMaterial({uniforms:U,side:T.DoubleSide,vertexShader:vert,fragmentShader:glsl+`
  varying vec3 pt;
  void main(){
   vec3 norm=normalize(cross(dFdx(pt),dFdy(pt)));
   vec2 p=pt.xz+vec2(1221.,1735.);
   float chute=fb(normalize(p)*110.+p*.017);
   float white=smoothstep(241.,322.,pt.y+128.*(chute-.5)+snow*180.+31.*fb(p*.27));
   float sun=sat(dot(sunDir,norm)*.83+.29);
   vec3 rock=mix(vec3(.058,.104,.188),vec3(1.38,1.5,1.6),white)*(.39+.76*sun);
   float haze=sat(.74-.00141*pt.y+cloud*.59);
   gl_FragColor=vec4(mix(rock*(1.-night*.944),mist,haze),1.);
  }`}))
 return group
}

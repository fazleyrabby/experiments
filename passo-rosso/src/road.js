import {T,PI,clamp,sin,cos,exp,abs,max,min,sqrt,pow,lerp,V,C,customize,lambert,U,surface,mesh} from './core.js'
import {pavingMap} from './paving.js'
import {field} from './sky.js'

import {bend,slope,grade,shoulder,roadFrame,curvature} from './math.js'
export {bend,slope,grade}
export function point(s,x=0,lift=0,path=0){
 const [X,Y,Z]=roadFrame(s,x,path)
 return V(X,Y+lift,Z)
}
export function bank(s,r,side){
 const d=max(0,r-5.53),k=field(s*.024,r*.047),j=field(s*.092,r*.151)
 const rise=side===1?.68+.5*sin(.011*s+2)+.17*cos(.022*s):.24+.53*sin(.009*s-.88)
 const fall=side<0?-.325:0
 const pool=side>0&&s>0?clamp((11-abs(s%1440-264))*.32)*clamp((d-.74)*1.6)*clamp((8-d)*.56):0
 return -.044+min(d,3)*.033-2.6*pool+(max(0,d-1.58)*(rise*(.42+k*1.17)+fall)+min(d,2)*(.22*j+.15*k-.19))*(1-.59*clamp((d-12)/65))+.077*(field(r*.81,s*.71)-.5)
}
export function landPoint(s,r,side){
 let h=bank(s,r,side)
 const t=s%1440
 if(t>=576&&t<=672)h=lerp(h,-.105,clamp((48-abs(t-624))/11)*clamp((31-r)/9))
 const p=point(s,(min(r,16)+shoulder(s))*side,h>0?h/(1+max(0,r-50)*.009):h)
 p.x+=side*max(0,r-16)
 // Blend the outer shore into the lake before the fogged edge of the strip.
 if(side<0&&r>113)p.y=lerp(p.y,-23,clamp((r-113)/68))
 return p
}
U.aggregate={value:pavingMap()}
U.mirror={value:null}
U.refMatrix={value:new T.Matrix4()}
const asphalt=customize(lambert(0xffffff,{side:T.DoubleSide}),'asphalt',`
 float x=st.x,s=st.y;
 float apron=profile.x,turn=abs(profile.y);
 float station=mod(s,1440.);
 float covered=step(1344.,station)*step(0.,s);
 float shoulderWidth=apron;
 if(profile.z==2.&&station>=672.&&station<1344.&&s>0.){
  x-=sign(x)*apron;
  apron=0.;
 }
 float D=abs(x);
 vec2 uv=vec2(x,s),q=uv*vec2(1.6,.44);
 float low=fb(q*.447),t=fb(q*3.);
 // Two scales of pale aggregate in a dark tar binder, with broad patches
 // of resurfacing and rubber polished into the two wheel paths.
 // Larger stones in the unsealed lakeside stretch. The second sample
 // runs across the first to keep the gravel from visibly repeating.
 float gravel=profile.z==-1.?1.-smoothstep(75.,89.,abs(station-1010.)):0.;
 vec4 gritA=texture2D(aggregate,uv*.46);
 vec4 gritB=texture2D(aggregate,mat2(.8,.6,-.6,.8)*uv*.184);
 vec4 mineral=mix(gritA,gritB,.15+.68*gravel);
 float chips=mineral.b,stone=n(uv*39.);
 float dust=fb(uv*11.);
 float gritMask=smoothstep(.42,.72,stone*.6+chips*.4);
 float pathCentre=2.41+.16*sin(.107*s)+.085*sin(.34*s);
 float tire=abs(abs(D-pathCentre)-.87);
 float path=1.-smoothstep(.038,.64,tire+low*.38-.21);
 float groove=fb(vec2(x*23.,s*.3));
 float ripple=n(uv*vec2(6.,1.7)+low*.51);
 float resurfaced=smoothstep(.32,.36,low+.086*(t-.5)+.053*ripple);
 float scuff=fb(vec2(64.*x+.84*low,s*.63));
 float tone=.119+.021*gritMask+(chips-.45)*.107+(stone-.5)*.038+(dust-.5)*.059
            +(t-.5)*.064+(low-.5)*.106+(groove-.5)*.043;
 tone*=.78+.16*resurfaced+.095*ripple;
 tone*=1.-path*(.143+.161*groove+.28*(scuff-.5));
 tone*=.94+.12*smoothstep(.25,.75,t);
 float mark=abs(abs(x-1.6*sin(s*.041)-1.34)-.81);
 tone*=1.-.33*(1.-smoothstep(.069,.166,mark+groove*.06))*smoothstep(.15,.73,sin(s*.115)+low*.42);
 float seam=abs(fract((s+.32*fb(uv*.92))*.031)-.5);
 float split=abs(x-3.7*sin(s*.061)+.48*low+.091*dust+.21*fb(uv*3.));
 float joint=min(seam*32.,split+max(0.,.43-t));
 float tar=1.-smoothstep(.008,.025+min(.16,fwidth(x)),joint);
 tone*=1.-.68*tar*(1.-smoothstep(12.,65.,length(wp-cameraPosition)));
 // Saw-cut patch edges, bitumen in the joint and fine edge spalling.
 float repairId=floor((s+13.)/43.);
 float offset=n(vec2(repairId,81.));
 vec2 patchD=abs(vec2(x-(offset-.5)*7.2,mod(s+13.,43.)-19.))
             -vec2(.41+.78*offset,2.+offset*6.);
 float join=max(patchD.x,patchD.y)+.028*(dust+chips-1.);
 float filterWidth=.013+min(.23,fwidth(join));
 float repair=step(.37,offset)*(1.-smoothstep(4.6,5.,D));
 tone*=1.-repair*(.24*(1.-smoothstep(-filterWidth,filterWidth,join))
       +.49*(1.-smoothstep(.009,.013+filterWidth,abs(join)))*(.015/filterWidth));
 float grit=smoothstep(4.93,5.67,D-apron+dust*.36);
 vec3 paving=mix(vec3(.88,.91,.98)*tone,vec3(.163,.151,.115)*(dust+stone+.14),grit);
 // Pigmented high-friction pavement on the outside lane. Approach bands
 // and rumble strips use road station, keeping them square to the bend.
 float band=abs(fract(s*.3333)-.5);
 float stripe=1.-smoothstep(.121,.134+min(.27,fwidth(s)*.2),band);
 float outside=1.-smoothstep(-.19,-.11,x*sign(profile.y));
 float pigment=smoothstep(.006,.009,turn)*mix(stripe,1.,smoothstep(.011,.013,turn));
 float red=outside*pigment*(1.-smoothstep(4.88,4.96,D))*smoothstep(.21,.46,dust+stone*.11);
 paving=mix(paving,vec3(1.94,.33,.239)*tone,red*.79);
 float aa=min(.12,fwidth(x)*.54+.002);
 float middle=(1.-smoothstep(.067-aa,.067+aa,D))*(1.-smoothstep(1.,17.,apron));
 float edge=1.-smoothstep(.084-aa,.084+aa,abs(D-apron-4.98));
 float kerb=smoothstep(.0048,.0072,turn)*smoothstep(5.08,5.12,D)*(1.-smoothstep(5.51,5.55,D));
 vec3 block=mix(vec3(.52,.022,.009),vec3(.68,.67,.63),smoothstep(-.06,.06,sin(s*2.42)));
 paving=mix(paving,block*tone*6.*(.69+.31*smoothstep(.0,.19,abs(sin(s*2.42)))),kerb);
 if(apron>17.){
   float radius=length(vec2(x,s+144.));
   float ring=abs(mod(radius+5.,10.)-5.);
   edge=max(edge,(1.-smoothstep(.08,.12,ring))*step(radius,21.)*.64);
   tone*=1.-.45*smoothstep(.17,1.,groove+stone*.2)*(1.-smoothstep(.2,.65,abs(mod(radius+5.6,10.)-5.)));
   paving=vec3(.91,.95,1.)*tone;
 }
 float worn=sat(smoothstep(.197,.536,dust*.48+stone*.29+chips*.24)-.38*tar);
 worn*=1.-.72*smoothstep(.46,.85,gritB.a)*(1.-smoothstep(.22,.39,chips));
 worn*=.8+.2*smoothstep(.19,.53,ripple+.19*scuff);
 vec3 color=mix(paving,vec3(.9,.41,.044),middle*worn);
 color=mix(color,vec3(.82,.805,.76),edge*worn);
 if(s>0.&&shoulderWidth>0.&&station<672.){
   float parking=(1.-smoothstep(.04,.08,abs(mod(s+1.7,3.4)-1.7)))*smoothstep(6.7,7.,D);
   color=mix(color,vec3(.83,.84,.76),parking*worn);
 }
 float ice=snow*(1.-smoothstep(32.,44.,abs(station-526.)))*step(0.,s);
 float stones=smoothstep(.53,.81,stone*.64+dust*.36);
 vec3 ochre=mix(vec3(.256,.174,.105),vec3(.57,.429,.271),low+.22*(t-.5));
 color=mix(color,ochre*(.14+stone*.71+chips*.47+dust*.63+stones*.51)*(1.-path*.47-.23*groove),gravel);
 float rut=abs(abs(D-2.17+.11*sin(s*.28)+.04*sin(s*1.17))-.876);
 float packed=1.-smoothstep(.09,.34,rut+.04*(t+groove-1.));
 float shade=profile.z==1.?1.:profile.z==-1.?.08:smoothstep(-.46,.90986,sin(.022*s-1.7));
 float falls=(1.-smoothstep(9.,29.,abs(mod(s,1440.)-264.)))*smoothstep(-1.4,3.6,x)*step(0.,s);
 float poolMask=smoothstep(.81,1.63,sin(.131*s+sin(.47*x)*1.7)+cos(.77*x-.061*s));
 float water=max(max(wet,residual*(.15+.85*shade)),.46*falls)*(1.-snow);
 float pooling=max(poolMask,.98*falls);
 water*=(.8+.2*pooling)*(1.-covered)*(1.-gravel*.73);
 float tread=smoothstep(.3,.7,fract(s*9.+rut*6.))*packed*(1.-smoothstep(7.,15.,length(cameraPosition-wp)));
 float slush=clamp(.94+.07*low+.063*dust-packed*(.46+.26*groove)-tread*.114,.11,1.);
 color=mix(color,paving*.61,snow);
 diffuseColor.rgb=mix(color*(1.-water*.55),vec3(.79,.883,1.)*(.76+t*.35+dust*.17),slush*snow*(1.-covered));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.22,.33,.46)*(.86+.27*low),ice);
`,`
 vec3 E=normalize(cameraPosition-wp);
 vec3 baseN=normalize((vec4(normal,0.)*viewMatrix).xyz);
 // Derive the road frame from the UV gradient, including bends and grade.
 vec3 across=normalize(dFdx(wp)*dFdy(s)-dFdy(wp)*dFdx(s));
 across*=sign(dFdx(x)*dFdy(s)-dFdy(x)*dFdx(s));
 vec3 along=cross(baseN,across);
 vec2 slopes=mix(gritA.rg-.502,mat2(.8,-.6,.6,.8)*(gritB.rg-.502),.15+.68*gravel);
 float reliefScale=(.76+gravel*.49)*(1.-.42*path)*(1.-.8*water)*(1.-.82*snow);
 vec3 localNormal=normalize(baseN+(across*slopes.x+along*slopes.y)*reliefScale
                  +across*(groove-.5)*.067+along*(dust-.5)*.081);
 float sunlight=sat(reflectedLight.directDiffuse.g/max(.003,diffuseColor.g)*1.66);
 vec3 R=reflect(-E,localNormal);
 float distanceToEye=length(cameraPosition-wp);
 float pools=mix(smoothstep(.38,.59,low*.62+t*.24+dust*.14),1.,pooling);
 vec4 proj=refMatrix*vec4(wp,1.);
 vec2 uvRef=proj.xy/proj.w*.5+.5;
 vec2 warp=vec2(stone-.5,(dust-.5)*4.+(chips-.5)*2.+(low-.5)*2.);
 if(wet>.01&&detail>.5&&pooling>.08&&distanceToEye<29.){
  vec2 cell=wp.xz*2.18;
  float seed=n(floor(cell));
  vec2 drop=fract(cell)-.5+vec2(seed-.5,n(floor(cell)+11.)-.5)*.34;
  float age=fract(tick*1.63+seed*64.);
  float ring=(length(drop)-age*.34)*58.;
  uvRef+=drop*sin(ring)*exp(-abs(ring)*.46)*.13*(1.-age)*wet*pooling;
 }
 uvRef+=warp*(.003+.006*(1.-pools))+localNormal.xz*.087;
 vec3 reflected=texture2D(mirror,clamp(uvRef,.001,.999),1.3-pools).rgb;
 float fres=pow(sat(1.-dot(E,baseN)),3.);
 // Wet and polished tracks are smoother than the surrounding aggregate.
 float relief=(dust-.5)*.14+(stone-.5)*.092+(chips-.45)*.23;
 outgoingLight*=1.+sunlight*dot(localNormal-baseN,sunDir)*.85;
 outgoingLight*=1.+relief*(1.-water*.8)*(1.-snow*.86)*(1.-path*.54);
 float polish=.19+.44*path+.12*groove+.32*(1.-mineral.a);
 outgoingLight+=vec3(.58,.77,1.)*fres*polish*.029*(1.-night)*(1.-water);
 outgoingLight=mix(outgoingLight,reflected,(water*(.14+.58*fres)*(.41+.59*pools)+snow*(.123+.35*packed)*fres)*sat(1.-distanceToEye/113.));
 outgoingLight+=vec3(1.2,.81,.42)*pow(sat(dot(R,sunDir)),36.)*(.021+water*.36)*sunlight*(1.-cloud)*(1.-night);
 float gloss=water*pools+snow*packed;
 float rough=mix(12.+36.*polish,145.,gloss);
 outgoingLight+=vec3(1.,.84,.61)*pow(sat(dot(R,sunDir)),rough)*(.041+gloss*2.)*sunlight*(1.-cloud)*(1.-night);
 outgoingLight=mix(outgoingLight,reflected,ice*.46);
 if(covered>.5)outgoingLight=diffuseColor.rgb*(vec3(.25,.25,.29)+vec3(1.,.72,.46)*(.48+.27*cos(station*1.0472)));
 float lit=max(covered,max(night,water*.39));
 for(int i=0;i<6;i++){
   vec3 pose=cars[i];
   vec2 d=wp.xz-pose.xy;
   if(dot(d,d)>1900.) continue;
   vec2 dir=vec2(sin(pose.z),-cos(pose.z));
   float a=dot(d,dir),b=abs(dot(d,vec2(-dir.y,dir.x)));
   vec2 gap=max(vec2(b,abs(a))-vec2(.76,1.78),vec2(0.));
   float occ=dot(gap,gap);
   outgoingLight*=1.-.93*exp(-occ*6.);
   outgoingLight*=1.-.61*exp(-occ*1.16);
   vec2 patchDist=vec2(b-.88,abs(a)-1.34);
   outgoingLight*=1.-.91*exp(-dot(patchDist*vec2(24.,11.),patchDist));
   float reach=max(a-1.67,0.);
   float cone=1.-smoothstep(.31,1.,abs(b-.71)/(.5+.293*reach));
   float hot=exp(-pow(abs(b-.62)/(.67+reach*.089),2.));
   float headlights=smoothstep(.22,3.,reach)*exp(-reach*.058)*cone*(.59+hot);
   headlights*=1.-smoothstep(28.,41.,reach+3.*sin(.75*b));
   outgoingLight+=mix(color,vec3(.9),snow*.58)*vec3(1.,1.,1.04)*headlights*lit*1.84;
   float behind=max(-a-2.,0.);
   float trail=exp(-abs(b-.735)*5.4-max(0.,behind+warp.y*.43)*.45)*smoothstep(1.84,2.34,-a);
   outgoingLight+=vec3(1.,.012,.003)*trail*(water*.52+.095*night+.012)*(i==0?1.+brake:1.);
 }
 if(station>=576.&&station<672.&&s>0.){
  vec2 pool=vec2(abs(x)-12.82,mod(station,24.)-12.);
  outgoingLight+=vec3(1.,.47,.17)*exp(-dot(pool,pool)*.048)*(.33+.36*water)*(night+.34*golden);
 }
 float lamp=abs(mod(s+24.,48.)-24.);
 outgoingLight+=vec3(1.,.497,.19)*night*exp(-lamp*lamp*.032-(x-3.7)*(x-3.7)*.054)*(.21+water*.12);
`,'uniform float residual; uniform sampler2D aggregate; uniform sampler2D mirror; uniform mat4 refMatrix;\n')
const setupAsphalt=asphalt.onBeforeCompile
asphalt.onBeforeCompile=shader=>{
 setupAsphalt(shader)
 shader.vertexShader='attribute vec3 roadData; varying vec3 profile;\n'+shader.vertexShader.replace('localP=position;', 'profile=roadData; localP=position;')
 // HDR alpha above 1 marks a wet surface for the screen-space pass.
 shader.fragmentShader='varying vec3 profile;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',
  '#include <opaque_fragment>\n gl_FragColor.a=1.+water*(.3+.7*pools);')
}
export const earth=customize(lambert(0xffffff,{side:T.DoubleSide}),'earth',`
 vec2 q=wp.xz+wp.y*vec2(.61,.48);
 float fine=fb(q*5.),k=fb(q*.46),chips=fb(q*19.);
 float stratum=fb(vec2(wp.z*.6,wp.y*3.3+k*3.+wp.z*.33));
 float grass=smoothstep(.34,.62,k*.74+fine*.45+st.x*.41);
 vec3 base=mix(vec3(.24,.188,.134)*(.59+k*.78),mix(vec3(.023,.058,.016),vec3(.163,.195,.052),k),grass);
 float ledge=smoothstep(.13,.35,length(vec2(dFdx(wp.y),dFdy(wp.y)))/(.001+length(dFdx(wp))+length(dFdy(wp))));
 base=mix(base,vec3(.132,.132,.106)*(.25+stratum*1.52),ledge);
 base*=.32+.64*fine+.55*chips+.22*stratum;
 base*=mix(.39,1.,smoothstep(-8.74,-7.46,wp.y+k*.38));
 diffuseColor.rgb=mix(base*(1.-.37*wet),vec3(.81,.897,1.)*(.54+.35*fine+.43*k),snow*(1.-ledge*.45));
`)
asphalt.userData.ground=earth.userData.ground=true
export const widths=[5.46,5.8,6.3,7,7.6,8.4,9.3,10.1,11.3,12.5,14,16,18,21,24,28,34,40,48,58,70,90,120,160,210,280,380]
const concrete=lambert(0x77767a,{side:T.DoubleSide})
export function pavement(group,start,len,roads,path=0){
 // The bridge and the approach share identical edge samples. The deck
 // follows those samples instead of using flat, overlapping box segments.
 const nx=24,ny=len*2
 const roadGeo=surface(nx,ny,(u,v)=>{
  const s=start+v*len
  return point(s,(2*u-1)*(5.6+shoulder(s,path)),0,path).toArray()
 })
 const uv=roadGeo.attributes.uv,data=new T.BufferAttribute(new Float32Array(uv.count*3),3)
 roadGeo.setAttribute("roadData",data)
 for(let j=0;j<=ny;j++){
  const s=start+j*.5,w=shoulder(s,path),k=curvature(s,path)
  for(let i=0;i<=nx;i++){
   uv.setXY(j*(nx+1)+i,(2*i/nx-1)*(5.6+w),s)
   data.setXYZ(j*(nx+1)+i,w,k,path)
  }
 }
 const road=mesh(group,roadGeo,asphalt)
 road.receiveShadow=true;roads.push(road)
}
export function terrain(group,start,len,roads,bridge){
 pavement(group,start,len,roads)
 const ny=len*2
 if(bridge){
  const cross=[[-6.54,-.92],[-6.54,-.035],[-5.57,-.035],[-5.57,-.23],[5.57,-.23],[5.57,-.035],[6.54,-.035],[6.54,-.92],[-6.54,-.92]]
  const slab=mesh(group,surface(cross.length-1,ny,(u,v,i)=>point(start+len*v,...cross[i]).toArray()),concrete)
  slab.receiveShadow=true;roads.push(slab)
  // Join both terraced banks to the submerged bed. Anchor the upper
  // boundary to the actual land mesh, including its precise sample spacing.
  for(const side of [-1,1]){
   const shore=mesh(group,surface(widths.length-1,len,(u,v,i)=>{
    const s=start+v*len,r=widths[i]
    const p=landPoint(s,r,side)
    if(v>0&&v<1){
     const ridge=field(r*.125,s*.123)
     const drop=sin(v*PI)**1.19
     const bay=clamp((r-12)/62)
     // Keep the hillside sloping down to the water, away from the deck.
     const bed=side>0?lerp(-21,-6+ridge*11,bay):-23
     p.y=lerp(p.y,bed,min(1,drop*(1.18+.42*ridge)))
    }
    return p.toArray()
   },side<0),earth)
   shore.receiveShadow=true;shore.userData.riverbank=side
  }
  return
 }
 for(const side of [-1,1]){
  const o=mesh(group,surface(widths.length-1,len,(u,v,i)=>landPoint(start+v*len,widths[i],side).toArray(),side<0),earth)
  o.receiveShadow=true
 }
}

import {T,customize,lambert} from './core.js'

// The probe contains scene-linear light. Keep the base coat, metallic
// flake and clear layer separate so grazing light doesn't bleach the paint.
const probe='uniform samplerCube probe;\n'
// The paint and glazing of each car share an independent set of
// uniforms. Traffic without persistent state uses the current weather.
export function lacquer(color,glass=false,finish={layers:{value:new T.Vector4()},runoff:{value:-1}}){
 const mat=new T.MeshPhongMaterial({color,side:T.DoubleSide,shininess:glass?145:52,specular:glass?0x414141:0x232323})
 customize(mat,glass?'smokedGlass':'metallic','',`
   float film=runoff<0.?wet:layers.z;
   float powderLoad=runoff<0.?snow:layers.w;
   vec3 eye=normalize(wp-cameraPosition);
   vec3 N=normalize((vec4(normal,0.)*viewMatrix).xyz);
   float facing=sat(dot(-eye,N));
   float f=pow(1.-facing,4.6);
   vec3 r=reflect(eye,N);
   vec2 uv=localP.xy+localP.z*vec2(.459,.812);
   float fleck=n(uv*530.);
   float mottling=fb(uv*8.);
   vec3 delta=wp-carPos-vec3(0.,1.12,0.);
   vec3 ray=normalize(r+delta*(.069/(1.+.017*dot(delta,delta))));
   vec3 env=textureLod(probe,ray,${glass?'.22':'.64'}+film*.14).rgb;
   vec3 broad=textureLod(probe,ray,3.25).rgb;
   vec3 road=vec3(.072,.074,.084)*(1.-night*.88)*(1.-wet*.67);
   env=mix(env,road,smoothstep(.04,.32,-r.y)*.94);
   broad=mix(broad,road,smoothstep(.07,.47,-r.y));
   float sunlit=sat(length(reflectedLight.directDiffuse)/max(.002,length(diffuseColor.rgb))*1.73);
   float l=sat(dot(r,sunDir));
   float direct=sunlit*(1.-cloud)*(1.-night);
   // Diffuse fill falls away under the belt and along the wheel returns.
   float occlusion=.31+.69*smoothstep(.05,.812,localP.y);
   float opening=length(vec2(abs(localP.z)-1.34,localP.y-.354));
   occlusion*=.72+.28*smoothstep(.408,.498,opening);
   ${glass?`
    outgoingLight=outgoingLight*.25+env*vec3(.71,.79,.84)*(.108+.61*f);
   `:`
    vec3 base=diffuseColor.rgb;
    vec3 deep=base*(.4+.6*base);
    float edge=1.-facing;
    // The pigment is darker when viewed along the panel. A second,
    // wider lobe catches the reflected horizon around the shoulders.
    outgoingLight*=mix(vec3(.68)+.095*base,vec3(.24)+.32*base,edge);
    outgoingLight*=.96+.08*mottling;
    outgoingLight+=broad*deep*(.075+.128*edge+.109*fleck);
    outgoingLight+=pow(l,62.)*(.71+3.*fleck)*base*direct;
    outgoingLight=mix(outgoingLight,env,.063+.026*film+.815*f);
    outgoingLight+=env*.084*edge;
    float shoulder=smoothstep(-.06,.08,r.y)*(1.-smoothstep(.085,.42,r.y));
    outgoingLight+=shoulder*env*.072;
    // Fine road spray sticks preferentially to the sill behind each tire.
    float spray=smoothstep(.34,.9,abs(localP.x))*(1.-smoothstep(.14,.55,localP.y));
    float residue=spray*smoothstep(.48,.78,.48*mottling+.52*n(uv*160.));
    if(layers.x+layers.y>.001){
     vec2 panel=vec2(localP.z+localP.x*.74,localP.y);
     float grainy=n(panel*219.);
     float grit=fb(panel*vec2(37.,66.));
     float rear=smoothstep(1.86,2.25,localP.z);
     float wheel=smoothstep(.71,.96,abs(localP.x))*(1.-smoothstep(.4,.81,opening));
     float low=1.-smoothstep(.12,.91,localP.y+.24*(mottling-.5));
     float splash=sat(.18*rear+.43*wheel+.82*low+.23*spray);
     float speck=smoothstep(.62,.78,grit*.62+.38*grainy+.15*mottling);
     float dirt=layers.x*(.17+.56*speck+.38*grit)*splash;
     float mud=layers.y*splash*(.22+1.32*speck+.65*grit);
     vec3 earth=mix(vec3(.30,.198,.104),vec3(.088,.046,.018),max(film,layers.y));
     outgoingLight=mix(outgoingLight,earth*(.26+.79*direct+.19*grainy)*(1.-.9*night),sat(dirt+mud));
    }
    outgoingLight*=1.-.14*residue;
    outgoingLight*=occlusion;
   `}
   outgoingLight+=pow(l,780.)*vec3(6.,5.1,4.3)*direct;
   if(film>.001){
    // Randomly placed spherical caps refract the probe. Fade sub-pixel beads.
    // Project gravity on the sides and airflow toward the rear on
    // horizontal panels. Vary velocity by trail to avoid a moving grid.
    float flow=runoff<0.?tick*.08:runoff;
    vec2 drops=vec2(localP.x+.48*localP.z,localP.y-.69*localP.z);
    float lane=n(vec2(floor(drops.x*26.),13.));
    vec2 tile=drops*83.;
    tile.y+=flow*(.34+1.61*lane);
    vec2 id=floor(tile);
    vec2 p=fract(tile)-.5+(vec2(n(id),n(id+91.))-.5)*.52;
    float radius=.064+.152*n(id+54.);
    float d=length(p)/radius;
    float aa=max(.11,length(fwidth(tile))*.62);
    float bead=(1.-smoothstep(1.-aa,1.+aa,d))*smoothstep(.26,.51,n(id+13.))*(1.-smoothstep(.43,1.74,aa));
    vec3 glint=textureLod(probe,normalize(ray+vec3(p/radius,.08)),1.3).rgb;
    float tail=(1.-smoothstep(.02,.095,abs(p.x)))*smoothstep(.01,.17,p.y)*(1.-smoothstep(.19,.41,p.y));
    float trail=tail*lane*(1.-smoothstep(.29,1.,aa));
    outgoingLight=mix(outgoingLight,outgoingLight*.47+glint*.25+vec3(.071)*smoothstep(.4,.97,d),film*(bead*.52+trail*.27));
   }
   if(powderLoad>.001){
    // Separate noise domains for the roof and sides prevent streaks on
    // steep surfaces. Only flat panels and exposed arch lips retain snow.
    float top=smoothstep(.44,.985,N.y);
    float side=smoothstep(.72,.98,abs(localP.x));
    float arch=side*(1.-smoothstep(.408,.518,opening));
    float slush=side*(1.-smoothstep(.115,.378,localP.y));
    float frost=fb(localP.xz*11.)*.48+fb(localP.zy*18.)*.34+n(uv*132.)*.18;
    float drift=frost+.22*top+.141*arch+.13*slush;
    float pack=smoothstep(.718,.842,drift+.126*powderLoad)*(.08+.76*top+.37*slush+.48*arch);
    vec3 powder=vec3(.69,.765,.881)*(.54+.25*fleck+.38*max(0.,N.y))*(1.-.91*night);
    outgoingLight=mix(outgoingLight,powder,powderLoad*sat(pack)*${glass?'.098':'.89'});
   }
 `,probe+'uniform vec4 layers;uniform float runoff;')
 const compile=mat.onBeforeCompile
 mat.onBeforeCompile=shader=>{
  compile(shader)
  Object.assign(shader.uniforms,finish)
 }
 mat.userData.finish=finish
 return mat
}

// Draw the outside surface once over the recessed bucket seats and dash.
// Preserve the vehicle's zero-alpha velocity mask in the HDR buffer.
export function windshield(paint){
 const glazing=lacquer(0x10151d,true,paint.userData.finish)
 Object.assign(glazing,{side:T.FrontSide,transparent:true,forceSinglePass:true,depthWrite:false,
  blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
  blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.ZeroFactor})
 const coat=glazing.onBeforeCompile
 glazing.customProgramCacheKey=()=>'glazing'
 glazing.onBeforeCompile=shader=>{
  coat(shader)
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
   diffuseColor.a=.74+.24*f;
   #include <opaque_fragment>`)
 }
 return glazing
}

export const carbon=customize(new T.MeshPhongMaterial({color:0x24262a,specular:0x454951,shininess:48,side:T.DoubleSide}),'twill',`
 vec2 fibre=vec2(localP.x-localP.z,localP.y+localP.z*.42)*184.;
 float crossWeave=step(2.,mod(floor(fibre.x)+floor(fibre.y),4.));
 float thread=mix(fract(fibre.x),fract(fibre.y),crossWeave);
 float detail=1.-smoothstep(.25,1.,length(fwidth(fibre)));
 diffuseColor.rgb*=mix(.77,.23+.56*crossWeave+.55*sin(3.14159*thread),detail);
`,`
 vec3 N=normalize((vec4(normal,0.)*viewMatrix).xyz);
 vec3 V=normalize(cameraPosition-wp);
 float edge=pow(1.-sat(dot(N,V)),4.);
 vec3 r=reflect(-V,N);
 outgoingLight+=textureLod(probe,r,2.4).rgb*(.024+.22*edge)*smoothstep(-.42,.27,r.y);
`,probe)

export const grille=customize(lambert(0x383b40,{side:T.DoubleSide}),'meshInlet',`
 vec2 grid=vec2(localP.x+localP.z*.66,localP.y)*45.;
 vec2 repeatSize=vec2(1.73205,1.);
 vec2 a=mod(grid,repeatSize)-repeatSize*.5;
 vec2 b=mod(grid+repeatSize*.5,repeatSize)-repeatSize*.5;
 vec2 cell=abs(dot(a,a)<dot(b,b)?a:b);
 float wall=max(dot(cell,vec2(.866025,.5)),cell.y);
 float aa=min(.18,length(fwidth(grid))*.28);
 float meshEdge=smoothstep(.414-aa,.477+aa,wall);
 diffuseColor.rgb*=mix(.067,.84+cell.y,meshEdge);
 diffuseColor.rgb+=snow*vec3(.156,.167,.198)*smoothstep(.51,.73,fb(localP.xy*19.)+(1.-localP.y)*.09);
`)

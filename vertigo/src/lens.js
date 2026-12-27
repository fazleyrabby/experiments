import * as T from 'three'
import { clock, mesh, noiseTex, sun } from './core.js'

// Depth is read before the bars are drawn. The radial smear represents a
// short shutter exposure on the moving camera, strongest near the wheels.
export function lens(renderer, camera) {
  const target = new T.WebGLRenderTarget(1, 1, {
    depthTexture: new T.DepthTexture(1, 1),
    samples: 4,
    colorSpace: T.SRGBColorSpace,
  })
  const scene = new T.Scene(),
    ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2)
  const uniforms = {
    colorMap: { value: target.texture },
    depthMap: { value: target.depthTexture },
    size: { value: new T.Vector2() },
    time: clock,
    near: { value: camera.near },
    film: { value: false },
    mist: { value: 0 },
    seamTime: { value: 0 },
    field: { value: noiseTex },
    sunUV: { value: new T.Vector2() },
  }
  const shader = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
 varying vec2 st; uniform sampler2D colorMap,depthMap;
 uniform float near,time,mist,seamTime;
 uniform bool film;
 uniform vec2 size,sunUV;
 uniform sampler2D field;
 float cloud(vec2 uv) {
  return texture2D(field,uv/512.).r*.5+texture2D(field,uv*2.14/512.).r*.3+
    texture2D(field,uv*5.23/512.).r*.14+texture2D(field,uv*11.3/512.).r*.06;
 }
 float dist(vec2 p){return near/max(.000003,1.-texture2D(depthMap,p).x);}
 float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.005837))));}
 void main(){
  vec2 q=st-.5;
  float depth=dist(st);
  float noise=hash(gl_FragCoord.xy+fract(time)*17.);
  float falloff=1.-smoothstep(3.,20.,depth);
  float focus=clamp(.094/(depth+.27),.00005,.052)*falloff;
  vec2 shutter=q*focus;
  vec3 col=texture2D(colorMap,st).rgb;
  if(focus>.0008){
   for(int j=0;j<6;j++)col+=texture2D(colorMap,st+shutter*((float(j)+noise)/6.-.5)).rgb;
   col/=7.;
  }
  float ao=0.;
  if(depth<24.){
   vec2 dir=vec2(cos(noise*6.283),sin(noise*6.283));
   for(int j=0;j<8;j++){
    dir=mat2(-.7374,.6755,-.6755,-.7374)*dir;
    float px=float(j+1)*1.6;
    vec2 offset=dir*px/size;
    float a=depth-dist(st+offset),b=depth-dist(st-offset);
    float r=depth*px/size.y*1.85;
    ao+=smoothstep(.06,.85,(a+b)/r)*max(0.,1.-max(abs(a),abs(b))/(r*4.));
   }
  }
  col*=1.-.087*ao*falloff;
  col=sRGBTransferOETF(vec4(col,1.)).rgb;
  col=mix(vec3(dot(col,vec3(.22,.68,.10))),col,.917);
  col=(col-.43)*1.12+.435;
  col+=vec3(-.008,.006,.026)*(1.-smoothstep(.1,.62,col.r));
  col*=1.027-.49*dot(q,q);
  col+=(noise-.5)*.021;
  if(film){
   vec2 delta=(sunUV-st)*vec2(1.7778,1.);
   float glow=exp(-length(delta)*2.2);
   float energy=0.;
   for(int j=0;j<10;j++){
    vec2 p=st+(sunUV-st)*(.06+float(j)*.067);
    vec3 light=texture2D(colorMap,p).rgb;
    energy+=smoothstep(.42,.95,light.r)*.1;
   }
   col+=vec3(.37,.204,.086)*glow*energy;
   float y=dot(col,vec3(.22,.69,.09));
   vec3 shadow=vec3(-.025,.008,.025)*(1.-smoothstep(.12,.64,y));
   vec3 gold=vec3(.092,.023,-.055)*smoothstep(.42,.92,y);
   col=(col-.5)*1.09+.47+shadow+gold;
   col*=1.02-.34*dot(q,q);
   col+=.04*vec3(.52,.65,.72);
   col=clamp(col,.02,1.);
   if(mist>0.){
    vec2 p=vec2(st.x*6.,st.y*3.6)+vec2(seamTime*1.3,seamTime*2.15);
    float density=cloud(p+vec2(36.,48.));
    float opacity=1.-pow(1.-mist,1.5);
    float fog=smoothstep(.04,.88,opacity+(density-.5)*.67*mist);
    vec3 vapor=mix(vec3(.59,.72,.78),vec3(1.,.936,.82),clamp(st.y*.56+density*.74,0.,1.));
    col=mix(col,vapor,fog);
   }
  }
  gl_FragColor=vec4(col,1.);
 }`,
  })
  mesh(scene, new T.PlaneGeometry(2, 2), shader)
  return {
    resize() {
      renderer.getDrawingBufferSize(uniforms.size.value)
      const v = uniforms.size.value
      target.setSize(v.x, v.y)
    },
    begin() {
      renderer.setRenderTarget(target)
      renderer.clear()
    },
    finish(mist = 0, film = false, seamTime = 0) {
      uniforms.film.value = film
      uniforms.mist.value = mist
      uniforms.seamTime.value = seamTime
      if (film) {
        const point = sun.clone().multiplyScalar(1000).add(camera.position).project(camera)
        uniforms.sunUV.value.set(point.x * 0.5 + 0.5, point.y * 0.5 + 0.5)
        if (point.z > 1) uniforms.sunUV.value.set(-3, 2)
      }
      renderer.setRenderTarget(null)
      renderer.clear()
      renderer.render(scene, ortho)
    },
  }
}

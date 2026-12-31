import * as T from 'three'
export {T}
import {clamp,lerp,max,min} from './math.js'
export * from './math.js'
export const V=(...p)=>new T.Vector3(...p), C=c=>new T.Color(c)
export function rng(seed){return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)}
export function canvasMap(w,h,paint){
 const c=document.createElement('canvas');c.width=w;c.height=h
 paint(c.getContext('2d'),w,h)
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
}
export function mesh(parent,geo,mat,x=0,y=0,z=0){
 const m=new T.Mesh(geo,mat);m.position.set(x,y,z);parent.add(m);return m
}
export const boxGeo=new T.BoxGeometry(), ballGeo=new T.SphereGeometry(1,32,18)
export function box(p,m,x,y,z,w,h,d){let a=mesh(p,boxGeo,m,x,y,z);a.scale.set(w,h,d);return a}
export function ball(p,m,x,y,z,w,h,d){let a=mesh(p,ballGeo,m,x,y,z);a.scale.set(w,h,d);return a}
export function tube(p,m,pts,r,n=16){
 const path=new T.CatmullRomCurve3(pts.map(v=>V(...v)))
 return mesh(p,new T.TubeGeometry(path,n,r,8),m)
}
export function surface(nx,ny,fn,flip=false){
 const pos=[],uv=[],idx=[]
 for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
  const u=i/nx,v=j/ny,a=pos.length/3,b=a+nx+1
  pos.push(...fn(u,v,i,j));uv.push(u,v)
  if(i<nx&&j<ny)idx.push(...(flip?[a,b,a+1,b,b+1,a+1]:[a,a+1,b,b,a+1,b+1]))
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals()
 return g
}
export const lambert=(color,params)=>new T.MeshLambertMaterial({color,...params})
export const basic=(color,params)=>new T.MeshBasicMaterial({color,...params})
const noise=new Uint8Array(512*512*4),rand=rng(6377)
for(let i=0;i<noise.length;i++)noise[i]=rand()*256
const tex=new T.DataTexture(noise,512,512)
tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true;tex.minFilter=T.LinearMipMapLinearFilter;tex.magFilter=T.LinearFilter;tex.needsUpdate=true
export const U={
 residual:{value:0},grain:{value:tex},tick:{value:0},night:{value:0},wet:{value:0},snow:{value:0},cloud:{value:0},
 sunDir:{value:V(-.61,.79,-.51).normalize()},mist:{value:C(0xffffff)},probe:{value:null},
 carPos:{value:V()},carDir:{value:V()},cars:{value:Array.from({length:6},()=>new T.Vector3())},brake:{value:0}
}
export const glsl=`
uniform sampler2D grain;
uniform float tick,night,wet,snow,cloud,brake;
uniform vec3 sunDir,mist,carPos,carDir,cars[6];
float n(vec2 p){return texture2D(grain,(p+.5)/512.).r;}
float fb(vec2 p){
 mat2 m=mat2(1.67,1.27,-1.27,1.67);
 return .51*n(p)+.26*n(m*p)+.13*n(m*m*p)+.065*n(m*m*m*p)+.035*n(m*m*m*m*p);
}
float sat(float x){return clamp(x,0.,1.);}
`
export function customize(mat,tag,body,after='',declarations=''){
 mat.customProgramCacheKey=()=>tag
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,U)
  const varying='varying vec3 localP; varying vec3 wp; varying vec2 st;\n'
  s.vertexShader=varying+s.vertexShader.replace('#include <project_vertex>',`
   localP=position; st=uv;
   vec4 worldP=vec4(transformed,1.);
   #ifdef USE_INSTANCING
   worldP=instanceMatrix*worldP;
   #endif
   wp=(modelMatrix*worldP).xyz;
   #include <project_vertex>`)
  s.fragmentShader=varying+glsl+declarations+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+body).replace('#include <opaque_fragment>',after+'\n#include <opaque_fragment>')
 };return mat
}
let spriteMap
export const glowMap=()=>spriteMap??=canvasMap(128,128,c=>{
 const g=c.createRadialGradient(64,64,0,64,64,64)
 for(const [p,a] of [[0,1],[.1,.6],[.3,.18],[.65,.042],[1,0]])g.addColorStop(p,'rgba(255,255,255,'+a+')')
 c.fillStyle=g;c.fillRect(0,0,128,128)
})
export function glow(parent,x,y,z,w,h,material){
 let o=new T.Sprite(material);o.position.set(x,y,z);o.scale.set(w,h,1);parent.add(o);return o
}
export const halo=color=>new T.SpriteMaterial({map:glowMap(),color,blending:T.AdditiveBlending,transparent:true,depthWrite:false})

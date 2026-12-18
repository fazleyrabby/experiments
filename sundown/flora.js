import * as T from './vendor/three.module.min.js'
import {random} from './ocean.js'
const rand=random(82637), {sin,cos,PI}=Math

// Build translucent silhouettes of twig clusters, coconut fronds and sea oats.
export function foliage(type,time,wind){
  const c=document.createElement('canvas');c.width=c.height=768
  const g=c.getContext('2d');g.lineCap='round'
  const line=(x,y,u,v,w,color)=>{
    g.beginPath();g.moveTo(x,y);g.lineTo(u,v)
    g.strokeStyle=color;g.lineWidth=w;g.stroke()
  }
  if(type==='palm'){
    for(const s of [-1,1])for(let i=0;i<72;i++){
      const t=i/72,x=56+t*679,len=(.71+rand()*.29)*sin(t*PI)**.62*348
      const end=x+len*(.19+rand()*.24),bend=11+rand()*56
      g.fillStyle='hsl('+(65+rand()*22)+' 37% '+(40+rand()*41)+'%)'
      g.beginPath();g.moveTo(x,384)
      g.quadraticCurveTo(x+bend,384+s*len*.36,end,384+s*len)
      g.quadraticCurveTo(x+bend+15,384+s*len*.31,x+7+rand()*7,384)
      g.fill()
      if(i%2)line(x,384,x+16,384+s*len*.27,2,'#666941')
    }
    g.fillStyle='#aa9f66';g.beginPath();g.moveTo(0,375);g.lineTo(767,384);g.lineTo(0,393);g.fill()
  }else if(type==='crown'){
    function twig(x,y,angle,size,depth){
      let u=x+cos(angle)*size,v=y+sin(angle)*size
      line(x,y,u,v,depth*.93+.55,'#78644f')
      if(depth){
        for(let i=-1;i<=1;i++)twig(u,v,angle+i*(.38+rand()*.54)+rand()*.39-.195,size*(.46+rand()*.33),depth-1)
      }else{
        const value=rand()*17+(600-y)*.056
        for(let n=0;n<9;n++){
          const a=rand()*6.28,d=rand()*61
          const lx=u+d*cos(a),ly=v+d*sin(a)*.76
          const light=22+value+rand()*24
          g.fillStyle='hsl('+(67+rand()*28)+' 31% '+light+'%)'
          g.beginPath();g.ellipse(lx,ly,4+rand()*11,2+rand()*4,a*.72,0,PI*2);g.fill()
        }
      }
    }
    for(let j=0;j<8;j++)twig(384,472,-2.98+j*.4,84+rand()*48,3)
    for(let j=0;j<2;j++)twig(384,465,rand()*PI,56,2)
  }else{
    for(let i=0;i<102;i++){
      const start=175+rand()*425,h=121+rand()**2*593,tip=start+rand()*369-184
      g.fillStyle='hsl('+(48+rand()*34)+' 43% '+(40+rand()*42)+'%)'
      g.beginPath();g.moveTo(start-10,768)
      g.quadraticCurveTo(start,768-h*.61,tip,768-h)
      g.quadraticCurveTo(start+21,768-h*.61,start+8,768);g.fill()
      if(i%6===0)line(tip,768-h,tip+(tip-start)*.16,716-h,10,'#e9cb81')
    }
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  const mat=new T.MeshLambertMaterial({map,alphaTest:type==='crown'?.29:.25,side:T.DoubleSide})
  mat.alphaToCoverage=true
  mat.customProgramCacheKey=()=>type
  mat.onBeforeCompile=s=>{
    s.uniforms.breeze=time;s.uniforms.gust=wind
    s.vertexShader='uniform float breeze,gust;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 anchor=instanceMatrix[3].xyz;
      float phase=dot(anchor.xz,vec2(.42,.18))+breeze*(1.22+gust);
      float flex=${type==='palm'?'uv.x*uv.x':'uv.y*uv.y'};
      transformed.y+=flex*(.014+.04*gust)*sin(phase+uv.x*4.);
      transformed.x+=flex*(.023+.07*gust)*sin(phase*1.26);`)
    s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      diffuseColor.rgb *= .48+.73*vMapUv.y;
    `)
  }
  return mat
}

export function frond(){
  const geo=new T.PlaneGeometry(1,1,12,4),p=geo.attributes.position
  for(let i=0;i<p.count;i++){
    const t=p.getX(i)+.5,w=p.getY(i)
    p.setXYZ(i,t,.64*t-.95*t*t-.34*Math.abs(w)+.13*w*sin(t*5.),w+.046*sin(t*4))
  }
  geo.computeVertexNormals();return geo
}

export function surface(noise){
  const mat=new T.MeshLambertMaterial({side:T.DoubleSide})
  mat.onBeforeCompile=s=>{
    s.uniforms.grit=noise
    s.vertexShader='varying vec3 spot;\n'+s.vertexShader.replace('#include <worldpos_vertex>',`
      #include <worldpos_vertex>
      vec4 coord = vec4(transformed,1.);
      #ifdef USE_INSTANCING
      coord=instanceMatrix*coord;
      #endif
      spot=(modelMatrix*coord).xyz;`)
    s.fragmentShader='uniform sampler2D grit;varying vec3 spot;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 q=spot.xz+spot.y*vec2(.37,.84);
      float s1=texture2D(grit,q*.004).b;
      float s2=texture2D(grit,q*.027).b;
      float s3=texture2D(grit,q*.163).b;
      float tint=.46+.29*s1+.31*s2+.38*s3;
      diffuseColor.rgb*=tint*mix(.5,1.,smoothstep(.06,.78,spot.y+s2*.17));
    `)
  }
  return mat
}

import * as T from 'three'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'

export function studio(canvas,scene,camera){
  const renderer=new T.WebGLRenderer({canvas,powerPreference:'high-performance'})
  renderer.shadowMap.enabled=true
  renderer.shadowMap.autoUpdate=false
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=.94
  const room=new RoomEnvironment(),gen=new T.PMREMGenerator(renderer)
  scene.environment=gen.fromScene(room,.04).texture
  scene.environmentIntensity=.64
  gen.dispose()
  room.dispose()
  const light=(color,intensity,x,y,z)=>{
    const l=new T.DirectionalLight(color,intensity)
    l.position.set(x,y,z); l.target.position.set(0,18,0)
    scene.add(l,l.target)
    return l
  }
  const key=light(0xffefda,3.15,-31,69,32)
  key.castShadow=true
  key.shadow.mapSize.set(2048,2048)
  Object.assign(key.shadow.camera,{left:-34,right:34,top:34,bottom:-34,near:1,far:135})
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.normalBias=.036
  key.shadow.bias=-.00012
  key.shadow.radius=2
  light(0xd7e4ff,1.4,38,36,19)
  light(0xffe1bc,2.6,9,50,-37)
  light(0xb7d2ef,2.45,-34,34,-16)
  const glow=new T.PointLight(0xa0c2e0,30,13)
  glow.position.set(-7,2,6)
  scene.add(glow)

  // A single studio pass for depth-based contact shading, light spill and backdrop.
  const hdr=renderer.extensions.has('EXT_color_buffer_float')
  const target=new T.WebGLRenderTarget(1,1,{
    type:hdr?T.HalfFloatType:T.UnsignedByteType,samples:4,
    depthTexture:new T.DepthTexture(1,1),generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter
  })
  renderer.setClearColor(0,0)
  const uniforms={
    img:{value:target.texture},depth:{value:target.depthTexture},
    inv:{value:camera.projectionMatrixInverse},size:{value:new T.Vector2()},
    world:{value:camera.matrixWorld}
  }
  const material=new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader:`
      uniform sampler2D img,depth;
      uniform mat4 inv,world;
      uniform vec2 size;
      varying vec2 v;
      vec3 point(vec2 uv){
        vec4 p=inv*vec4(uv*2.-1.,texture2D(depth,uv).x*2.-1.,1.);
        return p.xyz/p.w;
      }
      float noise(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.00584))));}
      void main(){
        vec4 src=textureLod(img,v,0.);
        vec3 p=point(v);
        vec3 n=normalize(cross(dFdx(p),dFdy(p)));
        float grain=noise(gl_FragCoord.xy);
        vec2 screen=(v-vec2(.52,.6))*vec2(size.x/size.y,.93);
        vec3 bg=vec3(.008,.011,.015)+vec3(.176,.189,.198)*exp(-4.1*dot(screen,screen));
        // Project a soft grounding shadow onto the plane beneath the plinth.
        vec3 origin=world[3].xyz,ray=mat3(world)*normalize(p);
        if(ray.y<0. && origin.y>-2.94){
          vec2 floorPos=(origin+ray*((-2.94-origin.y)/ray.y)).xz;
          bg*=1.-.86*exp(-pow(length(floorPos)/16.,4.));
        }
        float occ=0.;
        if(src.a>.01){
          vec2 reach=.5/(-p.z*vec2(inv[0][0],inv[1][1]));
          for(int i=0;i<20;i++){
            float a=float(i)*2.39996+grain*6.28;
            vec2 uv=v+vec2(cos(a),sin(a))*reach*(.11+float(i)*.112);
            vec3 d=point(uv)-p;
            float dist=length(d);
            occ+=max(dot(n,d)-.026,0.)/(dist+.01)*(1.-smoothstep(.12,3.4,dist));
          }
        }
        vec3 col=src.rgb*exp(-occ*.245)+bg*(1.-src.a);
        for(int j=1;j<6;j++){
          col+=.074*max(textureLod(img,v,float(j)).rgb-1.1,vec3(0.));
        }
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb+=(grain-.5)*.011;
      }`
  })
  const post=new T.Scene(),screenCam=new T.Camera()
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),material)
  quad.frustumCulled=false
  post.add(quad)
  function resize(w,h){
    const ratio=Math.min(devicePixelRatio,2,Math.sqrt(3500000/(w*h)))
    renderer.setPixelRatio(ratio)
    renderer.setSize(w,h,false)
    renderer.getDrawingBufferSize(uniforms.size.value)
    target.setSize(uniforms.size.value.x,uniforms.size.value.y)
  }
  function draw(changed,power){
    glow.intensity=power*30
    renderer.shadowMap.needsUpdate=changed
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
    renderer.setRenderTarget(null)
    renderer.render(post,screenCam)
  }
  return {resize,draw}
}

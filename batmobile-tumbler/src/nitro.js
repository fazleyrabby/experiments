import * as T from 'three'

export function nitroJet(driver){
  const jet = new T.Group()
  jet.position.set(0,.644,-2.30)
  driver.add(jet)
  const glow = new T.ShaderMaterial({
    transparent:true, depthWrite:false, side:T.DoubleSide, blending:T.AdditiveBlending,
    uniforms:{time:{value:0}, strength:{value:0}},
    vertexShader:`varying vec2 coord;
      void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 coord;uniform float time,strength;
      void main(){
        float x=abs(coord.x-.5)*2., y=coord.y;
        float turbulence=.86+.14*sin(y*41.+time*49.)*sin(y*14.-time*33.);
        float width=(.22+.56*y)*turbulence;
        float edge=1.-smoothstep(width*.16,width,x);
        float hot=exp(-x*x*20.)*pow(y,.7);
        vec3 color=mix(vec3(.11,.48,1.),vec3(.90,.96,1.),hot);
        gl_FragColor=vec4(color,edge*y*y*strength*.88);
      }`
  })
  for(const angle of [0,Math.PI/2]){
    const cross = new T.Group()
    cross.rotation.z=angle
    jet.add(cross)
    const flame = new T.Mesh(new T.PlaneGeometry(.92,2.9),glow)
    flame.rotation.x=Math.PI/2
    flame.position.z=-1.43
    cross.add(flame)
  }
  const bounce=new T.PointLight(0x538fff,0,10,2)
  bounce.position.z=-1.04
  jet.add(bounce)
  return (time,power)=>{
    jet.visible=power>.018
    jet.scale.z=.65+power*.5
    glow.uniforms.time.value=time
    glow.uniforms.strength.value=power
    bounce.intensity=power*(36+9*Math.sin(time*39))
  }
}

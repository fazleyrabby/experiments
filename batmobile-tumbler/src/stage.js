import * as T from 'three'

// Periodic value noise plus formwork joints and casting marks. The stage and its
// reflections are generated locally, like the vehicle's own surface finishes.
function concrete(wall){
  let seed=wall?4158:126734
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const grid=Array.from({length:128*128},random)
  function noise(x,y,n,m){
    x*=n;y*=m
    const ix=Math.floor(x),iy=Math.floor(y)
    const get=(a,b)=>grid[(((iy+b)%m)*128+(ix+a)%n)%grid.length]
    const f=t=>t*t*(3-2*t),u=f(x-ix),v=f(y-iy)
    return (get(0,0)*(1-u)+get(1,0)*u)*(1-v)+(get(0,1)*(1-u)+get(1,1)*u)*v
  }
  const size=1024,c=document.createElement('canvas');c.width=c.height=size
  const ctx=c.getContext('2d'),img=ctx.createImageData(size,size)
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x/size,v=y/size,i=(y*size+x)*4
    const value=(wall?91:102)+16*noise(u,v,5,5)+12*noise(u,v,18,wall?4:18)+8*noise(u,v,66,wall?10:66)+random()*9
    img.data.set([value+2,value+2,value,255],i)
  }
  ctx.putImageData(img,0,0)
  if(wall){
    for(const x of [96,928])for(const y of [85,935]){
      ctx.fillStyle='#585953';ctx.beginPath();ctx.arc(x,y,2.7,0,Math.PI*2);ctx.fill()
    }
  }else{
    for(let j=0;j<60;j++){
      const x=random()*1024,y=random()*1024
      ctx.strokeStyle='rgba(54,56,54,.09)';ctx.lineWidth=.6;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+random()*72,y+random()*10);ctx.stroke()
    }
  }
  ctx.fillStyle=wall?'rgba(38,39,37,.52)':'rgba(38,39,37,.32)'
  ctx.fillRect(0,0,size,wall?3:1.5);ctx.fillRect(0,0,wall?3:1.5,size)
  const texture=new T.CanvasTexture(c);texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.anisotropy=8;texture.colorSpace=T.SRGBColorSpace
  return texture
}
export function addStage(scene,floor){
  const ground=concrete(false);ground.repeat.set(36,36)
  floor.material.map=ground;floor.material.color.set(0xbababb);floor.material.roughness=.67
  const wall=concrete(true);wall.repeat.set(9,2)
  const concreteMat=new T.MeshStandardMaterial({map:wall,color:0xa6a7a4,roughness:.91})
  const beamMat=new T.MeshStandardMaterial({color:0x43484a,metalness:.48,roughness:.58})
  const walls=[]
  for(let side=0;side<4;side++){
    const section=new T.Group();section.rotation.y=side*Math.PI/2;scene.add(section);walls.push(section)
    const mesh=new T.Mesh(new T.PlaneGeometry(28,7),concreteMat)
    mesh.position.set(0,3.48,-14);mesh.receiveShadow=true;section.add(mesh)
    for(const x of [-10.5,-3.5,3.5,10.5]){
      const pier=new T.Mesh(new T.BoxGeometry(.15,7,.12),beamMat)
      pier.position.set(x,3.48,-13.94);section.add(pier)
    }
  }
  return camera=>{
    for(const wall of walls){
      const local=wall.worldToLocal(camera.position.clone())
      wall.visible=local.z>-8
    }
  }
}

// An overcast exterior reflected in the canopy and paint. Graduated sky,
 // broad industrial rooflights and a dark horizon provide continuous highlights.
export function daylight(renderer){
  const w=512,h=256,data=new Float32Array(w*h*4)
  const clamp=x=>Math.max(0,Math.min(1,x))
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const az=(x/w-.5)*2*Math.PI,el=(y/h-.5)*Math.PI,sky=clamp(Math.sin(el)*8+.24)
    const high=Math.max(0,Math.sin(el))
    const window=Math.pow(Math.max(0,Math.cos(az-.8)),3)*Math.exp(-((el-.40)**2)/.034)
    const upper=.52+high*.47+1.9*window
    const lower=.09+.17*Math.max(0,-Math.sin(el))+.025*Math.cos(az*6)
    const level=T.MathUtils.lerp(lower,upper,sky),i=4*(y*w+x)
    data.set([level*(1.04+window*.06),level*(1.01+high*.025),level*(.98+high*.12),1],i)
  }
  const env=new T.DataTexture(data,w,h,T.RGBAFormat,T.FloatType)
  env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true
  const pmrem=new T.PMREMGenerator(renderer),target=pmrem.fromEquirectangular(env)
  env.dispose();pmrem.dispose();return target.texture
}

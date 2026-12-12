import * as T from 'three'

// A repeating relief cut into the curved bands. The height field drives
// both the metal's shading and the occlusion in recessed lines.
function engraving(x,y){
  const u=Math.abs(x-.5),v=Math.abs(y-.5)
  const rim=Math.max(u/.41,v/.337)
  const lozenge=u/.264+v/.228
  const hole=Math.hypot(u-.093,v-.07)
  const stud=Math.hypot((x*6%1-.5)/6,v-.421)
  if(stud<.02)return .47+.36*Math.sqrt(1-(stud/.02)**2)
  if(v>.466||u>.485)return .15
  if(v>.448)return .8
  if(v>.36)return .46
  if(rim>1.09)return .39
  if(rim>.995)return .78
  if(rim>.88)return .48
  if(rim>.79)return .64
  if(lozenge>1.08)return .25
  if(lozenge>.89)return .78
  if(hole<.03)return .17
  return .48
}

function texture(size,paint){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  const ctx=canvas.getContext('2d')
  const image=ctx.createImageData(size,size)
  for(let y=0;y<size;y++){
    for(let x=0;x<size;x++){
      image.data.set([...paint(x,y),255],(y*size+x)*4)
    }
  }
  ctx.putImageData(image,0,0)
  const map=new T.CanvasTexture(canvas)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.anisotropy=4
  return map
}

function detail(key){
  const size=256
  let seed=5327
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5
  const height=new Float32Array(size*size)
  const sample=(x,y)=>height[(y&255)*size+(x&255)]
  const map=texture(size,(x,y)=>{
    const wear=random()
    let h=.5,shade=236+wear*29
    if(key==='etched'){
      h=engraving(x/size,y/size)
      shade=113+179*h+wear*25
    }else if(key==='cloth'){
      const weave=Math.sin(x*Math.PI/2)*Math.cos(y*Math.PI/2)
      h+=weave*.095
      shade+=weave*19
    }else if(key==='alloy'){
      shade+=6*Math.sin(y*23+x*.053)
    }
    height[y*size+x]=h+wear*.048
    return [shade,shade,shade]
  })
  map.colorSpace=T.SRGBColorSpace
  const normalMap=texture(size,(x,y)=>{
    const dx=sample(x-1,y)-sample(x+1,y)
    const dy=sample(x,y+1)-sample(x,y-1)
    const k=127/Math.hypot(dx,dy,.35)
    return [128+dx*k,128+dy*k,128+.35*k]
  })
  const strength=key==='etched'?.89:key==='cloth'?.48:.29
  return {map,normalMap,normalScale:new T.Vector2(strength,strength)}
}

const finishes={
  alloy:{colors:['gold','brass','bronze','steel','nickel','gunmetal','iron','silver','patina'],roughness:.37,metalness:.87},
  cloth:{colors:['pine','jade','fold','seam','lining'],roughness:.89,metalness:0},
  stone:{colors:['stone','basalt','ash'],roughness:.9,metalness:.03},
  etched:{colors:['etched'],roughness:.49,metalness:.83},
  hide:{colors:['leather','binding','black','shade'],roughness:.62,metalness:.06}
}
export function finish(color){
  return Object.keys(finishes).find(key=>finishes[key].colors.includes(color))
}

export function materialFor(key){
  const {roughness,metalness}=finishes[key]
  return new T.MeshStandardMaterial({roughness,metalness,...detail(key)})
}

// Project grain in local space so it travels with each piece during assembly.
export function grainUV(g){
  if(g.attributes.uv)return
  const p=g.attributes.position,n=g.attributes.normal
  const uv=new Float32Array(p.count*2)
  for(let i=0;i<p.count;i+=3){
    const x=Math.abs(n.getX(i)),y=Math.abs(n.getY(i)),z=Math.abs(n.getZ(i))
    for(let k=i;k<i+3;k++){
      uv[2*k]=(x>Math.max(y,z)?p.getZ(k):p.getX(k))*.34
      uv[2*k+1]=(y>Math.max(x,z)?p.getZ(k):p.getY(k))*.34
    }
  }
  g.setAttribute('uv',new T.BufferAttribute(uv,2))
}

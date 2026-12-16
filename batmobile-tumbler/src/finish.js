import * as T from 'three'
import {m} from './fabrication.js'

// Tileable shot-peened paint and rubber grain. Project in model space so adjacent
// plates keep the same physical grain size regardless of their topology.
export function applyFinish(root){
  let seed=1454382
  const noise=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const size=256,canvas=document.createElement('canvas');canvas.width=canvas.height=size
  const ctx=canvas.getContext('2d'),pixels=ctx.createImageData(size,size)
  for(let i=0;i<pixels.data.length;i+=4){
    const fine=noise()
    pixels.data.set([244,Math.round(222+fine*31),255,255],i)
  }
  ctx.putImageData(pixels,0,0)
  const rough=new T.CanvasTexture(canvas)
  rough.wrapS=rough.wrapT=T.RepeatWrapping;rough.name='Procedural surface grain'
  const normalCanvas=document.createElement('canvas');normalCanvas.width=normalCanvas.height=size
  const nc=normalCanvas.getContext('2d'),np=nc.createImageData(size,size)
  for(let i=0;i<np.data.length;i+=4)np.data.set([128+(noise()-.5)*65,128+(noise()-.5)*65,250,255],i)
  nc.putImageData(np,0,0)
  const grain=new T.CanvasTexture(normalCanvas);grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.name='Procedural fine relief'
  for(const mat of [m.basalt,m.slate,m.graphite,m.rubber,m.tread,m.black]){
    mat.roughnessMap=rough;mat.normalMap=grain;mat.normalScale.setScalar(mat===m.rubber||mat===m.tread?.32:.09)
  }
  root.traverse(mesh=>{
    if(!mesh.isMesh||!mesh.material.normalMap||mesh.geometry.attributes.uv)return
    const g=mesh.geometry,p=g.attributes.position,n=g.attributes.normal,uv=[]
    for(let i=0;i<p.count;i++){
      const x=Math.abs(n.getX(i)),y=Math.abs(n.getY(i)),z=Math.abs(n.getZ(i))
      if(x>y&&x>z)uv.push(p.getZ(i)*2,p.getY(i)*2)
      else if(y>z)uv.push(p.getX(i)*2,p.getZ(i)*2)
      else uv.push(p.getX(i)*2,p.getY(i)*2)
    }
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  })
}

import {T,clamp} from './core.js'

// Project the section's actual vegetation, stone and architecture onto a
// temporary 1 m grid. Only a normalized byte per ground vertex survives.
export function bakeShelter(group,batches,start,len){
 const ground=group.children.filter(o=>o.material?.userData.ground)
 const bounds=new T.Box3()
 for(const {geometry} of ground)if(geometry.attributes.roadData){
  geometry.computeBoundingBox();bounds.union(geometry.boundingBox)
 }
 if(bounds.isEmpty())return
 bounds.expandByScalar(64)
 const cols=Math.ceil(bounds.max.x-bounds.min.x)+2,rows=Math.ceil(bounds.max.z-bounds.min.z)+2
 const grid=new Float32Array(cols*rows)
 for(const [mat,[,instances]] of batches){
  const shade=mat.userData.shelter
  if(!shade)continue
  const [scale,strength]=shade
  for(const {elements:e} of instances){
   const size=Math.hypot(e[0],e[1],e[2])
   if(size<.53)continue
   const radius=Math.max(1.3,size*scale),inv=1/(radius*radius)
   const x=e[12]-bounds.min.x,z=e[14]-bounds.min.z
   const left=Math.max(Math.ceil(x-radius),0),right=Math.min(x+radius,cols-1)
   for(let j=Math.max(0,Math.ceil(z-radius));j<=Math.min(z+radius,rows-1);j++){
    const falloff=1-(j-z)**2*inv
    for(let i=left;i<=right;i++){
     const f=falloff-(i-x)**2*inv
     if(f>0)grid[j*cols+i]+=strength*f*f
    }
   }
  }
 }
 for(const {geometry:g} of ground){
  const {position:p,uv,roadData}=g.attributes
  const data=new Uint8Array(p.count)
  for(let i=0;i<p.count;i++){
   const x=p.getX(i)-bounds.min.x,z=p.getZ(i)-bounds.min.z
   if(x<0||z<0||x>=cols-1||z>=rows-1)continue
   const j=Math.floor(x)+Math.floor(z)*cols,u=x%1,v=z%1
   const near=grid[j]*(1-u)+grid[j+1]*u,far=grid[j+cols]*(1-u)+grid[j+cols+1]*u
   const occlusion=near*(1-v)+far*v
   const row=roadData?uv.getY(i)-start:uv.getY(i)*len
   const edge=clamp(Math.min(row,len-row)/5)
   data[i]=Math.round(255*occlusion/(1+occlusion)*edge*edge*(3-2*edge))
  }
  g.setAttribute('shelter',new T.BufferAttribute(data,1,true))
 }
}

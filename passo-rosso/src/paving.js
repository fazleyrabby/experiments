import {T,clamp,rng} from './core.js'

// One seamless scan-sized patch of aggregate. Store two slopes, mineral
// brightness and finish together so they filter down at the same rate.
export function pavingMap(){
 const size=512,mask=size-1,count=size*size,random=rng(3117)
 const h=new Float32Array(count),data=new Uint8Array(4*count)
 const at=(x,y)=>(x&mask)+size*(y&mask)
 for(let i=0;i<count;i++){
  h[i]=.16*random()
  data[i*4+2]=54+62*random()
  data[i*4+3]=154+95*random()
 }
 for(let j=0;j<32200;j++){
  const cx=Math.floor(random()*size),cy=Math.floor(random()*size),a=random()*Math.PI,c=Math.cos(a),s=Math.sin(a)
  const r=.8+random()**3*3.9,b=r*(.39+.61*random()),bound=Math.ceil(r)
  const albedo=52+random()*181,finish=41+random()*133,z=.18+.55*random()
  for(let y=-bound;y<=bound;y++)for(let x=-bound;x<=bound;x++){
   const i=at(cx+x,cy+y),d=((x*c+y*s)/r)**2+((x*s-y*c)/b)**2
   const top=z*clamp((1-d)*2.4+.21*random())
   if(top<=h[i])continue
   h[i]=top
   data[i*4+2]=albedo*(.7+.3*top/z)
   data[i*4+3]=finish
  }
 }
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=4*at(x,y)
  data[i]=128+151*(h[at(x-1,y)]-h[at(x+1,y)])
  data[i+1]=128+151*(h[at(x,y-1)]-h[at(x,y+1)])
 }
 const map=new T.DataTexture(data,size,size)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter
 map.magFilter=T.LinearFilter;map.anisotropy=4;map.needsUpdate=true
 return map
}

import * as T from 'three'

// Bake static hardware in material batches while retaining the moving assemblies.
export const v = p => new T.Vector3(...p)
export const mix = (a,b,t) => v(a).lerp(v(b),t).toArray()
const identity = new T.Quaternion()
const up = v([0,1,0])
export const material = (name,color,roughness,metalness,extra={}) =>
  new T.MeshStandardMaterial({name,color,roughness,metalness,...extra})
export const m = {
  basalt:material('Basalt composite',0x29292a,.51,.34),
  graphite:material('Graphite ceramic coating',0x232425,.57,.34),
  slate:material('Graphite satin',0x343536,.54,.40),
  lip:material('Exposed folded edge',0x3e4040,.42,.63),
  black:material('Black oxide',0x101216,.52,.53),
  rubber:material('Molded rubber casing',0x191a1c,.87,.015),
  tread:material('Rubber tread faces',0x222224,.86,.015),
  steel:material('Parkerized steel',0x444546,.38,.74),
  alloy:material('Brushed alloy',0x777a78,.29,.85),
  bronze:material('Anodized bronze',0x816341,.42,.71),
  glass:new T.MeshPhysicalMaterial({name:'Smoked laminated canopy',color:0x4c5354,roughness:.065,metalness:.68,envMapIntensity:1.45,transparent:true,opacity:.88,depthWrite:false,clearcoat:1,clearcoatRoughness:.04}),
  lens:material('Warm projector lens',0xd9cfb2,.11,.24,{emissive:0xffdfaf,emissiveIntensity:.38}),
  red:material('Tail lamp lens',0x732315,.24,.18,{emissive:0x9d2011,emissiveIntensity:.25})
}
export function batch(group){
  const buffers=new Map()
  function data(mat){
    if(!buffers.has(mat)) buffers.set(mat,{positions:[],normals:[],indices:[],skins:[]})
    return buffers.get(mat)
  }
  function face(mat,a,b,c){
    const {positions,normals,indices}=data(mat),start=positions.length/3
    const normal=v(b).sub(v(a)).cross(v(c).sub(v(a))).normalize().toArray()
    positions.push(...a,...b,...c); normals.push(...normal,...normal,...normal); indices.push(start,start+1,start+2)
  }
  function geometry(mat,g,center=[0,0,0],q=identity,scale=[1,1,1]){
    const {positions,normals,indices}=data(mat),start=positions.length/3
    const matrix=new T.Matrix4().compose(v(center),q,v(scale))
    const normal=new T.Matrix3().getNormalMatrix(matrix)
    const pos=g.attributes.position,n=g.attributes.normal,p=new T.Vector3()
    for(let i=0;i<pos.count;i++){
      positions.push(...p.fromBufferAttribute(pos,i).applyMatrix4(matrix).toArray())
      normals.push(...p.fromBufferAttribute(n,i).applyNormalMatrix(normal).toArray())
    }
    const count=g.index?.count??pos.count
    for(let i=0;i<count;i++) indices.push(start+(g.index?g.index.getX(i):i))
  }
  function rod(mat,a,b,r1,r2=r1,segments=16){
    const direction=v(b).sub(v(a)),length=direction.length()
    const key=[r1,r2,segments].join('/')
    if(!cylinders.has(key)) cylinders.set(key,new T.CylinderGeometry(r2,r1,1,segments))
    geometry(mat,cylinders.get(key),mix(a,b,.5),new T.Quaternion().setFromUnitVectors(up,direction.normalize()),[1,length,1])
  }
  function box(mat,center,scale,q){geometry(mat,cube,center,q,scale)}
  // The outside skin, bright bevel, and dark return are separate real surfaces.
  function plate(mat,corners,outward,depth=.035,bevel=.009){
    const p=corners.map(v),n=new T.Vector3()
    for(let i=0;i<p.length;i++)n.add(p[i].clone().cross(p[(i+1)%p.length]))
    n.normalize()
    if(n.dot(v(outward))<0){p.reverse();n.negate()}
    const center=p.reduce((a,b)=>a.add(b),new T.Vector3()).multiplyScalar(1/p.length)
    const rim=p.map(a=>a.clone().addScaledVector(n,-bevel))
    const top=p.map(a=>a.clone().addScaledVector(center.clone().sub(a).normalize(),bevel))
    const bottom=p.map(a=>a.clone().addScaledVector(n,-depth))
    const tri=(mat,a,b,c)=>face(mat,a.toArray(),b.toArray(),c.toArray())
    const skin=[]
    for(let i=0;i<p.length;i++){
      const j=(i+1)%p.length
      skin.push(data(mat).positions.length/3)
      tri(mat,center,top[i],top[j])
      tri(m.lip,top[i],rim[i],rim[j]);tri(m.lip,top[i],rim[j],top[j])
      tri(m.black,rim[i],bottom[i],bottom[j]);tri(m.black,rim[i],bottom[j],rim[j])
      if(mat!==m.glass)tri(m.black,center.clone().addScaledVector(n,-depth),bottom[j],bottom[i])
    }
    data(mat).skins.push(skin)
  }
  function finish(){
    for(const [mat,d] of buffers){
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(d.positions,3))
      g.setAttribute('normal',new T.Float32BufferAttribute(d.normals,3));g.setIndex(d.indices)
      g.userData.sheetFaces=d.skins;g.computeBoundingSphere()
      const mesh=new T.Mesh(g,mat);mesh.name=mat.name;mesh.castShadow=mesh.receiveShadow=true;group.add(mesh)
    }
  }
  return {plate,rod,box,geometry,face,finish}
}
const cylinders=new Map(),cube=new T.BoxGeometry()

import * as T from 'three'
import {getBrickGeometry} from '../../millenium falcon/src/falcon/brickGeometry.js'

export const pieces=[]
export const colors={
  pine:0x102720, jade:0x142d26, fold:0x0a1918, seam:0x233832,
  gold:0xe6b566, brass:0x98662d, bronze:0x543a21,
  silver:0xc0c5c7, steel:0x8f989e, nickel:0x69737e, gunmetal:0x475059,
  iron:0x303640, black:0x161a20, leather:0x302729, shade:0x06090a,
  stone:0x37393c, basalt:0x242527, ash:0x646361,
  etched:0x777674, lining:0x101316, binding:0x24282b, patina:0x454442
}
const cache=new Map()
let parent=new T.Matrix4(), section
export function reset(){
  pieces.length=0
  cache.clear()
}
export function stage(name){section=name}
function matrix(x,y,z,rx=0,ry=0,rz=0,scale=1){
  return new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz,'YXZ'))
    .scale(new T.Vector3(scale,scale,scale)).setPosition(x,y,z).premultiply(parent)
}
// Keep a single parent scale for rotated parts so armour and mail share
// exactly the same joint transforms, including in the exported scene.
export function proportions(width,height,depth,fn){
  const start=pieces.length
  fn()
  const scale=new T.Matrix4().makeScale(width,height,depth)
  for(const piece of pieces.slice(start)){
    piece.local=piece.m
    piece.scale=scale
    piece.m=scale.clone().multiply(piece.local)
    piece.center.applyMatrix4(scale)
  }
}
export function at(x,y,z,rx,ry,rz,fn,scale=1){
  const prev=parent
  parent=matrix(x,y,z,rx,ry,rz,scale)
  fn()
  parent=prev
}
// Model a limb along local -Y, with the outside plate facing the pole.
export function limb(start,end,pole,fn){
  const origin=new T.Vector3(...start)
  const y=origin.clone().sub(new T.Vector3(...end))
  const length=y.length()
  y.normalize()
  const x=y.clone().cross(new T.Vector3(...pole)).normalize()
  const z=x.clone().cross(y)
  const prev=parent
  parent=new T.Matrix4().makeBasis(x,y,z).setPosition(origin).premultiply(prev)
  fn(length)
  parent=prev
}
function add(g,c,m){
  if(!g.boundingBox) g.computeBoundingBox()
  pieces.push({g,c,m,section,center:g.boundingBox.getCenter(new T.Vector3()).applyMatrix4(m)})
}
function custom(key,fn){
  key=JSON.stringify(key)
  if(!cache.has(key)){
    let g=fn()
    if(g.index)g=g.toNonIndexed()
    g.deleteAttribute('uv')
    cache.set(key,g)
  }
  return cache.get(key)
}
export function box(c,x,y,z,w,h,d,stud=false,rx=0,ry=0,rz=0){
  const studs=[]
  if(stud)for(let i=0;i<Math.floor(w);i++)for(let j=0;j<Math.floor(d);j++)
    studs.push([i+w%1/2,j+d%1/2])
  add(getBrickGeometry({shape:'box',w,h:h/.4,d,studs}),c,matrix(x,y,z,rx,ry,rz))
}
export const H=Math.PI/2
export function pin(c,x,y,z,r,length,rx=H,ry=0,rz=0){
  const g=custom(['pin',r,length],()=>{
    const barrel=getBrickGeometry({shape:'barrel',r,length}).clone()
    barrel.normalizeNormals()
    return barrel
  })
  add(g,c,matrix(x,y,z,rx,ry,rz))
}
export function plate(c,x,y,z,points,d=.3,b=.035){
  const g=custom(['plate',points,d,b],()=>{
    const shape=new T.Shape(points.map(([a,b])=>new T.Vector2(a,b)))
    return new T.ExtrudeGeometry(shape,{depth:d,bevelSize:b,bevelThickness:b,bevelSegments:1}).translate(0,0,-d/2)
  })
  add(g,c,matrix(x,y,z))
}
// Each course of curved armour is split into closed wedge bricks. Rounded
// rectangular cross sections let the same tooling form a toe, a visor or a dome.
const pow=(v,p)=>Math.sign(v)*Math.abs(v)**p
function wedge(bottom,top,a,b,p){
  const pos=[], normals=[]
  const point=(row,u,f=1)=>new T.Vector3(row[1]*f*pow(Math.sin(u),p),row[0],row[2]*f*pow(Math.cos(u),p))
  function quad(A,B,C,D,ns){
    const n=B.clone().sub(A).cross(D.clone().sub(A)).normalize()
    for(const i of [0,1,2,0,2,3]){
      pos.push(...[A,B,C,D][i].toArray())
      normals.push(...(ns?ns[i]:n).toArray())
    }
  }
  function normal(u){
    return point(bottom,u+.0001).sub(point(bottom,u-.0001))
      .cross(point(top,u).sub(point(bottom,u))).normalize()
  }
  const low=[bottom[0]+.042,...bottom.slice(1)], high=[top[0]-.042,...top.slice(1)]
  const rim=(r)=>[r[0],r[1]-.042,r[2]-.042]
  function profile(u){return [point(bottom,u,.05),point(rim(bottom),u),
    point(low,u),point(high,u),point(rim(top),u),point(top,u,.05)]}
  const count=Math.ceil((b-a)*9)
  for(let k=0;k<count;k++){
    const u=a+(b-a)*k/count,v=a+(b-a)*(k+1)/count
    const l=profile(u),r=profile(v)
    for(let i=0;i<6;i++){
      const j=(i+1)%6
      quad(l[i],r[i],r[j],l[j],i===2?[normal(u),normal(v),normal(v),normal(u)]:null)
    }
  }
  for(const u of [a,b]){
    const l=profile(u)
    if(u===b)l.reverse()
    quad(l[0],l[1],l[4],l[5])
    quad(l[1],l[2],l[3],l[4])
  }
  return new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pos,3))
    .setAttribute('normal',new T.Float32BufferAttribute(normals,3))
}
export function shell(c,rows,n=8,p=.72){
  for(let j=1;j<rows.length;j++){
    const [y,x,z]=rows[j-1], [Y,X,Z,color=c]=rows[j]
    const low=[.009,x,z],high=[Y-y-.009,X,Z]
    for(let i=0;i<n;i++){
      const a=(i-.5)*Math.PI*2/n+.005,b=(i+.5)*Math.PI*2/n-.005
      const g=custom([low,high,a,b,p],()=>wedge(low,high,a,b,p))
      add(g,Array.isArray(color)?color[i%color.length]:color,matrix(0,y,0))
    }
    pin(Array.isArray(color)?color[0]:color,0,(Y+y)/2,0,Math.max(x,z,X,Z)*.07,Y-y,0)
  }
}

// Bend a bevelled plate over the face of a curved surface.
export function relief(c,points,z,d,curve=0,b=.035){
  const g=custom(['relief',points,d,curve,b],()=>{
    const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))
    const geo=new T.ExtrudeGeometry(shape,{depth:d,bevelSize:b,bevelThickness:b,bevelSegments:2})
    // Subdivide long edges before curving to keep the plate against its backing.
    const original=geo.attributes.position
    const verts=[],normals=[]
    const normal=new T.Vector3(),bent=new T.Vector3()
    const vertex=i=>new T.Vector3().fromBufferAttribute(original,i)
    function triangle(a,b,c){
      const span=Math.max(a.x,b.x,c.x)-Math.min(a.x,b.x,c.x)
      if(span<.67){
        for(const point of [a,b,c]){
          verts.push(point.x,point.y,point.z-curve*point.x**2)
          // Apply the inverse transpose of the bend to the original face normal.
          bent.copy(normal)
          bent.x+=2*curve*point.x*normal.z
          normals.push(...bent.normalize().toArray())
        }
        return
      }
      const ab=a.clone().lerp(b,.5),bc=b.clone().lerp(c,.5),ca=c.clone().lerp(a,.5)
      triangle(a,ab,ca)
      triangle(ab,b,bc)
      triangle(ca,bc,c)
      triangle(ab,bc,ca)
    }
    for(let i=0;i<original.count;i+=3){
      normal.fromBufferAttribute(geo.attributes.normal,i)
      triangle(vertex(i),vertex(i+1),vertex(i+2))
    }
    geo.setAttribute('position',new T.Float32BufferAttribute(verts,3))
    geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
    geo.clearGroups()
    return geo
  })
  add(g,c,matrix(0,0,z))
}

export function piping(c,path,r){
  const g=custom(['pipe',path,r],()=>{
    const line=new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p)))
    return new T.TubeGeometry(line,Math.max(10,path.length*2),r,8,false)
  })
  add(g,c,matrix(0,0,0))
}

export function link(c,x,y,z,w,h,t,twist,angle){
  const g=custom(['link',w,h,t],()=>new T.TorusGeometry(1,t,8,24).scale(w,h,h))
  add(g,c,new T.Matrix4().makeRotationFromEuler(new T.Euler(twist,0,angle,'ZXY'))
    .setPosition(x,y,z).premultiply(parent))
}

// A double skin and four narrow edge walls give each cloth panel thickness
// when viewed from inside the hood or separated during assembly.
export function panel(c,surface,cols,rows,thickness,tiles){
  const points=[],indices=[],uv=[]
  const stride=cols+1,layer=(rows+1)*stride
  function quad(a,b,d,e){indices.push(a,b,d,a,d,e)}
  for(const sign of [1,-1]){
    for(let j=0;j<=rows;j++){
      for(let i=0;i<=cols;i++){
        if(tiles)uv.push(i/cols*tiles[0],j/rows*tiles[1])
        points.push(...surface(i/cols,j/rows,sign*thickness/2))
        if(!i||!j)continue
        const k=points.length/3-1
        if(sign===1)quad(k-stride-1,k-stride,k,k-1)
        else quad(k-1,k,k-stride,k-stride-1)
      }
    }
  }
  function wall(i,j){quad(j,i,i+layer,j+layer)}
  for(let i=0;i<cols;i++){
    wall(i,i+1)
    wall(layer-i-1,layer-i-2)
  }
  for(let j=0;j<rows;j++){
    wall((j+1)*stride,j*stride)
    wall(j*stride+cols,(j+1)*stride+cols)
  }
  const g=new T.BufferGeometry().setIndex(indices)
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  if(tiles)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.computeVertexNormals()
  add(g.toNonIndexed(),c,matrix(0,0,0))
}

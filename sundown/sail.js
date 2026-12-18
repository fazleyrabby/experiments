import * as T from './vendor/three.module.min.js'
import {swell} from './ocean.js'

// Smooth cross sections for a small sloop. Both sails have a windward belly.
export function sloop(scene,x,z){
  const group=new T.Group()
  scene.add(group)
  const white=0xfff9e9,navy=0x20374c
  const v=(...a)=>new T.Vector3(...a)
  function part(g,c,p){
    const obj=new T.Mesh(g,new T.MeshLambertMaterial({color:c,side:T.DoubleSide}))
    obj.position.copy(p);group.add(obj)
    return obj
  }
  function bar(from,to,r,color){
    const a=v(...from),b=v(...to)
    const mesh=part(new T.CylinderGeometry(r,r,a.distanceTo(b),8),color,a.clone().lerp(b,.5))
    mesh.quaternion.setFromUnitVectors(v(0,1,0),b.sub(a).normalize())
  }
  for(const [r,h,c] of [[1,-.12,navy],[1.028,.1,white],[1.035,.25,navy],[1.054,.32,white]]){
    const points=[[-4,0],[-3,.84],[-1,1.29],[1,1.28],[3,.95],[3.71,.81],[3.71,-.81],[3,-.95],[1,-1.28],[-1,-1.29],[-3,-.84]]
    const shape=new T.Shape(points.map(([a,b])=>new T.Vector2(a*r,b*r)))
    const g=new T.ExtrudeGeometry(shape,{depth:h===-.12?.52:h===.1?.26:.12,bevelThickness:.036,bevelSize:.041,bevelSegments:2})
    g.rotateX(-Math.PI/2);part(g,c,v(0,h===-.12?-.53:h===.1?-.018:h,0))
  }
  for(const [a,b,c] of [[1.85,.72,white],[1.93,.59,navy],[2.02,.47,white]])part(new T.BoxGeometry(2.63,.19,a),c,v(.12,1.64-b,0))
  bar([0,1,0],[0,12.5,0],.056,navy)
  bar([0,1.87,0],[3.7,1.97,0],.054,navy)
  bar([-4,.47,0],[0,11.43,0],.019,navy)
  for(const s of [-1,1]){
    bar([0,9,0],[.58,.43,1.24*s],.015,navy)
    bar([0,7,0],[0,7,1.02*s],.034,navy)
    const sail=new T.PlaneGeometry(1,1,10,24),p=sail.attributes.position
    for(let i=0;i<p.count;i++){
      const f=p.getY(i)+.5,k=p.getX(i)+.5
      p.setXYZ(i,s*(.09+k*(1-f)*3.54),1.99+f*(s>0?10.21:8.96),Math.sin(k*Math.PI)*.53*(1-f))
    }
    sail.computeVertexNormals();part(sail,s>0?white:0xe8dfc7,v())
  }
  group.rotation.y=.32
  return (t,chop)=>{
    group.position.set(x,swell(x,z,t)*chop*.81,z)
    group.rotation.z=.04*Math.sin(1.61*t+x)
    group.rotation.x=.07*Math.sin(1.22*t+z)
  }
}

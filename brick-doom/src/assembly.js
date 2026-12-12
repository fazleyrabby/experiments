import * as T from 'three'
import {colors} from './bricks.js'

import {finish,materialFor,grainUV} from './finishes.js'

export function assembly(scene,pieces){
  const batches=new Map()
  // Cache each unique geometry once per finish and vary colour per instance.
  for(const piece of pieces){
    const key=finish(piece.c)
    grainUV(piece.g)
    if(!batches.has(key))batches.set(key,[])
    batches.get(key).push(piece)
  }
  const objects=[]
  for(const [key,group] of batches){
    const material=materialFor(key)
    const ids=new Map(group.map(p=>[p.g,0]))
    let capacity=0
    for(const g of ids.keys())capacity+=g.attributes.position.count
    const batch=new T.BatchedMesh(group.length,capacity,0,material)
    batch.castShadow=batch.receiveShadow=true
    batch.frustumCulled=batch.perObjectFrustumCulled=batch.sortObjects=false
    for(const g of ids.keys())ids.set(g,batch.addGeometry(g))
    for(const p of group){
      p.batch=batch
      p.id=batch.addInstance(ids.get(p.g))
      batch.setColorAt(p.id,new T.Color(colors[p.c]).multiplyScalar(key==='luminous'?4:1))
      batch.setMatrixAt(p.id,p.m)
    }
    scene.add(batch)
    objects.push(batch)
  }
  // Leave the stand in place. Assemble from the boots up, finishing with
  // the mask and hood. Each section spreads about its own centre for the exploded view.
  const parts=pieces.filter(p=>p.section!=='Plinth')
  const order=[...new Set(parts.map(p=>p.section))]
  parts.sort((a,b)=>order.indexOf(a.section)-order.indexOf(b.section)||a.center.y-b.center.y)
  const flight=.115
  // Local centres and offsets of the major assemblies. Mirror paired limbs.
  function placement(name,s){
    return {
      Greaves:[4*s,10,0,5*s,4,0],
      Mantle:[0,19,-6,0,8,-14],
      Cuirass:[0,28,0,0,10,1],
      Regalia:[0,22,4,0,9,9],
      Gauntlets:[12*s,26,3,9*s,8,4],
      Pauldrons:[8*s,32,0,10*s,15,0],
      Mask:[0,39,2,0,16,7],
      Hood:[0,40,-1,0,20,-4]
    }[name]
  }
  parts.forEach((p,i)=>{
    p.end=flight+(1-flight)*(i/(parts.length-1))
    const {x,y,z}=p.center
    const a=Math.atan2(x,z)+.47*Math.sin(i*2.4)
    const distance=10+6*(1+Math.cos(i*1.337))
    p.arrival=new T.Vector3(Math.sin(a)*distance, (y-9)*.32+3+3*Math.sin(i),Math.cos(a)*distance)
    const [cx,cy,cz,dx,dy,dz]=placement(p.section,x<0?-1:1)
    const gap=p.section==='Mask'?.67:p.section==='Greaves'?.32:.39
    p.offset=new T.Vector3(dx+(x-cx)*gap,dy+(y-cy)*gap,dz+(z-cz)*gap*1.7)
    p.axis=new T.Vector3(Math.sin(i),.5,Math.cos(i)).normalize()
    p.twist=Math.sin(i*7.13)*1.42
    p.u=0
  })
  const matrix=new T.Matrix4(),q=new T.Quaternion(),t=new T.Vector3()
  const smooth=x=>x*x*(3-2*x)
  function update(progress,fresh=false){
    let count=pieces.length-parts.length,phase
    for(const p of parts){
      const u=smooth(T.MathUtils.clamp((p.end-progress)/flight,0,1))
      if(u===0)count++
      else phase??=p.section
      if(u===p.u&&p.fresh===fresh)continue
      p.fresh=fresh
      p.batch.setVisibleAt(p.id,!fresh||u<1)
      p.u=u
      // Turn around the centre of the piece, including off-centre wedge tiles.
      q.setFromAxisAngle(p.axis,p.twist*(fresh?u:u*(1-u)*1.4))
      const scale=fresh?Math.max(.001,1-u*u):1
      t.copy(p.center).multiplyScalar(scale).applyQuaternion(q).negate().add(p.center).addScaledVector(fresh?p.arrival:p.offset,u)
      t.y+=u*(1-u)*10
      matrix.makeRotationFromQuaternion(q).scale(new T.Vector3(scale,scale,scale)).setPosition(t).multiply(p.m)
      p.batch.setMatrixAt(p.id,u===0?p.m:matrix)
    }
    return {count,phase:progress===0?(fresh?'Plinth':'Exploded'):phase||'Assembled'}
  }
  function dispose(){
    for(const batch of objects){
      scene.remove(batch)
      batch.dispose()
      const {material}=batch
      material.map.dispose()
      material.normalMap.dispose()
      material.dispose()
    }
  }
  return {update,objects,dispose}
}

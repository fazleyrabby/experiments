import * as T from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {colors} from './bricks.js'

// Use rest transforms, so exporting halfway through playback still gives an
// assembled miniature. Preserve editable pieces and section names in the GLB.
export async function download(pieces,stance){
  const root=new T.Group(),groups=new Map(),materials=new Map()
  root.name='Doctor Doom'
  root.scale.setScalar(.008) // one stud = 8 mm
  root.position.y=2.92*.008
  const scaled=new Map()
  for(const [i,p] of pieces.entries()){
    if(!groups.has(p.section)){
      const group=new T.Group()
      group.name=p.section
      groups.set(p.section,group)
      root.add(group)
    }
    if(!materials.has(p.c)){
      const source=p.batch.material
      const material=source.clone()
      material.color.setHex(colors[p.c])
      material.name=p.c
      materials.set(p.c,material)
    }
    const mesh=new T.Mesh(p.g,materials.get(p.c))
    mesh.name=p.c+'_'+i
    const parent=groups.get(p.section)
    if(p.scale&&!scaled.has(parent)){
      const frame=new T.Group()
      frame.applyMatrix4(p.scale)
      parent.add(frame)
      scaled.set(parent,frame)
    }
    mesh.applyMatrix4(p.local||p.m)
    const container=p.scale?scaled.get(parent):parent
    container.add(mesh)
  }
  const data=await new GLTFExporter().parseAsync(root,{binary:true})
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([data],{type:'model/gltf-binary'}))
  a.download=stance==='command'?'Doctor-Doom.glb':'Doctor-Doom-'+stance+'.glb'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}

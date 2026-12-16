import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {addStage,daylight} from './stage.js'
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js'
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js'
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js'
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js'
import {createTumbler} from './model.js'
import {applyFinish} from './finish.js'

function start(){
  const canvas=document.querySelector('canvas'),status=document.querySelector('#status')
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(30,1,.035,120)
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
  renderer.setPixelRatio(Math.min(devicePixelRatio,2.5))
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.04
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true
  const neutral=0xc9c9c3
  scene.background=new T.Color(neutral);scene.fog=new T.Fog(neutral,23,66)
  scene.environment=daylight(renderer);scene.environmentIntensity=.94
  const car=createTumbler();applyFinish(car.root);const mount=new T.Group();mount.scale.setScalar(1/car.root.scale.x);mount.add(car.root);scene.add(mount)
  function light(color,intensity,position){
    const l=new T.DirectionalLight(color,intensity);l.position.set(...position);scene.add(l);return l
  }
  const key=light(0xfff0d9,2.0,[-3,9,3]);key.castShadow=true
  key.shadow.mapSize.set(2048,2048);key.shadow.radius=5.5
  Object.assign(key.shadow.camera,{left:-4.6,right:4.6,top:4.6,bottom:-4.6,near:.5,far:18})
  key.shadow.camera.updateProjectionMatrix();key.shadow.normalBias=.004;key.shadow.bias=-.00015
  light(0xcde2ff,1.05,[2.8,3,-5]);light(0xfff7e5,.55,[-5,1,-2])
  const floor=new T.Mesh(new T.PlaneGeometry(180,180),new T.MeshStandardMaterial({color:0x888984,roughness:.9}))
  floor.rotation.x=-Math.PI/2;floor.position.y=-.006;floor.receiveShadow=true;scene.add(floor);const showWalls=addStage(scene,floor)
  // Contact shading anchors each tire and the low, broad chassis to the floor.
  const patch=document.createElement('canvas');patch.width=patch.height=128
  const ctx=patch.getContext('2d'),gradient=ctx.createRadialGradient(64,64,1,64,64,64)
  gradient.addColorStop(0,'rgba(17,15,13,.88)');gradient.addColorStop(.45,'rgba(17,15,13,.60)');gradient.addColorStop(1,'rgba(17,15,13,0)')
  ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128)
  const texture=new T.CanvasTexture(patch);texture.colorSpace=T.SRGBColorSpace
  function contact(x,z,w,l,opacity){
    const mesh=new T.Mesh(new T.PlaneGeometry(w,l),new T.MeshBasicMaterial({map:texture,transparent:true,opacity,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}))
    mesh.rotation.x=-Math.PI/2;mesh.position.set(x,-.004,z);scene.add(mesh)
  }
  contact(0,-.12,4.8,7.5,.94)
  for(const s of [-1,1]){contact(s*1.45,-2.05,1.63,1.02,1);contact(s*1.225,2.50,1.10,.71,.97)}
  const composer=new EffectComposer(renderer,new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:4}))
  composer.addPass(new RenderPass(scene,camera))
  const ao=new GTAOPass(scene,camera,1,1,undefined,{radius:.38,thickness:.25,distanceExponent:1.5,samples:12},{radius:4,samples:8})
  ao.blendIntensity=.78;composer.addPass(ao);composer.addPass(new OutputPass())
  const orbit=new OrbitControls(camera,canvas);orbit.enableDamping=true;orbit.enablePan=false
  orbit.maxPolarAngle=Math.PI*.492;orbit.minDistance=2;orbit.maxDistance=55;orbit.autoRotateSpeed=.8
  const views={front:[-1.02,.165,1],side:[-1,.16,.04],rear:[-.94,.35,-1]}
  let selected='front',dirty=true,previous=0
  function setView(id){
    selected=id
    document.querySelectorAll('[data-view]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.view===id)))
    if(!id)return
    orbit.target.set(0,.86,0)
    const distance=18.4
    camera.position.copy(orbit.target).add(new T.Vector3(...views[id]).normalize().multiplyScalar(distance))
    orbit.update();dirty=true
  }
  function rotate(enable){
    orbit.autoRotate=enable;document.querySelector('#turn').setAttribute('aria-pressed',String(enable))
  }
  document.querySelectorAll('[data-view]').forEach(el=>el.onclick=()=>{rotate(false);setView(el.dataset.view)})
  document.querySelector('#turn').onclick=()=>{rotate(!orbit.autoRotate);if(orbit.autoRotate)setView(null)}
  orbit.addEventListener('start',()=>{rotate(false);setView(null)})
  orbit.addEventListener('change',()=>dirty=true)
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    renderer.setSize(w,h,false);composer.setSize(w,h);camera.aspect=w/h
    const verticalSpan=Math.max(3.95,8.55/camera.aspect)
    camera.fov=T.MathUtils.radToDeg(2*Math.atan(verticalSpan/(2*18.4)));camera.updateProjectionMatrix()
    if(selected)setView(selected)
    dirty=true
  }
  new ResizeObserver(resize).observe(canvas);resize()
  document.querySelector('#export').onclick=async e=>{
    const button=e.currentTarget;button.disabled=true;button.textContent='Exporting…'
    try{
      const data=await new GLTFExporter().parseAsync(car.root,{binary:true})
      const url=URL.createObjectURL(new Blob([data],{type:'model/gltf-binary'}))
      const a=document.createElement('a');a.href=url;a.download='Tumbler.glb';a.click()
      setTimeout(()=>URL.revokeObjectURL(url),30000)
    }catch(error){status.textContent='Export failed. Reload the viewer to try again.';console.error(error)}
    finally{button.disabled=false;button.textContent='Export GLB ↓'}
  }
  status.textContent=''
  renderer.setAnimationLoop(time=>{
    orbit.update(Math.min(.1,(time-previous)/1000));previous=time
    if(dirty){showWalls(camera);composer.render();dirty=false}
  })
}
try{start()}catch(error){document.querySelector('#status').textContent='The 3D preview requires a browser with WebGL 2 enabled.';console.error(error)}

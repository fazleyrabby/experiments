import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {download} from './export.js'
import {model} from './model.js'
import {assembly} from './assembly.js'
import {studio} from './studio.js'

const $=id=>document.getElementById(id)
const icon=d=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+d+'"/></svg>'
const icons={
  save:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  spin:'M3 12c0-6 18-6 18 0s-11 6-14 4m0 0 4-2m-4 2 2 4M12 3v8',
  hide:'M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5',
  show:'M8 4v5H3m18 0h-5V4m0 16v-5h5M3 15h5v5',
  replay:'M4 10a8 8 0 1 1 1 7M4 4v6h6',
  sound:'M3 9h4l5-4v14l-5-4H3z',
  split:'M12 2 2 7l10 5 10-5zM2 12l10 5 10-5M2 17l10 5 10-5',
  play:'M6 4v16l13-8z',pause:'M7 5v14m10-14v14'
}
function start(){
  const canvas=$('scene'),slider=$('progress'),action=$('action')
  const presets=Array.from($('views').children)
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(31,1,.35,500)
  const {draw,resize}=studio(canvas,scene,camera)
  let stance='command'
  let pieces=model(stance),build=assembly(scene,pieces)
  const poses=Array.from($('poses').children)
  const controls=new OrbitControls(camera,canvas)
  controls.enableDamping=true
  controls.dampingFactor=.085
  controls.minDistance=5
  controls.maxDistance=330
  controls.maxPolarAngle=Math.PI*.57
  controls.autoRotateSpeed=.76
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  let progress=1,playing=false,direction=-1,dirty=true,changed=true
  let view=0,move=null,hidden=false,turn=false,muted=true,audio,fromScratch=false

  function selected(i){
    view=i
    document.body.classList.toggle("detail",i!==0)
    presets.forEach((b,j)=>b.setAttribute('aria-pressed',i===j))
  }
  function toggle(id,on){$(id).setAttribute('aria-pressed',on)}
  function spin(on){turn=on;toggle('spin',on)}
  function pose(i){
    const w=canvas.clientWidth,h=canvas.clientHeight,portrait=w<=h
    const reserved=hidden?0:portrait?296:h<540?106:166
    const usable=Math.max(.46,1-reserved/h)
    const spread=fromScratch?0:Math.min(1,(1-progress)*3)
    const seated=stance==='throne'
    const [y,z,height,width,az,el]=[
      [(seated?18.9:20)+spread*10,0,(seated?55:56)+spread*25,(seated?44:stance==="summon"?43:34)+spread*36,.255,seated?.084:.013],
      [seated?32.9:40.45,seated?-1.3:1.55,13.5,13,-.186,.037],
      [22.8,-5,53,35,seated?1.04:Math.PI+.36,.14],
      [seated?22.65:29.7,seated?1:4,18.6,18,-.28,.06]
    ][i]
    const radius=Math.max(height/usable,width/camera.aspect)/(.555)+3
    return {target:new T.Vector3(0,y,z),orbit:new T.Spherical(radius,Math.PI/2-el,az)}
  }
  function travel(to,instant){
    controls.autoRotate=false
    controls.enableDamping=false
    controls.update()
    controls.enableDamping=true
    const orbit=new T.Spherical().setFromVector3(camera.position.clone().sub(controls.target))
    to.orbit.theta=orbit.theta+Math.atan2(Math.sin(to.orbit.theta-orbit.theta),Math.cos(to.orbit.theta-orbit.theta))
    move={to,target:controls.target.clone(),orbit,t:instant||reduced?1:0}
  }
  function preset(i,instant=false){
    if(i>0&&progress<1){progress=1;playing=false;changed=true;fromScratch=false;buttons()}
    selected(i);travel(pose(i),instant)
  }
  function size(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    const offset=hidden?0:w<=h?42:h<540?4:12
    camera.setViewOffset(w,h,0,offset,w,h)
    resize(w,h)
    if(view>=0)preset(view,true)
    dirty=true
  }
  function buttons(){
    const label=playing?'Pause':progress===1?'Break apart':progress===0?'Assemble':'Resume'
    action.innerHTML=icon(playing?icons.pause:progress===1?icons.split:icons.play)+label
  }
  function play(){
    if(!playing){
      if(progress===1){direction=-1;fromScratch=false}
      if(progress===0)direction=1
      if(view!==0)preset(0)
    }
    playing=!playing;buttons()
  }
  function replay(){
    progress=0;direction=1;playing=changed=fromScratch=true
    preset(0);buttons()
  }
  function sound(){
    muted=!muted
    if(!muted){audio??=new AudioContext();audio.resume()}
    soundIcon()
  }
  function soundIcon(){
    toggle('sound',!muted)
    $('sound').innerHTML=icon(icons.sound+(muted?'M17 9l5 6m0-6-5 6':'M16 9q3 3 0 6m3-9q6 6 0 12'))
  }
  let nextClick=0
  function click(count){
    if(muted||!audio||audio.currentTime<nextClick)return
    const t=audio.currentTime
    nextClick=t+.05+(count%7)*.009
    const osc=audio.createOscillator(),gain=audio.createGain()
    osc.type='triangle'
    osc.frequency.setValueAtTime(1400+count%9*220,t)
    osc.frequency.exponentialRampToValueAtTime(480,t+.024)
    gain.gain.setValueAtTime(.052,t)
    gain.gain.exponentialRampToValueAtTime(.0001,t+.044)
    osc.connect(gain).connect(audio.destination)
    osc.start();osc.stop(t+.05)
  }
  function hide(){
    hidden=!hidden
    document.body.classList.toggle('clean',hidden)
    toggle('hide',hidden)
    $('hide').innerHTML=icon(hidden?icons.show:icons.hide)
    $('hide').title=hidden?'Show controls (H)':'Hide controls (H)'
    $('hide').setAttribute('aria-label',$('hide').title)
    size()
  }
  for(const id of ['spin','hide','replay','save'])$(id).innerHTML=icon(icons[id])
  $('save').onclick=async()=>{
    $('save').disabled=true
    try{await download(pieces,stance)}
    catch(error){console.error(error);alert('Could not export the GLB. Please reload and try again.')}
    finally{$('save').disabled=false}
  }
  $('spin').onclick=()=>spin(!turn)
  $('sound').onclick=sound
  $('hide').onclick=hide
  $('replay').onclick=replay
  action.onclick=play
  slider.oninput=()=>{
    const value=slider.valueAsNumber/1000
    direction=value>progress?1:-1
    progress=value;changed=true;playing=false
    if(value===1||lastCount===pieces.length)fromScratch=false
    if(view!==0)preset(0)
    buttons()
  }
  poses.forEach(button=>button.onclick=()=>{
    const next=button.dataset.pose
    if(next===stance)return
    const nextPieces=model(next)
    const nextBuild=assembly(scene,nextPieces)
    build.dispose()
    pieces=nextPieces
    build=nextBuild
    stance=next
    poses.forEach(b=>b.setAttribute('aria-pressed',b===button))
    playing=fromScratch=false
    progress=1
    changed=true
    spin(false)
    buttons()
    preset(0,true)
  })
  presets.forEach((b,i)=>b.onclick=()=>{spin(false);preset(i)})
  controls.addEventListener('start',()=>{move=null;spin(false);selected(-1)})
  controls.addEventListener('change',()=>dirty=true)
  canvas.ondblclick=e=>{
    const ray=new T.Raycaster()
    ray.setFromCamera(new T.Vector2(e.clientX/canvas.clientWidth*2-1,1-e.clientY/canvas.clientHeight*2),camera)
    const hit=ray.intersectObjects(build.objects)[0]
    if(!hit){preset(0);return}
    selected(-1)
    const orbit=new T.Spherical().setFromVector3(camera.position.clone().sub(controls.target))
    orbit.radius=Math.max(11,Math.min(34,orbit.radius*.55))
    travel({target:hit.point,orbit})
  }
  window.addEventListener('keydown',e=>{
    if(e.repeat||e.ctrlKey||e.metaKey||e.altKey)return
    const fn={' ':play,r:replay,t:()=>spin(!turn),m:sound,h:hide,escape:()=>{if(hidden)hide();spin(false);preset(0)}}[e.key.toLowerCase()]
    if(fn&&!(e.key===' '&&e.target.tagName==='BUTTON')){e.preventDefault();fn()}
  })
  window.addEventListener('resize',size)
  camera.position.set(0,28,110)
  controls.target.set(0,18.5,0)
  size();buttons();soundIcon()
  let previous=performance.now(),lastCount=pieces.length
  function frame(now){
    const dt=Math.min(.1,Math.max(0,(now-previous)/1000)); previous=now
    if(playing){
      progress=T.MathUtils.clamp(progress+dt*direction/(direction===1?10:6),0,1)
      changed=true
      if((direction>0&&progress===1)||(direction<0&&progress===0)){playing=false;buttons()}
    }
    if(changed){
      const {count,phase}=build.update(progress,fromScratch)
      if(count!==lastCount&&playing)click(count)
      lastCount=count
      $('phase').textContent=phase
      $('count').textContent=count.toLocaleString('en-US')+' pieces'
      slider.value=Math.round(progress*1000)
      slider.style.setProperty('--progress',progress*100+'%')
      slider.setAttribute('aria-valuetext',Math.round(progress*100)+'% assembled')
    }
    if(move){
      move.t=Math.min(1,move.t+dt*1.32)
      const t=move.t**2*(3-2*move.t),o=new T.Spherical()
      for(const k of ['radius','phi','theta'])o[k]=T.MathUtils.lerp(move.orbit[k],move.to.orbit[k],t)
      controls.target.lerpVectors(move.target,move.to.target,t)
      camera.position.setFromSpherical(o).add(controls.target)
      if(move.t===1)move=null
      dirty=true
    }else if(view===0){
      const to=pose(0),r=camera.position.distanceTo(controls.target)
      if(Math.abs(to.orbit.radius-r)>.005||Math.abs(to.target.y-controls.target.y)>.005){
        const k=reduced?1:1-Math.exp(-7*dt)
        camera.position.sub(controls.target).setLength(T.MathUtils.lerp(r,to.orbit.radius,k))
        controls.target.lerp(to.target,k);camera.position.add(controls.target)
        dirty=true
      }
    }
    controls.autoRotate=turn&&!move
    controls.update(dt)
    if(dirty||changed){
      draw(changed,progress)
      $('message').hidden=true
      dirty=changed=false
    }
    requestAnimationFrame(frame)
  }
  frame(previous)
}
try{start()}catch(error){
  console.error(error)
  $('message').textContent='Could not open the 3D viewer. Enable WebGL 2 and hardware acceleration, then reload.'
}

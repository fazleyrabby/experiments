import {history,setConditions,conditions,photoView,cutView,download,recordVideo} from './director.js'
import {atlas,arrive,stops} from './atlas.js'
import {poseTraffic} from './traffic.js'
import {shift} from './systems.js'
import {U,clamp,min,abs,lerp,exp,lake,forest,shared} from './core.js'
import {pipeline} from './render.js'
import {commuter,makeCar,lamps} from './car.js'
import {pose,followCamera} from './motion.js'
import {specs,createRun,createHill,hillFinish,step,motor,finish,autopilot,recover,switchModel} from './drive.js'
import {sound} from './sound.js'
import {$,hud,icon,toast,time,showCondition} from './hud.js'
import {tireTrails} from './tracks.js'
import {spray,gate} from './spray.js'

import {beginRecord,capture,invalidate} from './records.js'
import {ghost} from './ghost.js'
import {gamepads} from './gamepad.js'
const canvas=$('view')
const {camera,fleet,draw,scene,quality,graphics,selectQuality,lockCapture}=pipeline(canvas)
const view=followCamera(camera)
const cars=[0xf4140b,0xffa20b,0x287dbc,0xededed,0x45625b,0x852830].map((color,i)=>{
 const car=makeCar(i,color);fleet.add(car.root);return car
})
const options=[cars[0],makeCar(0,0x125bb7,1),makeCar(0,0xff7b10,2)]
const replay=ghost(fleet,options)
let showGhost=true,garage=false,orbit=0,lastX=null
const buttons=[...$('models').children]
function choose(i){
 const changed=run.drivers[0].model!==i
 switchModel(run.drivers[0],i)
 run.drivers[0].gear=min(run.drivers[0].gear,specs[i].bands.length-1)
 if(changed){
  if(run.time===0)beginRecord(run,weather)
  else invalidate(run)
 }
 $('spec').textContent=[
  'RWD   /   V12   ·   High downforce, strongest dry braking',
  'RWD   /   V8   ·   Wide steering angle, easy to drift',
  'AWD   /   Turbo four   ·   Quick steering, winter tires'
 ][i]
 fleet.remove(cars[0].root)
 cars[0]=options[i];fleet.add(cars[0].root)
 buttons.forEach((b,j)=>b.setAttribute('aria-pressed',i===j))
 for(const b of $('paints').children)b.setAttribute('aria-pressed',b.dataset.color===cars[0].paint.color.getHexString())
 if(!garage)toast(buttons[i].textContent)
 dirty=true
}
buttons.forEach((b,i)=>b.onclick=()=>choose(i))
for(const [name,color] of Object.entries({Rosso:'f4140b',Amber:'ff7b10',Cobalt:'125bb7',Alpine:'eeeeed',Graphite:'282a31',Jade:'007763',Violet:'843eba'})){
 const b=document.createElement('button');b.style.background='#'+color;b.title=name;b.setAttribute('aria-label',name);b.dataset.color=color
 b.onclick=()=>{cars[0].paint.color.set('#'+color);choose(options.indexOf(cars[0]))}
 $('paints').append(b)
}
function toggleGarage(){
 garage=!garage;keys.clear();dirty=true
 $('studio').hidden=!garage;$('hud').hidden=garage
 if(garage){orbit=run.drivers[0].x>0?-.67:.67;choose(options.indexOf(cars[0]));toast('Drag to rotate')}
}
$('garage').onclick=$('apply').onclick=toggleGarage
canvas.onpointerdown=e=>{if(garage||photo){lastY=e.clientY;lastX=e.clientX;canvas.setPointerCapture(e.pointerId)}}
canvas.onpointermove=e=>{
 if(photo&&lastX!==null){
  photoYaw+=(e.clientX-lastX)*.01;photoHeight=clamp(photoHeight+(e.clientY-lastY)*.014,.27,5.1)
  lastX=e.clientX;lastY=e.clientY;dirty=true
 }
 if(garage&&lastX!==null){orbit+=(e.clientX-lastX)*.009;lastX=e.clientX;dirty=true}}
canvas.onlostpointercapture=()=>lastX=null
const trails=tireTrails(scene),vapor=spray(scene),banner=gate(scene,finish)
const summit=gate(scene,hillFinish,forest)
const poll=gamepads()
let controller=null,drivingPad=false,waitNeutral=false
let run=createRun(true),night=false,golden=false,weather=0,angle=0,on=false,audio,elapsed=0,dirty=true
beginRecord(run,weather)
const keys=new Set(),panel=$('panel')
const views=['Chase','Hood','Tracking','High chase','Cockpit'],climates=['Clear','Rain','Snow']
function switches(){
 $('race').setAttribute('aria-pressed',run.racing);$('explore').setAttribute('aria-pressed',!run.racing&&!run.hill)
 $('hill').setAttribute('aria-pressed',!!run.hill)
 $('rankLabel').textContent=run.hill?'Elevation':'Position'
 $('rankUnit').textContent=run.hill?' m':' / 6'
 $('event').textContent=run.hill?'Bosco':'Sprint'
 $('standings').hidden=!run.racing&&!run.hill
 $('ghost').setAttribute('aria-pressed',showGhost)
 $('pad').hidden=run.racing||!!run.hill
 $('lake').disabled=$('climb').disabled=!run.auto
 $('pilot').setAttribute('aria-pressed',run.auto);$('pilot').textContent=run.auto?'Auto drive':'Manual'
 $('pilot').title='Toggle auto drive (X)'
 icon('garage','garage','Garage (G)')
 icon('light',night?'night':'day',night?'Switch to day (T)':golden?'Switch to night (T)':'Golden hour (T)')
 icon('weather',climates[weather].toLowerCase(),'Weather • '+climates[weather]+' (E)')
 icon('angle','angle','Camera • '+views[angle]+' (C)')
 icon('audio',on?'sound':'mute',on?'Mute audio (M)':'Enable audio (M)')
 icon('pause','pause','Pause (P)');icon('help','help','Controls (?)')
 dirty=true
}
function start(race,pad=false,standing=false,hill=false){
 panel.close();keys.clear()
 const model=options.indexOf(cars[0])
 run=hill?createHill(model):createRun(race,model,pad,standing)
 run.settings=settings;film.reset()
 drivingPad=false;waitNeutral=false
 U.wet.value=run.residual=+(weather===1);U.snow.value=+(weather===2)
 U.cloud.value=U.wet.value*.94+U.snow.value*.32
 beginRecord(run,weather);switches()
 if(pad)toast('Drift pad  ·  Throttle + steer + handbrake')
}
function display(title){
 if(panel.open){if(!run.done)panel.close();return}
 keys.clear()
 refresh()
 $('setup').hidden=run.done
 $('title').textContent=title
 $('keys').hidden=$('extras').hidden=run.done;$('hide').hidden=run.done
 const r=run.record
 const status=r?.saved?'New personal best'+(r.sessionOnly?' (this session)':''):r?.valid&&r.manual&&r.best?'PB '+time(r.best.time):'Unranked run'
 const result=run.hill?'Bosco  •  ½ '+time(run.split):('Position '+run.rank+' of 6')
 $('keys').hidden=title!=='Controls'
 $('result').textContent=run.done?result+'  •  '+time(run.time)+'  •  '+status:''
 $('starts').hidden=!run.racing
 $('resume').textContent=run.done?'Explore':'Resume'
 panel.showModal()
}
$('grid').onclick=()=>run.hill?restart():start(true,false,!run.standing)
$('standing').onclick=()=>start(true,false,true)
$('rolling').onclick=()=>start(true)
$('ghost').onclick=()=>{showGhost=!showGhost;switches();toast(showGhost?'Ghost on':'Ghost off')}
function chooseRoad(path){
 if(run.racing||run.hill||run.drivers[0].path!==shared||!run.auto)return
 run.choice=path;toast(path===forest?'Bosco · Forest climb':'Lago · Lakeside')
}
$('lake').onclick=()=>chooseRoad(lake)
$('climb').onclick=()=>chooseRoad(forest)
$('pad').onclick=$('practice').onclick=()=>start(false,true)
$('resetCar').onclick=()=>{invalidate(run);recover(run);panel.close();dirty=true}
$('resume').onclick=()=>run.done?start(false):panel.close()
function restart(){start(run.racing,run.pad,run.standing,run.hill)}
$('restart').onclick=restart
$('hide').onclick=()=>{panel.close();$('hud').hidden=true}
panel.oncancel=e=>{if(run.done)e.preventDefault()}
$('race').onclick=()=>{if(!run.racing)start(true)}
$('explore').onclick=()=>{if(run.racing||run.hill)start(false)}
$('hill').onclick=()=>start(false,false,true,true)
$('light').onclick=()=>{
 const next=!night&&!golden
 night=golden;golden=next
 switches();toast(night?'Night':golden?'Golden hour':'Day')
}
$('weather').onclick=()=>{weather=(weather+1)%3
 if(run.time===0)beginRecord(run,weather)
 else invalidate(run)
 switches();toast(climates[weather])}
$('angle').onclick=()=>{angle=(angle+1)%views.length;switches();toast(views[angle])}
$('pause').onclick=()=>display('Paused')
$('help').onclick=()=>display('Controls')
$('audio').onclick=()=>{audio??=sound();on=!on;audio.monitor.gain.value=+on;if(on)audio.ctx.resume();switches();toast(on?'Sound on':'Muted')}
function auto(value){
 autopilot(run,value)
 if(!value&&settings.manual){
  const d=run.drivers[0]
  d.gear=+motor(d).gear||1;d.manual=true
 }
 if(value){invalidate(run);waitNeutral=!!controller?.active;drivingPad=false}
 switches();toast(value?'Auto drive':'Manual drive')}
$('pilot').onclick=()=>auto(!run.auto)
canvas.onclick=()=>{if(!garage&&!photo&&filmTime<0)$('hud').hidden=false}
function key(k){
 if(panel.open)return
 if(run.auto)auto(false)
 keys.add(k)
}
function changeGear(direction){
 if(run.auto)auto(false)
 const d=run.drivers[0]
 d.clutch=keys.has('shift')
 shift(d,direction,specs[d.model])
}
$('lower').onpointerdown=()=>changeGear(-1)
$('raise').onpointerdown=()=>changeGear(1)
const controls={arrowup:'w',arrowdown:'s',arrowleft:'a',arrowright:'d'}
const shortcuts={t:'light',e:'weather',c:'angle',m:'audio',x:'pilot'}
addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey)return
 let k=e.key.toLowerCase();k=controls[k]||k
 if(modal.open)return
 if(!e.repeat&&k==='o'&&!garage&&!photo){recording();return}
 if(filmTime>=0||photo){
  if(k==='escape'||k==='v'&&filmTime>=0||k==='i'&&photo)leave()
  else if(k===' '&&filmTime>=0){e.preventDefault();$('play').click()}
  return
 }
 if(!e.repeat&&!garage){
  if(k==='v'){startFilm();return}
  if(k==='i'){startPhoto();return}
  if(k==='n'){$('atlas').click();return}
 }
 if(!panel.open&&!e.repeat){
  if(k==='g'||(garage&&(k==='escape'||k==='enter'))){toggleGarage();return}
  if(['1','2','3'].includes(k)){choose(+k-1);return}
 }
 if(garage)return
 if(!panel.open&&settings.manual&&[',','.','shift','<','>'].includes(k)){
  if(!e.repeat){
   if(k==='shift')key(k)
   else changeGear(k==='.'||k==='>'?1:-1)
  }
  return
 }
 if(['w','a','s','d',' '].includes(k)){e.preventDefault();key(k);return}
 if(e.repeat)return
 if(k==='p'||k==='?'||k==='escape'&&!panel.open){e.preventDefault();display(k==='?'?'Controls':'Paused');return}
 if(k==='z'){start(true,false,true);return}
 if(k==='u'){$('hill').click();return}
 if(k==='j'){start(false,true);return}
 if(k==='b'&&!run.done){invalidate(run);recover(run);dirty=true;toast('Back on road');return}
 if(k==='r'){restart();return}
 if(panel.open)return
 if(k==='k'){angle=angle===4?0:4;switches();toast(views[angle])}
 if(k==='q')chooseRoad(-run.choice)
 if(k==='y'&&(run.racing||run.hill))$('ghost').click()
 if(shortcuts[k])$(shortcuts[k]).click()
 if(k==='h')$('hud').hidden=!$('hud').hidden
 if(k==='f')document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.()
})
addEventListener('keyup',e=>{const k=e.key.toLowerCase();keys.delete(controls[k]||k)})
addEventListener('blur',()=>keys.clear())
for(const control of document.querySelectorAll('[data-key]')){
 control.onpointerdown=e=>{control.setPointerCapture(e.pointerId);key(control.dataset.key)}
 control.onlostpointercapture=()=>keys.delete(control.dataset.key)
}
addEventListener('resize',()=>dirty=true)
document.addEventListener('visibilitychange',()=>{if(audio)document.hidden?audio.ctx.suspend():(on||recorder)&&audio.ctx.resume()})

const settings=run.settings,film=history(),scenery=[]
let filmTime=-1,filmPaused=false,filmRate=1,director=true,photo=false,photoYaw=-.86,photoHeight=1.5
let priorWeather,priorHUD=false,recorder=null,lastY=null,base=0
const modal=$('mapPanel')
$('graphics').onclick=e=>{
 const value=e.target.dataset.quality
 if(value){selectQuality(value);refresh();dirty=true}
}
const refresh=()=>{
 showCondition(run.drivers[0])
 $('graphicsStatus').textContent=graphics.description
 for(const b of $('graphics').children)b.setAttribute('aria-pressed',b.dataset.quality===graphics.choice)
 for(const [id,label] of Object.entries({manual:'Gearbox',abs:'ABS',tc:'Traction',esc:'Stability',traffic:'Traffic',hands:'Hands'})){
  const b=$(id)
  b.disabled=id==='traffic'&&(run.racing||run.pad||run.hill)
  b.textContent=label+' · '+(b.disabled?'Explore':id==='manual'?settings[id]?'Manual':'Auto':settings[id]?'On':'Off')
  b.setAttribute('aria-pressed',!b.disabled&&settings[id])
 }
 $('replay').disabled=film.duration<.12
 $('record').textContent=$('filmRec').textContent=recorder?'Stop recording':'Record · O'
}
for(const id of Object.keys(settings))$(id).onclick=()=>{
 settings[id]=!settings[id]
 const d=run.drivers[0]
 if(id==='manual'){d.gear=+motor(d).gear||1;d.manual=settings.manual&&!run.auto}
 refresh()
}
$('actions').onclick=()=>display('Drive menu')
function closePanel(){
 if(panel.open)panel.close()
 keys.clear()
}
function startFilm(){
 if(film.duration<.12){toast('Drive a little further for replay');return}
 closePanel()
 priorWeather=conditions();priorHUD=$('hud').hidden
 $('hud').hidden=true;$('film').hidden=false
 filmTime=0;filmPaused=false;$('play').textContent='Pause'
 $('seek').max=film.duration;refresh()
}
$('play').onclick=()=>{
 if(filmTime>=film.duration)filmTime=0
 filmPaused=!filmPaused;$('play').textContent=filmPaused?'Play':'Pause'
}
$('seek').oninput=e=>{filmTime=+e.target.value;dirty=true}
$('rate').onclick=()=>{
 filmRate=filmRate===1?.5:filmRate===.5?.25:1
 $('rate').textContent=filmRate+'×'
}
$('cuts').onclick=()=>{director=!director;$('cuts').textContent=director?'Director':'Chase'}
function startPhoto(){
 closePanel()
 priorHUD=$('hud').hidden;$('hud').hidden=true;$('lens').hidden=false
 photo=true;dirty=true;toast('Drag to orbit and adjust height')
}
for(const input of $('lens').querySelectorAll('input'))input.oninput=()=>dirty=true
$('saveShot').onclick=()=>{
 render(0)
 canvas.toBlob(blob=>{if(blob)download(blob,'Passo-Rosso-'+Date.now()+'.png')})
}
function leave(){
 if(filmTime>=0){
  setConditions(priorWeather)
  if(recorder?.state==='recording')recording()
 }
 filmTime=-1;photo=false;lastX=null;dirty=true;keys.clear()
 U.aperture.value=0;U.exposure.value=1
 $('lens').hidden=$('film').hidden=true
 $('hud').hidden=priorHUD
 if(run.done)display(run.hill?'Summit reached':'Sprint complete')
}
$('endFilm').onclick=$('endShot').onclick=leave
function recording(){
 if(recorder){
  if(recorder.state!=='inactive')recorder.stop()
  return
 }
 if(!window.MediaRecorder||!canvas.captureStream){toast('Recording unavailable in this browser');return}
 try{
  if(panel.open&&run.done){startFilm();if(filmTime<0)return}
  closePanel()
  audio??=sound();audio.monitor.gain.value=+on;audio.ctx.resume()
  lockCapture(true)
  recorder=recordVideo(canvas,audio,ok=>{
   lockCapture(false);dirty=true
   recorder=null;$('stopRec').hidden=true;refresh()
   toast(ok?'Recording saved':'No frames captured')
  })
  $('stopRec').hidden=false;refresh()
 }catch(e){lockCapture(false);dirty=true;toast('Recording unavailable · '+e.message)}
}
$('record').onclick=$('filmRec').onclick=$('stopRec').onclick=recording
$('photo').onclick=startPhoto;$('replay').onclick=startFilm
function visit(i){
 modal.close();start(false)
 run=arrive(options.indexOf(cars[0]),i,base)
 run.settings=settings;switches();toast(stops[i][0])
}
stops.forEach(([name],i)=>{
 const b=document.createElement('button');b.textContent=(i+1)+' · '+name
 b.onclick=()=>visit(i);$('stops').append(b)
})
function updateMap(){
 $('section').textContent='Passo Rosso   /   '+String(1+base/1440).padStart(2,'0')
 $('backMap').disabled=!base
 atlas($('atlasMap'),run.drivers[0],base,visit)
}
$('atlas').onclick=()=>{
 closePanel()
 base=Math.max(0,Math.floor(run.drivers[0].s/1440)*1440)
 updateMap();modal.showModal()
}
$('nextMap').onclick=()=>{base+=1440;updateMap()}
$('backMap').onclick=()=>{base=Math.max(0,base-1440);updateMap()}
$('backDrive').onclick=()=>modal.close()
modal.onclose=()=>{if(run.done&&!panel.open)display('Results')}
function render(dt,state=run){
 const d=state.drivers[0]
 const cockpit=angle===4&&!garage&&!photo&&filmTime<0
 $('hud').classList.toggle('cockpit',cockpit)
 $('paddles').hidden=!settings.manual
 const inFilm=filmTime>=0
 if(inFilm)setConditions(state.weather)
 cars.forEach((car,i)=>{
  const driver=state.drivers[i]
  const vehicle=inFilm&&i===0?options[d.model]:car
  if(!i)for(const candidate of options){
   if(candidate===vehicle&&candidate.root.parent!==fleet)fleet.add(candidate.root)
   candidate.root.visible=false
  }
  vehicle.root.visible=!!driver&&(!garage||i===0)&&abs(driver.s-d.s)<310
  if(vehicle.root.visible)pose(driver,vehicle,garage)
  else U.cars.value[i].set(1e6,1e6,0)
  if(!i&&cockpit)vehicle.root.visible=false
 })
 if(state.traffic.length&&!scenery.length)for(let i=0;i<5;i++){
  const car=commuter(i);fleet.add(car.root);scenery.push(car)
 }
 scenery.forEach((car,i)=>{
  const {root}=car
  const c=state.traffic[i]
  root.visible=!!c&&!garage&&abs(c.s-d.s)<310
  if(!root.visible)return
  poseTraffic(car,c)
 })
 replay(run,showGhost&&!garage&&!inFilm&&!photo)
 U.residual.value=state.residual
 summit.visible=!!run.hill
 banner.visible=run.racing&&finish-d.s<340
 lamps(U.night.value,U.cloud.value,U.brake.value)
 const mode=inFilm?0:angle
 if(photo){
  $('focal').textContent=$('mm').value+' mm'
  U.exposure.value=2**(+$('ev').value);U.aperture.value=+$('blur').value;U.focus.value=+$('focus').value
  photoView(camera,d,photoYaw,photoHeight,+$('mm').value)
 }else if(inFilm&&director)cutView(camera,d,filmTime)
 else view(d,options[d.model],garage,orbit,mode,dt)
 const visible=state.traffic.length?{drivers:state.drivers.concat(state.traffic)}:state
 vapor(visible,garage);trails(state,garage||inFilm)
 draw(d.s,garage||photo?0:d.velocity,cockpit?4:garage||photo?-1:mode,d.path,d,settings.hands)
 if(!inFilm)hud(run,motor(d))
 canvas.dataset.ready='true'
}
function advance(dt){
 elapsed+=dt;U.tick.value=elapsed
 for(let remain=dt;remain>0&&!run.done;remain-=1/100){
  step(run,keys,min(remain,.01),U.wet.value,U.snow.value,waitNeutral?null:controller)
  capture(run)
 }
 const fade=(u,t,k)=>u.value=lerp(u.value,Number(t),1-exp(-dt*k))
 fade(U.golden,golden,2.4);fade(U.night,night,2.5);fade(U.wet,weather===1,2.1);fade(U.snow,weather===2,1.75)
 U.cloud.value=U.wet.value*.94+U.snow.value*.32
 film.add(run)
 if(run.done){
  if(recorder?.state==='recording')recording()
  display(run.hill?'Summit reached':'Sprint complete')
 }
}
// Read continuous controls once per frame and feed each physics substep.
// Menu actions fire only on the rising edge of a button.
function readController(){
 const wasConnected=!!controller
 if(document.hidden)return
 controller=poll()
 if(!controller){
  if(drivingPad&&!panel.open&&!garage&&!run.auto)display('Controller disconnected')
  drivingPad=false;waitNeutral=false
  return
 }
 if(!wasConnected)toast('Gamepad connected')
 if(!controller.active)waitNeutral=false
 const pressed=controller.pressed
 if(garage)return
 if(panel.open){
  if(pressed.includes('pause'))run.done?restart():panel.close()
  return
 }
 if(pressed.includes('pause')){display('Paused');return}
 if(pressed.includes('grid'))$('standing').click()
 if(pressed.includes('climb'))$('hill').click()
 if(pressed.includes('recover')){$('resetCar').click();toast('Back on road')}
 if(pressed.includes('auto'))auto(!run.auto)
 for(const id of ['camera','weather','light','lake','forest']){
  if(!pressed.includes(id))continue
  if(settings.manual&&(id==='weather'||id==='light'))changeGear(id==='weather'?-1:1)
  else $(id==='camera'?'angle':id==='forest'?'climb':id).click()
 }
 if(controller.active&&!waitNeutral){
  drivingPad=true
  if(run.auto)auto(false)
 }
}
let last=0
function frame(now){
 const frameSeconds=last?(now-last)*.001:0;last=now
 const dt=clamp(frameSeconds,0,.099)
 const normal=!photo&&filmTime<0&&!modal.open
 if(normal)readController()
 const active=!garage&&!panel.open&&!document.hidden&&!photo&&!modal.open
 let state=run
 if(active&&filmTime>=0){
  if(!filmPaused)filmTime=min(film.duration,filmTime+dt*filmRate)
  if(filmTime>=film.duration){
   filmPaused=true;$('play').textContent='Play'
   if(recorder?.state==='recording')recording()
  }
  $('seek').value=filmTime
  state=film.sample(filmTime);dirty=true
 }else if(active){quality(frameSeconds);advance(dt);dirty=true}
 if(dirty){render(dt,state);dirty=false}
 const p=state.drivers[0]
 audio?.update(state,motor(p).rpm,U.wet.value,U.snow.value,U.night.value,(on||!!recorder)&&active&&(filmTime<0||!filmPaused))
 requestAnimationFrame(frame)
}
switches();requestAnimationFrame(frame)

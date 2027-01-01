import {clamp,PI,abs,cos,sin,min,max} from './core.js'
import {grade,bend,inFork,shared,lake,forest,pathAt} from './math.js'
import {length,distance,hillStart,hillLength,hillDistance} from './drive.js'
export const $=id=>document.getElementById(id)
export function showCondition(p){
 const remaining=w=>Math.round(100*(1-w.wear))+'%'
 const worst=p.corners.reduce((a,b)=>a.wear>b.wear?a:b)
 $('tread').textContent=remaining(worst)+' min tread'
 $('tread').classList.toggle('warning',worst.wear>.65)
 const rows=[0,2,1,3].map((index,i)=>{
  const w=p.corners[index],tr=document.createElement('tr')
  const cells=[['Front L','Front R','Rear L','Rear R'][i],Math.round(w.temp),w.pressure.toFixed(1),remaining(w),Math.round(20+800*w.heat)]
  const warnings=[false,w.temp>105,w.pressure>40||w.pressure<26,w.wear>.65,w.heat>.63]
  cells.forEach((v,j)=>{
   const cell=tr.insertCell()
   cell.textContent=v;cell.classList.toggle('warning',warnings[j])
  })
  return tr
 })
 $('wheels').replaceChildren(...rows)
 $('brakeState').textContent=p.fade>.01?'Brake fade · '+Math.round(p.fade*100)+'% less braking force':'Brakes · Full braking force'
 $('brakeState').classList.toggle('warning',p.fade>.01)
}
const icons={
 garage:'<path d="M3 16v-5l2-2 2-4h10l2 4 2 2v5H3ZM5 16v3h2v-3m10 0v3h2v-3M5 9h14M6 13h2m8 0h2"/>',
 day:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
 night:'<path d="M21 14A9 9 0 0 1 10 3a9.3 9.3 0 1 0 11 11Z"/>',
 clear:'<path d="M7 19a4.5 4.5 0 1 1 0-9 6 6 0 0 1 12 1 4 4 0 0 1-1 8Z"/>',
 rain:'<path d="M6 15a4 4 0 0 1 .3-8 6 6 0 0 1 11.6 1 3.6 3.6 0 1 1 .1 7M10 14l-2 4m7-4-3 7m6-3-1 2"/>',
 snow:'<path d="M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3M3 11l4-2-1-4m15 6-4-2 1-4M3 13l4 2-1 4m15-6-4 2 1 4"/>',
 angle:'<path d="M3 7h4l2-3h6l2 3h4v13H3Z"/><circle cx="12" cy="13" r="4"/>',
 mute:'<path d="M3 9h4l5-4v14l-5-4H3ZM16 9l6 6m0-6-6 6"/>',
 sound:'<path d="M3 9h4l5-4v14l-5-4H3ZM16 8q4 4 0 8m3-11q7 7 0 14"/>',
 pause:'<path stroke-width="3.5" d="M8 5v14m8-14v14"/>',
 help:'<circle cx="12" cy="12" r="9.5"/><path d="M9 9a3 3 0 1 1 4 2.83c-.8.3-1 .8-1 2M12 17h.01"/>'
}
export function icon(id,key,label){
 const el=$(id);el.innerHTML='<svg viewBox="0 0 24 24">'+icons[key]+'</svg>'
 el.title=label;el.setAttribute('aria-label',label)
}
let timer
export function toast(msg){
 const e=$('toast');e.textContent=msg;e.style.opacity=1
 clearTimeout(timer);timer=setTimeout(()=>e.style.opacity=0,1450)
}
export function time(t){
 const ms=Math.round(t*1000)
 return String(Math.floor(ms/60000)).padStart(2,'0')+':'+(ms%60000/1000).toFixed(3).padStart(6,'0')
}
const ctx=$('map').getContext('2d')
const revs=Array.from({length:22},()=>$('rev').appendChild(document.createElement('i')))
export function hud(run,{gear,rpm}){
 if($('hud').hidden)return
 const p=run.drivers[0],s=p.s
 const r=run.record,best=r?.best
 $('best').textContent=r?.valid&&best?'PB  '+time(best.time):r&&!r.valid&&!run.auto?'Practice run':''
 $('ghost').hidden=!r?.valid||!best
 $('grid').textContent=run.hill?'Retry · R':run.standing?'Rolling start':'Grid start · Z'
 const split=!run.racing&&!run.hill&&s%1440>520&&s%1440<768
 $('junction').hidden=!split
 for(const [key,path] of [['lake',lake],['climb',forest]]){
  $(key).setAttribute('aria-pressed',(run.auto?run.choice:p.x<0?lake:forest)===path)
 }
 const count=run.countdown>0?Math.ceil(run.countdown):run.standing&&run.time<.78?'GO':''
 $('count').hidden=!count;$('count').textContent=count
 const braking=!run.auto&&!p.reverse&&run.brakeCue&&p.along>5&&!p.hand&&!count
 $('cue').hidden=!braking
 if(braking)$('cue').textContent=(run.bendDir>0?'↗':'↖')+'  BRAKE   '+Math.round(run.brakeCue*3.6)+' KM/H'
 $('slip').textContent=p.drifting?'DRIFT   '+Math.round(p.drift)+' M':p.hand?'HANDBRAKE':p.reverse?'REVERSE':p.fade>.05?'BRAKE FADE':p.draft>.29?'SLIPSTREAM':p.corners.some(w=>w.wear>.72)?'WORN TIRES':''
 const total=run.hill?hillLength:length,travel=run.hill?hillDistance(s):distance(s)
 $('rank').textContent=run.hill?'+'+Math.round(max(0,grade(s,forest)-grade(hillStart,forest))):run.rank
 $('progress').textContent=min(100,Math.floor(travel/total*100))
 $('clock').textContent=time(run.time)
 const splitTime=$('splitTime')
 splitTime.hidden=!run.split||run.time-run.split>2.8
 if(!splitTime.hidden){
  const comparison=r.valid&&Number.isFinite(best?.split)
  const delta=run.split-best?.split
  splitTime.textContent='½  '+(comparison?(delta>0?'+':'')+delta.toFixed(3)+' s':time(run.split))
  splitTime.style.color=comparison?(delta>0?'#ffc9aa':'#83ffbf'):'white'
 }
 const road=p.s%1440
 const surface=p.path===lake&&abs(road-1010)<89?'GRAVEL':run.snow>.45&&abs(road-526)<44?'ICE':''
 $('telemetry').textContent=[p.clutch?'CLUTCH':p.manual?'MT':'',surface,Math.round(p.temp)+'°C'].filter(Boolean).join('  ·  ')
 $('speed').textContent=Math.round(p.velocity*3.6);$('gear').textContent=gear
 $('distance').textContent=run.hill?Math.ceil(total-travel)+' m left':run.racing?(max(0,length-distance(s))/1000).toFixed(2)+' km left':(inFork(s)?p.path===lake?'Lago · ':'Bosco · ':'')+(p.rolling/1000).toFixed(2)+' km'
 revs.forEach((el,i)=>el.classList.toggle('on',i<rpm/390))
 const c=ctx;c.clearRect(0,0,480,400);c.save()
 c.translate(240,294);c.rotate(-p.heading);c.translate(-p.x*2.1,0)
 const base=bend(s,p.path)
 const choice=p.path===shared?(run.auto?run.choice:p.x<0?lake:forest):p.path
 function line(branch,color){
  c.beginPath()
  for(let i=-370;i<=370;i+=3)c.lineTo((bend(s+i,pathAt(s+i,branch))-base)*1.46,-i)
  c.strokeStyle='#121720a8';c.lineJoin='round';c.lineWidth=26;c.stroke()
  c.strokeStyle=color;c.lineWidth=12;c.stroke()
 }
 if(!run.racing&&!run.hill)line(-choice,'#adc6cb')
 line(choice,'white')
 for(const d of run.drivers.slice(1)){
  c.fillStyle='#202b36';c.strokeStyle='white';c.lineWidth=3;c.beginPath()
  c.arc((bend(d.s)-base)*1.46+d.x*2.1,s-d.s,7,0,PI*2);c.fill();c.stroke()
 }
 c.restore();c.save()
 c.globalCompositeOperation='destination-in'
 const g=c.createRadialGradient(240,218,87,240,218,212)
 g.addColorStop(0,'white');g.addColorStop(1,'transparent');c.fillStyle=g;c.fillRect(0,0,480,400);c.restore()
 c.beginPath();c.moveTo(240,265);c.lineTo(259,316);c.lineTo(240,307);c.lineTo(221,316);c.closePath()
 c.strokeStyle='white';c.lineWidth=6;c.stroke();c.fillStyle='#ff3525';c.fill()
}

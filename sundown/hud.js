import {keys,edge} from './keys.js'
export const $=s=>document.querySelector(s)
const icons={
  Clear:'<circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
  Cloudy:'<path d="M7 19a5 5 0 0 1-1-10 7 7 0 0 1 13 2 4 4 0 0 1-1 8Z"/>',
  Rain:'<path d="M5 15a4 4 0 0 1 1-8 6 6 0 0 1 12 1 4 4 0 0 1 1 7M8 13l-2 6m7-4-2 6m6-8-2 6"/>',
  Storm:'<path d="M6 16a4 4 0 0 1 0-8 6 6 0 0 1 12 0 4 4 0 0 1 0 8M14 10l-5 6h5l-4 6"/>'
}
const icon=n=>'<svg viewBox="0 0 24 24">'+icons[n]+'</svg>'
export const state={hour:18.25,weather:0,cycle:false,sound:false}
let timer
export function toast(msg){
  clearTimeout(timer);$('#toast').textContent=msg;$('#toast').style.opacity=1
  timer=setTimeout(()=>$('#toast').style.opacity=0,1500)
}
function panel(show){
  $('#panel').hidden=!show
  $('#conditions').setAttribute('aria-expanded',show)
}
function choose(n){
  state.weather=n
  const name=Object.keys(icons)[n]
  $('#weather').textContent=name;$('#skyIcon').innerHTML=icon(name)
  document.querySelectorAll('#weathers button').forEach((b,i)=>b.setAttribute('aria-pressed',i===n))
}
function cycle(on){
  state.cycle=on
  $('#cycle').setAttribute('aria-pressed',on)
}
export function controls(pressed,view,sound,reset){
  Object.keys(icons).forEach((name,n)=>{
    const b=document.createElement('button');b.innerHTML=icon(name)+name
    b.onclick=()=>choose(n);$('#weathers').appendChild(b)
  })
  choose(0)
  $('#conditions').onclick=()=>panel($('#panel').hidden)
  $('#cycle').onclick=()=>cycle(!state.cycle)
  $('#clock').oninput=e=>{cycle(false);state.hour=e.target.value/60}
  document.querySelectorAll('#hours button').forEach(b=>b.onclick=()=>{cycle(false);state.hour=Number(b.dataset.hour)})
  $('#sound').onclick=()=>{
    state.sound=!state.sound;$('#sound').setAttribute('aria-pressed',state.sound);sound(state.sound)
  }
  $('#full').onclick=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()}catch{toast('Fullscreen unavailable')}
  }
  if(!document.fullscreenEnabled)$('#full').hidden=true
  $('#cam').onclick=view
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('#panel,nav'))panel(false)})
  for(const b of document.querySelectorAll('[data-key]')){
    b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);pressed.add(b.dataset.key)}
    b.onlostpointercapture=()=>pressed.delete(b.dataset.key)
  }
  window.addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||e.repeat)return
    if(e.target===$('#clock')&&e.code.startsWith('Arrow'))return
    pressed.add(e.code)
    switch(e.code){
      case 'Escape':panel(false);$('#sea').focus();break
      case 'KeyH':panel(false);document.body.classList.toggle('hide');break
      case 'KeyT':document.body.classList.remove('hide');panel($('#panel').hidden);break
      case 'KeyM':$('#sound').click();break
      case 'KeyC':view();break
      case 'KeyF':$('#full').click();break
      case 'KeyR':reset();break
      case 'KeyE':choose((state.weather+1)%4);break
    }
  })
  window.addEventListener('keyup',e=>pressed.delete(e.code))
  window.addEventListener('blur',()=>pressed.clear())
  $('#meter').innerHTML='<i></i>'.repeat(20)
}
const ctx=$('#chart').getContext('2d')
function chart(x,z,yaw){
  const c=ctx
  c.clearRect(0,0,400,400);c.save();c.translate(200,200)
  function ring(r,color,width){
    c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.strokeStyle=color;c.lineWidth=width;c.stroke()
  }
  ring(190,'#051e2e87',17);ring(195,'#ffffffaa',3)
  c.clip();c.fillStyle='#103d4ce0';c.fillRect(-200,-200,400,400)
  c.save();c.scale(1.19,1.19);c.translate(-x,-z)
  for(let j=-800;j<=800;j+=36){
    c.fillStyle='#dafaff23';c.fillRect(j,-800,.85,1600);c.fillRect(-800,j,1600,.85)
  }
  for(const k of keys){
    if(Math.hypot(x-k.x,z-k.z)>290)continue
    c.beginPath()
    for(let i=0;i<=96;i++){
      const a=i*Math.PI/48,r=edge(k,a)
      c.lineTo(k.x+k.w*r*Math.cos(a),k.z+k.d*r*Math.sin(a))
    }
    c.closePath();c.lineJoin='round'
    for(const [width,color] of [[32,'#37909740'],[15,'#4da1a066'],[3,'#f4e2b9']]){
      c.lineWidth=width;c.strokeStyle=color;c.stroke()
    }
    c.fillStyle='#859c84';c.fill()
    if(k.type==='light'){
      c.beginPath();c.arc(k.x,k.z,6,0,Math.PI*2);c.fillStyle='#ffac5e';c.fill();c.strokeStyle='#3e4531';c.stroke()
    }
  }
  c.restore();ring(184,'#efffff7a',2)
  for(let i=0;i<60;i++){
    c.fillStyle=i%5?'#ffffff70':'#ffffffdd'
    c.fillRect(-1,-187,i%5?2:4,i%5?6:13);c.rotate(Math.PI/30)
  }
  c.textAlign='center';c.font='bold 32px DM';c.fillStyle='white';c.shadowColor='#0a1624';c.shadowBlur=9;c.fillText('N',0,-134)
  c.rotate(-yaw);c.beginPath();c.moveTo(0,-27);c.lineTo(17,18);c.lineTo(0,10);c.lineTo(-17,18);c.closePath()
  c.fill();c.restore()
  $('#place').textContent=z<-126&&z>-283&&Math.abs(x)<48?'Mangrove Cut':Math.hypot(x,z)>386?'Open Water':'Palma Keys'
}
let last=-1
export function hud(t,x,z,yaw,speed){
  if(t-last<.067)return
  last=t
  let m=Math.floor(state.hour*60+.00001)
  $('time').textContent=[Math.floor(m/60),m%60].map(v=>String(v).padStart(2,'0')).join(':')
  $('#clock').value=m
  document.querySelectorAll('#hours button').forEach(b=>b.setAttribute('aria-pressed',state.hour===+b.dataset.hour))
  chart(x,z,yaw)
  $('#speed b').textContent=Math.round(Math.abs(speed)*1.94384)
  Array.from($('#meter').children).forEach((el,i)=>el.classList.toggle('lit',i<=Math.abs(speed)*19/25))
}

// Synthesize engine orders, filtered air and gravel, showers and distant calls.
import {motor as revs} from './drive.js'
export function sound(ctx=new AudioContext()){
 const bus=ctx.createGain(),limit=ctx.createDynamicsCompressor()
 const monitor=ctx.createGain()
 bus.connect(limit).connect(monitor).connect(ctx.destination);bus.gain.value=0
 const tone=(type,hz,gain,node=bus)=>{
  const o=ctx.createOscillator(),g=ctx.createGain()
  o.type=type;o.frequency.value=hz;g.gain.value=gain;o.connect(g).connect(node);o.start()
  return [o.frequency,g.gain]
 }
 const motor=ctx.createBiquadFilter()
 motor.type='lowpass';motor.frequency.value=510;motor.connect(bus)
 const harmonics=[.5,1,2,3,4,6,8].map((n,i)=>tone(i===1?'triangle':'sine',55*n,0,motor))
 const noise=ctx.createBuffer(1,ctx.sampleRate*5,ctx.sampleRate),a=noise.getChannelData(0)
 for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1
 function band(f,q,target=bus){
  const o=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),g=ctx.createGain()
  filter.type='bandpass';filter.frequency.value=f;filter.Q.value=q
  o.buffer=noise;o.loop=true;o.connect(filter).connect(g).connect(target);o.start(0,Math.random()*4)
  g.gain.value=0;return [filter.frequency,g.gain]
 }
 const [air,wind]=band(260,.71),[,road]=band(940,.42),[,rain]=band(4700,.77),[,leaf]=band(1900,1.5)
 const [rubber,scrub]=band(1440,7.5)
 const [whine,squeal]=tone('sine',940,0)
 // Separate passing engines move in stereo and shift with closing speed.
 const pack=Array.from({length:5},()=>{
  const pan=ctx.createStereoPanner();pan.connect(bus)
  return {pan:pan.pan,rumble:tone('triangle',88,0,pan),exhaust:tone('sine',300,0,pan),tires:band(720,.69,pan)}
 })
 const bank=ctx.createStereoPanner();bank.pan.value=.79;bank.connect(bus)
 const [,falls]=band(1250,.41,bank),[,base]=band(285,.84,bank)
 const [,induction]=band(196,3.3)
 let nextCall=0
 function call(t,night){
  const p=ctx.createStereoPanner();p.pan.value=Math.random()*1.8-.9;p.connect(bus)
  const o=ctx.createOscillator(),g=ctx.createGain();o.connect(g).connect(p)
  const f=night?3700:1650+Math.random()*780
  const count=night?6:3
  for(let i=0;i<count;i++){
   const u=t+i*(night?.075:.236),length=night?.057:.151
   o.frequency.setValueAtTime(f*(night?1:.86+i*.07),u)
   o.frequency.exponentialRampToValueAtTime(f*(night?1.045:1.48),u+length*.64)
   o.frequency.exponentialRampToValueAtTime(f,u+length)
   g.gain.setValueAtTime(0,u);g.gain.linearRampToValueAtTime(night?.012:.029,u+.021)
   g.gain.linearRampToValueAtTime(0,u+length)
  }
  o.start(t);o.stop(t+1);o.onended=()=>p.disconnect()
 }
 return {ctx,output:limit,monitor,update(run,rpm,wet,snow,night,on,t=ctx.currentTime){
  const v=run.drivers[0].velocity/65
  function set(param,x,dt=.08){param.setTargetAtTime(x,t,dt)}
  set(bus.gain,on?.78:0)
  const d=run.drivers[0],slip=d.skid*(1-snow*.97-d.water*.59)
  const water=Math.exp(-Math.abs(d.s%1440-264)/15)
  set(falls,.28*water);set(base,.39*water)
  set(induction,.086*d.throttle+.038*v)
  for(const [i,{pan,rumble,exhaust,tires}] of pack.entries()){
   const other=run.drivers[i+1]||run.traffic?.[i]
   if(!other){
    set(rumble[1],0);set(exhaust[1],0);set(tires[1],0);continue
   }
   const dx=other.x-d.x,dz=other.s-d.s
   const range=Math.hypot(dz,dx,2.4)
   const shift=1+(d.along-other.along)*dz/range/343
   const hz=revs(other).rpm/60*shift
   const gain=(.69+.31*other.throttle)/(1+.021*range*range)
   set(pan,dx/range)
   set(rumble[0],hz*(other.model===1?.98:1.49));set(rumble[1],.086*gain)
   set(exhaust[0],hz*(other.model===0?6:other.model===1?4:2));set(exhaust[1],.034*gain)
   set(tires[1],(.107+wet*.27)*gain*other.velocity/40)
  }
  set(rubber,1110+215*Math.sin(t*15)+v*172)
  set(whine,802+v*194+Math.sin(t*38)*25+slip*176,.018)
  set(scrub,slip*.389,.04);set(squeal,slip*.028,.039)
  const mix=[[.034,.048,.041,.024,.044,.056,.022],[.058,.094,.05,.045,.04,.022,.011],[.041,.066,.071,.028,.032,.021,.018]][d.model]
  for(let i=0;i<harmonics.length;i++){
   const [hz,amp]=harmonics[i]
   set(hz,rpm/60*[.5,1,2,3,4,6,8][i]*(1+.003*Math.sin(t*21)),.053)
   set(amp,mix[i]*(run.racing?1:.48)*(.53+.34*v+.28*d.throttle))
  }
  set(motor.frequency,330+rpm*.088)
  set(air,157+v*162+43*Math.sin(t*.84));set(wind,.139+.28*v+.165*snow+.049*Math.sin(t*1.7))
  set(road,v*(.092+.16*d.water+.17*d.puddle+.05*snow*(1-d.pack)));set(rain,.284*wet);set(leaf,.04+.018*Math.sin(t*.67))
  if(t>nextCall&&on&&wet+snow<.35){
   call(t+.03,night>.5);nextCall=t+2.3+Math.random()*(run.racing?8:4)
  }
 }}
}

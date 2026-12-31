import {lerp,min,wrap} from './math.js'

// One record per grid type, car and weather. A packed sample every 100 ms
// keeps a four-minute replay below 100 KB, even with a long slide.
const stride=6
const memory=new Map()
export function beginRecord(run,weather,storage){
 if(!run.racing&&!run.hill)return
 const model=run.drivers[0].model
 const key=(run.hill?'passo-rosso.bosco.v1.':'passo-rosso.v2.')+[model,weather,+run.standing].join('.')
 let best=memory.get(key)
 try{
  storage??=globalThis.localStorage
  const raw=JSON.parse(storage?.getItem(key)??'null')
  if(raw&&raw.time>0&&raw.time<=600&&Array.isArray(raw.frames)&&
    raw.frames.length===stride*(Math.floor((raw.time+1e-6)*10)+1)&&raw.frames.every(Number.isFinite)&&
    (!best||raw.time<best.time))best=raw
 }catch{}
 run.record={key,best,storage,frames:[],valid:true,manual:!run.auto}
 capture(run)
}
export function invalidate(run){
 if(run.record)run.record.valid=false
}
export function capture(run){
 const r=run.record
 if(!r||!r.valid||r.saved)return
 if(!run.auto)r.manual=true
 if(run.time>600||run.auto&&(r.manual||run.time>3)){invalidate(run);return}
 const d=run.drivers[0]
 if(run.time+1e-6>=r.frames.length/(stride*10)){
  r.frames.push(Math.round(d.s*100),Math.round(d.x*100),Math.round(wrap(d.heading)*1000),
   Math.round(d.steer*1000),Math.round(d.roll*1000),Math.round(d.pitch*1000))
 }
 if(!run.done||!r.manual||r.best&&run.time>=r.best.time)return
 const data={time:run.time,split:run.split,frames:r.frames}
 memory.set(r.key,data)
 r.saved=true
 try{r.storage.setItem(r.key,JSON.stringify(data))}catch{r.sessionOnly=true}
}
export function playback(best,time){
 if(!best||time>best.time)return null
 const {frames}=best,t=time*10,i=Math.floor(t)*stride,j=min(i+stride,frames.length-stride)
 const sample=(k,scale=1000)=>lerp(frames[i+k],frames[j+k],t%1)/scale
 const heading=frames[i+2]/1000+wrap((frames[j+2]-frames[i+2])/1000)*(t%1)
 return {s:sample(0,100),x:sample(1,100),heading,steer:sample(3),roll:sample(4),pitch:sample(5)}
}

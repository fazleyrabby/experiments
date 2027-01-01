import {U,V,clamp,lerp,abs,cos,sin,angle,wrap,tunnel,shoulder} from './core.js'
import {point} from './road.js'

const channels=['tick','night','wet','snow','golden','cloud']
const fields=['s','x','velocity','forward','side','heading','steer','wheel','yawTravel','rearWheel','roll','pitch','heave','throttle','disc','temp','skid','dirt','mud','snowpack','moisture','flow','water','puddle','impact','slip']
function driverSnapshot(d){
 const copy={...d}
 if(d.corners)copy.corners=d.corners.map(w=>({...w}))
 return copy
}
function blend(a,b,u){
 if(!b||a.path!==b.path||abs(a.s-b.s)>10)return a
 const d={...a}
 for(const key of fields)if(Number.isFinite(a[key]))d[key]=lerp(a[key],b[key],u)
 d.heading=a.heading+wrap(b.heading-a.heading)*u
 return d
}
// Time-indexed ring. No storage of rendered frames or live physics objects.
export function history(){
 const samples=new Array(930)
 let index=0,count=0
 const frame=i=>samples[(index-count+i+samples.length)%samples.length]
 return {
  reset(){index=count=0},
  get duration(){return count?frame(count-1).time-frame(0).time:0},
  add(run){
   if(run.countdown>0||count&&run.time-frame(count-1).time<1/30&&!run.done)return
   samples[index]={time:run.time,drivers:run.drivers.map(driverSnapshot),traffic:run.traffic.map(driverSnapshot),
    weather:channels.map(name=>U[name].value),residual:run.residual}
   index=(index+1)%samples.length;count=Math.min(samples.length,count+1)
  },
  sample(seconds){
   if(!count)return null
   const t=clamp(seconds,0,this.duration)+frame(0).time
   let lo=0,hi=count-1
   while(hi-lo>1){
    const mid=(hi+lo)>>1
    if(frame(mid).time<=t)lo=mid
    else hi=mid
   }
   const a=frame(lo),b=frame(hi),u=(t-a.time)/Math.max(.00001,b.time-a.time)
   return {...a,time:t,weather:a.weather.map((x,i)=>lerp(x,b.weather[i],u)),
    drivers:a.drivers.map((d,i)=>blend(d,b.drivers[i],u)),traffic:a.traffic.map((d,i)=>blend(d,b.traffic[i],u))}
  }
 }
}
export const conditions=()=>channels.map(name=>U[name].value)
export const setConditions=list=>channels.forEach((name,i)=>U[name].value=list[i])

export function photoView(camera,d,yaw,height,mm){
 const portrait=clamp(1.4-camera.aspect)
 const radius=7.1+portrait*3.6
 const dir=angle(d.s,d.path),theta=yaw-d.heading+dir
 const lateral=clamp(d.x+sin(theta)*radius,-5.21-shoulder(d.s,d.path),5.21+shoulder(d.s,d.path))
 const station=d.s-radius*cos(theta)
 camera.position.copy(point(station,lateral,height,d.path))
 camera.lookAt(U.carPos.value.clone().add(V(0,.66,0)))
 camera.fov=2*Math.atan((12+portrait*10)/mm)*180/Math.PI
 camera.updateProjectionMatrix()
}
export function cutView(camera,d,t){
 const shot=Math.floor(t/3.8)%4,u=t/3.8%1
 const dir=angle(d.s,d.path),limit=tunnel(d.s)?4.9:6.7
 const offset=[-6.9,10.8,5.4,-9.4][shot]
 const side=[-3.7+u*1.7,3.92,-4.51,3.4-u*6.8][shot]
 const h=[1.12+.41*u,.84,2.5+u*1.4,limit-1.6*u][shot]
 camera.position.copy(point(d.s+offset,clamp(side+d.x*.28,-4.93,4.93),h,d.path))
 const focus=U.carPos.value.clone().add(V(.38*cos(dir),.82, .38*sin(dir)))
 camera.lookAt(focus)
 camera.fov=[34,24,36,42][shot]+clamp(1.2-camera.aspect)*36
 camera.updateProjectionMatrix()
}
export function download(blob,name){
 const url=URL.createObjectURL(blob),a=document.createElement('a')
 a.download=name;a.href=url;a.click()
 setTimeout(()=>URL.revokeObjectURL(url),30000)
}
export function recordVideo(canvas,audio,stopped){
 const type=['video/mp4;codecs=avc1.42001f,mp4a.40.2','video/webm;codecs=vp9,opus','video/webm'].find(v=>MediaRecorder.isTypeSupported(v))
 const mix=audio.ctx.createMediaStreamDestination()
 const stream=canvas.captureStream(30)
 stream.addTrack(mix.stream.getAudioTracks()[0])
 const recorder=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:12500000})
 const chunks=[]
 audio.output.connect(mix)
 recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
 recorder.onstop=()=>{
  audio.output.disconnect(mix)
  for(const track of stream.getTracks())track.stop()
  if(chunks.length)download(new Blob(chunks,{type:recorder.mimeType}),'Passo-Rosso-'+Date.now()+(recorder.mimeType.includes('mp4')?'.mp4':'.webm'))
  stopped(!!chunks.length)
 }
 recorder.start(1000)
 return recorder
}

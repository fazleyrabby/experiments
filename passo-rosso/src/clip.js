// Fixed-step, HUD-free race capture. The offline audio graph follows the
// same clock as the wheels, independent of how long a frame takes to render.
import {U,clamp} from './core.js'
import {pipeline} from './render.js'
import {makeCar,lamps} from './car.js'
import {pose,followCamera} from './motion.js'
import {createRun,step,motor} from './drive.js'
import {sound} from './sound.js'
import {tireTrails} from './tracks.js'
import {spray} from './spray.js'

const fps=60,duration=36,width=1920,height=1080,sampleRate=48000
const send=async(kind,data)=>{
 const result=await fetch('/'+kind,{method:'POST',headers:{'X-Render':location.pathname.slice(1)},body:data})
 if(!result.ok)throw Error(await result.text())
}
const ease=(start,end,t)=>{
 const a=clamp((t-start)/(end-start))
 return a*a*(3-2*a)
}
async function capture(){
 const canvas=document.querySelector('canvas')
 const {camera,fleet,scene,draw}=pipeline(canvas,{width,height})
 const cars=[0xf4140b,0xffa20b,0x287dbc,0xededed,0x45625b,0x852830].map((paint,id)=>{
  const car=makeCar(id,paint)
  fleet.add(car.root)
  return car
 })
 const trails=tireTrails(scene),vapor=spray(scene),view=followCamera(camera)
 const run=createRun(true),driver=run.drivers[0],keys=new Set()
 const audio=sound(new OfflineAudioContext(2,sampleRate*duration,sampleRate))
 const config={codec:'avc1.64002a',width,height,framerate:fps,bitrate:44000000,avc:{format:'annexb'},latencyMode:'realtime'}
 const avc=window.VideoEncoder&&(await VideoEncoder.isConfigSupported(config)).supported
 let codecError,encoder,chunks=[]
 if(avc){
  encoder=new VideoEncoder({
   output:chunk=>{const data=new Uint8Array(chunk.byteLength);chunk.copyTo(data);chunks.push(data)},
   error:e=>{codecError=e}
  })
  encoder.configure(config)
 }
 await send('log',avc?'H264':'MJPEG')
 for(let i=0;i<duration*fps;i++){
  const t=i/fps
  const snow=ease(22,26,t)
  U.tick.value=t
  U.wet.value=ease(10,13,t)*(1-snow)
  U.snow.value=snow
  U.night.value=ease(15,19.3,t)*(1-ease(26,30.5,t))
  U.cloud.value=U.wet.value*.94+snow*.32
  for(let k=0;k<2;k++)step(run,keys,.5/fps,U.wet.value,snow)
  cars.forEach((car,id)=>pose(run.drivers[id],car,false))
  lamps(U.night.value,U.cloud.value,U.brake.value)
  view(driver,cars[0],false,0,0,1/fps)
  vapor(run,false);trails(run,false)
  draw(driver.s,driver.velocity,0)
  audio.update(run,motor(driver).rpm,U.wet.value,snow,U.night.value,true,t)
  if(avc){
   const frame=new VideoFrame(canvas,{timestamp:Math.round(t*1e6),alpha:'discard'})
   encoder.encode(frame,{keyFrame:i%120===0})
   frame.close()
   if(codecError)throw codecError
   if(encoder.encodeQueueSize>8)await encoder.flush()
  }else{
   chunks.push(await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.967)))
  }
  if((i+1)%30===0){
   if(avc)await encoder.flush()
   await send('frames',new Blob(chunks))
   chunks=[]
   document.title='Rendering '+(i+1)+' / '+duration*fps
  }
 }
 encoder?.close()
 const buffer=await audio.ctx.startRendering()
 const L=buffer.getChannelData(0),R=buffer.getChannelData(1)
 const pcm=new Float32Array(L.length*2)
 for(let i=0;i<L.length;i++){pcm[2*i]=L[i];pcm[2*i+1]=R[i]}
 await send('sound',pcm)
 document.title='Race render complete'
}
capture().catch(e=>{document.title='Render failed';send('log',String(e)+' '+e.stack)})

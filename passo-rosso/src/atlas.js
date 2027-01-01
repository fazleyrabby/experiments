import {bend,shared,lake,forest,pathAt,angle} from './math.js'
import {createRun} from './drive.js'

export const stops=[
 ['Waterfall',215,shared],['Belvedere',430,shared],['Arch bridge',479,shared],
 ['Caffè Alpino',604,shared],['Lago gravel',915,lake],['Bosco summit',988,forest],['Tunnel',1328,shared]
]
export function arrive(model,index,base=0){
 const [,offset,path]=stops[index]
 const run=createRun(false,model)
 const d=run.drivers[0],s=base+offset
 Object.assign(d,{s,path,heading:angle(s,path),x:1.85,velocity:0,along:0,forward:0})
 run.auto=false;run.choice=path===shared?lake:path
 return run
}
export function atlas(canvas,driver,base,select){
 const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height
 const position=(s,path)=>[45+(s-base)/1440*(w-90),h*.48+1.29*bend(s,path)]
 c.fillStyle='#122326';c.fillRect(0,0,w,h)
 c.strokeStyle='#d4f5da18';c.lineWidth=1.5
 for(let j=0;j<31;j++){
  c.beginPath()
  for(let x=0;x<=w;x+=4)c.lineTo(x,17*j+Math.sin(x*.017+j*.19)*13+Math.cos(x*.023)*6)
  c.stroke()
 }
 c.beginPath();c.moveTo(0,0)
 for(let i=0;i<=1440;i+=4){const [x,y]=position(base+i,pathAt(base+i,lake));c.lineTo(x,y-57)}
 c.lineTo(w,0);c.fillStyle='#1a4153';c.fill()
 c.lineJoin=c.lineCap='round'
 for(const [width,color] of [[17,'#0c1517'],[8,'#f1ede3']])for(const path of [forest,lake]){
  c.beginPath()
  for(let i=0;i<=1440;i+=2)c.lineTo(...position(base+i,pathAt(base+i,path)))
  c.strokeStyle=color;c.lineWidth=width;c.stroke()
 }
 const markers=stops.map(([,s,path],i)=>{
  const [x,y]=position(s+base,path)
  c.fillStyle='#ec4234';c.beginPath();c.arc(x,y,19,0,7);c.fill()
  c.fillStyle='white';c.font='bold 22px Arial';c.textAlign='center';c.fillText(i+1,x,y+8)
  return [x,y]
 })
 if(driver.s>=base&&driver.s<base+1440){
  const [x,y]=position(driver.s,driver.path)
  c.strokeStyle='#65ffcf';c.lineWidth=6;c.beginPath();c.arc(x,y,25,0,7);c.stroke()
 }
 canvas.onclick=e=>{
  const r=canvas.getBoundingClientRect()
  const i=markers.findIndex(([x,y])=>Math.hypot((e.clientX-r.left)*w/r.width-x,(e.clientY-r.top)*h/r.height-y)<28)
  if(i>=0)select(i)
 }
}

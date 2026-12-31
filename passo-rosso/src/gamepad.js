import {clamp,abs} from './math.js'

// W3C standard mapping. Keep a small neutral region so a resting stick
// cannot seize the wheel during a rolling start.
const axis=(v,dead)=>Math.sign(v)*clamp((abs(v)-dead)/(1-dead))
const actions={1:'recover',2:'camera',3:'auto',4:'weather',5:'light',9:'pause',
 12:'climb',13:'grid',14:'lake',15:'forest'}
export function readPad(pad,previous=0){
 const stick=axis(pad.axes[0]||0,.13)
 const trigger=i=>axis(pad.buttons[i]?.value||0,.045)
 const steer=stick*(.55+.45*stick*stick)
 const gas=trigger(7),brake=trigger(6),hand=!!pad.buttons[0]?.pressed
 let held=0
 const pressed=[]
 for(const i in actions){
  if(!pad.buttons[i]?.pressed)continue
  held|=1<<i
  if(!(previous&(1<<i)))pressed.push(actions[i])
 }
 return {steer,gas,brake,hand,held,pressed,active:!!(steer||gas||brake||hand)}
}
export function gamepads(){
 let index=-1,held=0
 return ()=>{
  let pads
  try{pads=navigator.getGamepads?.()}catch{return null}
  if(!pads)return null
  let chosen=null
  for(const pad of pads){
   if(!pad?.connected||pad.mapping!=='standard')continue
   const sample=readPad(pad,pad.index===index?held:0)
   if(!chosen||pad.index===index)chosen={index:pad.index,...sample}
   if(sample.active||sample.pressed.length){chosen={index:pad.index,...sample};break}
  }
  index=chosen?.index??-1;held=chosen?.held??0
  return chosen
 }
}

const presets=['performance','balanced','ultra']
const key='passo-rosso.graphics'
export function graphicsSettings(mobile,storage){
 let choice='auto',level=mobile?0:2,elapsed=0,frames=0,headroom=0,fps=0
 const valid=name=>name==='auto'||presets.includes(name)
 try{
  const saved=storage?.getItem(key)
  if(valid(saved))choice=saved
 }catch{}
 if(choice!=='auto')level=presets.indexOf(choice)
 return {
  get choice(){return choice},
  get level(){return level},
  get description(){return presets[level]+(fps?' · '+fps+' FPS':'')},
  select(name){
   if(!valid(name))return
   choice=name
   if(name!=='auto')level=presets.indexOf(name)
   headroom=elapsed=frames=fps=0
   try{storage?.setItem(key,name)}catch{}
  },
  sample(dt){
   if(!Number.isFinite(dt)||dt<=0||dt>1)return false
   elapsed+=dt;frames++
   if(elapsed<1.2)return false
   fps=Math.round(frames/elapsed);frames=elapsed=0
   if(choice!=='auto')return false
   // React to sustained slow frames. Require ample recovery time before
   // retrying a more expensive preset near a busy stretch of the pass.
   const previous=level
   headroom=fps>=58?headroom+1:0
   if(fps<49&&level>0)level--
   if(headroom>=7&&level<2){level++;headroom=0}
   return previous!==level
  }
 }
}

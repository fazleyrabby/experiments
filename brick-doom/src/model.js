import {at,box,pin,plate,stage,pieces,proportions,reset} from './bricks.js'
import {legs,arms} from './armor.js'
import {mask} from './mask.js'
import {cowl,hood,mantle} from './mantle.js'
import {cuirass,regalia,clasps} from './cuirass.js'

const sides=[-1,1]

function throne(){
  box('basalt',0,4.75,-2.4,20,9.5,13)
  box('lining',0,9.88,-1.91,18.8,1.01,12.92)
  for(const y of [1.31,6.85,7.63,8.45]){
    box('iron',0,y,-2.33,20.34,.21,13.33)
  }
  box('basalt',0,24.5,-9,22.4,33.4,2.42)
  box('iron',0,24,-7.73,19.97,32.94,.51)
  for(let i=-7;i<=7;i++){
    const h=30.63+Math.abs(i)*.19
    box(i%2?'gunmetal':'iron',i*1.25,9+h/2,-7.27,1.17,h,.8)
  }
  for(const s of sides){
    box('patina',s*10.96,21.13,-8.42,1.55,42.24,3.36)
    box('nickel',s*10.57,21,-6.74,.134,41.98,.26)
    box('basalt',s*10.46,9.71,-.72,3.95,19.42,14.7)
    box('iron',s*10.46,19.55,-.72,4.06,.56,14.78)
    box('gunmetal',s*10.46,9.73,6.67,3.67,19.27,.38)
    plate('nickel',s*10.46,19.33,6.96,[[-1.76,0],[1.76,0],[0,-1.5]],.135)
    plate('iron',s*10.46,19.18,7.05,[[-1.32,0],[1.32,0],[0,-1.09]],.13)
    for(const edge of [-1,1]){
      box('patina',s*10.46+edge*1.44,9.39,6.92,.089,18.83,.09)
    }
  }
}

function base(seated){
  stage('Plinth')
  const radius=seated?19:14
  pin('basalt',0,-1.62,0,radius,2.6,0)
  pin('iron',0,-2.45,0,radius+.13,.32,0)
  pin('patina',0,-.56,0,radius+.034,.17,0)
  pin('basalt',0,-.22,0,radius-.31,.45,0)
  if(seated)throne()
}

export function model(pose){
  reset()
  const seated=pose==='throne'
  const y=seated?-6.75:0,z=seated?-3.05:0
  base(seated)
  proportions(.866,1.104,.91,()=>{
    legs(seated)
    mantle(seated)
    at(0,y,z,0,0,0,()=>{
      cuirass()
      regalia(seated)
      arms(pose)
      hood()
    })
  })
  at(0,y*1.104,z*.91,0,0,0,()=>{
    clasps()
    at(seated?.71:0,37.65,0,seated?.13:0,seated?-.1:0,seated?-.11:0,()=>{
      at(0,-34,0,0,0,0,mask)
      at(0,-34,0,0,0,0,cowl)
    },.827)
  })
  return pieces.slice()
}

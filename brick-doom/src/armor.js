import {at,box,plate,pin,shell,stage,link,H,panel,piping,limb} from './bricks.js'
const {sin,cos,PI}=Math
const sides=[-1,1]
const move=(x,y,z,fn)=>at(x,y,z,0,0,0,fn)
function rivets(x,y,z,r=.13){
  for(const s of sides)pin('steel',x*s,y,z,r,.185)
}

function boot(s,seated){
  at((seated?5.73:4.56)*s,0,seated?5.58-s*.68:-s*1.04,0,s*.23,0,()=>{
    move(0,0,1.07,()=>{
      shell('gunmetal',[[0,2.24,3.86],[.61,2.28,3.91,'black'],[.91,2.28,3.77,'nickel'],[1.53,2.17,3.66],[2.05,1.98,2.85],[2.98,1.83,2.14]],8,.58)
      for(let i=0;i<3;i++){
        box(i?'iron':'nickel',0,1.81+i*.42,3.25-i*.67,3.1,.22,1.02,false,.55)
      }
      rivets(1.23,1.39,3.49)
    })
    at(0,2.7,0,.061,0,(seated?.043:.088)*s,()=>{
      shell('gunmetal',[[0,1.93,2.12],[.53,2.04,2.26,'steel'],[1.38,1.94,2.09,'iron'],[4.5,2.12,2.29],[6.85,2.37,2.45],[7.18,2.41,2.49,'nickel'],[8.9,2.12,2.19,'black']])
      at(0,4.14,2.28,.054,0,0,()=>{
        plate('nickel',0,0,0,[[-1.33,2.76],[-1.08,-2.63],[0,-3.19],[1.08,-2.63],[1.33,2.76],[0,2.33]],.26)
        plate('gunmetal',0,0,.18,[[-1.14,2.53],[-.91,-2.52],[0,-2.98],[.91,-2.52],[1.14,2.53],[0,2.12]],.19)
        plate('steel',0,0,.31,[[0,2.27],[.21,1.96],[.09,-2.49],[0,-2.84],[-.09,-2.49],[-.21,1.96]],.12)
        rivets(.81,1.85,.32)
        rivets(.67,-2.22,.32)
      })
      pin('iron',0,8.25,0,1.76,4.91,0,0,H)
      for(const t of sides){
        pin('nickel',t*2.52,8.25,0,1.32,.32,0,0,H)
        pin('gunmetal',t*2.71,8.25,0,.89,.19,0,0,H)
        pin('brass',t*2.85,8.25,0,.37,.19,0,0,H)
        for(let j=0;j<2;j++)box('iron',t*2.09,3.67+j*2,0,.44,1.79,2.02)
      }
      move(0,8.31,2.25,()=>{
        const shield=[[-1.98,1.29],[-1.72,-.88],[0,-2.05],[1.72,-.88],[1.98,1.29],[0,1.8]]
        plate('steel',0,0,0,shield,.45,.09)
        plate('gunmetal',0,0,.32,shield.map(([x,y])=>[x*.9,y*.9]),.27)
        plate('nickel',0,0,.56,[[-1.52,1.02],[0,.27],[1.52,1.02],[1.41,.46],[0,-.58],[-1.41,.46]],.14)
        rivets(1.22,-.38,.51,.17)
      })
    })
  })
  const hips=seated?[s*2.87,12.86,-3.25]:[s*2.32,20.65,0]
  const knees=seated?[s*5.34,11.13,6.06-s*.68]:[s*3.82,11.11,.43-s*1.04]
  limb(hips,knees,[0,.5,1],length=>{
    panel('lining',(u,v,r)=>{
      const a=u*PI*2
      const fold=.103*sin(31*v+a*2)+.047*sin(47*v+3*a)
      const radius=2.01+.67*sin(v*2.02)+fold+r
      return [radius*sin(a),-length+v*length,radius*cos(a)]
    },40,44,.33)
    pin('lining',0,-length/2,0,2.03,length,0)
  })
}

export function legs(seated){
  stage('Greaves')
  for(const s of sides)boot(s,seated)
}

function hand(s,gesture){
  const curled=gesture==='fist',open=gesture==='open'
  const rest=gesture==='rest'
  const curl=curled?1.36:open?.2:rest?.66:.56
  shell('black',[[-2.06,1.28,.47],[-1.69,1.47,.55],[-.85,1.39,.63],[.19,1.14,.53]],6,.62)
  plate('gunmetal',0,-1,.59,[[-1.19,-.69],[-1.08,.72],[1,.82],[1.19,-.65],[0,-.85]],.11)
  for(let i=-1;i<=1;i++){
    plate('nickel',i*.54,-1,.692,[[0,.42],[.25,0],[0,-.42],[-.25,0]],.06,.014)
    plate('iron',i*.54,-1,.75,[[0,.28],[.16,0],[0,-.28],[-.16,0]],.052,.01)
  }
  for(let i=0;i<4;i++){
    const size=[1,1.11,1,.81][i]
    const spread=(i-1.45)*(open?.22:.063)
    at(s*(i-1.5)*.681,-1.88+.083*Math.abs(i-1.4),0,curl*(.66+i*.083),0,s*spread,()=>{
      function joint(n){
        const length=[1,.76,.65][n]*size
        const radius=.343-n*.029
        pin('black',0,0,0,radius,.62,0,0,H)
        pin('iron',0,-length*.44,0,radius,length+.084,0)
        pin('gunmetal',0,-length*.42,0,radius+.016,length*.69,0)
        box('nickel',0,-length*.46,radius-.014,.32,length*.61,.09)
        if(n<2)at(0,-length,0,curl*(n===0?1.2:.76),0,0,()=>joint(n+1))
      }
      joint(0)
    })
  }
  at(-s*1.07,-.64,-.12,.49,0,-s*(open?.961:.71),()=>{
    pin('black',0,-.45,0,.484,1.35,0)
    pin('gunmetal',0,-.53,0,.5,.74,0)
    at(0,-1,0,.42,0,s*(curled?1.86:.63),()=>{
      pin('black',0,-.45,0,.385,1.4,0)
      pin('gunmetal',0,-.56,0,.412,.78,0)
    })
  })
}

// Shoulder, elbow, wrist and knuckle direction in the torso frame.
function stance(pose,s){
  if(pose==='throne'){
    if(s>0)return [[10.62,26.33,7.26],[5.13,34.43,8.26],[1.24,35.71,7.76],[.15,.47,1],'think']
    return [[-10.31,26.23,5.41],[-10.61,26.16,12.54],[-10.85,24.44,15.61],[0,1,.25],'rest']
  }
  if(pose==='command'&&s>0){
    return [[9.4,26.24,3.32],[10.53,34.62,7.34],[9.38,38.43,7.12],[.18,0,1],'open']
  }
  if(pose==='summon'){
    return [[s*10.45,25.73,.5],[s*16.55,23.38,3.59],[s*19.87,22.77,4.43],[0,-1,-.45],'open']
  }
  return [[s*9.69,25.37,.25],[s*11.02,18.97,2.53],[s*11.69,15.75,3.74],[s*.68,0,1],'fist']
}

function mail(length){
  const rows=Math.round((length-1.79)*2.04)
  const radius=v=>1.88+.36*sin(PI*v)
  panel('black',(u,v,r)=>{
    const a=u*2*PI
    return [(radius(v)+r)*sin(a),length*(v-1),(radius(v)+r)*cos(a)]
  },32,18,.33)
  for(let j=0;j<rows;j++){
    const v=(j+.5)/rows*(1-1.79/length)
    for(let i=0;i<23;i++){
      const a=(i+j*.5)*2*PI/23
      at((radius(v)+.282)*sin(a),length*(v-1),(radius(v)+.282)*cos(a),0,a,0,()=>{
        link('nickel',0,0,0,.33,.32,.215,j%2?.44:-.44,0)
      })
    }
  }
}

function bracer(length){
  const radius=v=>1.24+.69*v+.14*sin(v*PI)
  function guard(u,v,r){
    const a=u*PI*2
    const d=radius(v)+r
    return [d*sin(a),-length+(length-.5)*v,d*cos(a)]
  }
  panel('gunmetal',guard,48,16,.25)
  for(const v of [.042,.916,.97]){
    piping('nickel',Array.from({length:49},(_,i)=>guard(i/48,v,.126)),.07)
  }
  for(const s of sides){
    at(0,0,0,0,s*.69,0,()=>{
      const path=Array.from({length:13},(_,i)=>guard(0,.08+.8*i/12,.109))
      piping('steel',path,.084)
      for(let i=1;i<6;i++){
        const [x,y,z]=guard(0,.14*i,.151)
        pin('silver',s*.19,y,z,.088,.13)
      }
    })
  }
  pin('black',0,-length+.1,0,1.22,1,0)
  pin('iron',0,-length+.15,0,1.42,.43,0)
}

export function arms(pose){
  stage('Gauntlets')
  for(const s of sides){
    const [elbow,wrist,direction,pole,gesture]=stance(pose,s)
    limb([s*7.61,32.03,0],elbow,[0,0,1],mail)
    move(...elbow,()=>{
      pin('iron',0,0,0,1.78,2.77)
      pin('gunmetal',0,0,1.36,1.48,.49)
    })
    limb(elbow,wrist,[0,0,1],length=>{
      bracer(length)
      pin('binding',0,-length+.1,0,1.08,1.23,0)
    })
    limb(wrist,direction,pole,()=>at(0,0,0,0,0,0,()=>hand(s,gesture),1.16))
  }
  stage('Pauldrons')
  for(const s of sides)at(s*7.53,31.9,0,pose==='throne'?-.55:-.18,0,s*.31,()=>{
    shell('nickel',[[-2.46,2.77,3.01],[-2.23,2.82,3.09,'steel'],[-1.59,2.78,3.07,'iron'],[-1.38,2.94,3.27],[.17,2.81,3.21],[1.48,2.14,2.57],[1.83,1.21,1.69,'iron']],8,.83)
    for(let i=-3;i<=3;i++){
      const a=PI*i/7
      pin('silver',2.84*sin(a),-1.12,3.23*cos(a),.096,.28,H,a)
    }
  })
}

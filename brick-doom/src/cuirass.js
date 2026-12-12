import {at,box,link,panel,pin,piping,plate,stage} from './bricks.js'

const {PI,sin,cos}=Math
const sample=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n))
const sides=[-1,1]

// Width and depth change independently from waist to rib cage. All of
// the armour, seams and side panels share these contours.
function torso(angle,y,r){
  const rib=Math.exp(-(((y-30.55)/4.37)**2))
  const waist=Math.exp(-(((y-22.6)/2.54)**2))
  const chest=Math.exp(-(((y-30.05)/2.92)**2))
  const w=5.66+1.31*rib-.29*waist
  const d=3.65+.65*rib+.29*chest-.07*waist
  return [(w+r)*sin(angle),y,(d+r)*cos(angle)]
}
function front(u,y,r){
  const t=u*2-1
  const a=t*(.94+.087*sin((y-23)*.37))
  return torso(a,y-.39*t*t,r)
}
export function cuirass(){
  stage('Cuirass')
  panel('binding',(u,v,r)=>torso((2*u-1)*PI,18+15.45*v,r),80,44,.38)
  for(let i=0;i<5;i++){
    const level=22.28+1.884*i
    const band=(u,v,r)=>front(u,level+1.858*v,.28+r+.053*sin(PI*v))
    panel('etched',band,84,10,.188,[6,1])
    piping('patina',sample(76,u=>band(u,.013,.087)),.044)
    piping('nickel',sample(76,u=>band(u,.986,.086)),.03)
  }
  for(const side of sides){
    function lapel(u,v,r){
      const y=21.6+11.63*v
      const edge=.93+.084*sin((y-22.72)*.37)-.13*(1-v)**6
      const a=side*(edge+.8*(side>0?u:1-u))
      const fold=.08*sin(a*14+v*6)+.07*sin(a*9-v*9)
      return torso(a,y,.36+r+fold)
    }
    panel('pine',lapel,18,38,.28)
    const inner=side===1?0:1
    piping('fold',sample(42,v=>lapel(inner,v,.05)),.098)
    piping('seam',sample(42,v=>lapel(inner+side*.033,v,.145)),.028)
  }
}

function belt(){
  const strap=(u,v,r)=>{
    const a=(2*u-1)*PI
    const d=r+.08*sin(v*PI)+.08*sin(3*a)
    return [(5.96+d)*sin(a),19.94+2.63*v+.104*sin(2*a),(4.23+d)*cos(a)]
  }
  panel('leather',strap,96,12,.38)
  for(const v of [.047,.95]){
    piping('binding',sample(120,u=>strap(u,v,.19)),.048)
  }
  for(const v of [.45,.55]){
    piping('black',sample(48,u=>strap(.55+u*.17,v,.185)),.05)
  }
  at(-.63,21.22,4.6,0,-.052,0,()=>{
    box('leather',0,0,0,3.92,2.62,.27)
    link('steel',0,0,.24,1.29,1.01,.091,0,0)
    pin('iron',0,0,.23,.87,.15)
    plate('nickel',0,0,.41,[[-.33,1.43],[.2,1.51],[.18,.3],[.91,.27],[.67,-.03],[.17,-.09],[.14,-1.31],[-.29,-1.36],[-.29,-.11],[-.62,-.07],[-.62,.32],[-.33,.32]],.16)
    box('silver',-.195,.02,.516,.068,2.56,.08)
  })
}

function skirts(){
  // Tailored split skirt over a short inset of patterned mail.
  function hem(a,v,r){
    const flare=(1-v)**1.23
    const wave=flare*(.18*sin(8*a+v)+.08*cos(17*a-v*4))
    return [(5.68+1.94*flare+wave+r)*sin(a),
      12.98+7.33*v+flare*(.25*sin(2*a)+.42*sin(a)**2),
      (3.83+1.1*flare+wave+r)*cos(a)]
  }
  panel('etched',(u,v,r)=>hem((u-.5)*2.56,.18+v*.81,r-.11),80,20,.14,[9,3.5])
  for(const [a,b] of [[-.52,.52],[.71,PI],[-PI,-.71]]){
    function flap(u,v,r){
      const inset=.12*(1-v)
      const angle=a+(b-a)*u
      const edge=Math.abs(a)<.6?angle*(1-inset):angle
      return hem(edge+.047*sin(v*4)*(1-v),v,r+.16)
    }
    panel('pine',flap,48,30,.19)
    for(const u of [.012,.988])piping('fold',sample(34,v=>flap(u,v,.095)),.042)
    piping('seam',sample(54,u=>flap(u,.022,.097)),.031)
  }
}
function lap(){
  function drape(u,v,r){
    const a=(u-.5)*2
    const drop=Math.max(0,1-v/.38)
    const thigh=Math.exp(-(((Math.abs(a)-.72)/.32)**2))
    const fold=.19*sin(a*13+v*5)+.16*cos(a*19-v*6)
    const edge=Math.abs(a)
    const width=5.92+1.78*sin(v*PI)-2.62*drop
    const height=19.65+v*.55+(1-v**5)*(1.66*thigh-.35*cos(PI*a*2)+fold+.27*sin(v*31+3*a))
    const y=height-drop*(5.09-1.58*edge+1.43*thigh)-1.63*edge**9
    const z=11.77-7.74*v**1.72-1.61*edge**2+.31*cos(11*a)*drop+.26*sin(7*a+4*v)
    return [a*width,y+r*(1-drop),z+r*drop]
  }
  panel('pine',drape,72,54,.22)
  piping('seam',sample(60,u=>drape(u,.014,.12)),.05)
}
export function regalia(seated){
  stage('Regalia')
  if(seated)lap()
  else skirts()
  belt()
}

export function clasps(){
  stage('Regalia')
  for(const s of sides){
    at(s*4.08,35.28,4.03,0,s*.32,0,()=>{
      pin('iron',0,0,0,1.31,.86)
      pin('steel',0,0,.43,1.27,.18)
      pin('gunmetal',0,0,.55,1.15,.15)
      link('nickel',0,0,.68,1.055,1.055,.052,0,0)
      if(s<0){
        for(let i=0;i<8;i++){
          at(0,0,.72,0,0,i*PI/4,()=>{
            plate('steel',0,0,0,[[0,.07],[.154,.35],[0,.99],[-.154,.35]],.075,.014)
          })
        }
        pin('silver',0,0,.83,.21,.12)
      }else{
        box('steel',0,.13,.71,1.53,.23,.22)
        for(const t of sides)box('nickel',.46*t,.12,.7,.22,1.42,.21)
      }
    })
  }
  for(let i=-10;i<=10;i++){
    const x=i*.309
    link(i%2?'nickel':'steel',x,34.05+.091*x*x,5.01-.051*x*x,.267,.142,.36,i%2?1.09:-.19,.158*x)
  }
}

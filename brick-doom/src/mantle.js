import {panel,piping,stage,at,plate,pin,link} from './bricks.js'
const {sin,cos,PI}=Math
const sample=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n))
const sides=[-1,1]

function cape(u,v,r){
  const a=(u-.5)*2
  const theta=PI+a*(1.43+.26*v+.15*v**8)
  const pleat=cos(25*a+.65*sin(6*v+3*a))+.31*cos(50*a+v)
  const wave=.58*sin(9*a+4*v)+.27*sin(18*a-6*v)
  const fold=r+(.87-.3*v)*pleat+wave
  const width=13.7-4.9*v+.5*sin(5*v)
  const height=.5+v*33.3+(1-v)**4*(.7*wave+.34*pleat+1.5*a*a)
  return [(width+fold)*sin(theta)+1.4*(1-v)**2,height,
    (7.9-3.5*v+fold)*cos(theta)-3.9*(1-v)-.6]
}

export function mantle(seated){
  if(seated){
    stage('Mantle')
    for(const s of sides){
      // Draw the fabric over the arms of the throne and pool it on the floor.
      function train(u,v,r){
        const t=s*(u-.5)
        const fold=.45*cos(23*t+3*v)+.23*sin(37*t-v*5)
        const spread=1-v
        const x=7.68+7.77*(1-v**9)+3.92*spread**8+fold+r
        return [s*(x-.52*t*t),.35+26.3*v+spread**6*(fold+.5),
          -5.55+6.37*spread+(8.71+6.3*spread)*t+fold]
      }
      panel('pine',train,60,40,.32)
      piping('jade',sample(55,v=>train((s+1)/2,v,0)),.148)
    }
    return
  }
  stage('Mantle')
  for(let i=0;i<8;i++){
    panel('pine',(u,v,r)=>cape((i+u)/8,v,r),16,52,.34)
  }
  for(const v of [.027,.049]){
    piping(v<.04?'fold':'seam',sample(130,u=>cape(u,v,.18)),.075)
  }
  for(const s of sides){
    const u=(s+1)/2
    piping('jade',sample(64,v=>cape(u,v,0)),.205)
    piping('fold',sample(64,v=>cape(u-s*.009,v,.16)),.075)
    piping('seam',sample(64,v=>cape(u-s*.009,v,-.17)),.052)
  }
  // The rear clasp sits between the shoulder blades.
  at(0,31,-6.12,-.063,PI,0,()=>{
    pin('iron',0,0,0,2.15,1.85)
    pin('brass',0,0,1,2,.26)
    pin('fold',0,0,1.15,1.78,.2)
    plate('gold',0,0,1.31,[[-1.26,.64],[-.53,.12],[0,1],[.53,.12],[1.26,.64],[.93,-.55],[-.93,-.55]],.14)
    for(let i=0;i<3;i++){
      const y=-2.8-i*1.15
      link('brass',0,y,1.36+.31*i,.41,.82,.24,i%2*1.2,0)
    }
    plate('gold',0,-6.6,2.54,[[0,1.14],[.6,0],[0,-1.55],[-.6,0]],.23)
    plate('pine',0,-6.6,2.72,[[0,.8],[.37,0],[0,-1],[-.37,0]],.12)
  })
}

// Each cross section describes height, width, depth, opening and forward shift.
// The opening narrows from the shoulders to the pointed fold above the brow.
const profile=[
  [33.2,5.65,4.15,1.01,-.28],
  [34.6,6.48,4.34,.76,-.23],
  [36,5.56,4.49,.69,-.16],
  [38,4.55,4.68,.706,-.06],
  [39.7,4.19,4.89,.68,.15],
  [40.7,3.94,4.87,.563,.23],
  [41.55,3.61,4.74,.29,.26],
  [42.16,3.18,4.26,0,.18],
  [43,2.61,3.14,0,-.08],
  [43.65,1.86,2.11,0,-.3],
  [44.02,1.04,1.22,0,-.39],
  [44.15,.05,.07,0,-.42]
]
function hoodPoint(u,v,r){
  const t=v*(profile.length-1),i=Math.min(profile.length-2,Math.floor(t))
  const [y,w,d,gap,z]=profile[i].map((n,j)=>n+(profile[i+1][j]-n)*(t-i))
  const a=gap+u*(PI-gap)*2
  const ripple=(.19*cos(7*a+v*4)+.09*sin(13*a-5*v)+.13*cos(a*4))*(1-v)
  const fold=ripple+r*(1-v**9)
  return [(w+fold)*sin(a),y+.24*sin(a*3)*(1-v),(d+fold)*cos(a)+z]
}
export function cowl(){
  stage('Hood')
  for(let i=0;i<6;i++){
    panel('pine',(u,v,r)=>hoodPoint((i+u)/6,v,r),12,44,.34)
  }
  for(const u of [0,1]){
    piping('jade',sample(28,v=>hoodPoint(u,v*7/11,0)),.204)
    piping('fold',sample(28,v=>hoodPoint(u,v*7/11,.18)),.059)
  }
}
export function hood(){
  stage('Hood')
  for(const s of sides){
    function shoulder(u,v,r){
      const a=(u-.5)*PI
      const x=4.32+v*6.23
      const y=32.95+2.07*cos(a)-1.41*v**3+.21*sin(5*a+v)+r*cos(a)
      return [s*x,y,s*(4.28-v*.82+r)*sin(a)]
    }
    panel('pine',shoulder,36,14,.31)
    piping('jade',sample(36,u=>shoulder(u,1,0)),.18)
    piping('fold',sample(36,u=>shoulder(u,.962,.175)),.072)
  }
  // Overlapping swags wrap around the throat and spill onto the chest.
  for(let j=0;j<3;j++){
    function swag(u,v,r){
      const a=u*2*PI+PI
      const ridge=.34*sin(PI*v)+r+.27*sin(a*3+v*2+j)+.115*sin(9*a+v+j)
      const y=32.09+j*.75+v*1.28+.95*sin(a)**2+.58*sin(a*2+j)-.41*cos(a)+.23*sin(5*a+j+v)
      return [(7.95-j*1.04+ridge)*sin(a),y,(5.27-.35*j+ridge)*cos(a)]
    }
    panel(j===1?'jade':'pine',swag,96,8,.24)
    piping('fold',sample(90,u=>swag(u,0,0)),.096)
  }
}

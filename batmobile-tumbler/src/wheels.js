import * as T from 'three'
import {batch,m,v} from './fabrication.js'
const tau=2*Math.PI
const alongX=new T.Quaternion().setFromAxisAngle(v([0,0,1]),-Math.PI/2)
function treadBlock(b,outline,r,angle,height){
  // Wrap each clipped lug to the casing; the crown has genuine sloped shoulders.
  const cx=outline.reduce((n,p)=>n+p[0],0)/outline.length
  const cz=outline.reduce((n,p)=>n+p[1],0)/outline.length
  function ring(contract,level){
    return outline.map(([x,z])=>{
      const a=angle+(cz+(z-cz)*contract)/r
      return [cx+(x-cx)*contract,Math.cos(a)*level,Math.sin(a)*level]
    })
  }
  const base=ring(1,r-.003),shoulder=ring(.98,r+height*.65),top=ring(.89,r+height)
  for(let i=0;i<top.length;i++){
    const j=(i+1)%top.length
    for(const [lo,hi] of [[base,shoulder],[shoulder,top]]){
      b.face(m.tread,lo[i],hi[j],lo[j]);b.face(m.tread,lo[i],hi[i],hi[j])
    }
    if(i>0&&i<top.length-1)b.face(m.tread,top[0],top[j],top[i])
  }
}
export function wheel(rear,side){
  const group=new T.Group(),b=batch(group)
  const radius=rear?.89:.625,width=rear?.50:.64,half=width/2
  const height=rear?.038:.009,r=radius-height
  const profile=[[.53,-.80],[.54,-.98],[.62,-1.036],[.73,-1.06],[.79,-1.056],[.91,-.99],[.975,-.89],[1,-.72],[1,.72],[.975,.89],[.91,.99],[.79,1.056],[.73,1.06],[.62,1.036],[.54,.98],[.53,.80],[.53,-.8]]
  b.geometry(m.rubber,new T.LatheGeometry(profile.map(([y,x])=>new T.Vector2(y*r,x*half)),112),[0,0,0],alongX)
  const count=rear?37:88,rows=rear?3:7
  for(let i=0;i<count;i++)for(let j=0;j<rows;j++){
    const x=(j+.5-rows/2)*width*(rear?.91:.81)/rows
    const w=width*(rear?.94:.80)/rows/2,l=tau*r/count*(rear?.36:.475)
    const shear=rear?(j===1?.25:(j===0?.78:-.78)):0
    const poly=rear?[[-w,-l*.65],[-w*.66,-l],[w*.75,-l],[w,-l*.6],[w,l*.75],[w*.65,l],[-w*.76,l],[-w,l*.60]]:[[-w,-l*.92],[-w*.90,-l],[w*.90,-l],[w,-l*.92],[w,l*.92],[w*.90,l],[-w*.90,l],[-w,l*.92]]
    treadBlock(b,poly.map(([a,z])=>[a+x,z+a*shear]),r-(Math.abs(x)/half)**3*.011,i*tau/count+(rear?j%2:0)*Math.PI/count,height)
  }
  function disc(mat,x1,x2,r1,r2=r1,n=64){b.rod(mat,[x1*side,0,0],[x2*side,0,0],r1,r2,n)}
  function ring(mat,x,rad,tube){
    const q=new T.Quaternion().setFromAxisAngle(v([0,1,0]),Math.PI/2)
    b.geometry(mat,new T.TorusGeometry(rad,tube,8,96),[x*side,0,0],q)
  }
  for(const sign of [-1,1]){
    for(const k of [.57,.61,.77,.83])ring(m.rubber,half*1.025*sign,r*k,.004)
    ring(m.black,half*.98*sign,r*.53,.021)
  }
  for(let i=0;i<80;i++){
    const a=tau*i/80
    const radial=(rad,t)=>[side*half*1.054,rad*Math.cos(t),rad*Math.sin(t)]
    if(i%20<13)b.rod(m.rubber,radial(.716*r,a),radial(.739*r,a+.011),.0028,.0028,6)
  }
  disc(m.black,-half*.39,half*.50,r*.55)
  const dishProfile=[[.195,-.41],[.32,-.45],[.47,-.64],[.51,-.97],[.55,-.98],[.55,-.40]]
  const dish=dishProfile.map(([rad,x])=>new T.Vector2(rad*r,x*half))
  const innerQ=new T.Quaternion().setFromAxisAngle(v([0,0,1]),-side*Math.PI/2)
  b.geometry(m.graphite,new T.LatheGeometry(dish,96),[0,0,0],innerQ)
  ring(m.black,-half*.95,r*.51,.018)
  ring(m.steel,-half*.59,r*.435,.009)
  disc(m.black,-half*.72,-half*.40,r*.188)
  for(let j=0;j<10;j++){
    const a=j*tau/10,y=r*.26*Math.cos(a),z=r*.26*Math.sin(a)
    b.rod(m.steel,[-side*.415*half,y,z],[-side*.474*half,y,z],.014,.013,6)
  }
  disc(m.steel,half*.50,half*.52,r*.465)
  ring(m.black,half*.57,r*.40,.023)
  disc(m.black,half*.52,half*.92,r*.205,r*.17)
  for(let i=0;i<(rear?10:8);i++){
    const a=i*tau/(rear?10:8),radial=(x,rad,theta)=>[side*x,rad*Math.cos(theta),rad*Math.sin(theta)]
    b.plate(m.graphite,[radial(half*.50,r*.15,a-.245),radial(half*.90,r*.51,a-.136),radial(half*.90,r*.51,a+.114),radial(half*.50,r*.15,a+.235)],[side,0,0],.047)
    b.rod(m.alloy,radial(half*.93,r*.197,a),radial(half*.99,r*.197,a),.015,.014,6)
  }
  ring(m.black,half*.99,r*.51,.021)
  disc(m.steel,half*.90,half*1.05,r*.136,r*.124,12)
  disc(m.black,half*1.05,half*1.08,r*.090,r*.085)
  b.finish()
  for(const mesh of group.children)delete mesh.geometry.userData.sheetFaces
  return group
}

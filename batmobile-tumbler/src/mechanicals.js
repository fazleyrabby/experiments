import * as T from 'three'
import {m,mix,v} from './fabrication.js'

export function mechanicals(b){
  const tau=Math.PI*2
  function hose(mat,points,r){
    const path=new T.CatmullRomCurve3(points.map(v))
    b.geometry(mat,new T.TubeGeometry(path,30,r,10,false))
  }
  for(const s of [-1,1]){
    const p=([x,y,z])=>[s*x,y,z]
    const rod=(mat,a,c,r,r2=r,n=20)=>b.rod(mat,p(a),p(c),r,r2,n)
    const panel=(mat,pts,n,d)=>b.plate(mat,pts.map(p),p(n),d)
    // Faceted back wall and side returns close the cabin beneath its outer skin.
    panel(m.black,[[.04,1.80,-1.18],[.86,1.73,-1.10],[1.32,1.23,-.89],[1.27,.91,-.87],[.04,.92,-.91]],[0,0,-1],.06)
    panel(m.black,[[1.275,1.16,.63],[1.31,1.26,-.63],[1.40,1.06,-.91],[1.34,.82,-.68],[1.28,.83,.67]],[1,0,0],.09)
    panel(m.black,[[.78,1.74,-1.12],[.94,1.72,-.62],[1.26,1.25,-.65],[1.28,1.23,-.91]],[1,.3,0],.085)
    // Tubular canopy hoop, instrument coaming, racing bucket and harness webbing.
    rod(m.black,[.90,1.08,.73],[.78,1.71,-.14],.040)
    rod(m.black,[.78,1.71,-.14],[.73,1.69,-1.08],.044)
    rod(m.black,[.73,1.69,-1.08],[.89,.89,-1.19],.045)
    panel(m.rubber,[[.16,1.03,-.72],[.67,1.03,-.73],[.69,1.47,-.98],[.62,1.56,-1.01],[.23,1.56,-1.01],[.15,1.42,-.96]],[0,0,1],.10)
    b.box(m.black,p([.425,1.59,-1.01]),[.27,.19,.13])
    for(const x of [.28,.55]){
      panel(m.graphite,[[x,1.54,-.983],[x+.046,1.54,-.983],[x+.05,1.11,-.749],[x,1.11,-.749]],[0,0,1],.014)
    }
    panel(m.rubber,[[.12,1.195,.65],[.87,1.23,.47],[.78,1.26,.27],[.16,1.26,.34]],[0,1,0],.083)
    // A window sill and rear bulkhead seal the cabin around the moving door.
    panel(m.black,[[1.29,1.155,.46],[1.35,1.18,-.59],[1.03,1.70,-.66],[.98,1.71,-.56],[1.26,1.26,-.55]],[1,0,0],.04)
    panel(m.graphite,[[.04,1.78,-1.19],[.78,1.73,-1.25],[.99,1.50,-1.43],[.06,1.48,-1.50]],[0,.7,-1],.12)
    // Shaped access latch with two feet and a cross pin.
    for(const z of [-.43,-.09])b.box(m.black,p([1.542,1.105,z]),[.09,.052,.06])
    rod(m.steel,[1.55,1.11,-.44],[1.55,1.11,-.08],.020)
    for(const z of [-.43,-.09])rod(m.alloy,[1.55,1.11,z],[1.564,1.11,z],.015,.015,6)
    // Hose clips, fork knuckles and inboard front disc/caliper.
    const hub=[1.47,.625,2.12]
    rod(m.black,[1.12,.625,2.12],hub,.155,.112,32)
    rod(m.steel,[1.172,.625,2.12],[1.20,.625,2.12],.247,.247,64)
    rod(m.black,[1.15,.625,2.12],[1.173,.625,2.12],.151,.173,40)
    for(let j=0;j<26;j++){
      const a=j*tau/26,y=.625+.215*Math.cos(a),z=2.12+.215*Math.sin(a)
      rod(m.black,[1.168,y,z],[1.1725,y,z],.010,.010,9)
    }
    b.box(m.graphite,p([1.19,.67,1.916]),[.108,.198,.085])
    const line=[[1.16,.73,1.93],[1.09,.79,1.89],[1.02,.69,1.68],[.85,.61,1.49],[.70,.66,1.27],[.69,.84,1.14]]
    hose(m.rubber,line.map(p),.014)
    for(const t of [.20,.48,.75]){
      const a=[.39,.40,1.78],c=[1.33,.625,2.12]
      rod(m.steel,mix(a,c,t),mix(a,c,t+.018),.077)
    }
    for(const [x,y,z] of [[.60,.45,.97],[.64,.77,1.15],[1.04,1.08,1],[1.31,.52,1.99]]){
      rod(m.black,[x-.048,y,z],[x+.051,y,z],.083)
      rod(m.bronze,[x-.054,y,z],[x+.059,y,z],.047)
      rod(m.steel,[x+.058,y,z],[x+.074,y,z],.031,.029,6)
    }
    // Recessed side scoop: open front, dark back and chamfered perimeter.
    const a=[1.71,.47,-.83],c=[1.72,1.00,-.87],e=[1.72,.94,-.31],f=[1.65,.44,-.24]
    const ai=[1.50,.49,-.79],ci=[1.53,.94,-.82],ei=[1.54,.89,-.35],fi=[1.49,.49,-.28]
    panel(m.black,[ai,ci,ei,fi],[1,0,0],.029)
    panel(m.graphite,[a,c,ci,ai],[0,0,1],.04)
    panel(m.graphite,[c,e,ei,ci],[0,-1,0],.04)
    panel(m.basalt,[a,ai,fi,f],[0,1,0],.055)
    panel(m.graphite,[f,fi,ei,e],[0,0,-1],.025)
    // Faceted door shield forms the forward edge of the intake.
    panel(m.basalt,[[1.38,1.28,.49],[1.41,1.33,-.21],[1.66,1.01,-.39],[1.66,.59,-.29],[1.54,.48,.08]],[1,.2,0],.067)
    panel(m.graphite,[[1.41,1.33,-.21],[1.25,1.66,-.83],[1.42,1.58,-1.02],[1.69,1.10,-.96],[1.66,1.01,-.39]],[1,.45,0],.064)
    for(let i=0;i<9;i++){
      const z=-.71-i*.067
      panel(m.black,[[1.045,1.48,z],[1.065,1.73,z-.042],[1.18,1.73,z-.056],[1.26,1.47,z]],[1,.3,0],.025)
    }
    // Flush deck vents on closed cassettes and rear service access.
    for(let j=0;j<2;j++){
      const z=-1.63-j*.38,y=1.61-j*.119
      panel(m.black,[[.27,y,z],[.88,y+.008,z],[.89,y-.086,z-.29],[.27,y-.086,z-.29]],[0,1,0],.044)
      for(let i=0;i<6;i++){
        const t=i*.043
        panel(m.steel,[[.30,y+.011-t*.30,z-.022-t],[.86,y+.014-t*.30,z-.022-t],[.86,y+.008-t*.30,z-.049-t],[.30,y+.005-t*.30,z-.049-t]],[0,1,0],.012)
      }
    }
    for(let j=0;j<2;j++){
      const x=.59+j*.226
      rod(m.black,[x,.63,-2.44],[x,.63,-2.53],.088,.084)
      rod(m.steel,[x,.63,-2.531],[x,.63,-2.545],.085,.077)
      rod(m.black,[x,.63,-2.546],[x,.63,-2.550],.061)
    }
    for(let j=0;j<7;j++){
      const x=.63+j*.061
      rod(m.steel,[x,.81,-2.465],[x,1.01,-2.44],.013)
    }
    // Longitudinal chassis rails, cross braces and armored belly panels.
    rod(m.graphite,[.67,.31,.88],[.67,.31,-2.23],.066)
    rod(m.black,[.67,.34,.76],[.09,.29,.20],.039)
    rod(m.black,[.67,.34,-1.52],[.10,.29,-.96],.039)
  }
  const wheelQuat=new T.Quaternion().setFromAxisAngle(v([1,0,0]),-.42)
  b.geometry(m.rubber,new T.TorusGeometry(.144,.018,12,40),[-.42,1.32,.16],wheelQuat)
  b.rod(m.black,[-.42,1.32,.16],[-.42,1.21,.44],.030)
  for(let j=0;j<4;j++)b.rod(m.steel,[-.8,.33,-1.78+j*.63],[.8,.33,-1.78+j*.63],.038)
}

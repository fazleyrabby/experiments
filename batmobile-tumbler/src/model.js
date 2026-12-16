import * as T from 'three'
import {batch,m,v,mix} from './fabrication.js'
import {mechanicals} from './mechanicals.js'
import {wheel} from './wheels.js'
const sides=[-1,1],tau=2*Math.PI

export function createTumbler(){
  const root=new T.Group();root.name='Tumbler'
  const body=new T.Group();body.name='Body';root.add(body)
  const b=batch(body),rollers=[],steering=[]
  function spring(a,c){
    const axis=v(c).sub(v(a)).normalize(),u=axis.clone().cross(v([1,0,0])).normalize(),w=axis.clone().cross(u)
    const path=[]
    for(let i=0;i<=180;i++){
      const angle=tau*9*i/180
      path.push(v(mix(a,c,i/180)).addScaledVector(u,.084*Math.cos(angle)).addScaledVector(w,.084*Math.sin(angle)))
    }
    b.geometry(m.bronze,new T.TubeGeometry(new T.CatmullRomCurve3(path),180,.013,8,false))
  }
  function half(s){
    const P=p=>[p[0]*s,p[1],p[2]]
    const panel=(mat,pts,n=[0,1,0],d=.052)=>b.plate(mat,pts.map(P),P(n),d)
    const rod=(mat,a,c,r,r2=r,seg=16)=>b.rod(mat,P(a),P(c),r,r2,seg)
    const bolt=(point,normal,r=.017)=>{
      const offset=v(normal).normalize().multiplyScalar(.012).add(v(point)).toArray()
      rod(m.steel,point,offset,r,r,6)
    }
    // Twin rails carry three isolated skid shoes between the exposed tires.
    rod(m.black,[.31,.34,2.19],[.36,1.03,1.15],.054)
    rod(m.steel,[.33,.48,2.14],[.37,.91,1.34],.025)
    panel(m.graphite,[[.0,.48,2.23],[.31,.48,2.23],[.32,.63,1.98],[.0,.63,1.98]],[0,1,1],.105)
    panel(m.black,[[.0,.66,1.93],[.30,.66,1.93],[.31,.81,1.70],[.0,.81,1.70]],[0,1,1],.066)
    panel(m.basalt,[[.0,.84,1.65],[.31,.84,1.65],[.33,1.02,1.33],[.0,1.02,1.33]],[0,1,1],.065)
    bolt([.277,.50,2.19],[0,.7,.5],.014)
    // Fork box: the ridge runs from the shoulder down to the exposed pivot.
    const rearTop=[1.69,1.36,.64],rearRidge=[1.845,.885,.69]
    const tip=[1.835,.72,2.13],heel=[1.84,.47,2.11],sill=[1.69,.34,.59]
    panel(m.basalt,[rearTop,[1.735,1.29,1.05],tip,rearRidge],[1,.8,0],.07)
    panel(m.graphite,[rearRidge,tip,heel,[1.77,.36,1.44],sill],[1,.05,0],.065)
    panel(m.black,[rearTop,rearRidge,sill,[1.48,.39,.40],[1.45,1.20,.43]],[0,0,-1],.065)
    // The overhanging brow terminates in a return folded down onto the fork.
    const brow=[[.39,1.325,1.02],[1.01,1.425,.48],[1.48,1.39,.43],[1.72,1.305,1.05],[1.73,1.275,1.54]]
    panel(m.basalt,brow,[0,1,0],.035)
    panel(m.slate,[brow[2],brow[3],brow[4],[1.77,1.215,1.54],[1.755,1.235,1.05],rearTop],[1,.6,0],.032)
    panel(m.basalt,[[1.755,1.235,1.05],[1.77,1.215,1.54],tip,rearRidge],[1,.6,0],.045)
    panel(m.black,[[1.01,1.36,.53],[1.54,1.33,.55],[1.60,1.08,.86],[1.08,1.10,.89]],[0,0,1],.08)
    panel(m.graphite,[[.48,1.11,1.12],[.99,1.145,1.53],[1.71,1.15,1.60],[1.595,1.12,.72],[.99,1.18,.63]])
    for(const x of [.83,.98]){
      b.box(m.black,P([x,1.14,1.38]),[.095,.093,.19])
      rod(m.black,[x,1.14,1.43],[x,1.137,1.50],.044)
      rod(m.lens,[x,1.137,1.50],[x,1.137,1.507],.027)
    }
    // Laminated split windscreen. Stepped borders give the panes a recessed gasket.
    const win=[[.335,1.77,-.09],[.93,1.73,-.13],[1.095,1.22,.79],[.18,1.17,1.04]]
    // Narrow gasket ring leaves the view into the cockpit open.
    function gasket(points,center,n){
      const inner=points.map(p=>mix(center,p,.89))
      for(let i=0;i<points.length;i++){
        const j=(i+1)%points.length
        panel(m.black,[points[i],points[j],inner[j],inner[i]],n,.037)
      }
    }
    const mid=win.reduce((sum,p)=>sum.add(v(p)),new T.Vector3()).multiplyScalar(.25).toArray()
    const inset=(pts,f,lift)=>pts.map(p=>{const q=mix(mid,p,f);q[1]+=lift;return q})
    gasket(win,mid,[0,1,1]);panel(m.glass,inset(win,.903,.006),[0,1,1],.004)
    panel(m.graphite,[[.00,1.84,-.16],[.35,1.80,-.10],[.18,1.16,1.12],[.00,1.14,1.14]],[0,1,1],.08)
    panel(m.slate,[[.89,1.77,-.21],[1.015,1.72,-.28],[1.27,1.22,.66],[1.13,1.15,.91],[1.055,1.23,.80]],[.5,1,1])
    panel(m.graphite,[[.008,1.10,1.22],[.25,1.16,1.12],[1.12,1.16,.90],[1.01,1.07,.99],[.62,1.01,1.22],[.008,.96,1.36]])
    const pane=(u,t)=>{
      const q=mix(mix(win[3],win[2],u),mix(win[0],win[1],u),t)
      q[1]+=.021;return q
    }
    rod(m.black,pane(.065,.045),pane(.076,.42),.013)
    rod(m.black,pane(.074,.14),pane(.082,.78),.015)
    const mount=pane(.065,.045)
    rod(m.steel,mount,[mount[0],mount[1]+.012,mount[2]],.030,.023,12)
    // Shallow roof crown, overlapping eaves and a triangular side window.
    panel(m.basalt,[[.012,1.83,-.18],[.15,1.855,-.39],[.20,1.84,-1.14],[.72,1.76,-1.30],[.97,1.72,-.46],[.85,1.80,-.16]])
    panel(m.slate,[[.008,1.83,-.18],[.15,1.855,-.39],[.20,1.84,-1.14],[.008,1.80,-1.30]])
    panel(m.graphite,[[.008,1.835,-.175],[.85,1.803,-.155],[.94,1.74,-.26],[.82,1.725,-.055],[.10,1.756,-.025]], [0,.5,1])
    const sideGlass=[[.98,1.66,-.54],[1.01,1.63,-.29],[1.295,1.22,.53],[1.34,1.16,.35],[1.30,1.28,-.61]]

    const ctr=sideGlass.reduce((a,p)=>a.add(v(p)),new T.Vector3()).multiplyScalar(.2).toArray()
    gasket(sideGlass,ctr,[1,.3,0]);panel(m.glass,sideGlass.map(p=>{const q=mix(ctr,p,.895);q[0]+=.014;return q}),[1,.3,0],.012)
    // Door and rocker are faceted around a pronounced waist, with recessed lower air inlets.
    panel(m.black,[[1.27,1.22,.59],[1.28,1.35,-.69],[1.48,1.16,-1.03],[1.56,.71,-.61],[1.52,.63,.44]],[1,.3,0],.10)
    panel(m.graphite,[[1.35,1.20,.53],[1.60,.97,.27],[1.56,.42,.04],[1.46,.30,.28],[1.41,.36,.72]],[1,0,0],.075)
    // Quarter panels fold in ahead of the rear duals.
    panel(m.slate,[[1.02,1.66,-.58],[1.12,1.65,-1.24],[1.50,1.48,-1.56],[1.69,1.16,-1.03],[1.36,1.30,-.67]],[1,.6,0])
    panel(m.graphite,[[1.69,1.16,-1.03],[1.50,1.48,-1.56],[1.72,1.53,-1.64],[1.91,1.35,-1.22],[1.82,.90,-.94]],[1,.4,.5])
    // Side service caps and front lamp clusters.
    for(let i=0;i<2;i++){
      const a=[1.25+i*.055,1.35-i*.06,-.74-i*.06],c=[a[0]+.026,a[1]+.023,a[2]]
      rod(m.black,a,c,.061);rod(m.bronze,c,[c[0]+.006,c[1]+.006,c[2]],.046,.046,20)
    }
    panel(m.graphite,[[.84,1.80,-.17],[1.012,1.745,-.22],[1.17,1.51,.05],[.94,1.595,.11]],[.4,.4,1],.075)
    for(let i=0;i<2;i++){
      const x=.927+.083*i
      rod(m.black,[x,1.705,-.20],[x,1.69,-.045],.044)
      rod(m.alloy,[x,1.69,-.046],[x,1.685,-.031],.036)
      rod(m.lens,[x,1.685,-.031],[x,1.681,-.022],.026,.023)
    }
    // Front fork, joints, sleeved damper, coil and hydraulic line.
    const hub=[1.49,.625,2.12]
    for(const a of [[.39,.40,1.78],[.60,.45,.97],[.64,.77,1.15]]){
      rod(m.black,a,hub,.074,.05)
      rod(m.steel,mix(a,hub,.13),mix(a,hub,.26),.078)
    }
    const top=[1.04,1.08,1.00],foot=[1.31,.52,1.99]
    rod(m.alloy,top,foot,.037)
    rod(m.black,top,mix(top,foot,.57),.066)
    spring(P(mix(top,foot,.12)),P(mix(top,foot,.71)))
    for(const t of [.10,.72])rod(m.steel,mix(top,foot,t),mix(top,foot,t+.03),.097)
    rod(m.bronze,[1.73,.62,2.12],[1.80,.62,2.12],.074,.055,12)
    rod(m.black,[.73,.40,-1.10],[1.58,.86,-1.73],.115)
    rod(m.steel,[.54,.39,-2.06],[1.52,.86,-1.73],.069)
    // Front quarter skirts sweep around the leading edge of the rear tires.
    for(let j=0;j<3;j++){
      const angle=t=>(j+t)*.35+.12
      const shoulder=(x,t,r)=>[x,.89+Math.sin(angle(t))*r,-1.74+Math.cos(angle(t))*r]
      panel(j%2?m.graphite:m.basalt,[shoulder(1.27,0,.99),shoulder(1.96,0,.98),shoulder(1.96,1,.98),shoulder(1.27,1,.99)],[0,.5,1],.043)
    }
    // The outer rear quarter closes over the forward arc of the dual tires.
    const archTop=[2.035,1.56,-1.29],archKnee=[2.11,1.16,-1.01],archFoot=[2.065,.56,-.94]
    panel(m.graphite,[archTop,[2.125,1.48,-1.49],[2.18,1.26,-1.40],archKnee],[1,.2,0],.048)
    panel(m.basalt,[archKnee,[2.18,1.26,-1.40],[2.19,.89,-1.20],[2.16,.57,-1.12],archFoot],[1,0,.25],.050)
    panel(m.black,[[1.79,1.10,-.81],archKnee,archFoot,[1.71,.44,-.75]],[0,0,1],.052)
    for(const y of [.64,.98]){
      rod(m.black,[2.095,y,-.99],[2.13,y,-1.15],.021)
      bolt([2.11,y,-1.03],[1,0,0],.022)
    }
    // Deck louvers, standoffs and staggered aero flaps over the dual rear tires.
    panel(m.basalt,[[.07,1.65,-1.19],[.81,1.74,-1.17],[1.22,1.49,-1.67],[1.10,1.30,-2.38],[.12,1.33,-2.40]])
    for(let i=0;i<8;i++){
      const z=-1.46-i*.109,y=1.61-i*.037
      panel(m.black,[[.27,y,z],[.90,y+.012,z],[.98,y-.025,z-.065],[.28,y-.025,z-.065]])
    }
    for(let i=0;i<3;i++){
      const z=-1.13-i*.45,y=1.92+i*.022
      const base=[1.02,1.42,z-.11]
      rod(m.bronze,base,[1.18,y-.046,z-.05],.025)
      rod(m.steel,[1.04,1.48,z-.32],[1.20,y-.043,z-.09],.018)
      rod(m.steel,[1.08,1.46,z-.33],[1.65,y-.066,z-.24],.026)
      const foil=(x,dz)=>[x,y-.105*(x-1.10)-.19*dz,z+dz]
      panel(i===1?m.graphite:m.basalt,[foil(.95,.07),foil(1.43,.09),foil(1.94,-.15),foil(1.94,-.37),foil(1.25,-.19),foil(.95,-.16)],[0,1,0],.026)
      rod(m.black,[1.11,y-.043,z-.05],[1.47,y-.081,z-.105],.020)

    }
    for(const p of [[.80,1.78,-.20],[1.35,1.29,.71],[.88,1.31,.59],[1.10,1.64,-1.20]])bolt(p,[0,1,0])
    panel(m.black,[[.65,1.30,-2.39],[1.18,1.28,-2.32],[1.11,.76,-2.42],[.59,.79,-2.49]],[0,0,-1])
    for(let i=0;i<3;i++)rod(m.red,[.76+i*.067,1.12,-2.422],[.76+i*.067,1.12,-2.445],.023)
  }
  // Closed floor tub tapers to a narrow nose and a broad rear bulkhead.
  const stations=[[1.83,.23,.29,.48],[1.25,.52,.32,.82],[.63,1.32,.30,1.16],[-.65,1.44,.29,1.24],[-1.61,.96,.37,1.44],[-2.40,.88,.46,1.22]]
  const frame=([z,x,lo,hi])=>[[-x*.83,lo,z],[x*.83,lo,z],[x,hi,z],[-x,hi,z]]
  for(let i=1;i<stations.length;i++){
    const a=frame(stations[i-1]),c=frame(stations[i])
    for(let j=0;j<4;j++){
      const k=(j+1)%4;b.plate(m.black,[a[j],a[k],c[k],c[j]],[[0,-1,0],[1,0,0],[0,1,0],[-1,0,0]][j],.025)
    }
  }
  b.plate(m.graphite,frame(stations.at(-1)),[0,0,-1]);b.plate(m.black,frame(stations[0]),[0,0,1])
  // Ribbed central exhaust with an open mouth, nested sleeve and turbine vanes.
  const exhaust=(r,t,z,mat)=>b.geometry(mat,new T.TorusGeometry(r,t,12,96),[0,.90,z])
  b.rod(m.steel,[0,.90,-2.30],[0,.90,-2.50],.42,.43,80)
  b.rod(m.black,[0,.90,-2.501],[0,.90,-2.51],.39,.39,80)
  for(let i=0;i<32;i++){
    const a=i*tau/32
    const p=(r,angle,z)=>[Math.cos(angle)*r,.9+Math.sin(angle)*r,z]
    b.plate(i%2?m.steel:m.graphite,[p(.438,a,-2.39),p(.438,a+.187,-2.39),p(.381,a+.17,-2.76),p(.381,a+.015,-2.76)],[Math.cos(a),Math.sin(a),0],.018)
    b.plate(m.black,[p(.365,a,-2.75),p(.365,a+.195,-2.75),p(.31,a+.195,-2.508),p(.31,a,-2.508)],[-Math.cos(a),-Math.sin(a),0])
    if(i%2===0)b.plate(m.steel,[p(.065,a,-2.54),p(.30,a+.23,-2.526),p(.293,a+.40,-2.518),p(.07,a+.30,-2.54)],[0,0,-1],.012)
  }
  exhaust(.43,.018,-2.44,m.alloy);exhaust(.377,.011,-2.76,m.steel)
  b.rod(m.graphite,[0,.9,-2.505],[0,.9,-2.58],.104,.055,32)
  for(const s of sides){
    half(s)
    const pivot=new T.Group();pivot.name='Steer_'+(s<0?'L':'R');pivot.position.set(1.47*s,.625,2.12);root.add(pivot);steering.push(pivot)
    const front=wheel(false,s);front.name='Front_tire_'+(s<0?'L':'R');pivot.add(front);rollers.push({node:front,radius:.625})
    for(const [j,x] of [1.38,1.922].entries()){
      const rear=wheel(true,s);rear.name='Rear_'+(s<0?'L':'R')+'_'+(j?'outer':'inner')
      rear.position.set(s*x,.89,-1.74);root.add(rear);rollers.push({node:rear,radius:.89})
    }
  }
  mechanicals(b)
  b.finish()
  // Shape the connected assemblies in the same datum system. Tires retain circular cross-sections.
  const smooth=T.MathUtils.smoothstep
  const frontShift=(x,z)=>Math.sign(x)*.245*smooth(Math.abs(x),.47,1.47)*smooth(z,.64,1.92)
  const rearShift=(x,z)=>Math.sign(x)*.20*smooth(Math.abs(x),1.05,1.70)*(1-smooth(z,-1.34,-.63))
  const p=new T.Vector3(),stretch=1.18
  for(const mesh of body.children){
    const pos=mesh.geometry.attributes.position
    for(let i=0;i<pos.count;i++){
      p.fromBufferAttribute(pos,i)
      const cabin=smooth(p.z,-1.52,-1.10)*(1-smooth(p.z,.70,1.14))*smooth(p.y,1.06,1.76)
      const crown=1-smooth(Math.abs(p.x),1.05,1.38)
      // The shoulders and guards wrap around the outboard face of the broad front rubber.
      const guard=Math.sign(p.x)*.080*smooth(Math.abs(p.x),1.64,1.77)*smooth(p.z,.70,1.85)
      pos.setXYZ(i,p.x*(1+.11*cabin*crown)-frontShift(p.x,p.z)-rearShift(p.x,p.z)+guard,
        p.y+.13*cabin*crown,(p.z+.29*cabin*crown)*stretch)
    }
    mesh.geometry.computeVertexNormals()
    // Each sheet is cut from flat stock. Use one area-weighted normal across its
    // exterior so the triangulation cannot create extra folds in the reflections.
    const normals=mesh.geometry.attributes.normal
    const a=new T.Vector3(),edge=new T.Vector3(),diagonal=new T.Vector3(),normal=new T.Vector3()
    for(const face of mesh.geometry.userData.sheetFaces){
      normal.set(0,0,0)
      for(const i of face){
        a.fromBufferAttribute(pos,i)
        edge.fromBufferAttribute(pos,i+1).sub(a)
        diagonal.fromBufferAttribute(pos,i+2).sub(a)
        normal.add(edge.cross(diagonal))
      }
      normal.normalize()
      for(const i of face)for(let k=0;k<3;k++)normals.setXYZ(i+k,normal.x,normal.y,normal.z)
    }
    delete mesh.geometry.userData.sheetFaces
    mesh.geometry.computeBoundingSphere()
  }
  for(const node of root.children){
    if(node===body)continue
    node.position.x-=node.name.startsWith('Steer')?Math.sign(node.position.x)*.245:Math.sign(node.position.x)*.20
    node.position.z*=stretch
  }
  root.scale.setScalar(.716)
  return {root,steering,rollers}
}

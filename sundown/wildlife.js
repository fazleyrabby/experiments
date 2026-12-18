import * as T from './vendor/three.module.min.js'
import {random,swell} from './ocean.js'
import {keys,clearance} from './keys.js'
const {sin,cos,PI}=Math,rand=random(676)
const tau=PI*2
const v=(x,y,z)=>new T.Vector3(x,y,z)

// Loft an entire animal into one mesh. The longitudinal axis points toward the nose.
function body(dolphin,hue){
  const positions=[],colors=[],faces=[]
  const skin=new T.Color(hue),pale=new T.Color(dolphin?0xe3e8dd:0xe6f6db)
  function loft(profile,n,fin=false){
    let start=positions.length/3
    for(let j=0;j<profile.length;j++){
      const [x,y,z,a,b,c=0]=profile[j]
      for(let i=0;i<n;i++){
        const t=i*tau/n,dy=cos(t),dz=sin(t)
        positions.push(x+c*dy,y+a*dy,z+b*dz)
        const color=skin.clone().lerp(pale,fin?.06:T.MathUtils.smoothstep(-dy,-.1,.76))
        if(!dolphin&&dy>0)color.multiplyScalar(.86+.33*Math.cos(x*64))
        colors.push(...color.toArray())
        if(!j)continue
        const k=start+j*n+i,l=start+j*n+(i+1)%n
        faces.push(k-n,l-n,k,k,l-n,l)
      }
    }
  }
  if(dolphin){
    loft([[-1.64,-.07,0,.04,.018],[-1.46,-.05,0,.079,.049],[-1.12,0,0,.116,.076],
      [-.73,.055,0,.181,.138],[-.29,.09,0,.28,.224],[.08,.091,0,.323,.27],
      [.45,.064,0,.308,.272],[.74,.043,0,.264,.244],[.93,.063,0,.202,.194],
      [1.06,.049,0,.157,.151],[1.13,-.012,0,.085,.102],[1.39,-.036,0,.058,.062],[1.46,-.035,0,.016,.021]],24)
    // Swept dorsal fin
    loft([[-.21,.33,0,0,.068,.31],[-.24,.46,0,0,.053,.168],[-.34,.644,0,0,.027,.084],[-.475,.79,0,0,.004,.006]],12,true)
    for(const side of [-1,1]){
      loft([[.56,.015,.17*side,.059,0,.16],[.44,-.08,.343*side,.039,0,.136],
        [.23,-.213,.564*side,.027,0,.069],[.095,-.29,.648*side,.002,0,.004]],12,true)
      loft([[-1.55,-.052,0,.052,0,.179],[-1.59,-.062,.261*side,.037,0,.161],
        [-1.72,-.038,.447*side,.019,0,.092],[-1.829,.013,.515*side,.002,0,.003]],12,true)
      const first=positions.length/3
      loft([[.848,.052,side*.214,.003,.002],[.872,.052,side*.214,.023,.018],[.896,.052,side*.214,.001,.001]],10)
      colors.fill(.006,first*3)
    }
  }else{
    loft([[-.34,0,0,.025,.02],[-.21,0,0,.049,.033],[-.064,.013,0,.112,.066],
      [.072,.005,0,.123,.071],[.215,.009,0,.083,.053],[.327,0,0,.011,.012]],12)
    for(let s of [-1,1]){
      loft([[-.299,0,0,0,.01,.036],[-.36,.069*s,0,0,.009,.047],[-.466,.164*s,0,0,.002,.003]],8,true)
    }
    loft([[0,.092,0,0,.013,.106],[-.105,.194,0,0,.002,.005]],8,true)
  }
  const geo=new T.BufferGeometry()
  geo.setIndex(faces);geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals()
  return geo
}
function skin(dolphin,clock){
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:dolphin?.23:.35,metalness:.14,side:T.DoubleSide})
  mat.customProgramCacheKey=()=>dolphin?'dolphin':'fish'
  mat.onBeforeCompile=s=>{
    s.uniforms.swimTime=clock
    s.vertexShader='uniform float swimTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      ${dolphin?'transformed.y+=.083*pow(max(0.,-position.x),2.)*sin(8.5*swimTime+2.8*position.x);':`
        transformed.z+=.48*pow(max(0.,.082-position.x),2.)*sin(14.*swimTime+instanceMatrix[3].z+position.x*6.);
      `}
    `)
  }
  return mat
}
const open=(x,z)=>keys.every(k=>clearance(x,z,k)>1.5)
export function wildlife(scene,clock){
  const dolphins=[],schools=[],splashes=[]
  const dolphinBody=body(true,0x506a7c),material=skin(true,clock)
  for(let i=0;i<4;i++){
    const animal=new T.Mesh(dolphinBody,material)
    animal.layers.enable(1);animal.rotation.order='YXZ'
    scene.add(animal);dolphins.push({animal,above:false})
  }
  const fishMat=skin(false,clock)
  for(let i=0;i<6;i++){
    const count=14+Math.floor(rand()*13)
    const school=new T.InstancedMesh(body(false,[0x0e4e64,0xffb132,0x8ed8df][i%3]),fishMat,count)
    school.layers.set(1);school.frustumCulled=false
    scene.add(school)
    const members=Array.from({length:count},()=>({phase:rand()*tau,x:rand()*5-2.5,z:rand()*2.67-1.36,depth:.33+rand()*.86,size:.94+rand()*.64}))
    schools.push({school,members,x:[-4.7,5.7,2,-9,11,-1][i],z:[3.8,2.5,-6,-6,-7,10][i]})
  }
  const dummy=new T.Object3D(),pod={x:0,z:0}
  const drops=new Float32Array(6*90*3),geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(drops,3))
  const spray=new T.Points(geo,new T.PointsMaterial({size:.066,transparent:true,opacity:.78,depthWrite:false}))
  spray.frustumCulled=false;scene.add(spray)
  const particles=Array.from({length:90},()=>[rand()*tau,rand()*2.95,1+rand()*4.7])
  function update(t,boat,yaw,chop,day){
    // When the boat leaves a pod behind, the next group approaches from ahead.
    if(Math.hypot(boat.x-pod.x,boat.z-pod.z)>46){
      pod.x=boat.x-sin(yaw)*29;pod.z=boat.z-cos(yaw)*29
    }
    dolphins.forEach((entry,i)=>{
      const {animal}=entry
      const a=t*.261-.59-i*.18+(i>1?PI:0)
      const x=pod.x+sin(a)*(16+i*1.27),z=pod.z-5-cos(a)*(10+i*.86)
      const phase=(t+1.64-i*.53+(i>1?1.29:0))%4.43-2.18
      const arc=(i===0?1.87:1.25)-4.15*phase**2
      const surface=swell(x,z,t)*chop
      const y=Math.max(-.94+.38*sin(t*2.8+i),arc)
      animal.visible=open(x,z)&&Math.hypot(x-boat.x,z-boat.z)>3.85
      animal.position.set(x,surface+y,z)
      animal.scale.setScalar(i%2?.821:1.08)
      animal.rotation.set(.09*cos(a),-Math.atan2(sin(a)*(10+i*.86),cos(a)*(16+i*1.27)),
        arc>-.79?Math.atan(-phase*1.52):.093*sin(t*3+i),'YXZ')
      if(entry.above!==(y>0)&&animal.visible)splashes.push({x,z,t})
      entry.above=y>0
    })
    while(splashes.length&&(t-splashes[0].t>1.75||splashes.length>6))splashes.shift()
    drops.fill(-100)
    splashes.forEach((s,i)=>{
      const age=t-s.t
      if(age>1.1)return
      particles.forEach(([a,r,h],j)=>{
        const y=age*(h-5.3*age)
        if(y>0)drops.set([s.x+cos(a)*r*age,y+swell(s.x,s.z,t)*chop,s.z+sin(a)*r*age],(i*90+j)*3)
      })
    })
    spray.material.color.setScalar(.14+.86*day);geo.attributes.position.needsUpdate=true
    schools.forEach((entry,i)=>{
      if(Math.hypot(entry.x-boat.x,entry.z-boat.z)>23){
        const a=yaw+rand()*1.8-.9
        entry.x=boat.x-sin(a)*13;entry.z=boat.z-cos(a)*13
      }
      const a=t*.49+i*3.93
      entry.members.forEach(({phase,x,z,depth,size},j)=>{
        const u=entry.x+4*sin(a)+x+.23*cos(t*2+phase)
        const w=entry.z-2.4*cos(a)+z+.21*sin(t*2+phase)
        const near=Math.hypot(boat.x-u,boat.z-w)<3.4
        dummy.position.set(u,swell(u,w,t)*chop-depth-(near?1.27:0),w)
        dummy.scale.setScalar(open(u,w)?size:0)
        dummy.rotation.set(0,-Math.atan2(2.4*sin(a),4*cos(a))+.13*sin(t*2+phase),.07*cos(t*4+phase))
        dummy.updateMatrix();entry.school.setMatrixAt(j,dummy.matrix)
      })
      entry.school.instanceMatrix.needsUpdate=true
    })
    return splashes
  }
  return update
}

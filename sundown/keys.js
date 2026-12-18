import {sloop} from './sail.js'
import {foliage,frond,surface} from './flora.js'
import {beacon} from './effects.js'
import * as T from './vendor/three.module.min.js'
import {random} from './ocean.js'
const V=(x,y,z)=>new T.Vector3(x,y,z), pi=Math.PI,tau=pi*2
const sin=Math.sin,cos=Math.cos
const rand=random(726)
export const keys=[
  [54,-65,26,22,'light'],[-61,-56,27,18,'palm'],[116,-95,45,27,'palm'],
  [-53,-210,43,68,'mangrove'],[63,-226,52,79,'mangrove'],
  [105,-310,48,37,'palm'],[-147,-284,66,60,'palm'],[-143,-110,37,71,'mangrove'],
  [144,52,53,52,'mangrove'],[-98,66,43,50,'palm'],[19,122,51,24,'palm'],
  [265,-71,74,94,'palm'],[-284,94,73,39,'palm'],[-213,211,76,88,'mangrove'],
  [172,246,98,70,'palm'],[-29,350,64,38,'light'],[282,-325,61,88,'mangrove']
].map(([x,z,w,d,type],i)=>({x,z,w,d,type,i}))
export const edge=(k,a)=>1+.058*sin(a*4+k.i)+.045*cos(a*7+1.17*k.i)+.021*sin(a*14+2*k.i)
export function clearance(x,z,k){
  const dx=(x-k.x)/k.w,dz=(z-k.z)/k.d
  return (Math.hypot(dx,dz)-edge(k,Math.atan2(dz,dx)))*Math.min(k.w,k.d)
}
export const sailboats=[[-21,-92],[87,34],[-37,59],[32,-338],[-104,-204]]
export function landscape(scene,u){
  const plain=surface(u.noiseMap)
  const plants=foliage('crown',u.uTime,u.weather),leaves=foliage('palm',u.uTime,u.weather),
    grass=foliage('grass',u.uTime,u.weather),leafGeo=frond()
  const cube=new T.BoxGeometry(),rock=new T.IcosahedronGeometry(1,1),
    pole=new T.CylinderGeometry(.81,1,1,7),circle=new T.CylinderGeometry(1,1,1,32),
    plane=new T.PlaneGeometry()
  const crownGeo=new T.PlaneGeometry(1,1,3,3),cp=crownGeo.attributes.position
  for(let i=0;i<cp.count;i++){
    const x=cp.getX(i),y=cp.getY(i)
    cp.setZ(i,.17-.72*(x*x+y*y)+.068*sin(x*10+y*6))
  }
  crownGeo.computeVertexNormals()
  const details=[],cover=random(581)
  const pos=rock.attributes.position
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
    const r=1+.16*sin(x*9.7+y*4.+z*5.3)
    pos.setXYZ(i,x*r,Math.sign(y)*Math.pow(Math.abs(y),.65)*r,z*r)
  }
  rock.computeVertexNormals()
  const dummy=new T.Object3D(),up=V(0,1,0)
  const lights=new T.MeshBasicMaterial({color:0xffdf95,fog:false}),beacons=[]
  const batches=new Map()
  function add(geo,mat,color,x,y,z,w,h,d,ry=0,rx=0,rz=0,axis=null){
    dummy.position.set(x,y,z);dummy.scale.set(w,h,d)
    dummy.rotation.set(rx,ry,rz,'YXZ')
    if(axis)dummy.quaternion.setFromUnitVectors(up,axis)
    dummy.updateMatrix()
    const id=geo.uuid+mat.uuid
    if(!batches.has(id))batches.set(id,{geo,mat,items:[]})
    batches.get(id).items.push([dummy.matrix.clone(),new T.Color(color)])
  }
  function rod(a,b,r,col){
    const mid=a.clone().lerp(b,.5)
    add(pole,plain,col,mid.x,mid.y,mid.z,r,a.distanceTo(b),r,0,0,0,b.clone().sub(a).normalize())
  }
  function flush(key){
    for(const {geo,mat,items} of batches.values()){
      const mesh=new T.InstancedMesh(geo,mat,items.length)
      items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)})
      mesh.receiveShadow=true;mesh.castShadow=mat!==lights
      if(key){
        const range=geo===rock||mat===grass?115:geo===pole||mat===plants||mat===leaves?490:700
        details.push({mesh,key,range,geo})
      }
      scene.add(mesh)
    }
    batches.clear()
  }
  function palm(x,y,z,h){
    let start=V(x,y,z),a=rand()*tau,lean=(rand()-.5)*.79
    for(let i=1;i<=6;i++){
      const t=i/6,end=V(x+h*lean*cos(a)*sin(t*1.67),y+t*h,z+h*lean*sin(a)*sin(t*1.67))
      rod(start,end,.246-.117*t,i%2?0x84705c:0x766756)
      start=end
    }
    const {x:X,y:Y,z:Z}=start
    for(let i=0;i<21;i++){
      const length=h*.19+1.74+rand()*1.42
      add(leafGeo,leaves,i<6?0xa8bf5b:i<17?0x698345:0x756139,X,Y,Z,length,length,length*.41,i*2.4+a,rand()*.34-.17,.73-i*.081)
    }
    add(rock,plain,0x594527,X,Y-.18,Z,.44,.7,.44)
  }
  function tree(x,y,z,h,roots=false){
    const base=V(x,y-.33,z)
    const fork=V(x+rand()-.5,y+h*.34,z+rand()-.5)
    const bend=base.clone().lerp(fork,.55).add(V(.21*sin(x),0,.23*cos(z)))
    rod(base,bend,.032*h,0x534032);rod(bend,fork,.023*h,0x4e3a2c)
    if(roots)for(let i=0;i<6;i++){
      const a=rand()*tau
      const tip=V(x+cos(a)*1.9,-.35,z+sin(a)*1.9),joint=V(x+cos(a)*1.26,.65+rand()*.51,z+sin(a)*1.26)
      const arch=bend.clone().lerp(joint,.69)
      arch.y=Math.max(joint.y+.27,bend.y)
      rod(tip,joint,.049,0x46372f);rod(joint,arch,.058,0x594237)
      rod(arch,bend,.072,0x503823)
      rod(joint,V(tip.x+.45*sin(a),-.15,tip.z+.76*cos(a)),.027,0x664c3c)
    }
    const tint=new T.Color().setHSL(.185+rand()*.072,.29+rand()*.19,.23+rand()*.17)
    for(let i=0;i<5;i++){
      const a=i*2.4+rand(),crown=fork.clone().add(V(.305*h*cos(a),(.04+rand()*.6)*h,.305*h*sin(a)))
      const elbow=fork.clone().lerp(crown,.51);elbow.y+=rand()*.68-.34
      elbow.x+=.072*h*cos(a+.93);elbow.z+=.065*h*sin(a-.7)
      if(roots){
        const twig=elbow.clone().add(V(h*.23*cos(a+1.7),h*.18,h*.23*sin(a+1.7)))
        rod(elbow,twig,.047,0x423a29)
        add(crownGeo,plants,tint,twig.x,twig.y,twig.z,h*.52,h*.53,h*.47,a,.42)
      }
      rod(fork,elbow,.017*h,0x504033);rod(elbow,crown,.011*h,0x544437)
      const scale=h*(.66+rand()*.31)
      for(let j=0;j<3;j++)add(crownGeo,plants,tint,crown.x+.12*scale*cos(j*2.1),crown.y+.083*j*scale,crown.z+.12*scale*sin(j*2.1),scale,scale*.91,scale,a+j*1.05,(rand()-.5)*1.63,rand()*.99-.5)
    }
  }
  function lighthouse(x,y,z){
    for(let i=0;i<5;i++){
      let r=1.88-i*.129
      add(circle,plain,i%2?0xd24430:0xfff5dd,x,y+.96+1.92*i,z,r,1.93,r)
      add(cube,plain,0x293637,x,y+.96+1.92*i,z+r,.36,.67,.08)
    }
    y-=2.9
    const rail=new T.TorusGeometry(1.97,.04,6,32)
    add(rail,plain,0x232c2e,x,y+13.46,z,1,1,1,0,pi/2)
    for(let i=0;i<16;i++)add(pole,plain,0x26313a,x+cos(i*pi/8)*1.98,y+13.02,z+sin(i*pi/8)*1.98,.044,.92,.044)
    const flare=beacon();flare.position.set(x-1,y+14,z+1);scene.add(flare);beacons.push(flare)
    const dark=0x29343c
    for(const h of [12.58,14.98])add(circle,plain,dark,x,y+h,z,2.04,.24,2.04)
    add(circle,plain,0x405563,x,y+13.74,z,1.14,2.22,1.14)
    add(circle,lights,0xffe7ab,x,y+14.06,z,1.17,1.12,1.17)
    for(let i=0;i<12;i++)add(circle,plain,dark,x+cos(i*pi/6)*1.18,y+13.78,z+sin(i*pi/6)*1.18,.055,2.36,.055)
    add(new T.ConeGeometry(1.92,1.7,24),plain,0xb3361f,x,y+15.88,z,1,1,1)
    add(circle,plain,dark,x,y+16.86,z,.06,1.92,.06)
    y+=2.9
    add(cube,plain,0xf3d7ab,x+3,y+1.31,z+1,5,3.2,5)
    for(const j of [-1,1]){
      add(cube,plain,0x90463a,x+3+j*1.36,y+3.41,z+1,3.02,.17,5.74,0,0,-j*.354)
      add(cube,plain,0x335160,x+3+j*1.27,y+1.48,z+3.512,.95,1.32,.06)
    }
    add(cube,plain,0x46433e,x+3,y+1.09,z+3.53,1.01,2.28,.11)
    add(cube,plain,0xf6e9cb,x+3,y+3.23,z+1,4.1,1,5)
  }
  for(const k of keys){
    const {x,z,w,d,type}=k,swamp=type==='mangrove'
    const height=swamp?.67:2.12
    const geo=new T.BufferGeometry(),verts=[],colors=[],idx=[]
    const rings=[0,.56,.76,.84,.92,1,1.09]
    for(let j=0;j<rings.length;j++)for(let i=0;i<112;i++){
      const a=tau*i/112,r=rings[j]*edge(k,a)
      const h=[height,height,height*.76,height*.56,.46,0,-2][j]+(j>1&&j<5?.13*sin(a*14)+.11*sin(a*7):0)
      verts.push(x+cos(a)*r*w,h,z+sin(a)*r*d)
      const col=new T.Color(swamp?0x49442c:j<3?0x5b5d31:j<5?0xe2cb98:0xae9671).multiplyScalar(.76+.32*rand())
      colors.push(...col.toArray())
      const v=j*112+i,b=j*112+(i+1)%112
      if(j)idx.push(v,b-112,b,v,v-112,b-112)
    }
    geo.setAttribute('position',new T.Float32BufferAttribute(verts,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(idx);geo.computeVertexNormals()
    const ground=surface(u.noiseMap);ground.vertexColors=true
    const land=new T.Mesh(geo,ground);land.receiveShadow=true;scene.add(land)
    const count=Math.ceil((w+d)*(swamp?1.28:1.03))
    for(let i=0;i<count;i++){
      const a=rand()*tau,r=swamp?.66+rand()*.369:.15+Math.sqrt(rand())*.61
      const X=x+cos(a)*r*w*edge(k,a),Z=z+sin(a)*r*d*edge(k,a)
      if(type==='light'&&((X<x-4&&Z>z-9)||Math.hypot(X-x,Z-z)<7))continue
      if(!swamp&&rand()<.19)palm(X,1,Z,6.4+rand()*6.3)
      else tree(X,swamp?0:1.1,Z,swamp?1.9+rand()**1.7*7.8:1.3+rand()**1.7*4.9,swamp&&r>.92)
    }
    // The lower canopy is deliberately denser on the sheltered tidal banks.
    if(swamp)for(let j=0;j<Math.ceil((w+d)*2.1);j++){
      const a=cover()*tau,r=.26+cover()*.705,rad=edge(k,a)*r
      const X=x+w*rad*cos(a),Z=z+d*rad*sin(a),size=1.8+cover()*5.2
      for(let i=0;i<3;i++)add(crownGeo,plants,cover()<.5?0x577240:0x384d29,X,.55+size*.17,Z,size,size*.81,size,a+i*1.12,cover()*.75)
    }
    for(let j=0;j<Math.ceil((w+d)*4);j++){
      const a=cover()*tau,r=swamp?.72+cover()*.24:.69+cover()*.157,rad=edge(k,a)*r
      const X=x+w*rad*cos(a),Z=z+d*rad*sin(a)
      const Y=(swamp?.49:1.74)-Math.max(0,r-.76)*(swamp?1.3:5.7)
      const size=.78+cover()*1.47
      for(let n=0;n<3;n++)add(plane,grass,swamp?0x829247:0xaca44f,X,Y+.39*size,Z,size*1.35,size,1,a+n*1.047,.11)
    }
    if(swamp)for(let j=0;j<(w+d)*4;j++){
      const a=cover()*tau,r=.81+cover()*.19,rad=edge(k,a)*r
      const X=x+w*rad*cos(a),Z=z+d*rad*sin(a),size=.41+cover()*1.98
      const h=.49-1.91*(r-.81)
      for(let i=0;i<2;i++)add(crownGeo,plants,cover()<.47?0x788443:0x434d2b,X,h+size*.18,Z,size*1.41,size,size,a+i*1.55,.31)
    }
    if(!swamp)for(let j=0;j<Math.ceil((w+d)*2.8);j++){
      const a=rand()*tau,r=.74+rand()*.126,rad=edge(k,a)*r
      const X=x+w*rad*cos(a),Z=z+d*rad*sin(a),Y=1.56-(r-.74)*5.6
      const size=.59+rand()*1.52
      for(let n=0;n<3;n++)add(plane,grass,rand()<.5?0x938847:0x7e903f,X,Y+.21*size-.31,Z,size*1.5,size,1,a+n*1.047,.14)
      if(j%4===0)tree(X,Y-.5,Z,1+rand()*1.42)
    }
    for(let i=0;i<160;i++){
      const a=rand()*tau,r=(.81+rand()*.23)*edge(k,a)
      const size=.07+rand()**3*1.88
      add(rock,plain,rand()>.4?0x938573:0x675e52,x+w*cos(a)*r,.11,z+d*sin(a)*r,size,size*.61,size*.74,a,rand()*.5)
    }
    if(k.i===0||k.i===1){
      for(const [dx,dz,h] of (k.i===0?[[-6,-9,9.3],[-10,-12,11.4]]:[[13,2,11.6],[17,-5,8.4]]))palm(x+dx,.7,z+dz,h)
    }
    if(type==='light'){
      lighthouse(x-12,height,z-1)
      for(let i=0;i<32;i++){
        const X=x-16+Math.floor(i/16)*10,Z=z-6+i%16
        add(cube,plain,0xe4dcca,X,height+.47,Z,.14,1.1,.14)
        for(let j=0;j<2;j++)add(cube,plain,0xdcd8cc,X,height+.4+j*.42,Z,.07,.12,1.01)
      }
    }
    flush(k)
  }
  // Distant waterfront, aerials and window lights
  for(let i=0;i<82;i++){
    const x=rand()*367-140,z=-585-rand()*98,w=9+rand()*18,h=9+Math.pow(rand(),2.6)*65
    add(cube,plain,rand()<.45?0xb6b9b7:0x677e92,x,h*.5,z,w,h,w)
    add(cube,plain,0x788183,x,h+1,z,w*.59,4,w*.59)
    for(let f=4;f<h;f+=3.7)add(cube,plain,0x455569,x,f,z,w*1.003,1.75,w*1.003)
    if(i%5===0)rod(V(x,h,z),V(x,h+13,z),.37,0x676869)
    for(let j=0;j<26;j++)add(cube,lights,0xffdf9c,x+(Math.floor(rand()*6)-2.5)*w/7,4+3.7*Math.floor(rand()*(h-4)/3.7),z+w*.51,1.35,1.15,.34)
  }
  flush()
  // Moored sailboats
  const yachts=sailboats.map(([x,z])=>sloop(scene,x,z))
  const birds=[]
  for(let i=0;i<19;i++){
    const group=new T.Group()
    for(let j=0;j<2;j++){
      const wing=new T.BufferGeometry()
      wing.setAttribute('position',new T.Float32BufferAttribute([0,0,-.16,.46,.123,0,0,0,.18,0,0,.18,.46,.123,0,.92,.03,.18],3))
      const mesh=new T.Mesh(wing,new T.MeshBasicMaterial({color:0x252128,side:T.DoubleSide}))
      mesh.scale.x=j?1:-1;group.add(mesh)
    }
    scene.add(group);birds.push(group)
  }
  return (t,day,eye)=>{
    for(const {mesh,key,range,geo} of details){
      const dist=Math.hypot(eye.x-key.x,eye.z-key.z)-Math.max(key.w,key.d)
      mesh.visible=dist<range
      mesh.castShadow=dist<48&&mesh.material!==lights
      if(geo===crownGeo)mesh.geometry=dist>110?plane:crownGeo
    }
    for(const update of yachts)update(t,u.chop.value)
    lights.color.set(0xffcf93).multiplyScalar((1-day)**2*1.18+.015)
    lights.visible=day<.76
    beacons.forEach((b,i)=>b.material.opacity=(1-day)*(.29+1.1*Math.max(0,cos(t*1.6+i))**22))
    birds.forEach((bird,i)=>{
      const a=i*74.59+t*.102
      bird.position.set(sin(a)*(32+i*1.6)+i*2-15,10+i*.8+sin(t*.7+i),-74+cos(a)*39)
      bird.rotation.y=-a-pi/2;bird.rotation.z=sin(a)*.24
      bird.children.forEach((wing,j)=>wing.rotation.z=(j?1:-1)*(.13+Math.max(0,sin(a*4))*sin(t*5+i)*.43))
    })
  }
}

// A shore-distance approximation used for shallow water and breaking waves.
export function bathymetry(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=2048
  const c=canvas.getContext('2d')
  c.fillStyle='black';c.fillRect(0,0,2048,2048)
  c.translate(1024,1024);c.scale(2048/1120,2048/1120)
  for(const k of keys){
    for(let i=24;i>=0;i--){
      const j=255-10*i;c.fillStyle='rgb('+j+',0,0)'
      c.beginPath()
      for(let n=0;n<112;n++){
        const a=n*tau/112,r=edge(k,a)
        c.lineTo(k.x+cos(a)*(r*k.w+i*.42),k.z+sin(a)*(r*k.d+i*.42))
      }
      c.closePath();c.fill()
    }
  }
  c.globalCompositeOperation='lighter'
  for(const k of keys.filter(k=>k.type==='mangrove')){
    c.save();c.translate(k.x,k.z);c.scale(k.w+41,k.d+36)
    const grad=c.createRadialGradient(0,0,.51,0,0,1)
    grad.addColorStop(0,'#00f400');grad.addColorStop(1,'#000000')
    c.fillStyle=grad;c.fillRect(-1,-1,2,2);c.restore()
  }
  const tex=new T.CanvasTexture(canvas);tex.flipY=false
  return tex
}

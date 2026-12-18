import * as T from './vendor/three.module.min.js'
import {random} from './ocean.js'

// A neutral sky and dark horizon for polished surfaces on the engines and stainless rails.
export function reflections(scene){
  const w=128,h=64,env=new Uint8Array(w*h*4)
  for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++){
    const v=y/h,lum=v<.49?(.15+v*.44):v<.515?.06:1-(v-.515)*1.36
    const glint=(x>41&&x<45&&v>.5&&v<.72)?1:lum
    env[i++]=Math.min(255,glint*244)
    env[i++]=Math.min(255,glint*250)
    env[i++]=Math.min(255,glint*278)
    env[i++]=255
  }
  const map=new T.DataTexture(env,w,h)
  map.mapping=T.EquirectangularReflectionMapping;map.colorSpace=T.SRGBColorSpace;map.needsUpdate=true
  scene.environment=map
}

// A short ballistic arc for each droplet thrown off the hull.
export function spray(scene){
  const rand=random(1273),count=1600
  const positions=new Float32Array(count*3),velocity=new Float32Array(count*3),life=new Float32Array(count)
  const geo=new T.BufferGeometry(),pos=new T.BufferAttribute(positions,3)
  geo.setAttribute('position',pos)
  const points=new T.Points(geo,new T.PointsMaterial({
    color:0xfafafa,transparent:true,opacity:.67,size:.052,depthWrite:false
  }))
  points.frustumCulled=false
  scene.add(points)
  let next=0
  return (boat,yaw,speed,dt,day)=>{
    const power=T.MathUtils.clamp((speed-1)/20,0,1)
    const dx=Math.sin(yaw),dz=Math.cos(yaw)
    for(let n=0;n<dt*power*3700;n++){
      next=(next+1)%count
      const i=next*3,side=rand()<.5?-1:1,along=rand()*3.4-.65
      const across=side*(1.21+rand()*.28),lateral=side*(.68+rand()*5.6*power)
      const back=rand()*4.5
      positions[i]=boat.position.x+across*dz+dx*along
      positions[i+1]=boat.position.y+.11
      positions[i+2]=boat.position.z-across*dx+dz*along
      velocity[i]=dz*lateral+dx*back
      velocity[i+1]=.46+rand()*(1.45+power*2.4)
      velocity[i+2]=-dx*lateral+dz*back
      life[next]=.31+rand()*.47
    }
    for(let n=0;n<count;n++){
      const i=n*3
      life[n]-=dt
      if(life[n]<=0){positions[i+1]=-90;continue}
      velocity[i+1]-=dt*11.6
      for(let j=i;j<i+3;j++)positions[j]+=velocity[j]*dt
    }
    pos.needsUpdate=true
    points.material.color.setScalar(.08+.92*day)
    points.visible=speed>1
  }
}
export function beacon(){
  const c=document.createElement('canvas');c.width=c.height=128
  const g=c.getContext('2d'),grad=g.createRadialGradient(64,64,0,64,64,64)
  for(const [r,a] of [[0,1],[.09,.85],[.18,.37],[.48,.105],[1,0]])grad.addColorStop(r,'rgba(255,233,171,'+a+')')
  g.fillStyle=grad;g.fillRect(0,0,128,128)
  const glow=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(c),blending:T.AdditiveBlending,transparent:true,depthWrite:false,fog:false}))
  glow.scale.setScalar(12)
  return glow
}

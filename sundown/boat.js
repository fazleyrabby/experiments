import {RoundedBoxGeometry} from './vendor/RoundedBoxGeometry.js'
import * as T from './vendor/three.module.min.js'
const v=(x,y,z)=>new T.Vector3(x,y,z)
const PI=Math.PI
export function buildBoat(){
  const displays=[]
  const boat=new T.Group(),driver=new T.Group()
  boat.add(driver)
  const paint=(color,metalness=.07,roughness=.43)=>new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide})
  const ivory=paint(0xf8f6eb),blue=paint(0x09788a,.33,.28),dark=paint(0x102637,.28,.29),
    chrome=paint(0xc4cfd3,.68,.19),rubber=paint(0x111418,0,.8),leather=paint(0xbd7849,0,.65),
    teak=paint(0x99664c),inset=paint(0x323c40),engine=paint(0x20232b,.45,.25),red=paint(0xff4921)
  const lamp=(color)=>new T.MeshBasicMaterial({color})
  const ice=lamp(0xaffbff),port=lamp(0xff3a25),starboard=lamp(0x34ffb3)
  let parent=boat
  function part(geo,mat,x=0,y=0,z=0){
    const m=new T.Mesh(geo,mat)
    m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;parent.add(m);return m
  }
  function box(mat,x,y,z,w,h,l,rx=0){
    const radius=Math.min(w,h,l)*.31
    const geometry=radius>.011?new RoundedBoxGeometry(w,h,l,2,Math.min(.085,radius)):new T.BoxGeometry(w,h,l)
    const obj=part(geometry,mat,x,y,z);obj.rotation.x=rx;return obj
  }
  function ball(mat,x,y,z,w,h=w,l=w){
    const obj=part(new T.SphereGeometry(1,16,12),mat,x,y,z);obj.scale.set(w,h,l);return obj
  }
  function bar(mat,a,b,r,r2=r){
    const axis=b.clone().sub(a),p=a.clone().lerp(b,.5)
    const obj=part(new T.CylinderGeometry(r2,r,axis.length(),12),mat,p.x,p.y,p.z)
    obj.quaternion.setFromUnitVectors(v(0,1,0),axis.normalize());return obj
  }
  function rail(mat,points,r){
    return part(new T.TubeGeometry(new T.CatmullRomCurve3(points),Math.max(12,points.length*3),r,7,false),mat)
  }
  function label(str,mat,x,y,z,w,h,color='#fff'){
    const c=document.createElement('canvas');c.width=512;c.height=128
    const ctx=c.getContext('2d');ctx.fillStyle=color;ctx.font='italic 900 98px DM, sans-serif'
    ctx.textAlign='center';ctx.fillText(str,256,101,500)
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
    return part(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}),x,y,z)
  }
  // A flared bow and a stepped chine, lofted between cross-sections.
  const shape=(t,w,y)=>v(w*(1-.08*t*t-.915*Math.pow(t,5)),y+Math.pow(t,3)*.52,3.18-7.55*t)
  function strip(w1,y1,w2,y2,mat){
    const verts=[],indices=[]
    for(let j=0;j<=32;j++){
      const t=j/32
      verts.push(...shape(t,w1,y1).toArray(),...shape(t,w2,y2).toArray())
      const a=2*j
      if(j)indices.push(a-2,a-1,a,a,a-1,a+1)
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(indices);g.computeVertexNormals();part(g,mat)
  }
  for(const s of [-1,1]){
    const rim=[[0,-.77],[1.22,-.21],[1.282,.07],[1.31,.13],[1.33,.165],[1.42,.72],[1.44,.78],[1.45,.87],[1.45,.92],[1.41,.968],[1.21,.968],[1.197,.84],[1.12,.36],[0,.36]]
    const mats=[ivory,ivory,dark,ivory,blue,ivory,ivory,dark,chrome,ivory,ivory,ivory,ivory]
    for(let k=1;k<rim.length;k++){
      const [w1,y1]=rim[k-1],[w2,y2]=rim[k]
      strip(w1*s,y1,w2*s,y2,mats[k-1])
    }
    for(const h of [.09,.235]){
      rail(chrome,Array.from({length:14},(_,i)=>shape(.31+i*.052,1.36*s,.968+h)),.018)
    }
    for(const t of [.31,.51,.7,.84,.985])bar(chrome,shape(t,1.36*s,.96),shape(t,1.36*s,1.22),.018)
    for(const z of [1.84,2.77]){
      bar(chrome,v(s*1.32,.954,z),v(s*1.32,1.03,z),.035)
      bar(chrome,v(s*1.32,1.03,z-.104),v(s*1.32,1.03,z+.104),.022)
    }
    box(ivory,s*1.08,.34,3.405,.6,.19,.66)
    box(teak,s*1.08,.45,3.405,.54,.035,.58)
    for(let j=0;j<5;j++)box(rubber,s*1.08,.47,3.19+j*.108,.52,.008,.01)
    box(chrome,s*1.34,.6,3.19,.09,.09,.065)
    box(ice,s*1.12,.74,3.216,.125,.035,.012)
    // Twin steerable outboard housings
    const x=s*.449
    box(rubber,x,.274,3.45,.45,.38,.52)
    bar(engine,v(x,-.91,3.845),v(x,.69,3.845),.128,.353)
    ball(engine,x,.728,3.87,.391,.593,.497)
    for(const [h,r1,r2,mat] of [[.5,.34,.37,engine],[.65,.37,.375,chrome],[.67,.377,.38,red],[.7,.382,.39,engine],[1.03,.39,.36,engine]]){
      const height=h===.5?.15:h===.65?.02:h===.67?.03:h===.7?.33:.13
      const cover=part(new T.CylinderGeometry(r2,r1,height,32),mat,x,h+height*.5,3.87)
      cover.scale.z=1.29
    }
    box(rubber,x,1.15,4.236,.32,.068,.112)
    label('250',null,x,.87,4.379,.62,.18)
    for(let j=0;j<4;j++)box(rubber,x,.54+.027*j,4.337,.258,.013,.05)
  }
  box(blue,0,.343,3.106,2.51,1.043,.205)
  box(ivory,0,.843,3.04,2.72,.228,.321)
  box(dark,0,.86,3.205,2.75,.052,.02)
  // Teak cockpit and stern bench
  for(let j=-8;j<=8;j++)box(teak,j*.131,.378,1.27,.122,.032,3.09)
  box(ivory,0,.603,2.635,2.24,.44,.63)
  box(leather,0,.837,2.612,2.2,.116,.61)
  box(leather,0,1.0,2.91,2.182,.307,.122,.11)
  for(let i=-3;i<=3;i++)box(ivory,i*.296,1.05,2.984,.011,.21,.012,.11)
  box(ivory,0,.937,2.992,2.19,.07,.045)
  box(ivory,0,.796,-.83,1.52,.91,1.06)
  box(dark,0,1.415,-.868,1.46,.42,.782,.21)
  box(ivory,0,1.663,-.94,1.59,.105,.84)
  for(const s of [-1,1]){
    box(rubber,s*.352,1.466,-.383,.55,.312,.046,.21)
    const screen=document.createElement('canvas');screen.width=384;screen.height=216
    const texture=new T.CanvasTexture(screen);texture.colorSpace=T.SRGBColorSpace
    const monitor=part(new T.PlaneGeometry(.489,.276),new T.MeshBasicMaterial({map:texture}),s*.352,1.466,-.351)
    monitor.rotation.x=.21
    displays.push({ctx:screen.getContext('2d'),texture})
    for(let i=-2;i<=2;i++)box(ice,s*.352+i*.074,1.38,-.353,.031,.012,.013)
    box(ivory,s*.4,.665,.813,.65,.56,.654)
    box(leather,s*.4,.984,.813,.689,.175,.754)
    box(ivory,s*.4,1.225,1.121,.74,.653,.16,.13)
    box(leather,s*.4,1.277,1.055,.705,.646,.176,.13)
    box(dark,s*.4,1.32,1.232,.514,.059,.022)
    const p=s*.824
    rail(chrome,[v(p,.39,-1.32),v(p,1.88,-1.33),v(p,2.74,-1.09),v(p,2.94,-.84)],.043)
    bar(chrome,v(p,.39,.223),v(p,2.94,.59),.043)
    bar(chrome,v(p,1.76,.38),v(p,2.929,-.32),.028)
    bar(chrome,v(p,1.3,-1.33),v(p,1.3,.36),.029)
    bar(chrome,v(p,2.88,-1.33),v(p,2.88,.98),.04)
    box(s===-1?port:starboard,s*1.018,3.016,.552,.036,.067,.189)
  }
  const glass=paint(0x6aafba,.4,.16);glass.transparent=true;glass.opacity=.23;glass.depthWrite=false
  box(glass,0,2.06,-1.27,1.57,.91,.034,.19)
  const wheel=part(new T.TorusGeometry(.204,.023,9,32),rubber,-.35,1.276,-.079);wheel.rotation.x=-.343
  bar(chrome,v(-.35,1.23,-.34),v(-.35,1.276,-.079),.046)
  for(let i=0;i<3;i++)bar(chrome,v(-.35,1.276,-.079),v(-.35+.2*Math.sin(i*2.094),1.276-.19*Math.cos(i*2.094),-.079+.066*Math.cos(i*2.094)),.016)
  // Hardtop with rod holders, mast, aerial and running lights
  box(ivory,0,2.95,-.184,2.04,.108,2.63)
  box(dark,0,3.024,-.184,2.058,.072,2.656)
  box(blue,0,3.073,-.18,2.021,.045,2.615)
  for(const x of [-.83,-.54,.54,.83]){
    bar(chrome,v(x,2.825,1.041),v(x,3.173,1.243),.049)
    bar(rubber,v(x,3.15,1.234),v(x,3.184,1.249),.056)
  }
  bar(chrome,v(0,3.085,.622),v(0,3.542,.622),.029)
  bar(ice,v(0,3.531,.622),v(0,3.638,.622),.053)
  bar(dark,v(-.888,3.076,.77),v(-.888,4.834,1.49),.018,.006)
  bar(ivory,v(.12,3.08,-.464),v(.12,3.28,-.464),.263,.26)
  bar(dark,v(.12,3.16,-.464),v(.12,3.182,-.464),.265)
  // Bow storage lid and stitched cushions
  box(ivory,0,.68,-2.55,1.3,.23,1.52,.086)
  box(leather,0,.829,-2.56,1.23,.094,1.45,.086)
  for(const side of [-1,1]){
    const x=side*.41
    bar(chrome,v(x-.29,1.58,1.2),v(x+.29,1.58,1.2),.028)
    for(const dx of [-.27,.27])bar(chrome,v(x+dx,1.43,1.18),v(x+dx,1.58,1.2),.018)
  }
  const ring=part(new T.TorusGeometry(.248,.065,10,40),red,.6,.58,2.289)
  for(let j=0;j<4;j++){
    const band=part(new T.TorusGeometry(.248,.068,10,7,.31),ivory,...ring.position.toArray())
    band.rotation.z=j*Math.PI/2+.46
  }
  // Seated pilot
  parent=driver
  const skin=paint(0xa86848),shirt=paint(0x234a52),hat=paint(0xea7834)
  ball(shirt,-.35,1.474,.657,.281,.474,.209)
  bar(skin,v(-.35,1.818,.585),v(-.35,1.962,.533),.085)
  ball(skin,-.35,2.033,.518,.132,.179,.152)
  ball(dark,-.35,2.081,.556,.142,.152,.138)
  ball(hat,-.35,2.147,.51,.15,.112,.167)
  ball(hat,-.35,2.127,.377,.139,.019,.137)
  for(let s of [-1,1]){
    const shoulder=v(-.35+s*.219,1.692,.58),elbow=v(-.35+s*.303,1.322,.323),wrist=v(-.35+s*.19,1.354,-.092)
    ball(shirt,...shoulder.toArray(),.123)
    bar(shirt,shoulder,elbow,.124,.083);bar(skin,elbow,wrist,.079,.054)
    ball(skin,...wrist.toArray(),.065)
    bar(dark,v(-.35+s*.132,1.086,.65),v(-.35+s*.154,1.02,.087),.143)
  }
  let last=-1
  function instruments(t,speed,heading,chart){
    if(t-last<.13)return
    last=t
    const knots=Math.abs(speed)*1.94384
    for(const [i,{ctx:g,texture}] of displays.entries()){
      g.fillStyle='#0b2731';g.fillRect(0,0,384,216)
      if(i===0){
        g.strokeStyle='#30515d';g.lineWidth=12
        g.beginPath();g.arc(137,159,105,-Math.PI,0);g.stroke()
        g.strokeStyle='#ff9f57';g.beginPath();g.arc(137,159,105,-Math.PI,-Math.PI+Math.PI*knots/50);g.stroke()
        g.fillStyle='white';g.textAlign='center';g.font='italic 900 72px DM';g.fillText(knots.toFixed(1),137,135)
        g.font='18px DM';g.fillText('KNOTS',137,164)
        g.fillStyle='#98d4d9';g.fillText('RPM',314,83)
        g.font='31px DM';g.fillText(Math.round(720+knots*105),314,123)
      }else{
        g.drawImage(chart,12,3,174,174)
        g.fillStyle='#8cc1bf';g.font='18px DM';g.fillText('HEADING',237,77)
        g.font='41px DM';g.fillStyle='white'
        g.fillText(Math.round(((-heading*180/Math.PI)%360+360)%360)+'°',237,128)
      }
      texture.needsUpdate=true
    }
  }
  return {boat,driver,instruments}
}

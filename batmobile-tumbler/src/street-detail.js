import * as T from 'three'

export function detailStreets({box, texture, random, matte, iron, road, lamps, frontages}){
  const stone = masonry('#3c4744', false)
  const brick = masonry('#473733', true)
  const rust = matte(0x633c30), dark = matte(0x182527), copper = matte(0x52615a)
  const amber = emissive(0xffae57, 3), jade = emissive(0x71f7c7, 2.8)
  const red = emissive(0xff5f33, 2.3), violet = emissive(0xc498ff, 3)
  const warm = emissive(0xffdc9b, 1.7)
  function emissive(color, intensity){
    return new T.MeshBasicMaterial({color: new T.Color(color).multiplyScalar(intensity)})
  }
  function masonry(base, stagger){
    const map = texture(512, 512, (ctx,w,h)=>{
      ctx.fillStyle='#222b29';ctx.fillRect(0,0,w,h)
      for(let j=0;j<16;j++)for(let i=-1;i<8;i++){
        const x=i*64+(stagger&&j%2?32:0),y=j*32
        ctx.fillStyle=base;ctx.fillRect(x+1,y+1,62,30)
        ctx.fillStyle=random()>.55?'#a3a39122':'#07171544';ctx.fillRect(x+1,y+1,62,30)
        ctx.fillStyle='#b3ab8e22';ctx.fillRect(x+2,y+2,60,2)
      }
      for(let i=0;i<3800;i++){
        ctx.fillStyle=random()<.5?'#9a9a822d':'#09151336'
        ctx.fillRect(random()*w,random()*h,1+random()*3,2+random()*7)
      }
      for(let i=0;i<42;i++){ctx.fillStyle='#10191426';ctx.fillRect(random()*w,0,1+random()*5,random()*h)}
    })
    return new T.MeshStandardMaterial({map,roughness:.82})
  }
  function lamp(d,x,y,color){
    const [cx,cz,a]=road(d)
    lamps.push({p:new T.Vector3(cx+Math.cos(a)*x,y,cz-Math.sin(a)*x),color})
  }
  const bladeSigns = [
    ['LANTERN','NOODLES','#ff885e'], ['ORCHID','LOUNGE','#c69cff'],
    ['NIGHT','MARKET','#7affe1'], ['MERIDIAN','HOTEL','#ffbf65']
  ].map(([name,subtitle,color])=>{
    const map=texture(128,384,(ctx,w,h)=>{
      ctx.fillStyle='#181d26';ctx.fillRect(0,0,w,h)
      ctx.strokeStyle=color;ctx.shadowColor=color;ctx.shadowBlur=12;ctx.lineWidth=3
      ctx.beginPath();ctx.roundRect(9,8,110,366,23);ctx.stroke()
      ctx.textAlign='center';ctx.fillStyle=color;ctx.font='bold 40px Georgia'
      for(let i=0;i<name.length;i++)ctx.fillText(name[i],64,50+i*39)
      ctx.font='17px monospace';ctx.fillText(subtitle,64,357,101)
    })
    return new T.MeshBasicMaterial({map,color:new T.Color(2.7,2.7,2.7)})
  })
  // Masonry piers, stepped cornices and shop thresholds give the façades depth.
  for(const {i,d,side,front,span} of frontages){
    const market=d<105||d>425
    const façade=market&&i%3!==0?brick:stone
    const at=(mat,x,y,w,h,l,dz=0,rx=0)=>box(mat,d+dz,side*x,y,w,h,l,rx)
    for(const dz of [-.44,.44]){
      at(façade,front,3.7,1.4,7.1,.68,dz*span)
      for(const y of [.4,3.6,6.9])at(copper,front-.12,y,1.5,.22,.9,dz*span)
    }
    for(const [y,w,h] of [[.29,1.9,.16],[3.66,1.55,.29],[6.92,1.32,.33],[7.26,1.65,.13]]){
      at(façade,front,y,w,h,span)
    }
    for(let j=0;j<8;j++)at(façade,front-.58,6.73,.48,.28,.28,(j-3.5)*span/8)
    const windowGap=span*.235
    for(let j=-1;j<=1;j++){
      const dz=j*windowGap
      at(dark,front-.36,5.99,.30,1.60,windowGap*.70,dz)
      at(j===0&&i%3===1?warm:copper,front-.53,6.03,.04,1.30,windowGap*.59,dz)
      at(façade,front-.65,5.09,.76,.15,windowGap*.84,dz)
      at(dark,front-.59,6.04,.10,1.33,.09,dz)
    }
    if(market){
      const index=(i+(side<0?2:0))%bladeSigns.length
      at(bladeSigns[index],front-2.05,6.03,.93,4.3,.20,2.8)
      at(iron,front-1.0,8.18,2.26,.10,.13,2.8)
      at(iron,front-1.0,3.86,2.26,.10,.13,2.8)
      lamp(d+3,side*10.1,5.5,[0xff7846,0xad81ed,0x76ffe1,0xffaf54][index])
      for(let j=-3;j<=3;j++){
        at(i%2===0?rust:copper,front-1.11,3.25,2.3,.11,span/8,j*span/8)
        at(j%2===0?amber:red,front-2.04,3.1,.19,.14,.23,j*span/8)
      }
      for(const dz of [-4.5,4.5]){
        at(dark,11.5,.51,.75,.62,.69,dz)
        at(copper,11.5,.86,.86,.12,.77,dz)
      }
    }else{
      at(rust,11.81,2.35,.14,4.3,.16,3.3)
      at(copper,11.8,4.41,.20,.23,4.3,1.2)
      for(let j=0;j<4;j++){
        at(iron,10.7,.37+j*.22,1.27,.21,.68,j*.30)
      }
    }
  }

  // Cross-street cables and strings of lanterns span the market.
  for(const d of [20,47,76]){
    for(let i=0;i<22;i++){
      const x=(i-10.5)*1.05,y=6.35+x*x*.016
      box(dark,d,x,y,1.12,.044,.044,0,Math.atan(x*.032))
      if(i%2===0){
        box(rust,d,x,y-.29,.045,.57,.045)
        box(i%4===0?amber:red,d,x,y-.65,.36,.34,.34)
        box(rust,d,x,y-.83,.23,.04,.23)
      }
    }
  }

  // Portal ribs and a continuous roof turn the railway into a proper underpass.
  const first=257, bays=11
  for(let i=0;i<bays;i++){
    const d=first+i*6.5
    box(dark,d,0,6.95,22,.36,6.57)
    box(iron,d,0,6.63,22,.34,.35)
    for(const x of [-6.9,-2.3,2.3,6.9])box(iron,d,x,6.59,.30,.36,6.56)
    for(const s of [-1,1]){
      box(iron,d-1.65,s*4.60,6.73,4.61,.14,.14)
      box(iron,d+1.65,s*4.60,6.73,4.61,.14,.14)
      for(const x of [2.3,6.9]){
        box(rust,d,s*x,6.40,.52,.09,.42)
        box(copper,d,s*(x+.16),6.33,.06,.12,.06)
        box(copper,d,s*(x-.16),6.33,.06,.12,.06)
      }
    }
    for(const s of [-1,1]){
      box(stone,d,s*10.65,2.96,1.3,5.9,6.54)
      box(stone,d,s*9.85,2.47,1.40,4.93,.78)
      box(copper,d,s*9.75,.48,1.51,.88,.94)
      box(rust,d,s*9.82,4.15,.28,.30,6.55)
      box(iron,d,s*8.92,.68,.13,.13,6.59)
      box(iron,d,s*8.92,1.06,.13,.13,6.59)
      box(rust,d,s*8.92,.58,.14,1.15,.15)
      for(let j=0;j<9;j++){
        const angle=j*Math.PI/18, next=(j+1)*Math.PI/18
        const x=6.8+3.1*(Math.cos(angle)+Math.cos(next))/2
        const y=3.57+3.1*(Math.sin(angle)+Math.sin(next))/2
        box(stone,d,s*x,y,.54,.66,.80,0,0,s*(angle+next)/2)
      }
      if(i%2===0){
        box(iron,d,s*8.9,5.56,.24,.23,1.9)
        box(i%4===0?jade:amber,d,s*8.85,5.43,.20,.09,1.65)
        lamp(d,s*8.1,5.28,i%4===0?0x83ffe5:0xffc486)
      }
    }
  }
  for(const d of [first-5, first+(bays-1)*6.5+5, 81]){
    for(let j=-8;j<=8;j++)box(mattePaint,d,j*.92,.021,.51,.013,2.7)
  }
}
const mattePaint = new T.MeshStandardMaterial({color:0x777d76,roughness:.58})

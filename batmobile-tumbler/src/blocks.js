import * as T from 'three'

export function cityBlocks({box,texture,random,matte,iron,scene,road}){
 const limestone=matte(0x737372),brick=matte(0x543832),bronze=matte(0x655749),tar=matte(0x212830),paint=matte(0x4b252a)
 const glow=c=>new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(2.9)})
 const amber=glow('#ffc175'),ice=glow('#86d9de'),ruby=glow('#f74645'),materials=[limestone,brick,iron,bronze]
 const mats=Array.from({length:8},(_,k)=>{
 const map=texture(256,512,(c,w,h)=>{
 const type=k%4;c.fillStyle=['#575451','#513731','#223b48','#373c40'][type];c.fillRect(0,0,w,h)
 const cols=[6,5,12,4][type],rows=[12,7,20,8][type],dx=w/cols,dy=h/rows
 for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
 const l=x*dx+dx*.17,top=y*dy+dy*.16,ww=dx*.66,hh=dy*.64
 c.fillStyle=random()<.21?['#94785b','#b6aa88','#74949e'][Math.floor(random()*3)]:'#15202a'
 c.beginPath();c.roundRect(l,top,ww,hh,type===0?[ww*.42,ww*.42,0,0]:0);c.fill()
 c.fillStyle='#292e32';c.fillRect(l+ww*.48,top,2,hh);c.fillRect(l,top+hh*.41,ww,2)
 c.fillStyle=type===0?'#77716a':'#44464a';c.fillRect(x*dx,y*dy+dy-3,dx,3)
 }})
 return new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.30,roughness:.67})
 })
 const shops=Array.from({length:6},(_,k)=>{
 const map=texture(256,192,(c,w,h)=>{
 c.fillStyle=['#695748','#414b4f','#495a5d','#4c4c48','#615149','#455257'][k];c.fillRect(0,0,w,h)
 if(k===3){for(let y=9;y<178;y+=7){c.fillStyle='#24282c';c.fillRect(7,y,242,2);c.fillStyle='#73777a';c.fillRect(7,y+2,242,1)}return}
 const warm=k%2===0
 const light=c.createLinearGradient(0,12,0,161);light.addColorStop(0,warm?'#cc9b65':'#8ba7aa');light.addColorStop(.22,warm?'#725844':'#465a60');light.addColorStop(1,'#202c32')
 c.fillStyle=light;c.fillRect(6,12,174,144);c.fillRect(192,16,54,155)
 for(let shelf=0;shelf<3;shelf++){const y=74+shelf*33
 c.fillStyle='#2c2c2d';c.fillRect(10,y,165,3)
 for(let j=0;j<10;j++){const bh=6+random()*15;c.fillStyle=['#776859','#4e5a56','#8a7765','#313a41'][Math.floor(random()*4)];c.fillRect(12+j*16,y-bh,7+random()*6,bh)}}
 c.fillStyle='#24282b';c.fillRect(86,10,5,148);c.fillRect(5,39,175,4);c.fillRect(187,9,5,174);c.fillRect(192,125,53,5)
 c.fillStyle='#bab1a0';c.fillRect(234,91,3,20);c.fillStyle='#252829';c.fillRect(0,171,w,21)
 })
 return new T.MeshStandardMaterial({map,emissive:0xffffff,emissiveMap:map,emissiveIntensity:.56,roughness:.42})
 })
 const signs=[['MONARCH','THEATRE'],['GOTHAM','TRANSIT'],['ACE','CHEMICAL'],['OTISBURG','FREIGHT'],['HOTEL','REGENT'],['DINER','OPEN LATE'],['EAST END','MARKET'],['PARK','24 HOURS']].map(([name,sub],i)=>{
 const t=texture(512,144,(c,w,h)=>{c.fillStyle='#111a22';c.fillRect(0,0,w,h);c.strokeStyle=['#fec58b','#83e8e5','#ff746f'][i%3];c.strokeRect(5,6,w-10,h-12);c.textAlign='center';c.fillStyle=c.strokeStyle;c.font='bold 62px Georgia';c.fillText(name,w/2,76,w-26);c.font='24px monospace';c.fillText(sub,w/2,117)})
 return new T.MeshBasicMaterial({map:t,color:new T.Color(1.8,1.8,1.8)})
 })
 const glowMap=texture(64,64,c=>{const g=c.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'#ffffffe6');g.addColorStop(.12,'#ffffff65');g.addColorStop(1,'#ffffff00');c.fillStyle=g;c.fillRect(0,0,64,64)})
 const haloMats=new Map()
 function halo(d,o,y,color,size){if(!haloMats.has(color))haloMats.set(color,new T.SpriteMaterial({map:glowMap,color,transparent:true,blending:T.AdditiveBlending,depthWrite:false}))
 const h=new T.Sprite(haloMats.get(color)),[x,z,a]=road(d);h.position.set(x+o*Math.cos(a),y,z-o*Math.sin(a));h.scale.setScalar(size);scene.add(h)}
 function block(i,d,s){
 const k=i/4,zone=(Math.floor(i/30)+(s<0?1:0))%4,style=(k%3===0?(zone+1)%4:zone)
 const height=[21,12,36,11][style]+random()*[11,9,23,9][style],front=13.0+random()*1.7,w=7+random()*3
 const span=(d>108&&d<243||d>351)?(s<0?9.8:17.8):14
 const at=(mat,o,y,width,h,l,delta=0)=>box(mat,d+delta,s*o,y,width,h,l)
 const mat=mats[style+(k%2)*4],trim=materials[style]
 at(tar,front+w/2,1.8,w,3.6,span);at(mat,front+w/2,height/2+3.6,w,height,span)
 at(trim,front+w/2,height+3.8,w+.45,.45,span+.5)
 if(style===0){ // stone piers, terraced crown, narrow gothic pinnacles
 for(const off of [-.40,0,.40]){at(limestone,front-.16,height*.5+3.8,.44,height+.6,.55,off*span)
 at(bronze,front-.16,height+5,.35,3,.36,off*span)}
 at(mat,front+w/2,height+5.6,w*.76,4,span*.74);at(tar,front+w/2,height+8,w*.58,1.1,span*.61)
 }else if(style===1){ // tenement fire escapes and rooftop tank
 for(let y=6;y<height+2;y+=3.3){at(iron,front-.65,y,1.3,.13,3.8);at(iron,front-1.22,y+.76,.08,.09,3.8)
 for(const dz of [-1.7,0,1.7])at(iron,front-1.22,y+.4,.06,.8,.06,dz)
 for(const dz of [-1,-.55])at(iron,front-.8,y+1.7,.06,3.3,.06,dz)}
 at(brick,front+w*.65,height+5.8,2.5,4.0,2.4)
 }else if(style===2){at(mat,front+w*.58,height+7,w*.78,7,span*.73);at(ice,front,height+3.9,.12,.09,span);at(iron,front+w/2,height+13,.12,7,.12)
 }else{for(let y=5;y<height;y+=3.5)at(iron,front-.15,y,.5,.42,span)
 at(brick,front+w*.67,height+6,1.8,8,1.8);at(tar,front+w*.67,height+9.7,2,.5,2)}
 // Shop arcade or shuttered loading bays, display glazing, lamps and bollards.
 for(const off of [-.31,0,.31]){
 at(shops[style===3?3:(k+Math.round(off*3)+6)%6],front-.07,1.68,.13,2.8,span*.265,span*off)
 at(iron,front-.18,.32,.22,.15,span*.27,span*off)
 at(trim,front-.18,1.8,.33,3.5,.28,span*(off-.146))
 }
 at(style===1?paint:iron,front-.65,3.44,1.65,.23,span*.90)
 at(style===2?ice:amber,front-1.38,3.28,.06,.055,span*.78)
 if(k%2===0||style===1)at(signs[(k+(s<0?3:0))%8],front-.29,4.35,.32,1.35,span*.7)
 if(k%5===0){at(ruby,front-1.32,6.1,.20,4.8,.35);halo(d,s*(front-1.32),6.1,0xff4a40,4)}
 for(const delta of [-3.1,3.1]){at(iron,10.15,.62,.15,1.1,.15,delta);at(bronze,10.15,1.12,.17,.10,.17,delta)}
 if(k%3===0){at(iron,11.3,1.42,1.4,2.4,.19);at(iron,11.25,2.79,1.8,.18,3.6);at(bronze,11.25,.61,.65,.15,2.7)}
 if(k%3===1){at(paint,10.5,.47,.33,.75,.32);at(paint,10.5,.62,.56,.19,.23)}
 if(s>0){const tall=42+random()*57;at(mats[(k+2)%8],35+random()*8,tall/2,11,tall,15);if(k%4===0)at(bronze,37,tall+3,4,8,4)}
 return {front,span}
 }
 return {block,halo,amber,ice}
}

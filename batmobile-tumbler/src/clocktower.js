import * as T from 'three'

// A copper-crowned municipal clock tower anchors the turn at the end of the avenue.
export function clocktower(scene,texture){
 const group=new T.Group();group.position.set(42,0,102);scene.add(group)
 const stone=new T.MeshStandardMaterial({color:0x555c60,roughness:.78})
 const copper=new T.MeshStandardMaterial({color:0x355650,roughness:.58,metalness:.34})
 const brass=new T.MeshStandardMaterial({color:0x9c8061,roughness:.58})
 function part(g,m,x,y,z){const mesh=new T.Mesh(g,m);mesh.position.set(x,y,z);group.add(mesh);return mesh}
 function box(x,y,z,w,h,l,m=stone){return part(new T.BoxGeometry(w,h,l),m,x,y,z)}
 function spire(x,y,z,r,h){const mesh=part(new T.ConeGeometry(r,h,4),copper,x,y,z);mesh.rotation.y=Math.PI/4}
 box(0,16,0,8,32,8);box(0,32,0,9,.8,9)
 const dial=texture(256,256,(c,w,h)=>{c.fillStyle='#303b3a';c.fillRect(0,0,w,h);c.translate(128,128)
 c.fillStyle='#f4c687';c.beginPath();c.arc(0,0,105,0,7);c.fill()
 c.strokeStyle='#353631';c.lineWidth=5
 for(let i=0;i<12;i++){c.rotate(Math.PI/6);c.beginPath();c.moveTo(0,-92);c.lineTo(0,-77);c.stroke()}
 c.lineWidth=7;c.beginPath();c.moveTo(-37,-30);c.lineTo(0,0);c.lineTo(54,-38);c.stroke()})
 const face=new T.MeshBasicMaterial({map:dial});part(new T.BoxGeometry(7.6,7.6,7.6),face,0,36,0)
 for(const x of [-4,4])for(const z of [-4,4]){box(x,22,z,.72,37,.72);spire(x,42,z,.72,4)}
 box(0,40,0,9,.65,9,brass);spire(0,46,0,6,12);spire(0,55,0,.38,7)
}

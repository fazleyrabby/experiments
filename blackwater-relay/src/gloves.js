// View-model glove sculpts. Pose landmarks and radii are expressed in millimetres.
import * as T from 'three';
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js';

function sculpt(wrist, material, side, draw) {
  const resolution = 68, span = 198, step = span / resolution;
  const form = new MarchingCubes(resolution, material, false, false, 24000);
  const bounds = new T.Box3();
  const strokes = [];
  function stroke(nodes, crossSection = [1, 1, 1]) {
    // A short overlap at each joint connects neighbouring phalanges and the finger web.
    strokes.push({nodes, crossSection});
    for (const [x,y,z,r] of nodes) {
      const pad = r * Math.max(...crossSection) + 5;
      bounds.expandByPoint(new T.Vector3(x-pad,y-pad,z-pad));
      bounds.expandByPoint(new T.Vector3(x+pad,y+pad,z+pad));
    }
  }
  draw(stroke);
  const center = bounds.getCenter(new T.Vector3());
  const origin = [center.x-span/2, center.y-span/2, center.z-span/2];
  form.isolation = 0;
  form.field.fill(-20);
  for (const {nodes, crossSection} of strokes) {
    const [sx,sy,sz] = crossSection;
    for (let j=1;j<nodes.length;j++) {
      const [ax,ay,az,ar] = nodes[j-1], [bx,by,bz,br] = nodes[j];
      const dx=(bx-ax)/sx, dy=(by-ay)/sy, dz=(bz-az)/sz;
      const lengthSq=dx*dx+dy*dy+dz*dz || 1;
      const low=[], high=[];
      for(let k=0;k<3;k++){
        const pad=(Math.max(ar,br)+5)*crossSection[k];
        low[k]=Math.max(1,Math.floor((Math.min(nodes[j-1][k],nodes[j][k])-pad-origin[k])/step));
        high[k]=Math.min(resolution-2,Math.ceil((Math.max(nodes[j-1][k],nodes[j][k])+pad-origin[k])/step));
      }
      for(let z=low[2];z<=high[2];z++) for(let y=low[1];y<=high[1];y++) for(let x=low[0];x<=high[0];x++){
        const px=(origin[0]+x*step-ax)/sx, py=(origin[1]+y*step-ay)/sy, pz=(origin[2]+z*step-az)/sz;
        const t=T.MathUtils.clamp((px*dx+py*dy+pz*dz)/lengthSq,0,1);
        const distance=ar+t*(br-ar)-Math.hypot(px-dx*t,py-dy*t,pz-dz*t);
        const index=x+resolution*(y+resolution*z), previous=form.field[index];
        const blend=Math.max(0,1-Math.abs(previous-distance)/3);
        form.field[index]=Math.max(previous,distance)+.75*blend*blend;
      }
    }
  }
  form.update();
  const geo = new T.BufferGeometry();
  for(const name of ['position','normal']){
    const data=form.geometry.getAttribute(name).array.slice(0,form.count*3);
    geo.setAttribute(name,new T.BufferAttribute(data,3));
  }
  form.geometry.dispose();
  geo.scale(span/2000,span/2000,span/2000);
  geo.translate((center.x-wrist[0])/1000,(center.y-wrist[1])/1000,(center.z-wrist[2])/1000);
  const pos=geo.attributes.position, uv=new Float32Array(pos.count*2);
  // Project each triangle on its dominant plane so the cloth weave keeps its scale on curled fingers.
  const normal=new T.Vector3();
  for(let j=0;j<pos.count;j+=3){
    normal.fromBufferAttribute(geo.attributes.normal,j);
    const side=Math.abs(normal.x)>Math.abs(normal.y) && Math.abs(normal.x)>Math.abs(normal.z);
    const top=!side && Math.abs(normal.y)>Math.abs(normal.z);
    for(let k=j;k<j+3;k++){
      uv[k*2]=(side?pos.getZ(k):pos.getX(k))*21;
      uv[k*2+1]=(top?pos.getZ(k):pos.getY(k))*21;
    }
  }
  // Sewn leather panels follow the dorsal surface, including around the heel of the glove.
  // Store the tailoring coordinates on the same surface as the fingers and wrist.
  const tailoring=new Float32Array(pos.count*3), normals=geo.attributes.normal;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i)*1000+wrist[0],y=pos.getY(i)*1000+wrist[1],z=pos.getZ(i)*1000+wrist[2];
    normal.fromBufferAttribute(normals,i).normalize();
    tailoring[3*i]=side===0?x-10+(z+45)*.16:y+(side===1?104:116);
    tailoring[3*i+1]=side===0?-z-44:103-z;
    tailoring[3*i+2]=side===0?normal.y:normal.x*side*.76+normal.z*.65;
  }
  geo.setAttribute('tailoring',new T.BufferAttribute(tailoring,3));
  geo.setAttribute('uv',new T.BufferAttribute(uv,2));
  const mesh=new T.Mesh(geo,material);
  mesh.castShadow=mesh.receiveShadow=true;
  const group=new T.Group();
  group.position.fromArray(wrist).multiplyScalar(.001);
  group.add(mesh);
  return group;
}

function grippingHand(stroke, knife) {
  // The heel, thumb mound and four knuckle roots form one continuous palm.
  stroke([[48,-114,151,23],[36,-105,120,28],[32,-99,89,30],[30,-100,64,24]],[.57,1.16,1]);
  stroke([[43,-113,147,22],[33,-100,119,27],[22,-85,106,19],[9,-76,97,13]],[.83,.77,1]);
  const rear=knife?77:94;
  // The padded heel rolls around the rear of the handle underneath the thumb.
  stroke([[41,-118,143,22],[27,-116,124,23],[12,-108,rear+15,23],[3,-96,rear+9,17]],[.94,1.16,.67]);
  stroke([[21,-90,rear+13,16],[14,-77,rear+11,15],[7,-68,rear+8,12]]);

  stroke([[27,-88,112,17],[19,-73,rear+14,14],[7,-62,rear+12,12],[-7,-58,rear+7,10.5],[-17,-60,rear-4,9],[-21,-66,rear-19,7.5]]);
  const heights=[-69,-89,-109,-128];
  for(let i=0;i<4;i++){
    const y=heights[i], r=[9.3,10,9.2,8][i], front=(knife?36:30)+i*4.8;
    if(i===0 && !knife){
      stroke([[30,y-7,80,12],[32,y,55,r],[29,-64,33,8.3],[24,-63,14,7.3],[17,-65,5,6.7]]);
    }else{
      stroke([[32,y,91-i*2,12-i*.8],[31,y,65+i*2,r+1],[23,y+1,front+7,r],
        [12,y+1,front-1,r*.91],[-4,y,front-2,r*.86],[-15,y-2,front+4,r*.8],
        [-20,y-3,front+15,r*.8],[-19,y-4,front+27-i*2,r*.69]]);
    }
  }
}

function supportingHand(stroke){
  stroke([[-27,-143,155,23],[-31,-126,131,27],[-38,-113,103,29],[-37,-116,70,23]],[.62,1.18,1]);
  stroke([[-33,-116,131,18],[-40,-101,109,18],[-35,-84,91,14],[-29,-74,67,10],[-25,-71,45,8.4],[-24,-73,34,7]]);
  for(let i=0;i<4;i++){
    const y=-94-i*16,r=9.2-i*.55,z=31+i*5;
    stroke([[-40,y,93,11],[-39,y-1,67,r+1],[-32,y-2,z+6,r],[-21,y-2,z-3,r],
      [-4,y-3,z-8,r*.90],[10-i*2,y-3,z-6,r*.76],[18-i*3,y-4,z,r*.68]]);
  }
}

function freeHand(stroke){
  stroke([[0,0,3,22],[4,3,-21,25],[9,7,-43,25],[13,9,-65,22]],[1.38,.57,1]);
  stroke([[20,0,-23,15],[32,-2,-36,13],[43,-8,-48,10],[51,-12,-62,8.6],[54,-16,-73,7]]);
  for(let i=0;i<4;i++){
    const x=36-i*18, z=-71+[1,-4,0,11][i], r=[8.7,9.3,8.6,7.4][i];
    const reach=[43,36,28,19][i], curl=[16,24,29,28][i], spread=(1.5-i)*2.6;
    stroke([[x,6,z+15,r+3],[x,9,z,r+1],[x+spread*.4,5,z-reach*.47,r],
      [x+spread,-3-i*1.6,z-reach*.81,r*.87],[x+spread,-curl*.76,z-reach,r*.78],
      [x+spread,-curl,z-reach+2+i*1.8,r*.65]]);
  }
}

// Evaluate stitches per pixel so the thread stays continuous in first-person close-ups.
function glovePanels(shader){
  shader.vertexShader=shader.vertexShader.replace('#include <common>',
    '#include <common>\nattribute vec3 tailoring; varying vec3 vTailoring;')
    .replace('#include <begin_vertex>','#include <begin_vertex>\nvTailoring=tailoring;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
    varying vec3 vTailoring;
    float glovePanel(vec2 p,vec2 halfSize,float r){
      vec2 d=abs(p)-halfSize+r;
      return length(max(d,0.))+min(max(d.x,d.y),0.)-r;
    }`).replace('#include <color_fragment>',`#include <color_fragment>
    vec2 p=vTailoring.xy;
    float face=smoothstep(.08,.48,vTailoring.z);
    float edge=glovePanel(p,vec2(22.,34.),8.);
    vec3 suede=vec3(.20,.156,.113);
    vec3 leather=vec3(.098,.083,.061);
    vec3 tint=mix(suede,leather,(1.-smoothstep(-.6,.7,edge))*face);
    float seam=1.-smoothstep(.25,.85,abs(edge+2.5));
    float along=abs(p.x)/22.>abs(p.y)/34.?p.y:p.x;
    float stitch=seam*smoothstep(-.27,.18,cos(along*1.6))*face;
    tint=mix(tint,vec3(.42,.345,.236),stitch*.78);
    for(int j=0;j<4;j++){
      float u=float(j)*15.-22.;
      vec2 joint=p-vec2(u,23.-abs(u)*.16);
      float pad=glovePanel(joint,vec2(5.9,8.3),3.8);
      float rim=(1.-smoothstep(.45,1.45,abs(pad)))*face;
      tint=mix(tint,vec3(.185,.161,.123),rim*.75);
      float insert=(1.-smoothstep(-1.1,.4,pad))*face;
      tint=mix(tint,vec3(.073,.067,.05),insert);
      tint*=1.-insert*.18*(1.-smoothstep(.35,1.4,abs(abs(joint.y)-2.)));
    }
    diffuseColor.rgb*=tint;`);
}
export function buildCloseGrips(material){
  material.onBeforeCompile=glovePanels;
  const rightWrist=[48,-114,151], leftWrist=[-27,-143,155];
  return {
    sidearmRight:sculpt(rightWrist,material,1,stroke=>grippingHand(stroke,false)),
    knifeRight:sculpt(rightWrist,material,1,stroke=>grippingHand(stroke,true)),
    sidearmLeft:sculpt(leftWrist,material,-1,supportingHand),
    knifeLeft:sculpt([0,0,0],material,0,freeHand)
  };
}

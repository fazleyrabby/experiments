/* The route and every visible asset are built from geometry and procedural materials. */
(() => {
  const T = THREE;
  const length = 680;
  const halfWidth = 3.45;
  const laneWidth = 1.95;
  const clamp = T.MathUtils.clamp;
  const center = (s) => 7.5 * Math.sin(s / 48) + 3.1 * Math.sin(s / 20) - 2.25 * Math.sin(s / 11) + 1.15 * Math.sin(s / 7.8);
  const height = (s) => 1.4 * Math.sin(s / 23) + .85 * Math.sin(s / 11.5) + .24 * Math.sin(s / 4.4) + .95 * Math.sin(s / 58);
  const heading = (s) => -Math.atan((center(s + .2) - center(s - .2)) / .4);
  const randomGenerator = (seed) => () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const route = [];
  for (let s = 22, i = 0; s < 665; s += 16 + i % 4 * 3, i++) {
    const lane = [-1, 0, 1, 0, -1, 1, 0][i % 7];
    if (i % 4 === 2) route.push({s, lane, type: 'ramp'});
    else route.push({s, lane, type: i % 4 === 0 ? 'log' : 'rock'});
    for (let j = 0; j < 3; j++) {
      route.push({s: s + 3.4 + j * 2.25, lane: i % 4 === 2 ? lane : (lane === 0 ? i % 2 * 2 - 1 : 0), type: 'token', air: i % 4 === 2});
    }
    if (i % 5 === 3) route.push({s: s + 12, lane: -lane, type: 'pad'});
  }

  const noise = `
    float hash31(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
    float grit(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(mix(hash31(i),hash31(i+vec3(1,0,0)),f.x),mix(hash31(i+vec3(0,1,0)),hash31(i+vec3(1,1,0)),f.x),f.y),
      mix(mix(hash31(i+vec3(0,0,1)),hash31(i+vec3(1,0,1)),f.x),mix(hash31(i+vec3(0,1,1)),hash31(i+vec3(1,1,1)),f.x),f.y),f.z);}
  `;
  function material(color, options = {}) {
    return new T.MeshStandardMaterial({color, roughness: .83, ...options});
  }
  function textured(color, code, options) {
    const mat = material(color, options);
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = 'varying vec3 grainPoint; varying vec2 grainUv;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 grainLocal=vec4(position,1.);
        #ifdef USE_INSTANCING
          grainLocal=instanceMatrix*grainLocal;
        #endif
        grainPoint=(modelMatrix*grainLocal).xyz;
        grainUv=uv;`
      );
      shader.fragmentShader = 'varying vec3 grainPoint; varying vec2 grainUv;\n' + noise + shader.fragmentShader.replace(
        '#include <color_fragment>', '#include <color_fragment>\n' + code
      );
    };
    mat.customProgramCacheKey = () => code;
    return mat;
  }

  const paint = material(0xec552c, {roughness: .29, metalness: .16});
  const stripe = material(0xffe1ab, {roughness: .43});
  const metal = material(0x9aa4a3, {metalness: .69, roughness: .31});
  const black = material(0x191c19);
  const rubber = material(0x272823, {roughness: .95});
  const tread = material(0x34342d);
  const amber = material(0xf4a83b, {metalness: .32, roughness: .51});
  const red = material(0x7c1713, {emissive: 0xd4391c, emissiveIntensity: .6, roughness: .31});
  const headlight = material(0xffe1a4, {emissive: 0xffcb84, emissiveIntensity: .48});
  const leafMat = material(0xffffff, {side: T.DoubleSide});
  const bark = textured(0xffffff, `
    float striation = grit(grainPoint*vec3(10.,.9,10.));
    float crevice=grit(grainPoint*vec3(4.,.32,4.));
    float fine=grit(grainPoint*vec3(35.,4.,35.));
    diffuseColor.rgb *= .25 + .47*striation+.43*crevice+.24*fine;
  `);
  const soil = textured(0x8c6349, `
    float large=grit(grainPoint*vec3(.94,1.,.65));
    float medium=grit(grainPoint*4.3);
    float grain=grit(grainPoint*48.);
    float band=abs(abs(grainUv.x-.5)-.107-.009*sin(grainPoint.z*.41));
    float rut=(1.-smoothstep(.012,.046,band))*(.12+.22*medium);
    float edge=smoothstep(.28,.5,abs(grainUv.x-.5)+.058*(medium-.5));
    diffuseColor.rgb*=.46+large*.47+medium*.26+grain*.32-rut;
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.65,.86,.48),edge);
  `);
  const duff = textured(0x5b603d, `
    float bed=grit(grainPoint*.64), bed2=grit(grainPoint*5.2), fine=grit(grainPoint*32.);
    diffuseColor.rgb*=mix(vec3(.56,.49,.34),vec3(.91,1.13,.66),bed)+.24*bed2+.23*fine;
  `);
  const stone = textured(0xffffff, `
    float strata=grit(grainPoint*vec3(5.,17.,5.));
    float grain=grit(grainPoint*44.);
    diffuseColor.rgb *= .63 + strata*.31+grain*.24;
  `);
  const box = new T.BoxGeometry(1, 1, 1);
  const sphere = new T.SphereGeometry(1, 20, 12);
  const rockGeo = new T.DodecahedronGeometry(1, 0);
  const cylinder = new T.CylinderGeometry(1, 1, 1, 16);
  const tire = new T.LatheGeometry([
    [.025, -.122], [.178, -.122], [.218, -.112], [.249, -.074], [.255, 0],
    [.249, .074], [.218, .112], [.178, .122], [.025, .122]
  ].map(([x, y]) => new T.Vector2(x, y)), 28);

  function mesh(parent, geometry, mat, x, y, z, sx = 1, sy = 1, sz = 1) {
    const part = new T.Mesh(geometry, mat);
    part.position.set(x, y, z);
    part.scale.set(sx, sy, sz);
    parent.add(part);
    return part;
  }

  function pipe(parent, points, radius, mat) {
    const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
    return mesh(parent, new T.TubeGeometry(curve, 18, radius, 7, false), mat, 0, 0, 0);
  }

  function shell(parent, sections, mat) {
    const positions = [];
    const indices = [];
    sections.forEach(([z, w, bottom, top]) => {
      positions.push(
        -w*.76,bottom,z, -w,bottom+.09,z, -w*.98,top-.07,z, -w*.74,top,z,
        w*.74,top,z, w*.98,top-.07,z, w,bottom+.09,z, w*.76,bottom,z
      );
    });
    for (let row = 0; row < sections.length - 1; row++) {
      for (let j = 0; j < 8; j++) {
        const a = row * 8 + j, b = row * 8 + (j + 1) % 8;
        indices.push(a, b + 8, b, a, a + 8, b + 8);
      }
    }
    const end = (sections.length - 1) * 8;
    for (let j = 1; j < 7; j++) indices.push(0, j, j + 1, end, end + j + 1, end + j);
    const geo = geometry(positions, indices);
    const part = mesh(parent, geo, mat, 0, 0, 0);
    part.castShadow = true;
    return part;
  }

  function geometry(positions, indices, uvs) {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    if (uvs) geo.setAttribute('uv', new T.Float32BufferAttribute(uvs,2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  function makeBuggy(scene) {
    const root = new T.Group(), body = new T.Group();
    root.add(body);
    scene.add(root);
    const wheels = [];
    mesh(body, box, black, 0, .27, .03, .85, .14, 1.62).castShadow = true;
    shell(body, [[-.91,.33,.26,.39],[-.79,.47,.23,.53],[-.58,.49,.24,.59],[-.26,.44,.29,.6]],paint);
    shell(body, [[.21,.43,.23,.51],[.42,.53,.24,.58],[.73,.51,.24,.56],[.86,.36,.26,.45]],paint);
    mesh(body, box, stripe, 0,.591,-.47,.15,.012,.39).rotation.x = -.09;
    mesh(body, box, stripe, 0,.579,.55,.15,.012,.28).rotation.x = .06;
    for (const side of [-1,1]) {
      mesh(body, box, paint, side*.398,.38,.02,.14,.24,.92).castShadow = true;
      mesh(body, cylinder, stripe, side*.471,.416,.04,.102,.012,.102).rotation.z = Math.PI/2;
      const shoulder = [
        [side*.52,.40,-.96],[side*.55,.55,-.81],[side*.55,.604,-.61],[side*.55,.55,-.43],
        [side*.54,.39,-.29]
      ];
      pipe(body, shoulder, .075, paint).castShadow = true;
      pipe(body, shoulder.map(([x,y,z])=>[x,y+.006,z+1.16]),.085,paint).castShadow = true;
      pipe(body, [[side*.36,.41,.66],[side*.39,.37,.79],[side*.34,.31,.93]],.033,metal);
      mesh(body,sphere,red,side*.32,.418,.833,.087,.071,.042);
      mesh(body,sphere,headlight,side*.345,.432,-.846,.077,.056,.045);
      mesh(body,box,metal,side*.405,.213,.08,.10,.068,1.49);
      for (const z of [-.62,.60]) {
        const mount = new T.Group(), axle = new T.Group();
        mount.position.set(side*.525,.25,z);
        root.add(mount); mount.add(axle);
        mesh(axle,tire,rubber,0,0,0).rotation.z = Math.PI/2;
        mesh(axle,cylinder,amber,side*.115,0,0,.154,.024,.154).rotation.z = Math.PI/2;
        mesh(axle,cylinder,metal,side*.133,0,0,.052,.024,.052).rotation.z = Math.PI/2;
        for (let i=0;i<16;i++) {
          const a=i*Math.PI/8;
          const block=mesh(axle,box,tread,0,Math.cos(a)*.251,Math.sin(a)*.251,.18,.022,.056);
          block.rotation.x=a;
        }
        wheels.push({mount,axle,front:z<0});
      }
    }
    for (const z of [.14,.34]) pipe(body,[
      [-.36,.46,z],[-.33,.79,z+.07],[-.24,.89,z+.08],[.24,.89,z+.08],
      [.33,.79,z+.07],[.36,.46,z]
    ],.032,metal).castShadow=true;
    pipe(body,[[-.37,.48,-.22],[-.31,.66,-.17],[.31,.66,-.17],[.37,.48,-.22]],.021,metal);
    mesh(body,box,black,0,.435,.01,.40,.075,.38);
    mesh(body,sphere,material(0x253c37),0,.54,.105,.16,.19,.135);
    mesh(body,sphere,stripe,0,.728,.035,.126,.132,.117);
    mesh(body,sphere,black,0,.715,-.041,.111,.063,.063);
    const stripeHelmet = mesh(body,sphere,paint,0,.797,.061,.033,.063,.103);
    stripeHelmet.rotation.x=.08;
    mesh(body,box,metal,0,.265,.901,.68,.052,.072);
    mesh(body,box,black,0,.357,.861,.30,.102,.13);
    for (let i=-2;i<=2;i++) mesh(body,box,metal,i*.05,.362,.934,.018,.082,.014);
    const fire = material(0xffa854,{emissive:0xff5f15,emissiveIntensity:2.3,roughness:.65});
    const jets=[];
    for(const side of [-1,1]){
      const tip=mesh(body,cylinder,metal,side*.242,.281,.929,.038,.13,.038);
      tip.rotation.x=Math.PI/2;
      const jet=mesh(body,new T.CylinderGeometry(.008,.027,.31,7),fire,side*.242,.281,1.13);
      jet.rotation.x=Math.PI/2;
      jet.visible=false;
      jets.push(jet);
    }
    return {root,body,wheels,jets};
  }

  function terrain(scene, width, offset, mat, columns, lift=0) {
    const positions=[], indices=[], uvs=[];
    const rows=370;
    for(let row=0;row<=rows;row++){
      const z=-22+row*2;
      for(let col=0;col<=columns;col++){
        const u=col/columns;
        const variation=mat===soil?.30*Math.sin(z*.47)+.18*Math.sin(z*.82):0;
        const x=(u-.5)*(width+variation)+offset;
        const shoulder=Math.max(0,Math.abs(x)-halfWidth);
        const wobble=Math.sin(z*.26+x*.43)*.30+Math.sin(z*.11-x*.38)*.33;
        positions.push(center(z)+x,height(z)+lift+Math.min(shoulder*.18,1)*wobble,-z);
        uvs.push(u,z/width);
        if(row<rows && col<columns) {
          const a=row*(columns+1)+col;
          indices.push(a,a+1,a+columns+1, a+1,a+columns+2,a+columns+1);
        }
      }
    }
    const strip=mesh(scene,geometry(positions,indices,uvs),mat,0,0,0);
    strip.receiveShadow=true;
  }

  function batch(scene, geo, mat, specs, cast = false) {
    const items=new T.InstancedMesh(geo,mat,specs.length);
    const dummy=new T.Object3D();
    const tint=new T.Color();
    specs.forEach(({position,scale,rotation=[0,0,0],color},i)=>{
      dummy.position.set(...position);
      dummy.scale.set(...scale);
      dummy.rotation.set(...rotation);
      dummy.updateMatrix();
      items.setMatrixAt(i,dummy.matrix);
      if(color!==undefined) items.setColorAt(i,tint.set(color));
    });
    items.castShadow=cast;
    items.receiveShadow=true;
    scene.add(items);
  }

  function fernGeometry() {
    const p=[], idx=[];
    function tri(a,b,c) {
      const n=p.length/3;
      p.push(...a,...b,...c); idx.push(n,n+1,n+2);
    }
    for(let i=0;i<8;i++){
      const a=i*2.39996, high=.32+(i%3)*.2, len=.66+(i%4)*.13;
      const pt=(t,w=0)=>[Math.cos(a)*len*t+Math.sin(a)*w,Math.sin(t*2.16)*high,Math.sin(a)*len*t-Math.cos(a)*w];
      for(let j=1;j<10;j++){
        const t=j/10, span=(.25*Math.sin(t*Math.PI)+.04)*(1-t*.41);
        for(const side of [-1,1]){
          const inner=pt(t-.06), tip=pt(t+.13, side*span), edge=pt(t+.05,side*span*.40), end=pt(t+.06);
          edge[1]+=.026;
          tri(inner,tip,edge); tri(tip,end,edge);
        }
        tri(pt(t-.092,-.009),pt(t-.092,.009),pt(t+.025));
      }
    }
    return geometry(p,idx);
  }

  function forest(scene) {
    const rand=randomGenerator(2491);
    const trunks=[], roots=[], crowns=[], rocks=[], moss=[], ferns=[], pebbles=[], stems=[], caps=[], grass=[], litter=[];
    const barkColors=[0x6c4933,0x82563e,0x674338,0x795340,0x4d4133];
    const greens=[0x526b31,0x6c8139,0x899449,0x41652e,0x376035];
    for(let s=-16;s<711;s+=3.45) {
      for(const side of [-1,1]){
        for(let row=0;row<2;row++){
          const at=s+rand()*4;
          const x=center(at)+side*(5.1+rand()*3.7+row*(7+rand()*8));
          const h=height(at), z=-at;
          const size=.52+rand()*.87+row*.22, tall=10+rand()*13;
          const color=barkColors[Math.floor(rand()*barkColors.length)];
          trunks.push({position:[x,h+tall*.47,z],scale:[size,tall,size],rotation:[(rand()-.5)*.075,rand()*6,(rand()-.5)*.075],color});
          if(row===0) for(let k=0;k<3;k++){
            const a=rand()*6.28;
            roots.push({position:[x+Math.sin(a)*.6,h-.03,z+Math.cos(a)*.6],scale:[size*.37,.48,size*1.63],rotation:[0,a,.09],color});
          }
          for(let k=0;k<2;k++) crowns.push({position:[x+(rand()-.5)*4,h+tall*.72+k*4,z+(rand()-.5)*4],scale:[2.8+rand()*2,1.4+rand()*2,2.7+rand()*2],color:greens[Math.floor(rand()*greens.length)]});
        }
        const h=height(s), z=-s, edge=center(s)+side*(halfWidth+.5);
        for(let k=0;k<5;k++){
          const size=.44+rand()*.95;
          ferns.push({position:[edge+side*rand()*5,h-.12,z-rand()*3],scale:[size,size*.99,size],rotation:[0,rand()*6,0],color:greens[Math.floor(rand()*greens.length)]});
        }
        if(rand()>.21){
          const size=.21+rand()*.88;
          const rx=edge+side*(size+rand()*3);
          const rockAngle=rand()*6;
          rocks.push({position:[rx,h-.08,z],scale:[size*1.57,size*.82,size*1.13],rotation:[.07,rockAngle,.14],color:rand()>.5?0x6b6853:0x626b58});
          if(size>.51) for(let k=0;k<4;k++){
            const mx=(rand()-.5)*size*1.25,mz=(rand()-.5)*size;
            moss.push({position:[rx+mx,h+size*(.65-Math.hypot(mx,mz)*.14),z+mz],scale:[size*(.33+rand()*.2),size*.12,size*(.35+rand()*.14)],color:greens[Math.floor(rand()*greens.length)]});
          }
        }
        for(let k=0;k<7;k++){
          const l=rand()*.23+.025;
          pebbles.push({position:[center(s)+(rand()-.5)*7.6,h-.004,z-rand()*.8],scale:[l,l*.29,l*.71],rotation:[0,rand()*6,0],color:rand()>.5?0xb2956d:0x755f4a});
          const size=rand()*.28+.12, gx=edge+side*rand()*1.4;
          grass.push({position:[gx,h-.05,z+rand()*3],scale:[size,size,size],rotation:[0,rand()*6,0],color:greens[Math.floor(rand()*greens.length)]});
          litter.push({position:[edge+side*(rand()-.31)*3.7,h+.013,z+rand()*2],scale:[size*.35,size*.20,size*.82],rotation:[0,rand()*6,0],color:rand()>.45?0xa36236:0x603e2e});
        }
        if(rand()<.32) for(let k=0;k<3;k++){
          const x=edge+side*(.2+rand()*.7), dz=z+rand()*1.2, size=.13+rand()*.17;
          stems.push({position:[x,h+size*.55,dz],scale:[size*.19,size*1.10,size*.19],color:0xdab388});
          caps.push({position:[x,h+size*1.09,dz],scale:[size*.85,size*.39,size*.85],color:rand()>.5?0xb76132:0xd1894a});
        }
      }
    }
    for(const [s,side,size] of [[-2,1,1.5],[.7,1,1.45],[2.3,-1,1.8],[3.1,1,1.54],[6.5,-1,1.58],[9,1,1.35]]){
      ferns.push({position:[center(s)+side*4.22,height(s),-s],scale:[size,size,size],rotation:[0,side*s,0],color:0x688339});
    }
    const trunkGeo=new T.CylinderGeometry(.53,1,1,16,7);
    const p=trunkGeo.attributes.position;
    for(let i=0;i<p.count;i++){
      const y=p.getY(i), a=Math.atan2(p.getX(i),p.getZ(i));
      const taper=(1+Math.sin(a*3+y*3)*.10+Math.cos(a*5-y*2)*.085)*(y<-.39?1.21:1);
      p.setX(i,p.getX(i)*taper);
      p.setZ(i,p.getZ(i)*taper);
    }
    trunkGeo.computeVertexNormals();
    batch(scene,trunkGeo,bark,trunks,true);
    const rootShape=new T.SphereGeometry(1,10,6);
    const rp=rootShape.attributes.position;
    for(let i=0;i<rp.count;i++){
      const z=rp.getZ(i);
      rp.setX(i,rp.getX(i)*(.77-z*.55)+Math.sin(z*2.1)*.32);
      rp.setY(i,rp.getY(i)*(.91-z*.25)-z*.45);
    }
    rootShape.computeVertexNormals();
    batch(scene,rootShape,bark,roots);
    batch(scene,new T.IcosahedronGeometry(1,1),leafMat,crowns);
    batch(scene,fernGeometry(),leafMat,ferns);
    batch(scene,geometry([-.13,0,0,.08,0,0,.21,.89,.08, .06,0,-.08,.12,0,.07,-.20,.78,-.13, 0,0,-.13,.08,0,.07,.29,.59,-.19],[0,1,2,3,4,5,6,7,8]),leafMat,grass);
    batch(scene,rockGeo,stone,rocks);
    batch(scene,new T.IcosahedronGeometry(1,1),leafMat,moss);
    batch(scene,geometry([0,.02,-1,-.51,0,-.18,-.38,0,.32,0,.13,1,.51,0,.27,.68,0,-.20,0,.20,0],[6,0,1,6,1,2,6,2,3,6,3,4,6,4,5,6,5,0]),leafMat,litter);
    batch(scene,rockGeo,stone,pebbles);
    batch(scene,cylinder,leafMat,stems);
    batch(scene,new T.SphereGeometry(1,9,5,0,Math.PI*2,0,Math.PI*.65),leafMat,caps);
  }

  const gold = material(0xffbc4b,{metalness:.35,roughness:.29,emissive:0xb95c14,emissiveIntensity:.6});
  const bright = material(0xffe2a0,{emissive:0xefa94e,emissiveIntensity:.62});
  const rampMat = material(0x92704e);
  const wood = textured(0x735036,`
    diffuseColor.rgb*=.56+grit(grainPoint*vec3(16.,14.,1.))*.60;
  `);

  function loc(scene, s, lane=0){
    const root=new T.Group();
    root.position.set(center(s)+lane*laneWidth,height(s),-s);
    root.rotation.y=heading(s);
    scene.add(root);
    return root;
  }

  function makeObjects(scene){
    const ring=new T.TorusGeometry(.18,.044,8,17);
    const core=new T.OctahedronGeometry(.105);
    const obstacleBark=material(0x6e4632);
    return route.map((item)=>{
      const {s,lane,type}=item;
      const node=loc(scene,s,lane);
      if(type==='rock'){
        mesh(node,rockGeo,material(0x555846),0,.30,0,.59,.52,.53).rotation.y=s;
        mesh(node,rockGeo,material(0x77725d),.48,.12,.29,.23,.19,.26);
      }
      if(type==='log'){
        mesh(node,cylinder,obstacleBark,0,.215,0,.23,1.43,.23).rotation.z=Math.PI/2;
        for(const end of [-1,1]){
          mesh(node,cylinder,rampMat,end*.725,.215,0,.203,.026,.203).rotation.z=Math.PI/2;
          for(const size of [.08,.145])mesh(node,new T.TorusGeometry(size,.008,4,14),obstacleBark,end*.742,.215,0).rotation.y=Math.PI/2;
        }
        for(let i=0;i<4;i++)mesh(node,box,obstacleBark,-.6+i*.4,.35,.09,.21,.15,.12).rotation.z=.37;
      }
      if(type==='ramp'){
        const ramp=geometry([-.78,0,.80,.78,0,.80,.78,.60,-.76,-.78,.60,-.76,-.78,0,-.76,.78,0,-.76],
          [0,1,2,0,2,3,0,3,4,1,5,2,4,3,2,4,2,5]);
        mesh(node,ramp,rampMat,0,.026,0);
        for(let i=0;i<6;i++) {
          const plank=mesh(node,box,i%2?wood:rampMat,0,.065+i*.093,.68-i*.246,1.56,.037,.237);
          plank.rotation.x=.367;
        }
        for(const side of [-1,1]){
          const rail=mesh(node,box,gold,side*.73,.372,0,.079,.046,1.64); rail.rotation.x=.367;
        }
        for(const side of [-1,1]){
          const arrow=mesh(node,box,bright,side*.16,.443,-.14,.064,.025,.40);
          arrow.rotation.order='XYZ';arrow.rotation.set(.367,0,side*.73);
        }
      }
      if(type==='pad'){
        mesh(node,box,black,0,.029,0,1.32,.063,1.61);
        for(let i=0;i<3;i++)for(const side of [-1,1]){
          mesh(node,box,bright,side*.20,.067,.48-i*.49,.092,.025,.53).rotation.y=-side*.71;
        }
      }
      if(type==='token'){
        mesh(node,ring,gold,0,0,0);
        mesh(node,core,bright,0,0,0);
      }
      return {...item,node};
    });
  }

  function arch(scene,s){
    const frame=loc(scene,s);
    const post=material(0x596445);
    for(const side of [-1,1]){
      mesh(frame,box,wood,side*3.52,1.7,0,.28,3.4,.31);
      mesh(frame,box,post,side*3.55,2.45,.01,.37,.39,.4);
      mesh(frame,box,stone,side*3.52,.18,0,.54,.43,.64);
    }
    mesh(frame,box,wood,0,3.34,0,7.33,.27,.28);
    mesh(frame,box,black,0,2.96,0,7.05,.66,.098);
    for(let row=0;row<2;row++){
      for(let i=0;i<22;i++)if((i+row)%2===0)mesh(frame,box,stripe,(i-10.5)*.315,2.805+row*.31,.053,.315,.307,.012);
    }
    for(let i=0;i<12;i++)if(i%2===0)mesh(frame,box,stripe,(i-5.5)*.555,.025,.4,.55,.014,.27);
  }

  function makeLauncher(scene){
    const root=loc(scene,1.45);
    for(const side of [-1,1]){
      pipe(root,[[side*1.09,.02,.18],[side*1.18,.51,.10],[side*1.40,1.02,-.01],[side*1.51,1.32,-.07]],.105,wood);
      mesh(root,box,stone,side*1.15,.084,.15,.46,.16,.54);
      mesh(root,cylinder,metal,side*1.47,1.22,-.05,.12,.17,.12).rotation.z=.31*side;
    }
    const bands=[-1,1].map(()=>mesh(root,cylinder,amber,0,0,0,.032,1,.032));
    return {root,bands};
  }

  function dustCloud(scene){
    const count=68;
    const mat=new T.MeshBasicMaterial({color:0xc19770,transparent:true,opacity:.29,depthWrite:false});
    const dust=Array.from({length:count},()=>({life:0,node:mesh(scene,rockGeo,mat,0,0,0)}));
    dust.forEach((p)=>{p.node.visible=false;});
    return dust;
  }

  function createWorld(canvas){
    const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.PCFSoftShadowMap;
    renderer.toneMapping=T.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.30;
    const scene=new T.Scene();
    scene.background=new T.Color(0xa6af86);
    scene.fog=new T.FogExp2(0xa6af86,.032);
    const camera=new T.PerspectiveCamera(54,1,.10,130);
    scene.add(new T.HemisphereLight(0xeff1d4,0x66534e,2.02));
    const sun=new T.DirectionalLight(0xffdfb2,2.30);
    sun.castShadow=true;
    sun.shadow.mapSize.set(1024,1024);
    sun.shadow.normalBias=.047;
    sun.shadow.bias=-.0002;
    Object.assign(sun.shadow.camera,{left:-13,right:13,top:13,bottom:-13,near:1,far:55});
    sun.shadow.camera.updateProjectionMatrix();
    scene.add(sun,sun.target);
    terrain(scene,58,0,duff,36,-.026);
    terrain(scene,halfWidth*2,0,soil,12,.002);
    forest(scene);
    arch(scene,length);
    const objects=makeObjects(scene);
    const buggy=makeBuggy(scene);
    const launcher=makeLauncher(scene);
    const dust=dustCloud(scene);
    const c=new T.Vector3(), target=new T.Vector3();
    const shift=new T.Vector3();
    const sunPos=new T.Vector3();
    const bandA=new T.Vector3(),bandB=new T.Vector3(),unitY=new T.Vector3(0,1,0);
    let snapped=false;
    let dustIndex=0;
    const resize=()=>{
      const {clientWidth:w,clientHeight:h}=canvas;
      if(!w||!h)return;
      camera.aspect=w/h;
      renderer.setSize(w,h,false);
      camera.updateProjectionMatrix();
      snapped=false;
    };
    new ResizeObserver(resize).observe(canvas);
    resize();

    function reset(){
      for(const entry of objects){entry.used=false;entry.node.visible=true;}
      for(const p of dust){p.life=0;p.node.visible=false;}
      snapped=false;
    }

    function render(state, dt, clock) {
      const {mode,s,x,air,velocity,sideVelocity,steer,charge,boosting}=state;
      const ground=height(s), baseX=center(s)+x;
      const menu=mode==='menu';
      buggy.root.position.set(baseX,ground+air,-s);
      buggy.root.rotation.y=heading(s)-sideVelocity*.045;
      buggy.body.rotation.z=-steer*.04+Math.sin(s*3.2)*Math.min(velocity/50,.32)*.077;
      buggy.body.rotation.x=Math.atan((height(s+.55)-height(s-.55))/1.10)+state.pitch;
      for(const {mount,axle,front} of buggy.wheels){
        axle.rotation.x-=velocity*dt/.25;
        mount.rotation.y=front ? -steer*.32 : 0;
      }
      buggy.jets.forEach((jet,i)=>{
        jet.visible=boosting;
        jet.scale.y=.66+.48*Math.sin(clock*60+i*3)**2;
      });
      launcher.root.visible=mode==='launch';
      if(mode==='launch')launcher.bands.forEach((band,i)=>{
        bandA.set((i===0?-1:1)*1.47,1.24,-.05);
        bandB.set(0,.51,1.48+charge*.81);
        shift.subVectors(bandB,bandA);
        band.position.copy(bandA).addScaledVector(shift,.5);
        band.scale.y=shift.length();
        band.quaternion.setFromUnitVectors(unitY,shift.normalize());
      });
      for(const entry of objects) {
        const visible=!entry.used&&entry.s>s-13&&entry.s<s+82;
        entry.node.visible=visible;
        if(visible&&entry.type==='token') {
          entry.node.rotation.y=clock*2.7+entry.s*.19;
          entry.node.position.y=height(entry.s)+(entry.air?.96:.58)+Math.sin(clock*4+entry.s)*.10;
        }
      }
      if((mode==='run'||mode==='coast')&&velocity>3&&air<.12&&Math.random()<dt*42) {
        const p=dust[dustIndex++%dust.length];
        p.life=.55;
        p.node.visible=true;
        p.node.position.set(baseX+(Math.random()-.5)*.72,ground+.09,-s+.65);
        p.vx=(Math.random()-.5)*1.2;
        p.node.rotation.y=Math.random()*7;
      }
      for(const p of dust)if(p.life>0){
        p.life-=dt;
        const scale=(.56-p.life)*.38+.045;
        p.node.scale.set(scale,scale*.61,scale);
        p.node.position.x+=p.vx*dt;
        p.node.position.y+=dt*.27;
        p.node.position.z+=dt*.6;
        p.node.visible=p.life>0&&!menu;
      }
      if(menu){
        const pan=Math.sin(clock*.24)*.48;
        const portrait=camera.aspect<1;
        c.set(baseX+2.48+pan,ground+1.44,-s+3.45);
        target.set(baseX+(portrait?-.70:-2.31),ground+(portrait?-.68:.68),-s-.69);
      } else {
        c.set(baseX-x*.13,ground+1.97+air*.63,-s+4.16+Math.min(velocity*.033,1.55)+(mode==='launch'?charge*.55:0));
        const look=5.9+velocity*.15;
        target.set(center(s+look)+x*.22,height(s+look)+.68+air*.38,-s-look);
      }
      if(!snapped){camera.position.copy(c); snapped=true;}
      else camera.position.lerp(c,1-Math.exp(-dt*9));
      camera.lookAt(target);
      const fov=menu?(camera.aspect<1?59:46):(camera.aspect<.8?65:55)+(boosting?7:Math.min(velocity*.11,4));
      camera.fov=T.MathUtils.lerp(camera.fov,fov,1-Math.exp(-dt*5));
      camera.updateProjectionMatrix();
      sunPos.set(baseX-7,ground+12,-s-12);
      sun.position.copy(sunPos);
      sun.target.position.set(baseX,ground,-s-4);
      renderer.render(scene,camera);
    }
    return {objects,render,reset};
  }
  window.FernWorld={createWorld,length,halfWidth,laneWidth};
})();

import * as T from 'three'
import {Reflector} from 'three/addons/objects/Reflector.js'

export function storm(scene,random){
 const wet=new Reflector(new T.PlaneGeometry(680,680),{textureWidth:768,textureHeight:432,multisample:0,clipBias:.002,
 shader:{uniforms:{...Reflector.ReflectorShader.uniforms,time:{value:0}},
 vertexShader:`uniform mat4 textureMatrix; varying vec4 reflected; varying vec3 world;
 void main(){world=(modelMatrix*vec4(position,1.)).xyz;reflected=textureMatrix*vec4(position,1.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform sampler2D tDiffuse;uniform float time;varying vec4 reflected;varying vec3 world;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 f=fract(p);p=floor(p);f=f*f*(3.-2.*f);return mix(mix(hash(p),hash(p+vec2(1,0)),f.x),mix(hash(p+vec2(0,1)),hash(p+1.),f.x),f.y);}
 void main(){vec2 p=world.xz;float puddle=smoothstep(.29,.67,noise(p*vec2(.49,.18))*.75+.25*noise(p*.09));
 vec2 cell=p*2.6;vec2 q=fract(cell)-.5;float age=fract(time*1.2+hash(floor(cell)));
 float ring=sin((length(q)-age*.59)*53.)*exp(-20.*abs(length(q)-age*.59))*(1.-age);
 float grit=noise(p*vec2(8.,15.))-.5;
 vec2 uv=reflected.xy/reflected.w+vec2(grit*.0016,grit*.004)+q*ring*.005;
 vec3 c=vec3(0);for(int i=-2;i<=2;i++){c+=texture2D(tDiffuse,uv+vec2(float(i)*.0009,float(i)*.0033)*(1.-puddle*.8)).rgb*.2;}
 float fres=1.-abs(normalize(cameraPosition-world).y);gl_FragColor=vec4(c,(.09+puddle*.52)*pow(fres,.65));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`}})
 wet.rotation.x=-Math.PI/2;wet.position.y=.006;wet.material.transparent=true;wet.material.depthWrite=false;wet.renderOrder=-2;scene.add(wet)
 const count=2700,positions=new Float32Array(count*6),ends=new Float32Array(count*2)
 for(let i=0;i<count;i++){
 const p=[random()*42,random()*22,random()*42];positions.set(p,i*6);positions.set(p,i*6+3);ends[2*i+1]=1
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(positions,3));g.setAttribute('tip',new T.BufferAttribute(ends,1))
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time:{value:0},eye:{value:new T.Vector3()}},vertexShader:`
 uniform vec3 eye;uniform float time;attribute float tip;varying float alpha;
 void main(){vec3 span=vec3(42.,22.,42.);vec3 p=eye+mod(position+vec3(2.6,-19.,.9)*time-eye,span)-span*.5;
 p+=tip*vec3(-.055,.39,-.019);alpha=.26*(1.-smoothstep(4.,21.,distance(eye,p)))*smoothstep(0.,1.,p.y);
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,fragmentShader:'varying float alpha;void main(){gl_FragColor=vec4(.66,.77,.88,alpha);}'})
 const rain=new T.LineSegments(g,mat);rain.frustumCulled=false;rain.renderOrder=2;scene.add(rain)
 return (time,camera)=>{wet.material.uniforms.time.value=time;mat.uniforms.time.value=time;mat.uniforms.eye.value.copy(camera.position)}
}

export function soundscape(button){
 let ctx,master,motor,harmonic,filter,hiss,boostNoise,enabled=false
 function start(){
 ctx=new AudioContext();master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination)
 const buffer=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate),data=buffer.getChannelData(0)
 for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
 function noise(freq,volume){const src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain()
 src.buffer=buffer;src.loop=true;f.type='bandpass';f.frequency.value=freq;f.Q.value=.55;g.gain.value=volume;src.connect(f).connect(g).connect(master);src.start();return g}
 noise(3200,.11);noise(470,.07);hiss=noise(1600,.01);boostNoise=noise(850,0)
 filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=160
 const gain=ctx.createGain();gain.gain.value=.19;filter.connect(gain).connect(master)
 function tone(type){const o=ctx.createOscillator();o.type=type;o.connect(filter);o.start();return o}
 motor=tone('sawtooth');harmonic=tone('triangle')
 }
 const volume=()=>{if(ctx)master.gain.setTargetAtTime((enabled && !document.hidden) ? .66 : 0,ctx.currentTime,.08)}
 button.onclick=async()=>{if(!ctx)start();await ctx.resume();enabled=!enabled;button.textContent=enabled?'Mute sound':'Enable sound';button.setAttribute('aria-pressed',String(enabled));volume()}
 document.addEventListener('visibilitychange',volume)
 return (speed,gas,boost)=>{if(!ctx)return;const t=ctx.currentTime,v=Math.abs(speed),rpm=31+Math.min(v,5)*4+(v%8)*2.4+(gas?8:0)
 motor.frequency.setTargetAtTime(rpm,t,.12);harmonic.frequency.setTargetAtTime(rpm*2.015,t,.1);filter.frequency.setTargetAtTime(105+rpm*(gas?2.8:1.4),t,.16);hiss.gain.setTargetAtTime(.006+v*.004,t,.15);boostNoise.gain.setTargetAtTime(boost*.25,t,.09)}
}

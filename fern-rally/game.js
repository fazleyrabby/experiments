(() => {
  const byId = (id) => document.getElementById(id);
  const elements = Object.fromEntries([
    'cover','coverBest','hud','launch','launchButton','touch','notice','overlay','stage','view',
    'start','pause','sound','again','home','speed','distance','boostFill','progressFill','tokens',
    'timer','marker','dialogLabel','dialogTitle','dialogText','results'
  ].map((id) => [id,byId(id)]));
  const {createWorld,length,halfWidth,laneWidth} = FernWorld;
  const clamp = THREE.MathUtils.clamp;
  const controls = new Set();
  const storageKey = 'fern-rally-record-v1';
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let world, best, audio, motor, motorGain;
  let soundOn = true;
  let menuClock = 0;
  let paused = false;
  let beforePause = '';
  let noticeTime = 0;
  let lastTime = 0;
  let hudTime = 0;
  let state = newRun('menu');

  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    best = saved && Number.isFinite(saved.time) && saved.time > 0 ? saved : null;
  } catch {
    best = null;
  }
  try {
    world = createWorld(elements.view);
  } catch (error) {
    console.error(error);
    elements.start.disabled = true;
    elements.start.textContent = 'WebGL unavailable';
    elements.cover.querySelector('p').textContent = 'Enable WebGL in your browser or open the game in a browser with hardware acceleration.';
    return;
  }

  function newRun(mode) {
    return {
      mode,s:0,x:0,velocity:0,sideVelocity:0,steer:0,charge:0,chargeTime:0,chargeInput:'',
      air:0,lift:0,pitch:0,boost:38,boosting:false,time:0,tokens:0,hits:0,stun:0,coast:0
    };
  }

  function updateMenu() {
    elements.coverBest.hidden = !best;
    if (best) elements.coverBest.textContent = `BEST TIME · ${formatTime(best.time)}`;
  }

  function formatTime(seconds) {
    const tenths=Math.floor(seconds*10);
    return `${Math.floor(tenths/600)}:${String(Math.floor(tenths/10)%60).padStart(2,'0')}.${tenths%10}`;
  }

  function wakeAudio() {
    if (!soundOn) return;
    if (!audio) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      audio = new AudioContext();
      motor = audio.createOscillator();
      motor.type='triangle';
      motorGain = audio.createGain();
      motorGain.gain.value = 0;
      motor.connect(motorGain).connect(audio.destination);
      motor.start();
    }
    if (audio.state === 'suspended') audio.resume().catch(()=>{});
  }

  function sound(kind) {
    if (!soundOn || !audio) return;
    const notes = {
      launch: [91,260,.32,'triangle'], good:[186,552,.42,'triangle'], token:[680,1040,.14,'sine'],
      hit:[120,39,.26,'triangle'], jump:[180,315,.20,'sine'], pad:[320,660,.25,'triangle'],
      finish:[415,831,.65,'triangle']
    };
    const [from,to,duration,wave] = notes[kind];
    const now = audio.currentTime;
    const osc = audio.createOscillator(), loudness = audio.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(from,now);
    osc.frequency.exponentialRampToValueAtTime(to,now+duration*.70);
    loudness.gain.setValueAtTime(.001,now);
    loudness.gain.exponentialRampToValueAtTime(.11,now+.027);
    loudness.gain.exponentialRampToValueAtTime(.001,now+duration);
    osc.connect(loudness).connect(audio.destination);
    osc.start(now);
    osc.stop(now+duration+.01);
  }

  function engine() {
    if (!motor) return;
    const now = audio.currentTime;
    const driving = soundOn && !paused && ['run','coast'].includes(state.mode);
    motor.frequency.setTargetAtTime(33+state.velocity*4.1,now,.06);
    motorGain.gain.setTargetAtTime(driving ? .021+state.velocity*.00095 : 0,now,.045);
  }

  function showMode() {
    const {mode} = state;
    elements.cover.hidden = mode !== 'menu';
    elements.hud.hidden = mode === 'menu';
    elements.launch.hidden = mode !== 'launch' || paused;
    elements.touch.hidden = mode !== 'run' || paused;
    elements.pause.hidden = !['launch','run'].includes(mode);
    if (!paused && mode !== 'result') elements.overlay.hidden = true;
    if (mode === 'menu') updateMenu();
  }

  function startRun() {
    wakeAudio();
    controls.clear();
    paused=false;
    state=newRun('launch');
    world.reset();
    elements.notice.hidden=true;
    elements.launchButton.textContent='HOLD TO CHARGE';
    elements.marker.style.left='0%';
    elements.pause.textContent='Ⅱ Pause';
    showMode();
    drawHud();
    elements.launchButton.focus({preventScroll:true});
  }

  function startCharge(input) {
    if (state.mode!=='launch'||paused||state.chargeInput) return;
    wakeAudio();
    state.chargeInput=input;
    state.chargeTime=0;
    state.charge=0;
    elements.launchButton.textContent='RELEASE IN GOLD';
  }

  function releaseCharge(input) {
    if (state.mode!=='launch'||paused||state.chargeInput!==input) return;
    const perfect=state.charge>=.78;
    state.velocity=10+state.charge*14.5;
    state.mode='run';
    state.chargeInput='';
    state.boost += perfect ? 17 : 0;
    state.lift=.95+state.charge*1.5;
    state.air=.07;
    state.pitch=.12;
    elements.launchButton.blur();
    showMode();
    sound(perfect?'good':'launch');
    announce(perfect?'PERFECT LAUNCH':'GO!');
  }

  function announce(message) {
    elements.notice.textContent=message;
    elements.notice.hidden=false;
    noticeTime=1.35;
  }

  function drawHud() {
    elements.speed.textContent=Math.round(state.velocity*3.6);
    elements.distance.textContent=`${Math.min(length,Math.floor(state.s))} / ${length} M`;
    elements.timer.textContent=formatTime(state.time);
    elements.tokens.textContent=`${state.tokens} PICKUPS · ${4-state.hits} HP`;
    elements.progressFill.style.width=`${Math.min(100,state.s/length*100)}%`;
    elements.boostFill.style.width=`${state.boost}%`;
  }

  function hitObstacle() {
    state.hits++;
    state.velocity*=.45;
    state.stun=.64;
    state.pitch=-.17;
    sound('hit');
    if(state.hits>=4){
      finish(false);
      return;
    }
    announce(`HIT · ${4-state.hits} HP LEFT`);
  }

  function checkRoute(previous) {
    for (const item of world.objects) {
      if(item.used || item.s<=previous || item.s>state.s) continue;
      const dx=Math.abs(state.x-item.lane*laneWidth);
      if(item.type==='token') {
        if(dx<.76 && (!item.air || state.air>.20)) {
          item.used=true;
          state.tokens++;
          state.boost=Math.min(100,state.boost+12);
          sound('token');
        }
      } else if(item.type==='ramp') {
        if(dx<.82 && state.air<.26) {
          state.air=.11;
          state.lift=3.55+state.velocity*.11;
          state.pitch=.20;
          state.velocity+=2.5;
          state.boost=Math.min(100,state.boost+13);
          sound('jump');
          announce('AIR TIME · BOOST +13');
        }
      } else if(item.type==='pad') {
        if(dx<.80 && state.air<.42) {
          state.boost=Math.min(100,state.boost+35);
          state.velocity+=5.5;
          sound('pad');
          announce('BOOST PAD · +35');
        }
      } else {
        if(dx<(item.type==='rock'?.88:1.06) && state.air<.53) hitObstacle();
      }
      if(state.mode!=='run') return;
    }
  }

  function advance(dt) {
    if (state.mode==='launch') {
      if (state.chargeInput) {
        state.chargeTime+=dt;
        const cycle=(state.chargeTime/1.12)%2;
        state.charge=1-Math.abs(cycle-1);
        elements.marker.style.left=`calc(${state.charge*100}% - ${state.charge*4}px)`;
      }
      return;
    }
    if (state.mode==='coast') {
      state.coast+=dt;
      state.velocity*=Math.exp(-dt*2.7);
      state.s=Math.min(length+5,state.s+state.velocity*dt);
      if(state.coast>.87) result();
      return;
    }
    if (state.mode!=='run') return;

    state.time+=dt;
    const steer=Number(controls.has('right'))-Number(controls.has('left'));
    state.stun=Math.max(0,state.stun-dt);
    state.steer=THREE.MathUtils.lerp(state.steer,steer,1-Math.exp(-dt*12));
    const targetSide=steer*(state.air>.12?5.4:7.2)*(state.stun>0?.56:1);
    state.sideVelocity=THREE.MathUtils.lerp(state.sideVelocity,targetSide,1-Math.exp(-dt*8.2));
    state.x=clamp(state.x+state.sideVelocity*dt,-halfWidth+.36,halfWidth-.36);
    state.boosting=controls.has('boost') && state.boost>0 && !state.stun;
    if(state.boosting) state.boost=Math.max(0,state.boost-dt*25);
    const cruise=(Math.abs(state.x)>halfWidth-.8?8.1:13.1) - (state.stun>0?4.1:0);
    const desired=state.boosting?29:cruise;
    const response=state.boosting?2.1:state.velocity>desired?.74:1.45;
    state.velocity=THREE.MathUtils.lerp(state.velocity,desired,1-Math.exp(-dt*response));
    if(state.air>0 || state.lift>0) {
      state.lift-=10.0*dt;
      state.air=Math.max(0,state.air+state.lift*dt);
      if(state.air===0) state.lift=0;
    }
    state.pitch*=Math.exp(-dt*3.3);
    const previous=state.s;
    state.s+=state.velocity*dt;
    checkRoute(previous);
    if(state.mode==='run'&&state.s>=length) finish(true);
  }

  function finish(cleared) {
    state.cleared=cleared;
    state.boosting=false;
    state.mode='coast';
    controls.clear();
    elements.touch.hidden=true;
    elements.pause.hidden=true;
    elements.notice.hidden=true;
    state.record=cleared&&(!best||state.time<best.time);
    if (state.record) {
      best={time:state.time};
      try { localStorage.setItem(storageKey,JSON.stringify(best)); } catch {}
    }
    if(cleared) sound('finish');
  }

  function result() {
    state.mode='result';
    const medal=state.time<34?'Gold':state.time<44?'Silver':'Bronze';
    elements.dialogLabel.textContent=state.cleared?(state.record?'NEW PERSONAL BEST':`${medal.toUpperCase()} MEDAL`):'RUN ENDED';
    elements.dialogTitle.textContent=state.cleared?'FINISH!':'WIPED OUT';
    elements.dialogText.textContent=state.cleared?`${medal} medal on the Redwood Circuit.`:'Use the open side of the trail to get around logs and rocks.';
    elements.results.replaceChildren();
    for(const [label,value] of [
      ['TIME',formatTime(state.time)],['PICKUPS',state.tokens],['DISTANCE',`${Math.min(length,Math.floor(state.s))} M`]
    ]){
      const column=document.createElement('div');
      const number=document.createElement('strong'), caption=document.createElement('small');
      number.textContent=value; caption.textContent=label;
      column.append(number,caption); elements.results.append(column);
    }
    elements.again.textContent='RACE AGAIN';
    elements.overlay.hidden=false;
    elements.again.focus({preventScroll:true});
    showMode();
  }

  function togglePause() {
    if (!['run','launch'].includes(state.mode)) return;
    controls.clear();
    paused=!paused;
    if (paused) {
      beforePause=document.activeElement;
      state.chargeInput='';
      state.charge=0;
      state.boosting=false;
      elements.launchButton.textContent='HOLD TO CHARGE';
      elements.marker.style.left='0%';
      elements.dialogLabel.textContent='REDWOOD CIRCUIT';
      elements.dialogTitle.textContent='PAUSED';
      elements.dialogText.textContent='Your run will resume from here.';
      elements.results.replaceChildren();
      elements.again.textContent='RESUME';
      elements.overlay.hidden=false;
      elements.pause.textContent='▶ Resume';
      elements.again.focus({preventScroll:true});
    } else {
      lastTime=0;
      elements.pause.textContent='Ⅱ Pause';
    }
    showMode();
    if (!paused&&beforePause&&!beforePause.hidden) beforePause.focus({preventScroll:true});
  }

  function showHome() {
    paused=false;
    controls.clear();
    state=newRun('menu');
    world.reset();
    elements.notice.hidden=true;
    showMode();
    elements.start.focus({preventScroll:true});
  }

  const keys={
    ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',Space:'boost'
  };
  addEventListener('keydown',(event)=>{
    if(event.altKey||event.metaKey||event.ctrlKey) return;
    if(event.code==='Escape'&&!event.repeat){togglePause();return;}
    const key=keys[event.code];
    if(!key||paused||!['launch','run'].includes(state.mode)) return;
    event.preventDefault();
    if(state.mode==='launch'&&key==='boost'&&!event.repeat) startCharge('keyboard');
    else if(state.mode==='run') controls.add(key);
  });
  addEventListener('keyup',(event)=>{
    const key=keys[event.code];
    controls.delete(key);
    if(key==='boost'&&state.chargeInput==='keyboard'){
      event.preventDefault();
      releaseCharge('keyboard');
    }
  });

  function bindHold(button, onStart, onEnd, onCancel) {
    button.addEventListener('pointerdown',(event)=>{
      if(event.button!==0) return;
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      onStart(event.pointerId);
    });
    button.addEventListener('pointerup',(event)=>onEnd(event.pointerId));
    button.addEventListener('pointercancel',(event)=>onCancel(event.pointerId));
    button.addEventListener('lostpointercapture',(event)=>onCancel(event.pointerId));
  }
  bindHold(elements.launchButton,startCharge,releaseCharge,(id)=>{
    if(state.chargeInput!==id) return;
    state.chargeInput='';
    state.charge=0;
    elements.marker.style.left='0%';
    elements.launchButton.textContent='HOLD TO CHARGE';
  });
  elements.launchButton.addEventListener('click',(event)=>{
    if(event.detail===0&&state.mode==='launch'&&!state.chargeInput){
      startCharge('activate');
      state.charge=.82;
      releaseCharge('activate');
    }
  });
  document.querySelectorAll('[data-control]').forEach((button)=>{
    const key=button.dataset.control;
    const release=()=>controls.delete(key);
    bindHold(button,()=>controls.add(key),release,release);
  });

  elements.start.addEventListener('click',startRun);
  elements.pause.addEventListener('click',togglePause);
  elements.again.addEventListener('click',()=>paused?togglePause():startRun());
  elements.home.addEventListener('click',showHome);
  elements.sound.addEventListener('click',()=>{
    soundOn=!soundOn;
    if(soundOn) wakeAudio();
    elements.sound.setAttribute('aria-pressed',String(soundOn));
    elements.sound.querySelector('span').textContent=soundOn?'Sound on':'Sound off';
  });
  addEventListener('blur',()=>{
    if(!paused&&['launch','run'].includes(state.mode))togglePause();
    controls.clear();
  });
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&!paused&&['launch','run'].includes(state.mode))togglePause();
  });
  elements.view.addEventListener('webglcontextlost',(event)=>{
    event.preventDefault();
    if(!paused&&['launch','run'].includes(state.mode))togglePause();
    announce('GRAPHICS PAUSED');
  });

  function frame(now) {
    const dt=lastTime?Math.min((now-lastTime)/1000,.05):1/60;
    lastTime=now;
    if(!paused){
      menuClock+=dt;
      advance(dt);
      if(noticeTime>0){
        noticeTime-=dt;
        if(noticeTime<=0)elements.notice.hidden=true;
      }
      hudTime+=dt;
      if(hudTime>.065&&state.mode!=='menu'){drawHud();hudTime=0;}
    }
    engine();
    world.render(state,paused?0:dt,reducedMotion&&state.mode==='menu'?0:menuClock);
    requestAnimationFrame(frame);
  }
  updateMenu();
  requestAnimationFrame(frame);
})();

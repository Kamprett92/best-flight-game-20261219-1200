'use strict';
/* LAYANG PAGI game loop: three dawn mail legs. Thread each leg's brass
   rings in order, then put the seaplane on the lantern-lit water strip to
   deliver, refuel and take the next sack of letters. */
(() => {
  const canvas=document.getElementById('sky'), ctx=canvas.getContext('2d');
  const W=canvas.width, H=canvas.height;
  const $=id=>document.getElementById(id);
  const keys=new Set(); let mouse={x:0,y:0,active:false};

  const state={
    mode:'menu', camera:'chase', plane:Aircraft.fresh(), time:0, elapsed:0,
    score:0, ringsDone:new Set(), nextRing:0, delivered:0, activeStrip:-1,
    objective:'', objectiveDetail:'', windLabel:'timur 3 m/s', paused:false,
    particles:[], mistLeft:360, touchdownVy:0, bestRing:0, landings:[],
  };
  const LEG_NAMES=['Pulau Serai','Teluk Lampion','Bukit Angin'];

  function toast(text){
    const el=$('toast'); el.textContent=text; el.classList.add('show');
    clearTimeout(toast._t); toast._t=setTimeout(()=>el.classList.remove('show'),2600);
  }
  function burst(x,y,z,color,n=26){
    for(let i=0;i<n;i++){
      const a=Math.random()*Math.PI*2, r=6+Math.random()*22;
      state.particles.push({x,y,z,vx:Math.cos(a)*r,vy:Math.sin(a)*r*0.7+4,
        vz:(Math.random()-0.5)*10,life:1,size:1.6+Math.random()*1.8,color});
    }
  }
  function refreshObjective(){
    if (state.delivered>=3){ state.objective='Rute fajar selesai';
      state.objectiveDetail='Semua surat terkirim sebelum kabut turun.'; return; }
    const leg=state.delivered;
    const legRings=World.RINGS.filter(r=>r.leg===leg);
    const done=legRings.filter(r=>state.ringsDone.has(r.id)).length;
    if (done<legRings.length){
      state.activeStrip=-1;
      state.objective='Leg '+(leg+1)+' — '+LEG_NAMES[leg];
      state.objectiveDetail='Lewati ring kuningan '+(done+1)+' dari '+legRings.length;
    } else {
      state.activeStrip=leg;
      state.objective='Antar ke '+World.STRIPS[leg].name;
      state.objectiveDetail='Mendarat pelan di jalur lampion, lalu berhenti';
    }
  }
  function reset(){
    Object.assign(state,{mode:'playing',frozen:false,plane:Aircraft.fresh(),elapsed:0,
      score:0,ringsDone:new Set(),nextRing:0,delivered:0,particles:[],
      mistLeft:360,bestRing:0,landings:[],paused:false});
    refreshObjective();
  }
  function finish(won,reason){
    state.mode='done'; Sound.update(state.plane,false);
    $('debriefKicker').textContent=won?'RUTE SELESAI':'RUTE TERHENTI';
    $('debriefTitle').textContent=won?'Surat terkirim semua ✉':'Kabut menutup rute';
    $('debriefBody').textContent=reason;
    const mm=Math.floor(state.elapsed/60), ss=Math.floor(state.elapsed%60);
    $('debriefStats').innerHTML=
      '<div><b>'+state.score.toLocaleString('en-US')+'</b>skor kurir</div>'+
      '<div><b>'+state.ringsDone.size+'/'+World.RINGS.length+'</b>ring dilewati</div>'+
      '<div><b>'+state.delivered+'/3</b>pulau terkirim</div>'+
      '<div><b>'+mm+':'+String(ss).padStart(2,'0')+'</b>waktu rute</div>'+
      '<div><b>'+Math.round(state.plane.maxAlt)+' m</b>ketinggian puncak</div>'+
      '<div><b>'+(state.plane.distance/1000).toFixed(1)+' km</b>jarak terbang</div>';
    $('debrief').classList.remove('hidden');
    if (won) Sound.bell();
  }

  function readInput(){
    let bank=0,pitch=0,throttle=0;
    if (keys.has('arrowleft')||keys.has('a')) bank-=1;
    if (keys.has('arrowright')||keys.has('d')) bank+=1;
    if (keys.has('arrowup')) pitch+=0.85;
    if (keys.has('arrowdown')) pitch-=0.85;
    if (mouse.active && bank===0) bank=Aircraft.clamp(mouse.x*1.5,-1,1);
    if (mouse.active && pitch===0) pitch=Aircraft.clamp(-mouse.y*1.25,-1,1);
    if (keys.has('w')) throttle+=1;
    if (keys.has('s')) throttle-=1;
    return {bank,pitch,throttle,boost:keys.has('shift'),
      brake:keys.has(' ')};
  }

  function checkRing(prev){
    const ring=World.RINGS[state.nextRing];
    if (!ring) return;
    const p=state.plane;
    const crossed=(prev.z-ring.z)*(p.z-ring.z)<=0 && Math.abs(p.z-ring.z)<70;
    const radial=Math.hypot(p.x-ring.x,p.y-ring.y);
    if (crossed && radial<ring.radius){
      state.ringsDone.add(ring.id); state.nextRing++;
      const centre=1-radial/ring.radius;
      const points=200+Math.round(centre*200);
      state.bestRing=Math.max(state.bestRing,points);
      state.score+=points;
      burst(ring.x,ring.y,ring.z,'#ffd27a');
      Sound.ring();
      toast('◎ Ring! +'+points+(centre>0.72?' — tepat di tengah!':''));
      refreshObjective();
    } else if (crossed && radial<ring.radius*1.9 && prev.z<ring.z){
      toast('Ring terlewat — putar balik, ring tetap menunggu');
    }
  }
  function onStrip(strip){
    const p=state.plane, dx=p.x-strip.x, dz=p.z-strip.z;
    const along=dx*Math.sin(strip.heading)+dz*Math.cos(strip.heading);
    const across=dx*Math.cos(strip.heading)-dz*Math.sin(strip.heading);
    return Math.abs(along)<strip.length/2 && Math.abs(across)<strip.width/2+16;
  }
  function checkDelivery(){
    const p=state.plane;
    if (state.activeStrip<0 || p.airborne || p.speed>17) return;
    const strip=World.STRIPS[state.activeStrip];
    if (!onStrip(strip)) return;
    const smooth=Math.max(0,1-Math.abs(state.touchdownVy)/11);
    const points=600+Math.round(smooth*500)+Math.round(p.fuel*2);
    state.score+=points; state.landings.push(points);
    state.delivered++; p.fuel=100; p.hull=Math.min(100,p.hull+35);
    burst(p.x,16,p.z,'#8fe3a0',34); Sound.bell();
    toast('✉ Terkirim ke '+strip.name+'! +'+points+' · bahan bakar penuh');
    refreshObjective();
    if (state.delivered>=3){
      state.score+=Math.max(0,Math.round(state.mistLeft)*4);
      finish(true,'Tiga pulau menerima suratnya, dan Layang Pagi pulang '+
        'menembus cahaya pertama. Bonus kabut ditambahkan ke skor.');
    } else {
      toast('Sack berikutnya dimuat — throttle W, hidung naik, lepas landas!');
    }
  }

  function step(dt){
    state.time+=dt;
    if (state.frozen) return;   // screenshot pose: hold the composed frame
    if (state.mode!=='playing' || state.paused) return;
    state.elapsed+=dt; state.mistLeft-=dt;
    if (state.mistLeft<=0){
      finish(false,'Mist menelan kepulauan. Surat yang belum terkirim '+
        'menunggu fajar berikutnya.'); return;
    }
    const windA=1.1+Math.sin(state.time*0.05)*0.7;
    const wind={x:Math.sin(windA)*3.2,z:Math.cos(windA)*1.4};
    state.windLabel=['utara','timur laut','timur','tenggara']
      [Math.floor(((windA*180/Math.PI)+360)%360/90)]+' 3 m/s';
    const prev={...state.plane};
    const event=Aircraft.step(state.plane,readInput(),dt,wind);
    if (event==='touchdown'){
      state.touchdownVy=prev.vy; Sound.splash();
      toast(state.activeStrip>=0?'Sentuh air — rem Space, berhenti di jalur':
        'Mendarat di air — throttle untuk lepas landas lagi');
    }
    if (event==='liftoff') toast('Mengudara lagi');
    if (event==='crash'||event==='grounded'){
      Sound.thud(); state.score=Math.max(0,state.score-150);
      toast('Benturan! Lambung '+Math.max(0,Math.round(state.plane.hull))+'%');
    }
    if (event==='wrecked'){
      finish(false,'Lambung Layang Pagi rusak di karang. Perahu nelayan '+
        'menjemput kurir dan sack suratnya.'); return;
    }
    if (state.plane.fuel<=0 && !state.plane.airborne && state.plane.speed<3){
      finish(false,'Bahan bakar habis di tengah laguna — thermal dan '+
        'pendaratan pengisian adalah teman kurir.'); return;
    }
    if (state.plane.stalled && !prev.stalled) Sound.stall();
    checkRing(prev); checkDelivery();
    for(const pt of state.particles){
      pt.x+=pt.vx*dt; pt.y+=pt.vy*dt; pt.z+=pt.vz*dt; pt.vy-=9*dt; pt.life-=dt*0.8;
    }
    state.particles=state.particles.filter(pt=>pt.life>0);
    Sound.update(state.plane,true);
  }

  let last=performance.now();
  function frame(now){
    const dt=Math.min(0.05,(now-last)/1000); last=now;
    step(dt);
    Render.draw(ctx,W,H,{plane:state.plane,time:state.time,mode:state.camera,
      nextRing:state.activeStrip>=0?-1:state.nextRing,
      activeStrip:state.activeStrip,
      ringsDone:state.ringsDone,particles:state.particles});
    if (state.mode!=='menu') Hud.draw(ctx,W,H,state);
    requestAnimationFrame(frame);
  }

  addEventListener('keydown',e=>{
    const k=e.key.toLowerCase(); keys.add(k);
    if (['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k))
      e.preventDefault();
    if (k==='c') state.camera=state.camera==='chase'?'cockpit':'chase';
    if (k==='p' && state.mode==='playing') state.paused=!state.paused;
    if (k==='m') toast(Sound.toggleMute()?'Suara mati':'Suara menyala');
    if (k==='enter' && state.mode!=='playing') start();
  });
  addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
  canvas.addEventListener('pointermove',e=>{
    const r=canvas.getBoundingClientRect();
    mouse={x:((e.clientX-r.left)/r.width-0.5)*2,
           y:((e.clientY-r.top)/r.height-0.5)*2,active:true};
  });
  canvas.addEventListener('pointerleave',()=>mouse.active=false);

  function start(){
    Sound.ensure(); reset();
    $('brief').classList.add('hidden'); $('debrief').classList.add('hidden');
    toast('Leg 1 — ikuti ring kuningan ke Pulau Serai');
  }
  $('launch').addEventListener('click',start);
  $('again').addEventListener('click',start);

  // Deterministic screenshot poses (?shot=cover|cockpit|landing): real
  // gameplay state, posed so the route, ring and strip read at a glance.
  const shot=new URLSearchParams(location.search).get('shot');
  if (shot){
    reset(); state.frozen=true; $('brief').classList.add('hidden');
    const p=state.plane;
    if (shot==='cover'){
      Object.assign(p,{x:66,y:202,z:442,heading:0.08,pitch:0.03,roll:-0.14,
        speed:58,throttle:0.72,fuel:88});
      state.score=450; state.elapsed=74; state.mistLeft=286;
      state.ringsDone=new Set([0]); state.nextRing=1; refreshObjective();
    } else if (shot==='cockpit'){
      state.camera='cockpit';
      Object.assign(p,{x:1152,y:308,z:2146,heading:0.30,pitch:0.02,roll:0.10,
        speed:64,throttle:0.78,fuel:71,vy:6,inThermal:true});
      state.score=1750; state.elapsed=196; state.mistLeft=164;
      state.ringsDone=new Set([0,1,2,3,4]); state.delivered=1;
      state.nextRing=5; refreshObjective();
    } else if (shot==='landing'){
      Object.assign(p,{x:1009,y:58,z:1585,heading:2.36,pitch:-0.06,roll:0.04,
        speed:38,throttle:0.32,fuel:63,vy:-4});
      state.score=1250; state.elapsed=158; state.mistLeft=202;
      state.ringsDone=new Set([0,1,2,3]); state.nextRing=4; refreshObjective();
    } else if (shot==='thermal'){
      Object.assign(p,{x:252,y:300,z:962,heading:0.48,pitch:0.08,roll:-0.30,
        speed:52,throttle:0.4,fuel:79,inThermal:true,vy:11});
      state.score=900; state.elapsed=121; state.mistLeft=239;
      state.ringsDone=new Set([0,1]); state.nextRing=2; refreshObjective();
    }
  } else refreshObjective();
  requestAnimationFrame(frame);
})();

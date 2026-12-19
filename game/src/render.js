'use strict';
/* Chase / cockpit renderer: a hand-rolled perspective projection over a
   terraced-island mesh, dawn sea, brass mail rings and a drawn seaplane.
   Everything is vector paint — the game ships no image assets. */
const Render = (() => {
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const lerp=(a,b,t)=>a+(b-a)*t;
  function mix(c1,c2,t){
    return `rgb(${c1.map((v,i)=>Math.round(lerp(v,c2[i],t))).join(',')})`;
  }
  const FOG=[244,178,128];

  function makeCamera(plane, mode){
    const back = mode==='cockpit' ? -4 : 58;
    const up = mode==='cockpit' ? 4.5 : 17;
    return {
      x: plane.x - Math.sin(plane.heading)*back,
      y: plane.y + up,
      z: plane.z - Math.cos(plane.heading)*back,
      heading: plane.heading, pitch: plane.pitch, roll: plane.roll,
    };
  }
  function projector(cam, W, H){
    const sinH=Math.sin(cam.heading), cosH=Math.cos(cam.heading);
    const focal=H*0.92, cx=W/2, horizon=H*0.46 + cam.pitch*H*0.55;
    const tilt=-cam.roll*0.5, ct=Math.cos(tilt), st=Math.sin(tilt);
    return function project(x,y,z){
      const dx=x-cam.x, dz=z-cam.z;
      const fwd=dx*sinH+dz*cosH, right=dx*cosH-dz*sinH;
      if (fwd<6) return null;
      let sx=cx + right/fwd*focal;
      let sy=horizon + (cam.y-y)/fwd*focal;
      const ox=sx-cx, oy=sy-H*0.52;
      sx=cx+ox*ct-oy*st; sy=H*0.52+ox*st+oy*ct;
      return {x:sx,y:sy,fwd,scale:focal/fwd};
    };
  }

  function drawSky(ctx,W,H,plane,time){
    const g=ctx.createLinearGradient(0,0,0,H*0.72);
    g.addColorStop(0,'#274b73'); g.addColorStop(0.42,'#7d7fa8');
    g.addColorStop(0.72,'#e99a6c'); g.addColorStop(1,'#ffc98a');
    ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
    // Rising sun, fixed in the east: it swings as you turn.
    const rel=Aircraft.wrapAngle(Math.PI/2-plane.heading);
    if (Math.abs(rel)<1.5){
      const sx=W/2+Math.tan(rel)*W*0.62, sy=H*0.44;
      const glow=ctx.createRadialGradient(sx,sy,4,sx,sy,230);
      glow.addColorStop(0,'rgba(255,236,180,0.95)');
      glow.addColorStop(0.18,'rgba(255,190,110,0.55)');
      glow.addColorStop(1,'rgba(255,170,90,0)');
      ctx.fillStyle=glow; ctx.fillRect(sx-240,sy-240,480,480);
      ctx.fillStyle='#fff3cf'; ctx.beginPath(); ctx.arc(sx,sy,30,0,7); ctx.fill();
    }
    // Dawn cloud bands, drifting slowly.
    ctx.fillStyle='rgba(255,214,178,0.27)';
    for(let i=0;i<9;i++){
      const seed=i*173.3, drift=(time*3+i*90)%(W+420)-210;
      const cx=((seed+drift)%(W+420)), cy=H*(0.06+ (i%4)*0.055);
      const w=42+(i%3)*30;
      ctx.beginPath();
      ctx.ellipse(cx,cy,w,13+(i%3)*5,0,0,7);
      ctx.ellipse(cx+w*0.4,cy+7,w*0.6,10,0,0,7);
      ctx.fill();
    }
  }

  function terrainColor(h, bench, dist){
    let c;
    if (h<7) c=[232,203,146];                       // sand
    else if (h<70) c=bench?[126,172,76]:[88,140,70];
    else if (h<170) c=bench?[201,180,88]:[70,128,66]; // gold paddies / forest
    else if (h<260) c=[52,104,60];
    else c=[128,112,96];                             // rocky crown
    const fog=clamp((dist-700)/2400,0,0.78);
    return mix(c,FOG,fog);
  }

  function drawTerrain(ctx,W,H,cam,project,plane){
    // Sea first: dawn teal with a sun-glitter lane.
    const horizon=H*0.46+plane.pitch*H*0.55;
    const sea=ctx.createLinearGradient(0,horizon,0,H);
    sea.addColorStop(0,'#d9906a'); sea.addColorStop(0.14,'#4d8a8b');
    sea.addColorStop(1,'#173f4d');
    ctx.fillStyle=sea; ctx.fillRect(0,Math.max(0,horizon),W,H);
    ctx.strokeStyle='rgba(255,225,170,0.26)'; ctx.lineWidth=2;
    for(let i=0;i<22;i++){
      const y=horizon+14+i*i*0.55; if(y>H) break;
      const w=24+i*13, x=W*0.62+Math.sin(i*7.3)*34*(i/8);
      ctx.beginPath(); ctx.moveTo(x-w/2,y); ctx.lineTo(x+w/2,y); ctx.stroke();
    }
    // Island mesh around the aircraft, far quads first.
    const step=92, R=2500;
    const gx=Math.round(plane.x/step)*step, gz=Math.round(plane.z/step)*step;
    const quads=[];
    for(let x=gx-R;x<gx+R;x+=step) for(let z=gz-R;z<gz+R;z+=step){
      const cxp=x+step/2, czp=z+step/2;
      const h=World.terrainHeight(cxp,czp);
      if (h<0.5) continue;
      const dx=cxp-cam.x, dz=czp-cam.z;
      const fwd=dx*Math.sin(cam.heading)+dz*Math.cos(cam.heading);
      if (fwd<20) continue;
      quads.push({x,z,h,fwd,dist:Math.hypot(dx,dz),
        bench:World.isTerraceBench(cxp,czp)});
    }
    quads.sort((a,b)=>b.fwd-a.fwd);
    for(const q of quads){
      const pts=[[q.x,q.z],[q.x+step,q.z],[q.x+step,q.z+step],[q.x,q.z+step]]
        .map(([x,z])=>project(x,Math.max(0,World.terrainHeight(x,z)),z));
      if (pts.some(p=>!p)) continue;
      ctx.fillStyle=terrainColor(q.h+(((q.x*7+q.z*13)%23)-11),q.bench,q.dist);
      ctx.beginPath(); ctx.moveTo(pts[0].x,pts[0].y);
      for(let i=1;i<4;i++) ctx.lineTo(pts[i].x,pts[i].y);
      ctx.closePath(); ctx.fill();
      if (q.bench && q.dist<1500){
        ctx.strokeStyle='rgba(70,90,40,0.35)'; ctx.lineWidth=1; ctx.stroke();
      }
    }
  }

  function drawStrip(ctx,project,strip,active,time){
    const sinH=Math.sin(strip.heading), cosH=Math.cos(strip.heading);
    const corner=(along,across)=>project(
      strip.x+sinH*along+cosH*across, 1.5,
      strip.z+cosH*along-sinH*across);
    const pts=[corner(-strip.length/2,-strip.width/2),
      corner(strip.length/2,-strip.width/2), corner(strip.length/2,strip.width/2),
      corner(-strip.length/2,strip.width/2)];
    if (pts.some(p=>!p)) return;
    ctx.fillStyle=active?'rgba(255,214,140,0.34)':'rgba(190,220,215,0.20)';
    ctx.beginPath(); ctx.moveTo(pts[0].x,pts[0].y);
    pts.slice(1).forEach(p=>ctx.lineTo(p.x,p.y)); ctx.closePath(); ctx.fill();
    ctx.strokeStyle=active?'#ffd27a':'rgba(255,247,232,0.6)';
    ctx.lineWidth=active?3:2; ctx.stroke();
    // Centre dashes + threshold chevrons.
    ctx.strokeStyle='rgba(255,255,255,0.85)';
    for(let i=-4;i<=4;i++){
      const a=corner(i*strip.length/10-16,0), b=corner(i*strip.length/10+16,0);
      if(a&&b){ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();}
    }
    if (active){
      const mid=project(strip.x,26+Math.sin(time*2.4)*4,strip.z);
      if (mid){ ctx.fillStyle='#ffd27a'; ctx.font='700 15px Verdana';
        ctx.textAlign='center'; ctx.fillText('▼ '+strip.name,mid.x,mid.y); }
    }
  }

  function drawRing(ctx,project,ring,isNext,time,plane){
    // Ring faces the route direction: sample its circle in 3D.
    const pts=[];
    for(let i=0;i<=28;i++){
      const a=i/28*Math.PI*2;
      // Circle in the plane perpendicular to travel (roughly east-west here):
      const p=project(ring.x+Math.cos(a)*ring.radius,
                      ring.y+Math.sin(a)*ring.radius, ring.z);
      if(!p) return; pts.push(p);
    }
    const dist=Math.hypot(plane.x-ring.x,plane.y-ring.y,plane.z-ring.z);
    ctx.lineWidth=clamp(900/dist,2,11);
    ctx.strokeStyle=isNext?'#ffcf5e':'rgba(255,207,94,0.38)';
    ctx.shadowColor=isNext?'rgba(255,170,40,0.9)':'transparent';
    ctx.shadowBlur=isNext?18:0;
    ctx.beginPath(); pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));
    ctx.stroke(); ctx.shadowBlur=0;
    if (isNext){
      const top=project(ring.x,ring.y+ring.radius+26+Math.sin(time*3)*5,ring.z);
      if(top){ ctx.fillStyle='#ffe9b0'; ctx.font='700 16px Verdana';
        ctx.textAlign='center';
        ctx.fillText('✉ '+Math.round(dist)+' m',top.x,top.y); }
    }
  }

  function drawObjects(ctx,project,plane,time){
    const items=[];
    const push=(kind,o)=>{ const p=project(o.x,o.y||0,o.z);
      if(p && p.fwd<2400) items.push({kind,o,p}); };
    World.HOUSES.forEach(o=>push('house',o));
    World.TREES.forEach(o=>push('tree',o));
    World.BOATS.forEach(o=>push('boat',{...o,y:0}));
    World.LANTERNS.forEach(o=>push('lantern',o));
    items.sort((a,b)=>b.p.fwd-a.p.fwd);
    for(const {kind,o,p} of items){
      const s=p.scale;
      if (kind==='tree'){
        if (s<0.02) continue;
        ctx.strokeStyle='#5b4226'; ctx.lineWidth=Math.max(1,s*0.5);
        ctx.beginPath(); ctx.moveTo(p.x,p.y); ctx.lineTo(p.x,p.y-s*7); ctx.stroke();
        ctx.fillStyle=o.palm?'#3f9150':'#2c6e3e';
        ctx.beginPath(); ctx.arc(p.x,p.y-s*9,Math.max(1.5,s*4.6),0,7); ctx.fill();
      } else if (kind==='house'){
        const w=Math.max(2,s*11*o.s), h=Math.max(1.5,s*7*o.s);
        ctx.fillStyle='#f2e3c2'; ctx.fillRect(p.x-w/2,p.y-h,w,h);
        ctx.fillStyle='#a8502e'; ctx.beginPath();
        ctx.moveTo(p.x-w*0.62,p.y-h); ctx.lineTo(p.x,p.y-h*1.75);
        ctx.lineTo(p.x+w*0.62,p.y-h); ctx.closePath(); ctx.fill();
        ctx.fillStyle='rgba(255,196,92,0.95)';
        ctx.fillRect(p.x-w*0.16,p.y-h*0.62,w*0.3,h*0.34); // lit window
      } else if (kind==='boat'){
        const w=Math.max(2,s*16);
        ctx.fillStyle='#6e4426'; ctx.beginPath();
        ctx.moveTo(p.x-w/2,p.y); ctx.lineTo(p.x+w/2,p.y);
        ctx.lineTo(p.x+w*0.32,p.y+Math.max(1,s*2.4));
        ctx.lineTo(p.x-w*0.32,p.y+Math.max(1,s*2.4)); ctx.closePath(); ctx.fill();
        if(o.sail){ ctx.fillStyle='rgba(255,244,214,0.92)'; ctx.beginPath();
          ctx.moveTo(p.x,p.y); ctx.lineTo(p.x,p.y-Math.max(3,s*15));
          ctx.lineTo(p.x+w*0.42,p.y); ctx.closePath(); ctx.fill(); }
      } else if (kind==='lantern'){
        const r=clamp(s*1.7,1,6)*(1+0.18*Math.sin(time*4+o.x));
        ctx.fillStyle='#ffc45c'; ctx.shadowColor='#ff9d3c'; ctx.shadowBlur=10;
        ctx.beginPath(); ctx.arc(p.x,p.y-s*3,r,0,7); ctx.fill(); ctx.shadowBlur=0;
      }
    }
    // Bukit Angin lighthouse: striped tower, rotating dawn beam.
    const lh=World.LIGHTHOUSE, lp=project(lh.x,lh.y,lh.z);
    if (lp && lp.fwd<3200){
      const hgt=Math.max(6,lp.scale*46), wid=Math.max(2,lp.scale*7);
      for(let i=0;i<4;i++){
        ctx.fillStyle=i%2?'#d8402e':'#f6e7c4';
        ctx.fillRect(lp.x-wid/2,lp.y-hgt*(i+1)/4,wid,hgt/4);
      }
      ctx.fillStyle='#ffd27a'; ctx.shadowColor='#ffb347'; ctx.shadowBlur=16;
      ctx.beginPath(); ctx.arc(lp.x,lp.y-hgt-3,Math.max(2,lp.scale*3),0,7); ctx.fill();
      ctx.shadowBlur=0;
      ctx.fillStyle='rgba(255,220,150,0.20)'; ctx.beginPath();
      ctx.moveTo(lp.x,lp.y-hgt-3);
      ctx.lineTo(lp.x+Math.cos(time*0.7)*lp.scale*260,lp.y-hgt+lp.scale*26);
      ctx.lineTo(lp.x+Math.cos(time*0.7)*lp.scale*260,lp.y-hgt-lp.scale*34);
      ctx.closePath(); ctx.fill();
    }
    // Thermals: rising gold motes in a slow spiral.
    for(const t of World.THERMALS){
      for(let i=0;i<14;i++){
        const a=time*0.9+i*2.4, yy=((time*26+i*37)%330);
        const p=project(t.x+Math.cos(a)*t.r*0.55*(1-yy/520), yy+8,
                        t.z+Math.sin(a)*t.r*0.55*(1-yy/520));
        if(!p) continue;
        ctx.fillStyle='rgba(255,220,150,0.55)';
        ctx.beginPath(); ctx.arc(p.x,p.y,clamp(p.scale*0.9,0.8,4),0,7); ctx.fill();
      }
    }
  }

  function drawSeaplane(ctx,W,H,plane,time){
    const cx=W/2, cy=H*0.66+Math.sin(time*2.1)*3;
    ctx.save(); ctx.translate(cx,cy); ctx.rotate(-plane.roll*0.72);
    const bob=1+Math.sin(time*3)*0.004; ctx.scale(bob,bob);
    // Spray behind the floats when skimming.
    if (plane.spray>0.05){
      ctx.fillStyle='rgba(240,252,255,0.75)';
      for(let i=0;i<26;i++){
        const sx=(i%2?1:-1)*(46+((i*37)%70)), sy=64+((i*23)%34);
        ctx.beginPath(); ctx.arc(sx,sy,3+(i%4)*2,0,7); ctx.fill();
      }
    }
    // Main wing (high-wing mail plane), teal with cream tips.
    const wing=ctx.createLinearGradient(-235,0,235,0);
    wing.addColorStop(0,'#f3e2b8'); wing.addColorStop(0.14,'#17706a');
    wing.addColorStop(0.5,'#1d8a80'); wing.addColorStop(0.86,'#17706a');
    wing.addColorStop(1,'#f3e2b8');
    ctx.fillStyle=wing; ctx.beginPath();
    ctx.moveTo(-238,-26); ctx.quadraticCurveTo(0,-46,238,-26);
    ctx.lineTo(224,-4); ctx.quadraticCurveTo(0,-20,-224,-4);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle='rgba(10,40,40,0.5)'; ctx.lineWidth=2; ctx.stroke();
    // Wing struts down to the floats.
    ctx.strokeStyle='#0f4a46'; ctx.lineWidth=5;
    for(const s of [-1,1]){
      ctx.beginPath(); ctx.moveTo(s*150,-16); ctx.lineTo(s*62,58); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(s*58,-18); ctx.lineTo(s*62,58); ctx.stroke();
    }
    // Fuselage, seen from behind-above: cream spine, teal flanks.
    const body=ctx.createLinearGradient(-46,0,46,0);
    body.addColorStop(0,'#14655f'); body.addColorStop(0.5,'#f6e7c4');
    body.addColorStop(1,'#14655f');
    ctx.fillStyle=body; ctx.beginPath();
    ctx.moveTo(0,-58); ctx.quadraticCurveTo(44,-40,40,18);
    ctx.quadraticCurveTo(34,66,0,84); ctx.quadraticCurveTo(-34,66,-40,18);
    ctx.quadraticCurveTo(-44,-40,0,-58); ctx.fill(); ctx.stroke();
    // Cabin glass + pilot silhouette + red scarf fluttering.
    ctx.fillStyle='#20384a'; ctx.beginPath();
    ctx.ellipse(0,-34,25,17,0,0,7); ctx.fill();
    ctx.fillStyle='rgba(190,230,240,0.75)'; ctx.beginPath();
    ctx.ellipse(-8,-40,10,6,-0.5,0,7); ctx.fill();
    ctx.fillStyle='#7a4a2a'; ctx.beginPath(); ctx.arc(0,-30,9,0,7); ctx.fill();
    ctx.strokeStyle='#d8402e'; ctx.lineWidth=6; ctx.lineCap='round';
    ctx.beginPath(); ctx.moveTo(6,-26);
    ctx.quadraticCurveTo(30+Math.sin(time*9)*7,-14,44+Math.sin(time*11)*9,-2);
    ctx.stroke();
    // Mail satchel on the flank, brass clasp.
    ctx.fillStyle='#8a5a30'; ctx.fillRect(-40,16,20,26);
    ctx.fillStyle='#ffcf5e'; ctx.fillRect(-33,26,6,6);
    // Tailplane + fin with the dawn sun roundel.
    ctx.fillStyle='#17706a'; ctx.beginPath();
    ctx.moveTo(-96,66); ctx.quadraticCurveTo(0,54,96,66);
    ctx.lineTo(86,80); ctx.quadraticCurveTo(0,70,-86,80); ctx.closePath(); ctx.fill();
    ctx.fillStyle='#f3e2b8'; ctx.beginPath();
    ctx.moveTo(-7,84); ctx.lineTo(0,34); ctx.lineTo(9,84); ctx.closePath(); ctx.fill();
    ctx.fillStyle='#ff9d3c'; ctx.beginPath(); ctx.arc(1,66,8,0,7); ctx.fill();
    // Twin floats.
    for(const s of [-1,1]){
      const fg=ctx.createLinearGradient(s*62-15,0,s*62+15,0);
      fg.addColorStop(0,'#c8b184'); fg.addColorStop(0.5,'#f6e7c4');
      fg.addColorStop(1,'#b89a68');
      ctx.fillStyle=fg; ctx.strokeStyle='rgba(90,64,32,0.65)'; ctx.lineWidth=2;
      ctx.beginPath();
      ctx.ellipse(s*62,74,15,30,0,0,7); ctx.fill(); ctx.stroke();
      ctx.fillStyle='#d8402e'; ctx.fillRect(s*62-15,52,30,7);
    }
    // Propeller blur disc ahead of the nose.
    ctx.fillStyle='rgba(30,30,30,0.16)'; ctx.beginPath();
    ctx.ellipse(0,-62,58,15,0,0,7); ctx.fill();
    ctx.restore();
  }

  function drawCockpit(ctx,W,H,plane,time){
    // Nose + spinning prop, then the lit instrument coaming.
    ctx.fillStyle='rgba(25,25,25,0.13)'; ctx.beginPath();
    ctx.ellipse(W/2,H*0.62,118,92,0,0,7); ctx.fill();
    ctx.strokeStyle='rgba(40,30,20,0.45)'; ctx.lineWidth=7;
    const a=time*38;
    ctx.beginPath(); ctx.moveTo(W/2-Math.cos(a)*112,H*0.62-Math.sin(a)*86);
    ctx.lineTo(W/2+Math.cos(a)*112,H*0.62+Math.sin(a)*86); ctx.stroke();
    const nose=ctx.createLinearGradient(W/2-90,0,W/2+90,0);
    nose.addColorStop(0,'#14655f'); nose.addColorStop(0.5,'#f6e7c4');
    nose.addColorStop(1,'#14655f');
    ctx.fillStyle=nose; ctx.beginPath();
    ctx.moveTo(W/2-92,H); ctx.quadraticCurveTo(W/2,H*0.50,W/2+92,H);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle='#ff9d3c'; ctx.beginPath();
    ctx.arc(W/2,H*0.70,17,0,7); ctx.fill();   // sun roundel on the cowling
    const dash=ctx.createLinearGradient(0,H*0.78,0,H);
    dash.addColorStop(0,'#3a2a1c'); dash.addColorStop(1,'#1d140d');
    ctx.fillStyle=dash; ctx.beginPath();
    ctx.moveTo(0,H); ctx.lineTo(0,H*0.86);
    ctx.quadraticCurveTo(W/2,H*0.72,W,H*0.86); ctx.lineTo(W,H);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle='rgba(255,179,71,0.5)'; ctx.lineWidth=2; ctx.stroke();
  }

  function draw(ctx,W,H,state){
    const {plane,time,mode,nextRing,activeStrip,particles}=state;
    const cam=makeCamera(plane,mode), project=projector(cam,W,H);
    drawSky(ctx,W,H,plane,time);
    drawTerrain(ctx,W,H,cam,project,plane);
    World.STRIPS.forEach((s,i)=>drawStrip(ctx,project,s,i===activeStrip,time));
    // Far rings first so the next ring paints on top.
    [...World.RINGS].sort((a,b)=>
      Math.hypot(plane.x-b.x,plane.z-b.z)-Math.hypot(plane.x-a.x,plane.z-a.z))
      .forEach(r=>{ if(!state.ringsDone.has(r.id) && r.id<=nextRing+2)
        drawRing(ctx,project,r,r.id===nextRing,time,plane); });
    drawObjects(ctx,project,plane,time);
    if (particles) for(const p of particles){
      const q=project(p.x,p.y,p.z); if(!q) continue;
      ctx.fillStyle=p.color; ctx.globalAlpha=Math.max(0,p.life);
      ctx.beginPath(); ctx.arc(q.x,q.y,clamp(q.scale*p.size,1,9),0,7); ctx.fill();
      ctx.globalAlpha=1;
    }
    if (mode==='cockpit') drawCockpit(ctx,W,H,plane,time);
    else drawSeaplane(ctx,W,H,plane,time);
    // Warm vignette to seat the dawn light.
    const v=ctx.createRadialGradient(W/2,H/2,H*0.42,W/2,H/2,H*0.95);
    v.addColorStop(0,'rgba(0,0,0,0)'); v.addColorStop(1,'rgba(20,10,30,0.34)');
    ctx.fillStyle=v; ctx.fillRect(0,0,W,H);
  }
  return { draw };
})();

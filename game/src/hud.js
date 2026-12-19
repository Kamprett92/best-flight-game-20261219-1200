'use strict';
/* Lit brass-and-glass instruments: compass tape, speed / altitude /
   vertical-speed dials, fuel and throttle bars, mission card, route map. */
const Hud = (() => {
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function panel(ctx,x,y,w,h){
    ctx.fillStyle='rgba(9,30,36,0.78)';
    ctx.strokeStyle='rgba(255,179,71,0.55)'; ctx.lineWidth=1.5;
    ctx.beginPath(); ctx.roundRect(x,y,w,h,12); ctx.fill(); ctx.stroke();
  }
  function dial(ctx,cx,cy,r,label,value,unit,frac,redFrom){
    ctx.fillStyle='#12262e'; ctx.strokeStyle='#c9973f'; ctx.lineWidth=3;
    ctx.beginPath(); ctx.arc(cx,cy,r,0,7); ctx.fill(); ctx.stroke();
    for(let i=0;i<=10;i++){
      const a=Math.PI*0.75+i/10*Math.PI*1.5;
      ctx.strokeStyle=i/10>=redFrom?'#ff6a4d':'#ffe9b0'; ctx.lineWidth=i%5?1.5:3;
      ctx.beginPath();
      ctx.moveTo(cx+Math.cos(a)*(r-7),cy+Math.sin(a)*(r-7));
      ctx.lineTo(cx+Math.cos(a)*(r-14),cy+Math.sin(a)*(r-14)); ctx.stroke();
    }
    const a=Math.PI*0.75+clamp(frac,0,1)*Math.PI*1.5;
    ctx.strokeStyle='#ffb347'; ctx.lineWidth=4; ctx.lineCap='round';
    ctx.beginPath(); ctx.moveTo(cx,cy);
    ctx.lineTo(cx+Math.cos(a)*(r-16),cy+Math.sin(a)*(r-16)); ctx.stroke();
    ctx.fillStyle='#fff7e8'; ctx.beginPath(); ctx.arc(cx,cy,5,0,7); ctx.fill();
    ctx.textAlign='center';
    ctx.fillStyle='#ffe9b0'; ctx.font='700 19px Verdana';
    ctx.fillText(value,cx,cy+r*0.52);
    ctx.fillStyle='#bcd6cb'; ctx.font='10px Verdana';
    ctx.fillText(label+' '+unit,cx,cy+r*0.52+15);
  }
  function compass(ctx,W,plane){
    const w=380,x=W/2-w/2,y=16;
    panel(ctx,x,y,w,46);
    const deg=Math.round(((plane.heading*180/Math.PI)%360+360)%360)%360;
    ctx.save(); ctx.beginPath(); ctx.roundRect(x+4,y+4,w-8,38,9); ctx.clip();
    ctx.textAlign='center';
    for(let d=-60;d<=60;d+=5){
      const px=W/2+d*3.1;
      ctx.fillStyle='rgba(255,247,232,0.75)';
      ctx.fillRect(px-1,y+36,2,6);
    }
    const first=Math.ceil((deg-60)/15)*15;
    for(let h=first;h<=deg+60;h+=15){
      const heading=((h%360)+360)%360, px=W/2+(h-deg)*3.1;
      const cardinal={0:'N',45:'NE',90:'E',135:'SE',180:'S',225:'SW',270:'W',315:'NW'}[heading];
      ctx.fillStyle=cardinal?'#ffd27a':'rgba(255,247,232,0.85)';
      ctx.font=cardinal?'700 16px Verdana':'11px Verdana';
      ctx.fillText(cardinal||String(heading/10),px,y+30);
    }
    ctx.restore();
    ctx.fillStyle='#ff9d3c'; ctx.beginPath();
    ctx.moveTo(W/2-8,y+2); ctx.lineTo(W/2+8,y+2); ctx.lineTo(W/2,y+14);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle='#fff7e8'; ctx.font='700 13px Verdana'; ctx.textAlign='left';
    ctx.fillText('HDG '+String(Math.round(deg)).padStart(3,'0')+'°',x+w+12,y+30);
  }
  function bar(ctx,x,y,w,label,frac,color){
    ctx.fillStyle='#bcd6cb'; ctx.font='700 10px Verdana'; ctx.textAlign='left';
    ctx.fillText(label,x,y-4);
    ctx.fillStyle='rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.roundRect(x,y,w,10,5); ctx.fill();
    ctx.fillStyle=color;
    ctx.beginPath(); ctx.roundRect(x,y,w*clamp(frac,0,1),10,5); ctx.fill();
  }
  function minimap(ctx,W,H,state){
    const w=196,h=196,x=W-w-18,y=H-h-18;
    panel(ctx,x,y,w,h);
    const sx=v=>x+14+(v+2600)/5600*(w-28);
    const sz=v=>y+h-14-(v+1100)/7600*(h-28);
    ctx.fillStyle='rgba(77,138,139,0.5)';
    ctx.beginPath(); ctx.roundRect(x+6,y+6,w-12,h-12,9); ctx.fill();
    for(const isle of World.ISLANDS){
      ctx.fillStyle='#5d9a52'; ctx.beginPath();
      ctx.ellipse(sx(isle.x),sz(isle.z),isle.r/5600*(w-28),isle.r/7600*(h-28),0,0,7);
      ctx.fill();
    }
    ctx.strokeStyle='rgba(255,207,94,0.8)'; ctx.lineWidth=1.6; ctx.setLineDash([4,4]);
    ctx.beginPath();
    World.RINGS.forEach((r,i)=>i?ctx.lineTo(sx(r.x),sz(r.z)):ctx.moveTo(sx(r.x),sz(r.z)));
    ctx.stroke(); ctx.setLineDash([]);
    World.RINGS.forEach(r=>{
      ctx.fillStyle=state.ringsDone.has(r.id)?'#8fe3a0':
        (r.id===state.nextRing?'#ffd27a':'rgba(255,247,232,0.55)');
      ctx.beginPath(); ctx.arc(sx(r.x),sz(r.z),r.id===state.nextRing?5:3,0,7); ctx.fill();
    });
    World.STRIPS.forEach((s,i)=>{
      ctx.fillStyle=i===state.activeStrip?'#ffb347':'#d8efe6';
      ctx.fillRect(sx(s.x)-6,sz(s.z)-2,12,4);
    });
    const p=state.plane;
    ctx.save(); ctx.translate(sx(p.x),sz(p.z)); ctx.rotate(p.heading);
    ctx.fillStyle='#fff7e8'; ctx.beginPath();
    ctx.moveTo(0,-9); ctx.lineTo(6,7); ctx.lineTo(0,3); ctx.lineTo(-6,7);
    ctx.closePath(); ctx.fill(); ctx.restore();
    ctx.fillStyle='#ffe9b0'; ctx.font='700 10px Verdana'; ctx.textAlign='left';
    ctx.fillText('PETA RUTE',x+12,y+20);
  }
  function draw(ctx,W,H,state){
    const p=state.plane;
    compass(ctx,W,p);
    // Mission card, top-left.
    panel(ctx,18,16,308,104);
    ctx.textAlign='left';
    ctx.fillStyle='#ffb347'; ctx.font='700 11px Verdana';
    ctx.fillText('LAYANG PAGI · RUTE FAJAR',36,40);
    ctx.fillStyle='#fff7e8'; ctx.font='700 18px Georgia';
    ctx.fillText(state.objective,36,66);
    ctx.fillStyle='#cfe3da'; ctx.font='12.5px Verdana';
    ctx.fillText(state.objectiveDetail,36,88);
    ctx.fillText('✉ '+state.delivered+'/3 terkirim   ◎ '+state.ringsDone.size+
      '/'+World.RINGS.length+' ring',36,108);
    // Score card, top-right.
    panel(ctx,W-226,16,208,104);
    ctx.fillStyle='#ffb347'; ctx.font='700 11px Verdana';
    ctx.fillText('SKOR KURIR',W-208,40);
    ctx.fillStyle='#fff7e8'; ctx.font='700 32px Georgia';
    ctx.fillText(state.score.toLocaleString('en-US'),W-208,74);
    ctx.fillStyle='#cfe3da'; ctx.font='12.5px Verdana';
    const mm=Math.floor(state.elapsed/60), ss=Math.floor(state.elapsed%60);
    ctx.fillText('Waktu '+mm+':'+String(ss).padStart(2,'0')+
      '   Mist '+Math.max(0,Math.ceil(state.mistLeft))+'s',W-208,98);
    // Instrument cluster, bottom-left / centre.
    dial(ctx,86,H-86,62,'SPEED',Math.round(p.speed*3.6),'km/h',p.speed/95,0.88);
    dial(ctx,226,H-86,62,'ALT',Math.round(p.y),'m',p.y/650,0.92);
    dial(ctx,366,H-86,62,'CLIMB',(p.vy>=0?'+':'')+p.vy.toFixed(0),'m/s',
      (p.vy+18)/42,0.9);
    panel(ctx,448,H-140,190,108);
    bar(ctx,466,H-104,154,'BAHAN BAKAR',p.fuel/100,p.fuel<22?'#ff6a4d':'#ffb347');
    bar(ctx,466,H-66,154,'THROTTLE',p.throttle,'#7fd4c1');
    ctx.fillStyle=p.inThermal?'#ffd27a':'#8fb3a8'; ctx.font='700 11px Verdana';
    ctx.fillText(p.inThermal?'▲ THERMAL — naik gratis!':
      (p.stalled?'⚠ STALL — turunkan hidung!':'Angin '+state.windLabel),466,H-42);
    if (p.fuel<22 && state.mode==='playing'){
      ctx.fillStyle='#ff8a6a'; ctx.font='700 13px Verdana'; ctx.textAlign='center';
      ctx.fillText('⚠ BAHAN BAKAR RENDAH — antar & isi ulang di jalur lampion',W/2,92);
    }
    minimap(ctx,W,H,state);
    if (state.paused){
      ctx.fillStyle='rgba(6,20,26,0.55)'; ctx.fillRect(0,0,W,H);
      ctx.fillStyle='#fff7e8'; ctx.font='700 44px Georgia'; ctx.textAlign='center';
      ctx.fillText('Jeda — P untuk lanjut',W/2,H/2);
    }
  }
  return { draw };
})();

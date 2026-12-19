'use strict';
/* Procedural sound: radial-engine hum, slipstream wind, ring chime,
   delivery bell and water spray — all WebAudio, no files. */
const Sound = (() => {
  let ctx=null, engine=null, engineGain=null, windGain=null, muted=false;
  function ensure(){
    if (ctx) { if (ctx.state==='suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    engine = ctx.createOscillator(); engine.type='sawtooth';
    const low = ctx.createBiquadFilter(); low.type='lowpass'; low.frequency.value=420;
    engineGain = ctx.createGain(); engineGain.gain.value=0;
    engine.connect(low).connect(engineGain).connect(ctx.destination);
    engine.start();
    // Wind: looping filtered noise.
    const len = ctx.sampleRate*2, buf = ctx.createBuffer(1,len,ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i=0;i<len;i++) data[i]=Math.random()*2-1;
    const src = ctx.createBufferSource(); src.buffer=buf; src.loop=true;
    const band = ctx.createBiquadFilter(); band.type='bandpass'; band.frequency.value=900;
    windGain = ctx.createGain(); windGain.gain.value=0;
    src.connect(band).connect(windGain).connect(ctx.destination); src.start();
  }
  function update(plane, playing){
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    engine.frequency.setTargetAtTime(52 + plane.throttle*66 + plane.speed*0.35, t, 0.08);
    engineGain.gain.setTargetAtTime(playing ? 0.035+plane.throttle*0.05 : 0, t, 0.1);
    windGain.gain.setTargetAtTime(playing ? Math.min(0.09, plane.speed/900) : 0, t, 0.15);
  }
  function tone(freq, dur, type='sine', gain=0.12, when=0){
    if (!ctx || muted) return;
    const o=ctx.createOscillator(), g=ctx.createGain(), t=ctx.currentTime+when;
    o.type=type; o.frequency.value=freq;
    g.gain.setValueAtTime(gain,t); g.gain.exponentialRampToValueAtTime(0.001,t+dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t+dur+0.02);
  }
  return {
    ensure, update,
    ring(){ tone(880,0.5); tone(1318,0.65,'sine',0.1,0.09); },
    bell(){ tone(1568,0.9,'triangle',0.14); tone(2093,0.8,'sine',0.07,0.12); },
    thud(){ tone(72,0.35,'sine',0.22); },
    splash(){ tone(320,0.25,'triangle',0.06); tone(210,0.3,'triangle',0.05,0.07); },
    stall(){ tone(196,0.18,'square',0.045); tone(196,0.18,'square',0.045,0.22); },
    toggleMute(){ muted=!muted; if(engineGain) engineGain.gain.value=0;
      if(windGain) windGain.gain.value=0; return muted; },
  };
})();

'use strict';
/* The little mail seaplane: forgiving arcade flight model with real
   ingredients — bank-to-turn, pitch/speed energy trade, stall, thermals,
   crosswind gusts, fuel and a gentle water landing. */
const Aircraft = (() => {
  function fresh(){
    return {
      x:-140, y:128, z:-420, heading:0.06, pitch:0.02, roll:0,
      speed:46, throttle:0.62, vy:0, fuel:100, hull:100,
      airborne:true, stalled:false, inThermal:false, spray:0,
      distance:0, maxAlt:128,
    };
  }
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const wrapAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));

  function step(p, input, dt, wind){
    // Controls: mouse position or keys feed target bank / pitch.
    const targetRoll = clamp(input.bank, -1, 1) * 0.95;
    const targetPitch = clamp(input.pitch, -1, 1) * 0.42;
    p.roll += (targetRoll - p.roll) * Math.min(1, dt*3.4);
    p.pitch += (targetPitch - p.pitch) * Math.min(1, dt*2.6);
    p.throttle = clamp(p.throttle + input.throttle*dt*0.55, 0, 1);

    // Energy: throttle and boost push, drag and climbing bleed speed.
    const boost = input.boost && p.fuel>0 ? 15 : 0;
    const accel = p.throttle*17 + boost - 0.0042*p.speed*p.speed
                - Math.sin(p.pitch)*24 - (input.brake?11:0);
    p.speed = clamp(p.speed + accel*dt, 0, 96);
    p.stalled = p.speed < 24 && p.airborne;
    if (p.stalled) p.pitch -= dt*0.55;           // nose drops, as it should

    // Banked turn; a stalled wing barely answers.
    const turnAuthority = p.stalled ? 0.25 : 1;
    p.heading = wrapAngle(p.heading
      + Math.tan(p.roll) * 9.8 / Math.max(18,p.speed) * dt * turnAuthority * 2.1);

    // Vertical: flight path from pitch, sink when slow, lift in thermals.
    p.inThermal = false; let lift = 0;
    for (const t of World.THERMALS){
      const d = Math.hypot(p.x-t.x, p.z-t.z);
      if (d < t.r && p.y < 620){ lift = Math.max(lift, t.strength*(1-d/t.r)); }
    }
    if (lift > 2) p.inThermal = true;
    const sink = p.speed < 30 ? (30-p.speed)*0.55 : 0;
    // Ground effect over the lagoon cushions the last metres of a landing.
    const cushion = (p.y < 26 && World.terrainHeight(p.x,p.z) < 1) ? 2.2 : 0;
    const targetVy = Math.sin(p.pitch)*p.speed*0.82 - sink + lift + cushion;
    p.vy += (targetVy - p.vy) * Math.min(1, dt*2.2);

    const ground = Math.max(0, World.terrainHeight(p.x,p.z));
    const vx = Math.sin(p.heading)*Math.cos(p.pitch)*p.speed + wind.x;
    const vz = Math.cos(p.heading)*Math.cos(p.pitch)*p.speed + wind.z;
    p.x += vx*dt; p.z += vz*dt; p.y += p.vy*dt;
    p.distance += Math.hypot(vx,vz)*dt;
    p.maxAlt = Math.max(p.maxAlt, p.y);
    p.fuel = Math.max(0, p.fuel - dt*(0.32 + p.throttle*0.75 + (boost?1.1:0)));
    if (p.fuel<=0) p.throttle = Math.max(0, p.throttle - dt*0.4);

    // Surface contact: water is a runway, land is not.
    p.spray = Math.max(0, p.spray - dt*2);
    const overWater = World.terrainHeight(p.x,p.z) < 1;
    const floor = overWater ? 3.2 : ground + 3.2;
    let event = null;
    if (p.y <= floor){
      const hard = p.vy < -13 || Math.abs(p.roll) > 0.62;
      p.y = floor;
      if (overWater && !hard){
        if (p.airborne && p.speed>20) event = 'touchdown';
        p.airborne = p.speed > 34;
        p.vy = Math.max(0,p.vy); p.pitch *= 0.9; p.spray = Math.min(1,p.speed/55);
        p.speed = Math.max(0, p.speed - dt*(p.throttle>0.55?0:7));
        if (p.speed>36 && p.pitch>0.06){ p.airborne=true; event='liftoff'; }
      } else {
        // Damage only on the moment of contact, not every rolling frame.
        if (p.airborne){
          event = hard ? 'crash' : 'grounded';
          p.hull -= hard ? 46 : 12; p.speed *= 0.45;
          if (p.hull<=0) event='wrecked';
        }
        p.vy = 0; p.airborne=false;
        p.speed = Math.max(0, p.speed - dt*9);
      }
    } else if (p.y > floor + 6) p.airborne = true;
    return event;
  }
  return { fresh, step, clamp, wrapAngle };
})();

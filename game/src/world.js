'use strict';
/* LAYANG PAGI — the Terraced Isles: deterministic archipelago, mail route,
   thermals and water strips. No assets, everything is placed by formula. */
const World = (() => {
  const ISLANDS = [
    { name:'Pulau Serai',   x:0,     z:900,   r:760,  h:210, hue:96 },
    { name:'Teluk Lampion', x:1500,  z:2600,  r:880,  h:260, hue:82 },
    { name:'Bukit Angin',   x:-600,  z:4500,  r:980,  h:330, hue:74 },
    { name:'Karang Kecil',  x:-1700, z:1500,  r:520,  h:130, hue:104 },
    { name:'Puncak Kabut',  x:2100,  z:4300,  r:700,  h:380, hue:68 },
    { name:'Laguna Sunyi',  x:-2200, z:3600,  r:640,  h:150, hue:112 },
    { name:'Tanjung Emas',  x:900,   z:5800,  r:820,  h:240, hue:58 },
    { name:'Pulau Pelabuhan',x:-300, z:-700,  r:700,  h:120, hue:100 },
  ];
  // A seeded scatter so every flight (and screenshot) sees the same isles.
  function mulberry(seed){ return function(){ seed|=0; seed=seed+0x6D2B79F5|0;
    let t=Math.imul(seed^seed>>>15,1|seed); t=t+Math.imul(t^t>>>7,61|t)^t;
    return ((t^t>>>14)>>>0)/4294967296; }; }
  const rng = mulberry(20261219);

  function rawHeight(x,z){
    let h = -14;
    for (const isle of ISLANDS){
      const dx=x-isle.x, dz=z-isle.z;
      const d2=(dx*dx+dz*dz)/(isle.r*isle.r);
      if (d2<2.6) h += isle.h*Math.exp(-d2*1.55);
    }
    // Gentle ridging so slopes read as land, not cones.
    h += 9*Math.sin(x*0.004+1.7)*Math.cos(z*0.0034) + 5*Math.sin((x+z)*0.009);
    return h;
  }
  // Rice-terrace steps on the flanks: quantise mid heights into benches.
  function terrainHeight(x,z){
    const h = rawHeight(x,z);
    if (h<6 || h>250) return h;
    const step = 17, t = h/step, f = t-Math.floor(t);
    const bench = Math.floor(t) + Math.min(1, Math.max(0,(f-0.72)/0.28));
    return bench*step + (h-bench*step)*0.12;
  }
  function isTerraceBench(x,z){
    const h=rawHeight(x,z); if(h<10||h>240) return false;
    const f=(h/17)%1; return f<0.72;
  }

  // The dawn mail route: brass rings in order, three legs, a strip per leg.
  const RINGS = [
    // Leg 1 — harbour to Pulau Serai
    {x:-60,z:260,y:150},{x:120,z:760,y:205},{x:420,z:1250,y:250},
    {x:760,z:1680,y:230},
    // Leg 2 — across the strait to Teluk Lampion
    {x:1080,z:2050,y:285},{x:1330,z:2480,y:320},{x:1620,z:2920,y:275},
    {x:1280,z:3350,y:300},
    // Leg 3 — climb to Bukit Angin, then the long glide home
    {x:650,z:3720,y:360},{x:60,z:4080,y:420},{x:-480,z:4420,y:455},
    {x:-120,z:4950,y:380},{x:420,z:5450,y:300},
  ].map((r,i)=>({...r, id:i, leg: i<4?0:(i<8?1:2), radius:58}));

  const STRIPS = [
    { name:'Dermaga Serai',   x:1310, z:1280, heading:2.36, leg:0 },
    { name:'Teluk Lampion',   x:830,  z:3700, heading:0.52, leg:1 },
    { name:'Bukit Angin',     x:-330, z:6150, heading:0.79, leg:2 },
  ].map(s=>({...s, length:520, width:74}));

  const THERMALS = [
    {x:300,z:1050,r:190,strength:26},{x:1200,z:2300,r:210,strength:30},
    {x:300,z:3900,r:230,strength:34},{x:-900,z:3000,r:180,strength:24},
    {x:1900,z:3800,r:200,strength:28},{x:0,z:5200,r:220,strength:26},
  ];

  // Villages: lantern-lit houses clustered on each island's shore.
  const HOUSES = [], TREES = [], BOATS = [], LANTERNS = [];
  for (const isle of ISLANDS){
    const n = 16 + Math.floor(rng()*14);
    for (let i=0;i<n;i++){
      const a=rng()*Math.PI*2, rr=isle.r*(0.52+rng()*0.34);
      const x=isle.x+Math.cos(a)*rr, z=isle.z+Math.sin(a)*rr;
      const y=terrainHeight(x,z);
      if (y>4 && y<150) HOUSES.push({x,z,y,rot:rng()*Math.PI,s:0.8+rng()*0.7,
        warm:rng()});
    }
    for (let i=0;i<70;i++){
      const a=rng()*Math.PI*2, rr=isle.r*Math.sqrt(rng())*0.95;
      const x=isle.x+Math.cos(a)*rr, z=isle.z+Math.sin(a)*rr;
      const y=terrainHeight(x,z);
      if (y>8) TREES.push({x,z,y,s:0.7+rng()*1.1,palm:rng()<0.45});
    }
    for (let i=0;i<5;i++){
      const a=rng()*Math.PI*2, rr=isle.r*(1.08+rng()*0.35);
      BOATS.push({x:isle.x+Math.cos(a)*rr, z:isle.z+Math.sin(a)*rr,
        rot:rng()*Math.PI*2, sail:rng()<0.7});
    }
  }
  for (const s of STRIPS)
    for (let i=-4;i<=4;i++) for (const side of [-1,1]){
      const along=i*(s.length/9), across=side*(s.width/2+14);
      LANTERNS.push({
        x:s.x+Math.sin(s.heading)*along+Math.cos(s.heading)*across,
        z:s.z+Math.cos(s.heading)*along-Math.sin(s.heading)*across, y:2});
    }

  // Lighthouse on Bukit Angin: a dawn beacon the route climbs toward.
  const LIGHTHOUSE = { x:-600, z:4500, y:terrainHeight(-600,4500) };
  function nearestIsland(x,z){
    let best=ISLANDS[0], bd=1e18;
    for (const isle of ISLANDS){ const d=(x-isle.x)**2+(z-isle.z)**2;
      if(d<bd){bd=d;best=isle;} }
    return best;
  }
  return { ISLANDS, RINGS, STRIPS, THERMALS, HOUSES, TREES, BOATS, LANTERNS, LIGHTHOUSE,
           terrainHeight, rawHeight, isTerraceBench, nearestIsland };
})();

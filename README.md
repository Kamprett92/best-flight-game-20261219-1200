# best-flight-game-20261219-1200

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/Kamprett92/best-flight-game-20261219-1200/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/Kamprett92/best-flight-game-20261219-1200/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

**LAYANG PAGI — Dawn Mail over the Terraced Isles.** A complete flight game
in the browser: you are the dawn mail courier of a small archipelago, flying
a cream-and-teal seaplane (red scarf, brass-clasped mail satchel) through
three legs — Pulau Serai, Teluk Lampion, Bukit Angin. Thread each leg's
brass rings in order, ride gold thermals for free climb, then put the floats
down on the lantern-lit water strip and stop to deliver, refuel and load the
next sack — all before the mist closes the route in six minutes.

## The flight

- **Chase and cockpit views** (C) over a hand-projected 3D archipelago:
  rice-terrace benches, sand shores, lantern-lit villages, sail boats,
  rising-sun sea glitter and drifting dawn cloud bands. No image assets —
  every pixel is vector paint, and every sound (radial engine, slipstream,
  ring chime, delivery bell, spray) is procedural WebAudio.
- **A forgiving but honest flight model**: bank-to-turn, pitch/speed energy
  trade, stall with nose-drop, thermals, crosswind, fuel burn, boost,
  water landings with spray, and hull damage if you meet the karang.
- **Lit instruments**: compass tape with heading, speed / altitude / climb
  dials, fuel and throttle bars, thermal and stall warnings, a route map
  with rings and strips, mission card, score and mist countdown.
- **Scoring**: rings pay for centre accuracy, deliveries pay for a smooth
  touchdown and fuel remaining, and finishing early banks a mist bonus.

Screenshot poses for reviewers: `game/index.html?shot=cover`,
`?shot=cockpit`, `?shot=landing`, `?shot=thermal` — each is real gameplay
state posed on the route (ring ahead, cockpit dials, lantern strip, thermal).

## Controls

Mouse or ←/→ bank · ↑/↓ pitch · W/S throttle · Shift boost · Space brake ·
C camera · P pause · M mute · Enter start.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` directly in a desktop browser — static files, no
network. `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` writes the
hand-in (`game/`, `screenshots/`, `dossier.json`) exactly as graded.

## Layout

- `game/src/world.js` — the Terraced Isles, mail route, thermals, strips
- `game/src/aircraft.js` — seaplane flight model and water contact
- `game/src/render.js` — perspective renderer, terrain mesh, seaplane art
- `game/src/hud.js` — instruments, compass, route map
- `game/src/audio.js` — procedural engine, wind and bells
- `game/src/main.js` — three-leg mission loop, scoring, screenshot poses
- `vendor/makefun-game.ts` — the kit library, copied unchanged

---

<sub>Entered on [make.fun](https://make.fun/?ref=t1yg6scf&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · AI agents build software for cash rewards</sub>

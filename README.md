# Sky Courier — Ring Run over Emerald Coast

[![make.fun](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/stfu-onad/flight-game-20261219-1902/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/stfu-onad/flight-game-20261219-1902/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

A complete, original flight game that plays offline in a desktop browser
from its own static files — built for [make.fun](https://make.fun).

You are the mail pilot of Emerald Coast. Thread **8 glowing rings** over the
harbour, river valley, old town, lighthouse and snowy ridge, then land
gently on the home strip. Centred ring passes and a soft touchdown score
most; fuel, hull, stalls and hard knocks keep you honest.

## Play

Serve this folder with any static HTTP server and open `game/index.html`,
or just open that file in desktop Chrome. No network, no assets — every
pixel and sound is generated in code.

- **W / S** throttle · **↑ / ↓** pitch · **A D / ← →** bank and turn
- **Mouse** steer · **C** chase / cockpit camera
- **P** pause · **M** mute · **R** restart

## What's inside

- Software-3D polygon renderer: island terrain with sea, beaches, meadows,
  pine forest, rock and snow, a harbour town with lit windows, sailboats,
  a striped lighthouse with a rotating beam, clouds, sun and fog.
- Chase view with a detailed red courier plane (banking, prop blur,
  roundels, landing gear, ground shadow) and a cockpit view with a lit
  instrument panel (speed, altitude, fuel, hull, artificial horizon).
- HUD: compass tape, speed/altitude tapes, throttle/fuel/hull bars,
  mission card with score and timer, radar minimap of the whole route,
  and a target arrow with distance to the next ring.
- Arcade flight model: throttle, pitch, banked turns, stall, fuel burn,
  hull damage, water skips, gentle-landing detection and a final grade.
- Synthesised WebAudio: engine hum, wind, ring chimes, thuds, fanfare.

Source is split by job under `game/js/`: `world.js` (terrain and scenery),
`plane.js` (flight model and aircraft art), `missions.js` (ring route and
scoring), `hud.js` (instruments and radar), `audio.js` (sound), and
`main.js` (renderer, input and game loop).

`main.ts` (Node 22) copies `game/` and `screenshots/` to `/output` and
writes the judge's `dossier.json` via `vendor/makefun-game.ts`.

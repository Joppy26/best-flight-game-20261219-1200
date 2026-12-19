# Windribbon Courier

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/Joppy26/best-flight-game-20261219-1200/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/Joppy26/best-flight-game-20261219-1200/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

A bright archipelago mail-plane flight game. You fly the floatplane **WR-1** over turquoise
sea, green islands, a winding river, a harbour town, a lighthouse and a snow-capped volcano,
threading glowing delivery rings in sequence and then landing on island runway 035.

Two mechanics run the whole sortie:

- **Ring-run combo** — chain rings before the combo timer bar empties to grow your multiplier
  (x2, x3, x4…). Let the bar drain and the combo is lost.
- **Wind ribbon** — a red-and-white ribbon streams from your right wingtip, showing the
  crosswind that is physically pushing the plane sideways. Read it (and the HUD wind arrow,
  and the windsock by the threshold) and crab into the wind to hold your line.

Throttle discipline matters: climb too slow and you stall, dive too fast and the landing
window closes. Fuel burns faster at full throttle. Splash in the sea or hit a hillside and
the mail is soggy; grease it onto runway 035 under 98 KT for a grade from C to S.

## Courses

1. **Coastal Post** — 8 wide rings, 9 KT wind, gentle introduction.
2. **River Run** — 9 tighter rings up the river valley, 15 KT wind.
3. **Gale Delivery** — 10 small rings, 22 KT gusts, short combo timer.

Pick a course with `1`–`3` on the title screen, or press `N` after a flight for the next one.

## Controls

| Input | Action |
| --- | --- |
| `←` `→` or `A` `D` | Bank left / right (turn) |
| `↑` `↓` | Climb / dive |
| `W` / `S` or `Shift` / `Ctrl` (or mouse wheel) | Throttle up / down |
| Mouse move | Steer (when no steering key is held) |
| `C` | Chase view ⇄ cockpit view (lit gauges, yoke, throttle lever) |
| `P` or `Esc` | Pause |
| `M` | Mute |
| `Enter` or click | Start / fly again |

The HUD always shows altitude (FT), speed (KT) and heading, plus the combo timer, rings,
score, fuel, throttle and wind.

## Run it

No build step, no network, no libraries — plain canvas and WebAudio synthesis.

```sh
node serve.ts          # then open http://localhost:8080
```

or serve `game/` with any static file server and open `game/index.html`.

Screenshot scenes are staged deterministically with `?shot=flight|cockpit|title|landing&seed=1`
(see `shots.json`).

## Screenshots

- `screenshots/1-flight.jpg` — chase view mid ring-run: combo timer, wind ribbon, river, coast and runway ahead.
- `screenshots/2-cockpit.jpg` — cockpit view: lit altimeter, airspeed, attitude, fuel and combo gauges, ring through the windshield.
- `screenshots/3-title.jpg` — title screen over the archipelago with controls.
- `screenshots/4-landing.jpg` — touchdown on runway 035 with score and grade.

## Layout

- `game/src/world.js` — flight model, terrain height, combo/wind/stall/fuel rules, landing and crash.
- `game/src/render.js` — hand-written perspective renderer: heightfield islands, sea, river, runway, rings, town, lighthouse, boats, clouds.
- `game/src/aircraft.js` — the mail plane and its streaming wind ribbon.
- `game/src/hud.js` — instruments, combo bar, cockpit panel, title/pause/end screens.
- `game/src/input.js`, `game/src/audio.js`, `game/src/shots.js`, `game/src/config.js` — controls, synthesised sound, screenshot staging, tuning.
